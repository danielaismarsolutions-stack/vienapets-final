export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { getServiceSupabase } from '@/lib/supabase/server';
import { sendWelcomeDiscountEmail } from '@/lib/emails/sendWelcomeDiscountEmail';

// ID de la lista "Vienapets" en Brevo (LIST_ID = 5).
const BREVO_NEWSLETTER_LIST_ID = 5;

// Código de descuento de primera compra (creado en Stripe, Sprint 8).
const DISCOUNT_CODE = 'VIENAPETS10';

export async function POST(request) {
  try {
    const body = await request.json();
    const { email } = body;

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: 'Email no válido' },
        { status: 400 }
      );
    }

    if (!process.env.BREVO_API_KEY) {
      console.error('[newsletter-signup] BREVO_API_KEY no configurada');
      return NextResponse.json(
        { error: 'Servicio temporalmente no disponible' },
        { status: 503 }
      );
    }

    const emailNorm = email.trim().toLowerCase();
    const supabase = getServiceSupabase();

    // Verificar si es cliente existente con pedidos pagados
    const { data: existingOrders } = await supabase
      .from('orders')
      .select('id')
      .ilike('customer_email', emailNorm)
      .in('status', ['paid', 'shipped', 'delivered'])
      .limit(1);

    if (existingOrders && existingOrders.length > 0) {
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
            FUENTE: 'popup_bienvenida',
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
