-- =====================================================================
-- Lanzamiento — flag "Próximamente" a nivel de producto
--
-- Portabolsas y Conjuntos se lanzan más adelante: la ficha sigue viva
-- (SEO) pero el producto no es comprable. La regla de disponibilidad
-- vive en lib/availability.js: coming_soon (producto entero) tiene
-- prioridad sobre el stock por variante (agotado).
--
-- Lectura pública garantizada por la policy products_public_read
-- existente; escritura sólo service_role (Supabase Studio).
-- =====================================================================

alter table public.products
  add column if not exists coming_soon boolean not null default false;
