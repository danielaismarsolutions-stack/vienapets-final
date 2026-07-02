// Página de marcado de envío para Lucía. Acceso protegido por token HMAC
// firmado con SHIPPING_LINK_SECRET (Sprint OpsEmail-1).
//
// La página es idempotente: si el pedido ya está enviado muestra el estado
// actual en modo lectura con un botón para editar el tracking sin reenviar
// email al cliente. Si está pendiente muestra el formulario de creación.
//
// Token válido 30 días (7 días es más seguro pero operativamente incómodo:
// Lucía puede estar una semana sin acceder). La ventana de validez se controla
// en verifyToken mediante maxAgeSecs.

import { verifyToken } from "@/lib/hmac";
import { getServiceSupabase } from "@/lib/supabase/server";
import AdminEnviarForm from "./AdminEnviarForm";

export const dynamic = "force-dynamic";

function formatDateTime(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("es-ES", {
      timeZone: "Europe/Madrid",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

const MAX_AGE_SECS = 30 * 24 * 3600; // 30 días

export default async function AdminEnviarPage({ params, searchParams }) {
  const { orderId } = params;
  const token = searchParams?.token || "";

  const secret = process.env.SHIPPING_LINK_SECRET;
  if (!secret) {
    return (
      <main style={{ fontFamily: "Arial, sans-serif", maxWidth: 520, margin: "60px auto", padding: "0 20px", color: "#2A1D12" }}>
        <h1 style={{ fontSize: 20, marginBottom: 8 }}>Configuración incompleta</h1>
        <p style={{ color: "#8A7355" }}>SHIPPING_LINK_SECRET no está configurada en el servidor. Configúrala en Vercel y vuelve a intentarlo.</p>
      </main>
    );
  }

  if (!verifyToken(token, orderId, secret, MAX_AGE_SECS)) {
    return (
      <main style={{ fontFamily: "Arial, sans-serif", maxWidth: 520, margin: "60px auto", padding: "0 20px", color: "#2A1D12" }}>
        <h1 style={{ fontSize: 20, marginBottom: 8 }}>Enlace no válido</h1>
        <p style={{ color: "#8A7355" }}>Este enlace ha expirado o no es válido. Genera uno nuevo desde el panel de pedidos.</p>
      </main>
    );
  }

  const supabase = getServiceSupabase();
  const { data: order, error } = await supabase
    .from("orders")
    .select("id, order_number, customer_name, customer_email, shipping_address, total_cents, status, carrier, tracking_number, created_at, shipped_at")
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

  const s = {
    main: { fontFamily: "Arial, sans-serif", maxWidth: 520, margin: "40px auto", padding: "0 20px", color: "#2A1D12" },
    header: { marginBottom: 24 },
    heading: { fontFamily: "Georgia, serif", fontSize: 22, color: "#816754", marginBottom: 4 },
    sub: { fontSize: 13, color: "#8A7355" },
    bannerPaid: {
      background: "#EAE0D0",
      border: "1px solid #C8B89A",
      borderLeft: "4px solid #816754",
      borderRadius: 6,
      padding: "12px 16px",
      marginBottom: 20,
      fontFamily: "Arial, sans-serif",
      fontSize: 14,
      color: "#4A2E1C",
      fontWeight: "bold",
    },
    bannerShipped: {
      background: "#EBF5EB",
      border: "1px solid #9FC99F",
      borderLeft: "4px solid #4A7A44",
      borderRadius: 6,
      padding: "12px 16px",
      marginBottom: 20,
      fontFamily: "Arial, sans-serif",
      fontSize: 14,
      color: "#2A4A2A",
      fontWeight: "bold",
    },
    readRow: { fontSize: 14, color: "#4A3828", marginBottom: 6 },
    readLabel: { color: "#8A7355", marginRight: 6 },
    note: { fontSize: 12, color: "#8A7355", marginTop: 12, fontStyle: "italic" },
  };

  // Pedido pendiente de envío.
  if (order.status === "paid" || order.status === "pending") {
    return (
      <main style={s.main}>
        <div style={s.header}>
          <div style={s.heading}>Marcar como enviado</div>
          <div style={s.sub}>VienaPets · Panel de operaciones</div>
        </div>
        <div style={s.bannerPaid}>Pedido pendiente de envío</div>
        <AdminEnviarForm
          order={order}
          token={token}
          mode="create"
        />
      </main>
    );
  }

  // Pedido ya enviado — modo lectura con opción de editar tracking.
  if (order.status === "shipped" || order.status === "delivered") {
    return (
      <main style={s.main}>
        <div style={s.header}>
          <div style={s.heading}>Marcar como enviado</div>
          <div style={s.sub}>VienaPets · Panel de operaciones</div>
        </div>
        <div style={s.bannerShipped}>
          ✓ Este pedido ya está marcado como enviado el {formatDateTime(order.shipped_at)}
        </div>

        <div style={{ marginBottom: 24 }}>
          <div style={s.readRow}>
            <span style={s.readLabel}>Mensajero:</span>
            <strong>{order.carrier || "—"}</strong>
          </div>
          <div style={s.readRow}>
            <span style={s.readLabel}>Nº seguimiento:</span>
            <strong style={{ fontFamily: "'Courier New', monospace" }}>{order.tracking_number || "—"}</strong>
          </div>
        </div>

        <AdminEnviarForm
          order={order}
          token={token}
          mode="edit"
          initialValues={{ carrier: order.carrier || "", trackingNumber: order.tracking_number || "" }}
        />

        <p style={s.note}>Al editar el tracking no se enviará un nuevo email al cliente.</p>
      </main>
    );
  }

  // Otros estados (refunded, etc.) — solo lectura sin acción.
  return (
    <main style={s.main}>
      <div style={s.header}>
        <div style={s.heading}>Pedido {order.order_number}</div>
        <div style={s.sub}>VienaPets · Panel de operaciones</div>
      </div>
      <p style={{ color: "#8A7355", fontSize: 14 }}>
        Este pedido está en estado <strong>{order.status}</strong> y no admite acciones de envío.
      </p>
    </main>
  );
}
