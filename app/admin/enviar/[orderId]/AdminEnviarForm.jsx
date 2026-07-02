"use client";

import { useState } from "react";

const CARRIERS = ["SEUR", "Correos Express", "MRW", "GLS", "DHL", "Otro"];

/**
 * Formulario de envío reutilizable en dos modos:
 *
 * mode="create" — marca el pedido como enviado (POST /api/admin/mark-shipped).
 *   Se muestra cuando orders.status === 'paid'.
 *
 * mode="edit"   — actualiza carrier/tracking sin disparar email
 *   (POST /api/admin/edit-tracking). Se muestra cuando orders.status === 'shipped',
 *   con los valores actuales precargados vía initialValues.
 */
export default function AdminEnviarForm({
  order,
  token,
  mode = "create",
  initialValues = {},
}) {
  const [carrier, setCarrier] = useState(
    initialValues.carrier || order.carrier || "SEUR"
  );
  const [tracking, setTracking] = useState(
    initialValues.trackingNumber || order.tracking_number || ""
  );
  const [expanded, setExpanded] = useState(mode === "create");
  const [submitStatus, setSubmitStatus] = useState("idle"); // idle | loading | ok | error
  const [errorMsg, setErrorMsg] = useState("");

  const isEdit = mode === "edit";
  const endpoint = isEdit ? "/api/admin/edit-tracking" : "/api/admin/mark-shipped";
  const submitLabel = isEdit ? "Guardar cambios" : "Confirmar envío";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!carrier.trim() || !tracking.trim()) return;
    setSubmitStatus("loading");
    setErrorMsg("");

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          carrier: carrier.trim(),
          trackingNumber: tracking.trim(),
          token,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || "Error desconocido");
        setSubmitStatus("error");
      } else {
        setSubmitStatus("ok");
      }
    } catch {
      setErrorMsg("No se pudo conectar con el servidor.");
      setSubmitStatus("error");
    }
  };

  const s = {
    card: { background: "#FBF6ED", border: "1px solid #E2D4BE", borderRadius: 10, padding: "24px 24px 20px" },
    meta: { fontSize: 13, color: "#8A7355", marginBottom: 20, lineHeight: 1.6 },
    label: { display: "block", fontFamily: "Arial, sans-serif", fontSize: 11, letterSpacing: "0.06em", textTransform: "uppercase", color: "#8A7355", marginBottom: 6 },
    select: { width: "100%", boxSizing: "border-box", padding: "10px 12px", border: "1px solid #E2D4BE", borderRadius: 6, fontFamily: "Arial, sans-serif", fontSize: 15, color: "#2A1D12", background: "#fff", marginBottom: 16 },
    input: { width: "100%", boxSizing: "border-box", padding: "10px 12px", border: "1px solid #E2D4BE", borderRadius: 6, fontFamily: "Arial, sans-serif", fontSize: 15, color: "#2A1D12", background: "#fff", marginBottom: 16 },
    btn: { width: "100%", padding: "13px 0", background: "#816754", color: "#FEFBF4", border: "none", borderRadius: 6, fontFamily: "Arial, sans-serif", fontSize: 15, fontWeight: "bold", cursor: "pointer", letterSpacing: "0.03em" },
    btnSecondary: { background: "none", border: "1px solid #C8B89A", borderRadius: 6, padding: "10px 18px", fontFamily: "Arial, sans-serif", fontSize: 14, color: "#816754", cursor: "pointer", marginBottom: 16 },
    error: { background: "#FDECEA", border: "1px solid #E09090", borderRadius: 6, padding: "10px 14px", fontSize: 13, color: "#8A1C1C", marginBottom: 14 },
    success: { background: "#EAE0D0", border: "1px solid #C8B89A", borderRadius: 8, padding: "20px 24px" },
    successHeading: { fontFamily: "Georgia, serif", fontSize: 17, color: "#816754", marginBottom: 6 },
    successText: { fontSize: 14, color: "#4A3828", lineHeight: 1.6 },
  };

  // Estado post-submit exitoso.
  if (submitStatus === "ok") {
    const successMsg = isEdit
      ? "Tracking actualizado correctamente. No se ha enviado email al cliente."
      : "El cliente recibirá el email con el número de seguimiento. También hemos enviado una confirmación a tu correo.";

    return (
      <div style={s.success}>
        <div style={s.successHeading}>{isEdit ? "✓ Tracking actualizado" : "✓ Pedido marcado como enviado"}</div>
        <div style={s.successText}>
          {!isEdit && (
            <>
              <div style={{ marginBottom: 8 }}>
                <strong>{order.order_number}</strong> — {order.customer_name}<br />
                Tracking: <strong>{tracking}</strong> ({carrier})
              </div>
            </>
          )}
          <div>{successMsg}</div>
        </div>
      </div>
    );
  }

  // En modo edit el formulario empieza colapsado; un botón lo despliega.
  if (isEdit && !expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        style={s.btnSecondary}
      >
        Editar tracking
      </button>
    );
  }

  return (
    <div style={s.card}>
      <div style={s.meta}>
        <strong>{order.order_number}</strong> · {order.customer_name}<br />
        {order.customer_email}
      </div>

      {submitStatus === "error" && (
        <div style={s.error}>{errorMsg}</div>
      )}

      <form onSubmit={handleSubmit}>
        <label style={s.label}>Transportista</label>
        <select
          value={carrier}
          onChange={(e) => setCarrier(e.target.value)}
          style={s.select}
          required
          disabled={submitStatus === "loading"}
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
          disabled={submitStatus === "loading"}
          autoFocus={isEdit}
        />

        <button
          type="submit"
          style={{ ...s.btn, opacity: submitStatus === "loading" ? 0.7 : 1 }}
          disabled={submitStatus === "loading" || !carrier.trim() || !tracking.trim()}
        >
          {submitStatus === "loading" ? "Guardando…" : submitLabel}
        </button>
      </form>
    </div>
  );
}
