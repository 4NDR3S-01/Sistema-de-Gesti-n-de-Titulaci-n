#!/bin/sh
# Rehace la base desechable e2e: esquema, seed, migraciones y la estudiante Ana.
set -e
cd "$1"
PGPASSWORD=postgres psql -h localhost -U postgres -d postgres -qc "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='sistema_titulacion_e2e' AND pid <> pg_backend_pid();" >/dev/null
PGPASSWORD=postgres psql -h localhost -U postgres -d postgres -qc "DROP DATABASE IF EXISTS sistema_titulacion_e2e;"
DATABASE_URL= DATABASE_URL_UNPOOLED= DB_HOST=localhost DB_USER=postgres DB_PASSWORD=postgres DB_NAME=sistema_titulacion_e2e node database/setup.mjs | tail -1
PGPASSWORD=postgres psql -h localhost -U postgres -d sistema_titulacion_e2e -qc "
INSERT INTO users (name, lastname, email, password_hash, role_id) VALUES ('Ana Lucía','Zambrano Loor','ana.zambrano@live.uleam.edu.ec','x',4);
INSERT INTO students (user_id, cedula, career_id, semester, phone, sex) SELECT id,'1311111114',1,9,'0987654321','FEMENINO' FROM users WHERE email='ana.zambrano@live.uleam.edu.ec';
UPDATE students SET parallel = 'A', academic_period = '2026-2';
INSERT INTO teachers (name, title) VALUES
  ('Ing. Paola Alcívar Vaca', 'Magíster en Agronegocios'),
  ('Ing. Valter Mero Rosado', 'Magíster en Sistemas de Información'),
  ('Ing. Aldo Mendoza González', 'Magíster en Software'),
  ('Ing. Yessenia García Montes', 'Magíster en Ingeniería de Software');"
node "$1/scripts/e2e/contrasenas.mjs" "$1" "$2"
