// Regla de disponibilidad — ÚNICA fuente de verdad (lanzamiento).
//
// Dos niveles, en orden de prioridad:
//   1. `coming_soon` (producto entero)  → 'proximamente'  (no comprable, ficha viva)
//   2. stock de la variante/talla       → 'agotado' si no queda disponible
//   3. en otro caso                     → 'disponible'
//
// El disponible real al cliente es siempre stock - stock_reserved
// (CLAUDE.md §6). Las queries del server ya exponen `available` /
// `in_stock` por variante y `in_stock` agregado por producto; este
// helper acepta ambas formas para poder usarse en server y cliente
// (tarjeta, PDP, selector de talla, carrito y guard de checkout)
// sin duplicar la lógica.

export function estadoVariante(prod, variante) {
  if (prod?.coming_soon) return "proximamente";

  if (variante) {
    const disponible =
      typeof variante.available === "number"
        ? variante.available
        : Math.max(0, (variante.stock ?? 0) - (variante.stock_reserved ?? 0));
    return disponible <= 0 ? "agotado" : "disponible";
  }

  // Sin variante concreta: disponibilidad agregada del producto
  // (in_stock lo calculan las queries a partir de todas sus variantes).
  if (prod?.in_stock === false) return "agotado";
  return "disponible";
}

// Atajo a nivel de producto (tarjetas de listado).
export function estadoProducto(prod) {
  return estadoVariante(prod, null);
}
