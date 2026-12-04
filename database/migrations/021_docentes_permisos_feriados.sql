-- ========================================================
-- MIGRACIÓN 021
-- Casos reales al armar tribunales:
--  * correo opcional del docente (recibe la convocatoria con el archivo de calendario);
--  * permisos del docente (vacaciones, licencia, comisión): esos días cuenta como ocupado;
--  * días sin actividad (feriados de Ecuador y los que agregue administración): no hay defensas.
-- Es idempotente.
-- ========================================================

BEGIN;

ALTER TABLE teachers ADD COLUMN IF NOT EXISTS email VARCHAR(150);

CREATE TABLE IF NOT EXISTS teacher_absences (
    id SERIAL PRIMARY KEY,
    teacher_id INTEGER NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reason VARCHAR(120) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_absence_range CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_teacher_absences_dates ON teacher_absences(end_date, start_date);

CREATE TABLE IF NOT EXISTS closed_days (
    day DATE PRIMARY KEY,
    label VARCHAR(120) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Feriados nacionales de Ecuador y la fundación de Manta (2026–2027), con los traslados oficiales
-- conocidos. Administración puede quitar o agregar días.
INSERT INTO closed_days (day, label) VALUES
    ('2026-01-01', 'Año Nuevo'), ('2026-01-02', 'Año Nuevo (traslado)'),
    ('2026-02-16', 'Carnaval'), ('2026-02-17', 'Carnaval'),
    ('2026-04-03', 'Viernes Santo'), ('2026-05-01', 'Día del Trabajo'),
    ('2026-05-25', 'Batalla de Pichincha (traslado)'), ('2026-08-10', 'Primer Grito de Independencia'),
    ('2026-10-09', 'Independencia de Guayaquil'), ('2026-11-02', 'Día de los Difuntos'),
    ('2026-11-03', 'Independencia de Cuenca'), ('2026-11-04', 'Fundación de Manta'),
    ('2026-12-25', 'Navidad'),
    ('2027-01-01', 'Año Nuevo'), ('2027-02-08', 'Carnaval'), ('2027-02-09', 'Carnaval'),
    ('2027-03-26', 'Viernes Santo'), ('2027-04-30', 'Día del Trabajo (traslado)'),
    ('2027-05-24', 'Batalla de Pichincha'), ('2027-08-09', 'Primer Grito de Independencia (traslado)'),
    ('2027-10-08', 'Independencia de Guayaquil (traslado)'), ('2027-11-01', 'Día de los Difuntos (traslado)'),
    ('2027-11-02', 'Día de los Difuntos'), ('2027-11-03', 'Independencia de Cuenca'),
    ('2027-11-04', 'Fundación de Manta'), ('2027-12-24', 'Navidad (traslado)')
ON CONFLICT (day) DO NOTHING;

COMMIT;
