-- ========================================================
-- MIGRACIÓN 011
-- Unidad académica y carreras del sistema:
--   Facultad de Ciencias de la Vida y Tecnologías
--     · Software
--     · Tecnologías de la Información
-- La facultad y la carrera anteriores se renombran (conservan sus estudiantes);
-- cualquier otra facultad o carrera se desactiva, sin borrarse.
-- Es idempotente.
-- ========================================================

BEGIN;

-- 1. Facultad: renombra la de Ingeniería o la crea.
UPDATE faculties
SET name = 'Facultad de Ciencias de la Vida y Tecnologías', updated_at = CURRENT_TIMESTAMP
WHERE name = 'Facultad de Ingeniería'
  AND NOT EXISTS (SELECT 1 FROM faculties WHERE name = 'Facultad de Ciencias de la Vida y Tecnologías');

INSERT INTO faculties (name)
VALUES ('Facultad de Ciencias de la Vida y Tecnologías')
ON CONFLICT (name) DO NOTHING;

-- 2. Carreras: «Ingeniería de Software» pasa a «Software»; se agrega «Tecnologías de la Información».
UPDATE careers c
SET name = 'Software', faculty_id = f.id, updated_at = CURRENT_TIMESTAMP
FROM faculties f
WHERE f.name = 'Facultad de Ciencias de la Vida y Tecnologías'
  AND c.name = 'Ingeniería de Software'
  AND NOT EXISTS (SELECT 1 FROM careers x WHERE x.faculty_id = f.id AND x.name = 'Software');

INSERT INTO careers (faculty_id, name)
SELECT f.id, v.name
FROM faculties f
CROSS JOIN (VALUES ('Software'), ('Tecnologías de la Información')) AS v(name)
WHERE f.name = 'Facultad de Ciencias de la Vida y Tecnologías'
ON CONFLICT (faculty_id, name) DO NOTHING;

-- 3. Solo quedan activas esa facultad y esas dos carreras.
UPDATE faculties
SET is_active = (name = 'Facultad de Ciencias de la Vida y Tecnologías'), updated_at = CURRENT_TIMESTAMP;

UPDATE careers c
SET is_active = (f.name = 'Facultad de Ciencias de la Vida y Tecnologías'
                 AND c.name IN ('Software', 'Tecnologías de la Información')),
    updated_at = CURRENT_TIMESTAMP
FROM faculties f
WHERE f.id = c.faculty_id;

COMMIT;
