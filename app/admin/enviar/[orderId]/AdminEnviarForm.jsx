"use client";

import { useState } from "react";

const CARRIERS = ["SEUR", "Correos Express", "MRW", "GLS", "DHL", "Otro"];

export default function AdminEnviarForm({ order, token }) {
  const [carrier, setCarrier] = useState(order.carrier || "SEUR");
  const [tracking, setTracking] = useState(order.tracking_number || "");
  const [status, setStatus] = useState("idle"); // idle | loading | ok | error
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!carrier.trim() || !tracking.trim()) return;
    setStatus("loading");
    setErrorMsg("");

    try {
      const res = await fetch("/api/admin/mark-shipped", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id, carrier: carrier.trim(), trackingNumber: tracking.trim(), token }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || "Error desconocido");
        setStatus("error");
      } else {
        setStatus("ok");
      }
    } catch {
      setErrorMsg("No se pudo conectar con el servidor.");
      setStatus("error");
    }
  };

  const s = {
    main: { fontFamily: "Arial, sans-serif", maxWidth: 520, margin: "40px auto", padding: "0 20px", color: "#2A1D12" },
    card: { background: "#FBF6ED", border: "1px solid #E2D4BE", borderRadius: 10, padding: "28px 28px 24px" },
    label: { display: "block", fontFamily: "Arial, sans-serif", fontSize: 12, letterSpacing: "0.06em", textTransform: "uppercase", color: "#8A7355", marginBottom: 6 },
    input: { width: "100%", boxSizing: "border-box", padding: "10px 12px", border: "1px solid #E2D4BE", borderRadius: 6, fontFamily: "Arial, sans-serif", fontSize: 15, color: "#2A1D12", background: "#fff", marginBottom: 16 },
    select: { width: "100%", boxSizing: "border-box", padding: "10px 12px", border: "1px solid #E2D4BE", borderRadius: 6, fontFamily: "Arial, sans-serif", fontSize: 15, color: "#2A1D12", background: "#fff", marginBottom: 16 },
    btn: { width: "100%", padding: "13px 0", background: "#816754", color: "#FEFBF4", border: "none", borderRadius: 6, fontFamily: "Arial, sans-serif", fontSize: 15, fontWeight: "bold", cursor: "pointer", letterSpacing: "0.03em" },
    meta: { fontSize: 13, color: "#8A7355", marginBottom: 20, lineHeight: 1.6 },
    success: { background: "#EAE0D0", border: "1px solid #C8B89A", borderRadius: 8, padding: "20px 24px", textAlign: "center" },
    error: { background: "#FDECEA", border: "1px solid #E09090", borderRadius: 6, padding: "10px 14px", fontSize: 13, color: "#8A1C1C", marginBottom: 14 },
  };

  if (status === "ok") {
    return (
      <main style={s.main}>
        <div style={s.success}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>✓</div>
          <div style={{ fontFamily: "Georgia, serif", fontSize: 18, color: "#816754", marginBottom: 6 }}>Pedido marcado como enviado</div>
          <div style={{ fontSize: 14, color: "#4A3828" }}>
            {order.order_number} — {order.customer_name}<br />
            Tracking: <strong>{tracking}</strong> ({carrier})
          </div>
        </div>
      </main>
    );
  }

  return (
    <main style={s.main}>
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontFamily: "Georgia, serif", fontSize: 22, color: "#816754", marginBottom: 4 }}>Marcar como enviado</div>
        <div style={{ fontSize: 13, color: "#8A7355" }}>VienaPets · Panel de operaciones</div>
      </div>

      <div style={s.card}>
        <div style={s.meta}>
          <strong>{order.order_number}</strong> · {order.customer_name}<br />
          {order.customer_email}
        </div>

        {status === "error" && (
          <div style={s.error}>{errorMsg}</div>
        )}

        <form onSubmit={handleSubmit}>
          <label style={s.label}>Transportista</label>
          <select
            value={carrier}
            onChange={(e) => setCarrier(e.target.value)}
            style={s.select}
            required
            disabled={status === "loading"}
          >
            {CARRIERS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <label style={s.label}>Número de seguimiento</label>
          <input
            type="text"
            value={tracking}
            onChange={(e) => setTracking(e.target.value)}
            placeholder="ej. 12345678901234"
            style={s.input}
            required
            disabled={status === "loading"}
            autoFocus
          />

          <button
            type="submit"
            style={{ ...s.btn, opacity: status === "loading" ? 0.7 : 1 }}
            disabled={status === "loading" || !carrier.trim() || !tracking.trim()}
          >
            {status === "loading" ? "Guardando…" : "Confirmar envío"}
          </button>
        </form>
      </div>
    </main>
  );
}
