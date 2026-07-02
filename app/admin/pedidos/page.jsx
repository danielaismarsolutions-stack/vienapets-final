// Página maestra de pedidos para Lucía. Acceso protegido por token HMAC master
// ("*") firmado con SHIPPING_LINK_SECRET (Sprint OpsEmail-1).
//
// Muestra todos los pedidos con estado, importes y enlace one-shot a la página
// de marcado de envío de cada uno. El enlace de envío tiene validez de 7 días.

import { verifyToken, shippingPageUrl } from "@/lib/hmac";
import { getServiceSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const STATUS_LABELS = {
  pending: "Pendiente",
  paid: "Pagado",
  shipped: "Enviado",
  delivered: "Entregado",
  refunded: "Reembolsado",
};

const STATUS_COLORS = {
  pending: "#8A7355",
  paid: "#4A7A44",
  shipped: "#816754",
  delivered: "#2A1D12",
  refunded: "#8A1C1C",
};

function formatPrice(cents) {
  if (cents == null) return "—";
  return (cents / 100).toFixed(2).replace(".", ",") + " €";
}

function formatDate(iso) {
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

export default async function AdminPedidosPage({ searchParams }) {
  const token = searchParams?.token || "";

  const secret = process.env.SHIPPING_LINK_SECRET;
  if (!secret) {
    return (
      <main style={{ fontFamily: "Arial, sans-serif", maxWidth: 900, margin: "60px auto", padding: "0 20px", color: "#2A1D12" }}>
        <h1 style={{ fontSize: 20 }}>Configuración incompleta</h1>
        <p style={{ color: "#8A7355" }}>SHIPPING_LINK_SECRET no configurada en Vercel.</p>
      </main>
    );
  }

  // El token master usa subject="*"
  if (!verifyToken(token, "*", secret)) {
    return (
      <main style={{ fontFamily: "Arial, sans-serif", maxWidth: 900, margin: "60px auto", padding: "0 20px", color: "#2A1D12" }}>
        <h1 style={{ fontSize: 20 }}>Acceso no autorizado</h1>
        <p style={{ color: "#8A7355" }}>Este enlace no es válido o ha expirado.</p>
      </main>
    );
  }

  const supabase = getServiceSupabase();
  const { data: orders, error } = await supabase
    .from("orders")
    .select("id, order_number, customer_name, customer_email, total_cents, status, carrier, tracking_number, created_at, shipped_at")
    .order("created_at", { ascending: false })
    .limit(100);

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://vienapets.com";

  const s = {
    main: { fontFamily: "Arial, sans-serif", maxWidth: 960, margin: "32px auto", padding: "0 20px", color: "#2A1D12" },
    heading: { fontFamily: "Georgia, serif", fontSize: 24, color: "#816754", marginBottom: 4 },
    sub: { fontSize: 13, color: "#8A7355", marginBottom: 24 },
    table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
    th: { textAlign: "left", fontFamily: "Arial, sans-serif", fontSize: 11, letterSpacing: "0.05em", textTransform: "uppercase", color: "#8A7355", padding: "8px 12px 8px 0", borderBottom: "2px solid #E2D4BE" },
    td: { padding: "10px 12px 10px 0", borderBottom: "1px solid #E2D4BE", verticalAlign: "top" },
    badge: (status) => ({
      display: "inline-block",
      fontSize: 11,
      fontWeight: "bold",
      letterSpacing: "0.04em",
      padding: "2px 8px",
      borderRadius: 4,
      color: STATUS_COLORS[status] || "#2A1D12",
      background: "#EAE0D0",
    }),
    link: { color: "#816754", textDecoration: "underline", fontSize: 12 },
  };

  if (error) {
    return (
      <main style={s.main}>
        <h1 style={s.heading}>Panel de pedidos</h1>
        <p style={{ color: "#8A1C1C" }}>Error cargando pedidos: {error.message}</p>
      </main>
    );
  }

  return (
    <main style={s.main}>
      <div style={s.heading}>Panel de pedidos</div>
      <div style={s.sub}>VienaPets · {orders?.length ?? 0} pedidos · Últimos 100</div>

      {!orders?.length ? (
        <p style={{ color: "#8A7355" }}>No hay pedidos todavía.</p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={s.table}>
            <thead>
              <tr>
                <th style={s.th}>Pedido</th>
                <th style={s.th}>Cliente</th>
                <th style={s.th}>Fecha</th>
                <th style={s.th}>Total</th>
                <th style={s.th}>Estado</th>
                <th style={s.th}>Tracking</th>
                <th style={s.th}>Acción</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const enviarUrl = shippingPageUrl(o.id, secret, siteUrl);
                return (
                  <tr key={o.id}>
                    <td style={s.td}>
                      <strong>{o.order_number}</strong>
                    </td>
                    <td style={s.td}>
                      {o.customer_name || "—"}<br />
                      <span style={{ color: "#8A7355", fontSize: 12 }}>{o.customer_email || ""}</span>
                    </td>
                    <td style={{ ...s.td, whiteSpace: "nowrap" }}>
                      {formatDate(o.created_at)}
                    </td>
                    <td style={{ ...s.td, whiteSpace: "nowrap" }}>
                      {formatPrice(o.total_cents)}
                    </td>
                    <td style={s.td}>
                      <span style={s.badge(o.status)}>
                        {STATUS_LABELS[o.status] || o.status}
                      </span>
                    </td>
                    <td style={s.td}>
                      {o.tracking_number ? (
                        <>
                          <span style={{ fontSize: 12 }}>{o.carrier}</span><br />
                          <span style={{ fontFamily: "'Courier New', monospace", fontSize: 12 }}>{o.tracking_number}</span>
                        </>
                      ) : (
                        <span style={{ color: "#8A7355" }}>—</span>
                      )}
                    </td>
                    <td style={s.td}>
                      {(o.status === "paid" || o.status === "pending") ? (
                        <a href={enviarUrl} style={s.link}>Marcar enviado →</a>
                      ) : o.status === "shipped" ? (
                        <a href={enviarUrl} style={{ ...s.link, color: "#8A7355" }}>Editar tracking</a>
                      ) : (
                        <span style={{ color: "#8A7355", fontSize: 12 }}>—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
