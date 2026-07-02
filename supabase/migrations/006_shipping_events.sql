-- Sprint OpsEmail-1: tabla shipping_events.
--
-- Registra el historial de movimientos de envío de cada pedido. Cada cambio
-- de estado (marcado como enviado, actualización de tracking, entrega
-- confirmada) genera una fila aquí para tener trazabilidad completa.
--
-- Se diferencia de la columna `orders.status` en que ésta siempre refleja el
-- estado ACTUAL del pedido, mientras que shipping_events guarda el historial.

create table if not exists public.shipping_events (
  id           uuid        primary key default gen_random_uuid(),
  order_id     uuid        not null references public.orders(id) on delete cascade,
  event_type   text        not null,  -- 'shipped' | 'delivered' | 'returned' | 'tracking_updated'
  carrier      text,                  -- transportista (SEUR, Correos, MRW…)
  tracking_number text,               -- número de seguimiento
  notes        text,                  -- observaciones libres de Lucía
  created_by   text        not null default 'admin',  -- 'admin' | 'webhook' | 'auto'
  created_at   timestamptz not null   default now()
);

-- Índice para listar el historial de un pedido ordenado cronológicamente.
create index if not exists shipping_events_order_id_idx
  on public.shipping_events (order_id, created_at desc);

-- RLS: sólo service_role. Lucía lee desde Supabase Studio; no hay panel propio.
alter table public.shipping_events enable row level security;

create policy "service_role only"
  on public.shipping_events
  for all
  to service_role
  using (true)
  with check (true);

-- Revocar permisos públicos.
revoke all on public.shipping_events from anon, authenticated;
