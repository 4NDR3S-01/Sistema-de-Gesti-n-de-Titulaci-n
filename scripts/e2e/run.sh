#!/bin/sh
# Pruebas de punta a punta contra una base DESECHABLE (sistema_titulacion_e2e) en el
# PostgreSQL local. Nunca apunta a producción.
#
# Antes, en otra terminal:
#   DATABASE_URL=postgres://postgres:postgres@localhost:5432/sistema_titulacion_e2e npm run dev
# Luego:  npm run e2e
set -e
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PASS="${E2E_PASSWORD:-E2e-Prueba-2026}"
E="$ROOT/scripts/e2e"
sh "$E/reiniciar-base.sh" "$ROOT" "$PASS" >/dev/null
node "$E/flujo-completo.mjs" "$ROOT" "$PASS"
node "$E/paginas.mjs" "$PASS" 1
node "$E/permisos.mjs" "$PASS"
sh "$E/reiniciar-base.sh" "$ROOT" "$PASS" >/dev/null
node "$E/caminos-alternativos.mjs" "$ROOT" "$PASS"
