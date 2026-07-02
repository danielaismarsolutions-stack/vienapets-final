export const runtime = 'nodejs';

// ID de la lista "Vienapets" en Brevo (LIST_ID = 5).
// Hardcoded intencionalmente: los IDs de lista Brevo son identificadores
// internos de nuestro backend, no credenciales. La API key (BREVO_API_KEY)
// sí es secreta y sigue viniendo de env vars.
const BREVO_NEWSLETTER_LIST_ID = 5;

export async function POST(request) {
  try {
    const { email } = await request.json();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Response.json({ error: 'Email no válido' }, { status: 400 });
    }

    if (!process.env.BREVO_API_KEY) {
      console.error('[newsletter-signup] BREVO_API_KEY no configurada');
      return Response.json({ error: 'Servicio temporalmente no disponible' }, { status: 503 });
    }

    const res = await fetch('https://api.brevo.com/v3/contacts', {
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
        attributes: { FUENTE: 'popup_bienvenida' },
      }),
    });

    if (res.status === 201 || res.status === 204) {
      return Response.json({ success: true, code: 'BIENVENIDA10' });
    }

    const data = await res.json().catch(() => ({}));

    if (res.status === 400 && data?.code === 'duplicate_parameter') {
      return Response.json({ success: true, code: 'BIENVENIDA10' });
    }

    console.error('Brevo error:', res.status, data);
    return Response.json(
      { error: 'No hemos podido procesar tu suscripción' },
      { status: 500 }
    );
  } catch (err) {
    console.error('Newsletter signup exception:', err);
    return Response.json(
      { error: 'No hemos podido procesar tu suscripción' },
      { status: 500 }
    );
  }
}
