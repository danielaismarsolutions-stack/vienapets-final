export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { getServiceSupabase } from '@/lib/supabase/server';
import { sendWelcomeDiscountEmail } from '@/lib/emails/sendWelcomeDiscountEmail';

// ID de la lista "Vienapets" en Brevo (LIST_ID = 5).
const BREVO_NEWSLETTER_LIST_ID = 5;

// Código de descuento de primera compra (creado en Stripe, Sprint 8).
// El código viaja SOLO en el email transaccional: nunca en la respuesta
// de este endpoint ni en ningún texto público del sitio.
const DISCOUNT_CODE = 'VIENAPETS10';

// Versión del texto de consentimiento mostrado en el popup (auditoría RGPD).
const CONSENT_VERSION = 'v1-2026-06';

// TODO(Sprint Seg-1): rate limiting completo por IP/email (p. ej. contador
// en Supabase o límite en el edge). De momento la protección es honeypot +
// validación de email + idempotencia por email (welcome_discount_sent).

export async function POST(request) {
  try {
    const body = await request.json();
    const { email, consent, website } = body;

    // Honeypot anti-bot: si el campo oculto llega relleno, respondemos 200
    // sin hacer nada (no damos pistas al bot de que fue detectado).
    if (typeof website === 'string' && website.trim() !== '') {
      console.info('[newsletter-signup] honeypot relleno → 200 sin acción');
      return NextResponse.json({ ok: true });
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: 'Email no válido' },
        { status: 400 }
      );
    }

    // Consentimiento explícito obligatorio (RGPD): sin él no hay alta en
    // lista ni envío de código.
    if (consent !== true) {
      return NextResponse.json(
        { error: 'consentimiento_obligatorio' },
        { status: 400 }
      );
    }

    // Fallo RUIDOSO si falta configuración: log con el NOMBRE exacto de las
    // env vars ausentes (nunca el valor) para que el 5xx sea diagnosticable
    // desde los runtime logs de Vercel sin adivinar.
    const REQUIRED_ENV = [
      'NEXT_PUBLIC_SUPABASE_URL',
      'SUPABASE_SERVICE_ROLE_KEY', // la tabla es service_role-only (RLS)
      'BREVO_API_KEY',
      'BREVO_SENDER_EMAIL',
    ];
    const missingEnv = REQUIRED_ENV.filter((k) => !process.env[k]);
    if (missingEnv.length > 0) {
      console.error(
        `[newsletter-signup] Env vars ausentes en este entorno: ${missingEnv.join(', ')}`
      );
      return NextResponse.json(
        { error: 'Servicio temporalmente no disponible' },
        { status: 503 }
      );
    }

    const emailNorm = email.trim().toLowerCase();
    // Email enmascarado para logs (minimización de PII).
    const emailLog = emailNorm.slice(0, 3) + '***@' + emailNorm.split('@')[1];
    const supabase = getServiceSupabase();

    // Verificar si es cliente existente con pedidos pagados
    const { data: existingOrders, error: ordersErr } = await supabase
      .from('orders')
      .select('id')
      .ilike('customer_email', emailNorm)
      .in('status', ['paid', 'shipped', 'delivered'])
      .limit(1);

    // Si la consulta falla no bloqueamos el alta (el descuento de primera
    // compra se puede reconciliar a posteriori), pero queda rastro en logs.
    if (ordersErr) {
      console.error('[newsletter-signup] Error consultando orders (se continúa):', ordersErr);
    }

    if (existingOrders && existingOrders.length > 0) {
      // Rechazo por diseño, no un error: el descuento es solo para primera
      // compra. Se loguea el porqué — un 409 sin rastro cuesta un debugging.
      console.info(`[newsletter-signup] 409 ya_cliente: ${emailLog} tiene pedidos pagados`);
      return NextResponse.json({
        ok: false,
        error: 'ya_cliente',
        message: 'Ya eres cliente de VienaPets. Este descuento es para nuevos clientes.',
      }, { status: 409 });
    }

    // Verificar idempotencia: ¿ya se envió código a este email?
    const { data: existingSignup } = await supabase
      .from('welcome_discount_sent')
      .select('id, transactional_sent')
      .eq('email_normalized', emailNorm)
      .maybeSingle();

    if (existingSignup) {
      console.info(`[newsletter-signup] already_sent: ${emailLog}`);
      return NextResponse.json({
        ok: true,
        already_sent: true,
        message: 'Ya te enviamos tu código. Revisa tu bandeja de entrada (y spam) por si acaso.',
      });
    }

    // Insertar registro (previene race condition por UNIQUE en email_normalized)
    const { data: newSignup, error: insertErr } = await supabase
      .from('welcome_discount_sent')
      .insert({
        email: email,
        email_normalized: emailNorm,
        code: DISCOUNT_CODE,
      })
      .select()
      .single();

    if (insertErr) {
      // UNIQUE violation: otra petición concurrent ganó la carrera
      if (insertErr.code === '23505') {
        return NextResponse.json({
          ok: true,
          already_sent: true,
          message: 'Ya te enviamos tu código. Revisa tu bandeja de entrada (y spam) por si acaso.',
        });
      }
      console.error('[newsletter-signup] Insert welcome_discount error:', insertErr);
      return NextResponse.json({ ok: false, error: 'server_error' }, { status: 500 });
    }

    // Sincronizar con Brevo lista 5
    let brevoSynced = false;
    let brevoError = null;
    try {
      const brevoRes = await fetch('https://api.brevo.com/v3/contacts', {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'api-key': process.env.BREVO_API_KEY,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          email,
          listIds: [BREVO_NEWSLETTER_LIST_ID],
          updateEnabled: true,
          attributes: {
            FUENTE: 'popup_descuento',
            VERSION_CONSENTIMIENTO: CONSENT_VERSION,
            FECHA_CONSENTIMIENTO: new Date().toISOString(),
            BIENVENIDA_ENVIADA: true,
          },
        }),
      });
      if (brevoRes.status === 201 || brevoRes.status === 204) {
        brevoSynced = true;
      } else {
        const brevoData = await brevoRes.json().catch(() => ({}));
        // Duplicado en Brevo: éxito silencioso
        if (brevoRes.status === 400 && brevoData?.code === 'duplicate_parameter') {
          brevoSynced = true;
        } else {
          brevoError = `HTTP ${brevoRes.status}`;
          console.error('[newsletter-signup] Brevo error:', brevoRes.status, brevoData);
        }
      }
    } catch (e) {
      brevoError = String(e).slice(0, 500);
      console.error('[newsletter-signup] Brevo exception:', e);
    }

    await supabase
      .from('welcome_discount_sent')
      .update({ brevo_synced: brevoSynced, brevo_error: brevoError, last_attempt_at: new Date().toISOString() })
      .eq('id', newSignup.id);

    // Enviar email transaccional con el código de descuento
    try {
      await sendWelcomeDiscountEmail(email, DISCOUNT_CODE);
      await supabase
        .from('welcome_discount_sent')
        .update({ transactional_sent: true })
        .eq('id', newSignup.id);
    } catch (e) {
      const errStr = String(e).slice(0, 500);
      console.error('[newsletter-signup] sendWelcomeDiscountEmail error:', e);
      await supabase
        .from('welcome_discount_sent')
        .update({ transactional_error: errStr })
        .eq('id', newSignup.id);
      // No bloqueamos al usuario — el email puede reintentarse por cron
    }

    console.info(`[newsletter-signup] alta OK: ${emailLog} (brevo_synced=${brevoSynced})`);
    return NextResponse.json({
      ok: true,
      code_sent: true,
      message: 'Revisa tu email — te acabamos de enviar tu código de 10&nbsp;%.',
    });

  } catch (err) {
    console.error('[newsletter-signup] Exception:', err);
    return NextResponse.json(
      { error: 'No hemos podido procesar tu suscripción' },
      { status: 500 }
    );
  }
}
