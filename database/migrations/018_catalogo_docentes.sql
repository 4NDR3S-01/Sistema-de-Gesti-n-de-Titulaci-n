-- ========================================================
-- MIGRACIÓN 018
-- Catálogo de docentes (nombres y título académico). Lo gestionan secretaría y
-- administración; los tribunales y el tutor solicitado del PAT se eligen de aquí,
-- así no se escriben nombres ni títulos a mano.
-- Se llena con los nombres ya usados en tribunales y registros.
-- Es idempotente.
-- ========================================================

BEGIN;

CREATE TABLE IF NOT EXISTS teachers (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    title VARCHAR(200),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Un mismo nombre una sola vez, sin importar mayúsculas ni espacios de más.
CREATE UNIQUE INDEX IF NOT EXISTS uq_teachers_name ON teachers (LOWER(REGEXP_REPLACE(TRIM(name), '\s+', ' ', 'g')));

INSERT INTO teachers (name, title)
SELECT DISTINCT ON (LOWER(REGEXP_REPLACE(TRIM(name), '\s+', ' ', 'g')))
       REGEXP_REPLACE(TRIM(name), '\s+', ' ', 'g'), title
FROM (
    SELECT requested_tutor AS name, NULLIF(TRIM(requested_tutor_title), '') AS title, 0 AS rank
    FROM pat_registrations WHERE requested_tutor IS NOT NULL
    UNION ALL SELECT tutor, NULL, 1 FROM tribunals
    UNION ALL SELECT president, NULL, 1 FROM tribunals
    UNION ALL SELECT member_one, NULL, 1 FROM tribunals
    UNION ALL SELECT member_two, NULL, 1 FROM tribunals
) used
WHERE LENGTH(TRIM(name)) >= 3
ORDER BY LOWER(REGEXP_REPLACE(TRIM(name), '\s+', ' ', 'g')), rank, title NULLS LAST
ON CONFLICT DO NOTHING;

COMMIT;
