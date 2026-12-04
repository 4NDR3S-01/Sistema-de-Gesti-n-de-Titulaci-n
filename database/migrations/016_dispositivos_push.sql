-- ========================================================
-- MIGRACIÓN 016
-- Teléfonos registrados para recibir notificaciones push (Firebase Cloud Messaging).
-- Un mismo usuario puede tener varios teléfonos; un token pertenece a un solo usuario.
-- Es idempotente.
-- ========================================================

BEGIN;

CREATE TABLE IF NOT EXISTS push_devices (
    token VARCHAR(512) PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    platform VARCHAR(10) NOT NULL DEFAULT 'android',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_push_platform CHECK (platform IN ('android', 'ios'))
);

CREATE INDEX IF NOT EXISTS idx_push_devices_user ON push_devices(user_id);

COMMIT;
