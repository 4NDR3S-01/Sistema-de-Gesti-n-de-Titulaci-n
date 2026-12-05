-- Detección de temas con el mismo propósito: ajustes de la IA (opcional) y sus respuestas guardadas.
-- Si la IA no está configurada o falla, el sistema usa solo el algoritmo propio.
BEGIN;

-- Ajustes del sistema que cambia administración (clave → valor). La clave de la IA va cifrada.
CREATE TABLE IF NOT EXISTS app_settings (
    key VARCHAR(80) PRIMARY KEY,
    value JSONB NOT NULL,
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Respuesta de la IA para un par de temas. `fingerprint` cambia si cualquiera de los dos se edita:
-- así un tema corregido se vuelve a consultar y uno sin cambios nunca gasta otra consulta.
CREATE TABLE IF NOT EXISTS topic_ai_checks (
    registration_a INTEGER NOT NULL REFERENCES pat_registrations(id) ON DELETE CASCADE,
    registration_b INTEGER NOT NULL REFERENCES pat_registrations(id) ON DELETE CASCADE,
    fingerprint CHAR(64) NOT NULL,
    same_purpose BOOLEAN NOT NULL,
    reason TEXT,
    model VARCHAR(120) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (registration_a, registration_b),
    CHECK (registration_a < registration_b)
);

COMMIT;
