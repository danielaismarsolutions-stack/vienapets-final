export const runtime = 'nodejs';

export async function POST(request) {
  try {
    const { email } = await request.json();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Response.json({ error: 'Email no válido' }, { status: 400 });
    }

    const apiKey = process.env.BREVO_API_KEY;
    const listId = process.env.BREVO_NEWSLETTER_LIST_ID;

    if (!apiKey || !listId) {
      console.error('Newsletter signup: env vars faltantes —', {
        BREVO_API_KEY: !!apiKey,
        BREVO_NEWSLETTER_LIST_ID: !!listId,
      });
      return Response.json({ error: 'Servicio temporalmente no disponible' }, { status: 503 });
    }

    const res = await fetch('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'api-key': apiKey,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        email,
        listIds: [parseInt(listId, 10)],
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
