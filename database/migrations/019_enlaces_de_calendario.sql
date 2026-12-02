-- ========================================================
-- MIGRACIÓN 019
-- Enlace privado de calendario (suscripción desde Google Calendar u Outlook) para cada
-- usuario y cada docente del catálogo. Es un identificador aleatorio que se puede regenerar.
-- Es idempotente.
-- ========================================================

BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS calendar_token UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS calendar_token UUID NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_calendar_token ON users(calendar_token);
CREATE UNIQUE INDEX IF NOT EXISTS uq_teachers_calendar_token ON teachers(calendar_token);

COMMIT;
