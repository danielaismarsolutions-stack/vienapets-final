-- Tracking de emails de bienvenida con código de descuento VIENAPETS10.
-- Permite idempotencia (UNIQUE en email_normalized) y auditoría de fallos
-- de envío transaccional o sincronización Brevo.

CREATE TABLE IF NOT EXISTS welcome_discount_sent (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  email_normalized text NOT NULL UNIQUE,
  brevo_synced boolean DEFAULT false,
  brevo_error text,
  transactional_sent boolean DEFAULT false,
  transactional_error text,
  code text NOT NULL DEFAULT 'VIENAPETS10',
  created_at timestamptz NOT NULL DEFAULT now(),
  last_attempt_at timestamptz DEFAULT now()
);

CREATE INDEX idx_welcome_discount_email_normalized ON welcome_discount_sent(email_normalized);
CREATE INDEX idx_welcome_discount_created_at ON welcome_discount_sent(created_at DESC);

ALTER TABLE welcome_discount_sent ENABLE ROW LEVEL SECURITY;

CREATE POLICY "welcome_discount_sent_service_role_only"
ON welcome_discount_sent FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');
