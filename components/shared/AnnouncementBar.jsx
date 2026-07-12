export function AnnouncementBar() {
  return (
    <div style={{ background: "var(--vp-brown)", color: "var(--vp-paper)", fontSize: 11, letterSpacing: "0.18em", textTransform: "uppercase", fontWeight: 400, padding: "9px 24px", textAlign: "center", minHeight: 32, display: "flex", alignItems: "center", justifyContent: "center", lineHeight: 1.4 }}>
      {/* El código VIENAPETS10 se entrega SOLO por email vía el pop-up de
          bienvenida — no debe aparecer en ningún texto público. */}
      Descuento del 10% en tu primer pedido
    </div>
  );
}
