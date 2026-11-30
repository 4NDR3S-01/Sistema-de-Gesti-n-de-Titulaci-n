-- ========================================================
-- MIGRACIÓN 012
-- Datos informativos del PAT según el modelo de la Comisión:
--  * Nivel sin la palabra «nivel» («Octavo», no «Octavo nivel»).
--  * Unidad académica en singular: «Facultad de Ciencias de la Vida y Tecnología».
-- Es idempotente.
-- ========================================================

BEGIN;

UPDATE pat_members
SET extra_data = jsonb_set(extra_data, '{level}', to_jsonb(regexp_replace(extra_data->>'level', ' nivel$', '')))
WHERE extra_data->>'level' LIKE '% nivel';

UPDATE faculties
SET name = 'Facultad de Ciencias de la Vida y Tecnología', updated_at = CURRENT_TIMESTAMP
WHERE name = 'Facultad de Ciencias de la Vida y Tecnologías'
  AND NOT EXISTS (SELECT 1 FROM faculties WHERE name = 'Facultad de Ciencias de la Vida y Tecnología');

COMMIT;
