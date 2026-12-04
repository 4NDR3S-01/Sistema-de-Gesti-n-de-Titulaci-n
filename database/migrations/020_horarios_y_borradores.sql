-- ========================================================
-- MIGRACIÓN 020
-- Horario de clases de cada docente (para no asignar defensas que choquen) y tribunales en
-- borrador: secretaría los arma poco a poco, apartan el horario y el estudiante no los ve
-- hasta que se publican. Horarios de ejemplo marcados como demostración (is_demo) para que la
-- matriz de disponibilidad funcione desde ya; administración podrá reemplazarlos.
-- Es idempotente.
-- ========================================================

BEGIN;

ALTER TABLE teachers ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS teacher_classes (
    id SERIAL PRIMARY KEY,
    teacher_id INTEGER NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
    weekday SMALLINT NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    subject VARCHAR(150) NOT NULL,
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_class_weekday CHECK (weekday BETWEEN 1 AND 5),
    CONSTRAINT chk_class_hours CHECK (start_time >= '07:00' AND end_time <= '21:00' AND end_time > start_time)
);

CREATE INDEX IF NOT EXISTS idx_teacher_classes_teacher ON teacher_classes(teacher_id, weekday);

-- Borrador o publicado. Las convocatorias que ya existen están publicadas.
ALTER TABLE tribunals ADD COLUMN IF NOT EXISTS status VARCHAR(10) NOT NULL DEFAULT 'PUBLISHED';
ALTER TABLE tribunals ADD COLUMN IF NOT EXISTS published_at TIMESTAMP WITH TIME ZONE;
UPDATE tribunals SET published_at = created_at WHERE status = 'PUBLISHED' AND published_at IS NULL;

ALTER TABLE tribunals ALTER COLUMN defense_date DROP NOT NULL;
ALTER TABLE tribunals ALTER COLUMN defense_time DROP NOT NULL;
ALTER TABLE tribunals ALTER COLUMN place DROP NOT NULL;
ALTER TABLE tribunals ALTER COLUMN tutor DROP NOT NULL;
ALTER TABLE tribunals ALTER COLUMN president DROP NOT NULL;
ALTER TABLE tribunals ALTER COLUMN member_one DROP NOT NULL;
ALTER TABLE tribunals ALTER COLUMN member_two DROP NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tribunal_status') THEN
        ALTER TABLE tribunals ADD CONSTRAINT chk_tribunal_status CHECK (status IN ('DRAFT', 'PUBLISHED'));
    END IF;
    -- Una convocatoria publicada tiene todo: fecha, hora, lugar y los cuatro docentes.
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tribunal_published_complete') THEN
        ALTER TABLE tribunals ADD CONSTRAINT chk_tribunal_published_complete CHECK (
            status = 'DRAFT' OR (
                defense_date IS NOT NULL AND defense_time IS NOT NULL AND place IS NOT NULL AND tutor IS NOT NULL
                AND president IS NOT NULL AND member_one IS NOT NULL AND member_two IS NOT NULL
            )
        );
    END IF;
END $$;

-- Horarios de ejemplo: cuatro clases de dos horas en días distintos para cada docente sin horario.
CREATE OR REPLACE FUNCTION seed_demo_teacher_classes() RETURNS INTEGER AS $$
DECLARE
    inserted INTEGER;
BEGIN
    INSERT INTO teacher_classes (teacher_id, weekday, start_time, end_time, subject, is_demo)
    SELECT t.id,
           ((t.id + k) % 5) + 1,
           make_time(7 + ((t.id * 3 + k * 5) % 12), 0, 0),
           make_time(9 + ((t.id * 3 + k * 5) % 12), 0, 0),
           (ARRAY['Programación', 'Bases de datos', 'Metodología de la investigación', 'Estadística',
                  'Redes', 'Gestión de proyectos', 'Ética profesional', 'Cálculo'])[1 + ((t.id + k * 3) % 8)],
           TRUE
    FROM teachers t
    CROSS JOIN generate_series(0, 3) AS k
    WHERE t.is_active AND NOT EXISTS (SELECT 1 FROM teacher_classes c WHERE c.teacher_id = t.id);
    GET DIAGNOSTICS inserted = ROW_COUNT;
    RETURN inserted;
END;
$$ LANGUAGE plpgsql;

SELECT seed_demo_teacher_classes();

COMMIT;
