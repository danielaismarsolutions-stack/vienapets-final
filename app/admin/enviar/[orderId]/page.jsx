// Página de marcado de envío para Lucía. Acceso one-shot mediante token HMAC
// firmado que llega en el email operativo tras cada pedido (Sprint OpsEmail-1).
//
// CLAUDE.md §8: No hay panel admin propio — esta página es la única excepción,
// y sólo es accesible con un token válido y de corta vida.
//
// Flujo: el webhook de Stripe llama a sendInternalOrderNotification, que ahora
// incluye en el email el enlace /admin/enviar/:orderId?token=... firmado con
// SHIPPING_LINK_SECRET. Lucía hace clic, introduce carrier + tracking, y envía.

import { redirect } from "next/navigation";
import { verifyToken } from "@/lib/hmac";
import { getServiceSupabase } from "@/lib/supabase/server";
import AdminEnviarForm from "./AdminEnviarForm";

export const dynamic = "force-dynamic";

export default async function AdminEnviarPage({ params, searchParams }) {
  const { orderId } = params;
  const token = searchParams?.token || "";

  const secret = process.env.SHIPPING_LINK_SECRET;
  if (!secret) {
    // Variable de entorno no configurada en este despliegue.
    return (
      <main style={{ fontFamily: "Arial, sans-serif", maxWidth: 520, margin: "60px auto", padding: "0 20px", color: "#2A1D12" }}>
        <h1 style={{ fontSize: 20, marginBottom: 8 }}>Configuración incompleta</h1>
        <p style={{ color: "#8A7355" }}>SHIPPING_LINK_SECRET no está configurada en el servidor. Configura la variable de entorno en Vercel y vuelve a intentarlo.</p>
      </main>
    );
  }

  if (!verifyToken(token, orderId, secret)) {
    return (
      <main style={{ fontFamily: "Arial, sans-serif", maxWidth: 520, margin: "60px auto", padding: "0 20px", color: "#2A1D12" }}>
        <h1 style={{ fontSize: 20, marginBottom: 8 }}>Enlace no válido</h1>
        <p style={{ color: "#8A7355" }}>Este enlace ha expirado o no es válido. Genera uno nuevo desde el panel de pedidos o espera al próximo email operativo.</p>
      </main>
    );
  }

  // Cargar datos del pedido.
  const supabase = getServiceSupabase();
  const { data: order, error } = await supabase
    .from("orders")
    .select("id, order_number, customer_name, customer_email, shipping_address, total_cents, status, carrier, tracking_number, created_at")
    .eq("id", orderId)
    .single();

  if (error || !order) {
    return (
      <main style={{ fontFamily: "Arial, sans-serif", maxWidth: 520, margin: "60px auto", padding: "0 20px", color: "#2A1D12" }}>
        <h1 style={{ fontSize: 20, marginBottom: 8 }}>Pedido no encontrado</h1>
        <p style={{ color: "#8A7355" }}>No se encontró el pedido {orderId}.</p>
      </main>
    );
  }

  if (order.status === "shipped" || order.status === "delivered") {
    return (
      <main style={{ fontFamily: "Arial, sans-serif", maxWidth: 520, margin: "60px auto", padding: "0 20px", color: "#2A1D12" }}>
        <h2 style={{ fontSize: 18, marginBottom: 8, color: "#816754" }}>Pedido ya marcado como enviado</h2>
        <p style={{ color: "#4A3828" }}>
          <strong>{order.order_number}</strong> — {order.customer_name}<br />
          Transportista: {order.carrier || "—"}<br />
          Tracking: {order.tracking_number || "—"}
        </p>
      </main>
    );
  }

  return <AdminEnviarForm order={order} token={token} />;
}
