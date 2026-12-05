-- Sincronizar la web y la app sin recargar: un contador que sube con cada cambio de datos.
-- Las pantallas abiertas consultan solo este número (una fila) y recargan cuando cambia.
BEGIN;

-- Secuencia y no una fila: nextval no bloquea, así dos cambios a la vez nunca se esperan.
CREATE SEQUENCE IF NOT EXISTS sync_version;

CREATE OR REPLACE FUNCTION bump_sync_version() RETURNS trigger AS $$
BEGIN
    PERFORM nextval('sync_version');
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Una vez por sentencia (no por fila): importar 300 estudiantes sube el contador una sola vez.
-- No se vigilan las tablas internas (intentos de inicio de sesión, enlaces de recuperación, dispositivos).
DO $$
DECLARE
    watched TEXT;
BEGIN
    FOREACH watched IN ARRAY ARRAY[
        'users', 'students', 'teachers', 'teacher_classes', 'teacher_absences', 'closed_days',
        'faculties', 'careers', 'academic_periods', 'advisors',
        'pat_registrations', 'pat_members', 'pat_events', 'pat_scans', 'tribunals',
        'documents', 'procedures', 'procedure_stages', 'projects_theses',
        'graduation_enrollments', 'academic_record_reviews'
    ] LOOP
        IF to_regclass('public.' || watched) IS NOT NULL THEN
            EXECUTE format('DROP TRIGGER IF EXISTS sync_version ON %I', watched);
            EXECUTE format(
                'CREATE TRIGGER sync_version AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON %I '
                'FOR EACH STATEMENT EXECUTE FUNCTION bump_sync_version()',
                watched
            );
        END IF;
    END LOOP;
END;
$$;

COMMIT;
