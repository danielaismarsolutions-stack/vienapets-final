// POST /api/admin/edit-tracking
//
// Actualiza carrier y/o tracking_number de un pedido ya enviado sin
// cambiar su status. Requiere token HMAC master ("*") o específico del pedido.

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

  if (!orderId || !token) {
    return NextResponse.json({ error: "orderId y token son obligatorios" }, { status: 400 });
  }

  const secret = process.env.SHIPPING_LINK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Configuración incompleta" }, { status: 500 });
  }

  if (!verifyToken(token, orderId, secret)) {
    return NextResponse.json({ error: "Token inválido o expirado" }, { status: 401 });
  }

  const updates = {};
  if (carrier) updates.carrier = carrier.trim();
  if (trackingNumber) updates.tracking_number = trackingNumber.trim();

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Nada que actualizar" }, { status: 400 });
  }

  const supabase = getServiceSupabase();

  const { error } = await supabase
    .from("orders")
    .update(updates)
    .eq("id", orderId);

  if (error) {
    return NextResponse.json({ error: "No se pudo actualizar" }, { status: 500 });
  }

  // Registrar el evento de actualización de tracking.
  await supabase.from("shipping_events").insert({
    order_id: orderId,
    event_type: "tracking_updated",
    carrier: updates.carrier || null,
    tracking_number: updates.tracking_number || null,
    created_by: "admin",
  });

  return NextResponse.json({ ok: true });
}
