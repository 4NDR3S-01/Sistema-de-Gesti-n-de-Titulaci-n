#!/bin/sh
# Pruebas de punta a punta contra una base DESECHABLE (sistema_titulacion_e2e) en el
# PostgreSQL local. Nunca apunta a producción.
#
# Antes, en otra terminal:
#   DATABASE_URL=postgres://postgres:postgres@localhost:5432/sistema_titulacion_e2e MAIL_OUTBOX_FILE=$PWD/.e2e-correos.jsonl PUSH_OUTBOX_FILE=$PWD/.e2e-push.jsonl npm run dev
# Luego:  npm run e2e
set -e
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PASS="${E2E_PASSWORD:-E2e-Prueba-2026}"
E="$ROOT/scripts/e2e"
sh "$E/reiniciar-base.sh" "$ROOT" "$PASS" >/dev/null
# Bandeja de correos del servidor de pruebas (MAIL_OUTBOX_FILE); se vacía en cada corrida.
OUTBOX="${E2E_OUTBOX:-$ROOT/.e2e-correos.jsonl}"
: > "$OUTBOX"
PUSH_OUTBOX="${E2E_PUSH_OUTBOX:-$ROOT/.e2e-push.jsonl}"
: > "$PUSH_OUTBOX"
# El servidor debe estar usando la base e2e: Ana solo existe ahí con esta contraseña.
# Si responde otra cosa (p. ej. un npm run dev normal, conectado a producción), se aborta.
CODE=$(curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"identifier\":\"1311111114\",\"password\":\"$PASS\",\"audience\":\"student\"}")
if [ "$CODE" != "200" ]; then
  echo "El servidor en localhost:3000 no está usando la base sistema_titulacion_e2e (login de prueba: $CODE). Abortado." >&2
  exit 1
fi
node "$E/flujo-completo.mjs" "$ROOT" "$PASS"
node "$E/paginas.mjs" "$PASS" 1
node "$E/permisos.mjs" "$PASS"
sh "$E/reiniciar-base.sh" "$ROOT" "$PASS" >/dev/null
node "$E/caminos-alternativos.mjs" "$ROOT" "$PASS"
node "$E/recuperar.mjs" "$OUTBOX"
node "$E/correos.mjs" "$OUTBOX" "$PUSH_OUTBOX"
