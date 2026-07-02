// POST /api/admin/mark-shipped
//
// Recibe { orderId, carrier, trackingNumber, token } y, tras verificar el
// token HMAC firmado con SHIPPING_LINK_SECRET, actualiza el pedido a status
// 'shipped', graba carrier + tracking_number + shipped_at, y registra un
// evento en shipping_events.
//
// El email de envío al cliente lo dispara el Database Webhook de Supabase
// configurado en /api/internal/order-shipped cuando status cambia a 'shipped'.
// Esta ruta NO llama directamente a sendShipmentNotification.

import { NextResponse } from "next/server";
import { verifyToken } from "@/lib/hmac";
import { getServiceSupabase } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const { orderId, carrier, trackingNumber, token } = body || {};

  if (!orderId || !carrier || !trackingNumber || !token) {
    return NextResponse.json({ error: "Faltan parámetros obligatorios" }, { status: 400 });
  }

  const secret = process.env.SHIPPING_LINK_SECRET;
  if (!secret) {
    console.error("[mark-shipped] SHIPPING_LINK_SECRET no definido");
    return NextResponse.json({ error: "Configuración incompleta en el servidor" }, { status: 500 });
  }

  if (!verifyToken(token, orderId, secret)) {
    console.warn(`[mark-shipped] Token inválido para pedido ${orderId}`);
    return NextResponse.json({ error: "Token inválido o expirado" }, { status: 401 });
  }

  const supabase = getServiceSupabase();

  // Verificar que el pedido existe y está en estado que permite marcar envío.
  const { data: order, error: fetchError } = await supabase
    .from("orders")
    .select("id, order_number, status")
    .eq("id", orderId)
    .single();

  if (fetchError || !order) {
    return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
  }

  if (order.status === "shipped" || order.status === "delivered") {
    return NextResponse.json({ ok: true, alreadyShipped: true });
  }

  const now = new Date().toISOString();

  // Actualizar el pedido.
  const { error: updateError } = await supabase
    .from("orders")
    .update({
      status: "shipped",
      carrier: carrier.trim(),
      tracking_number: trackingNumber.trim(),
      shipped_at: now,
    })
    .eq("id", orderId);

  if (updateError) {
    console.error(`[mark-shipped] Error actualizando pedido ${orderId}: ${updateError.message}`);
    return NextResponse.json({ error: "No se pudo actualizar el pedido" }, { status: 500 });
  }

  // Registrar el evento de envío.
  const { error: eventError } = await supabase.from("shipping_events").insert({
    order_id: orderId,
    event_type: "shipped",
    carrier: carrier.trim(),
    tracking_number: trackingNumber.trim(),
    created_by: "admin",
    created_at: now,
  });

  if (eventError) {
    // No fatal: el pedido ya está actualizado. Sólo logueamos.
    console.error(`[mark-shipped] Error insertando shipping_event para ${orderId}: ${eventError.message}`);
  }

  console.log(`[mark-shipped] Pedido ${order.order_number} (${orderId}) marcado como enviado. Carrier: ${carrier}, Tracking: ${trackingNumber}`);

  return NextResponse.json({ ok: true });
}
