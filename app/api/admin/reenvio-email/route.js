// POST /api/admin/reenvio-email
//
// Reenvía un email transaccional para un pedido dado. Útil cuando Lucía o
// el equipo necesitan reenviar la confirmación o el aviso de envío porque
// el cliente dice no haberlo recibido.
//
// Body: { orderId, emailType, token }
//   emailType: 'confirmation' | 'shipment' | 'internal-notification'
//   token: HMAC master ("*") firmado con SHIPPING_LINK_SECRET.
//
// Idempotencia: la tabla order_emails guarda UNIQUE(order_id, email_type).
// Para poder reenviar se elimina la fila existente antes del nuevo envío.
// Esto es intencional: el reenvío manual es una decisión activa de Lucía.

import { NextResponse } from "next/server";
import { verifyToken } from "@/lib/hmac";
import { getServiceSupabase } from "@/lib/supabase/server";
import {
  sendOrderConfirmation,
  sendShipmentNotification,
  sendInternalOrderNotification,
} from "@/lib/emails/send";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_TYPES = ["confirmation", "shipment", "internal-notification"];

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const { orderId, emailType, token } = body || {};

  if (!orderId || !emailType || !token) {
    return NextResponse.json({ error: "Faltan parámetros obligatorios" }, { status: 400 });
  }

  if (!ALLOWED_TYPES.includes(emailType)) {
    return NextResponse.json({ error: `emailType debe ser uno de: ${ALLOWED_TYPES.join(", ")}` }, { status: 400 });
  }

  const secret = process.env.SHIPPING_LINK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Configuración incompleta en el servidor" }, { status: 500 });
  }

  // El token para reenvíos debe ser master ("*") ya que opera sobre cualquier
  // pedido. Aceptamos también uno específico del orderId por flexibilidad.
  if (!verifyToken(token, orderId, secret)) {
    return NextResponse.json({ error: "Token inválido o expirado" }, { status: 401 });
  }

  const supabase = getServiceSupabase();

  // Eliminar el registro de idempotencia previo para permitir el reenvío.
  const { error: deleteError } = await supabase
    .from("order_emails")
    .delete()
    .eq("order_id", orderId)
    .eq("email_type", emailType);

  if (deleteError) {
    console.error(`[reenvio-email] Error eliminando slot idempotencia para ${orderId}/${emailType}: ${deleteError.message}`);
    return NextResponse.json({ error: "No se pudo preparar el reenvío" }, { status: 500 });
  }

  // Reenviar.
  let result;
  if (emailType === "confirmation") {
    result = await sendOrderConfirmation(orderId);
  } else if (emailType === "shipment") {
    result = await sendShipmentNotification(orderId);
  } else {
    result = await sendInternalOrderNotification(orderId);
  }

  console.log(`[reenvio-email] Reenvío ${emailType} para ${orderId}: ${result.status}`);

  if (result.status === "failed") {
    return NextResponse.json({ error: result.error || "El envío ha fallado" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, status: result.status });
}
