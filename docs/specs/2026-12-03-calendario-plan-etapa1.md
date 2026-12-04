# Calendario de tribunales — plan, etapa 1 (estudiante)

**Diseño:** `docs/specs/2026-12-03-calendario-tribunales-design.md`

## Tareas

1. **Archivo de calendario (`src/lib/ics.ts`, con pruebas)**: `buildCalendar(events)` y
   `defenseEvent(tribunal)` según RFC 5545: hora de Ecuador (UTC−5, sin horario de verano)
   convertida a UTC, 1 hora de duración, `UID` estable por tribunal, texto escapado y líneas
   plegadas a 75 octetos.
2. **Enlace privado** (migración 019): `users.calendar_token` y `teachers.calendar_token`
   (UUID aleatorio). Ruta pública `GET /api/calendario/[token]` → `.ics` con las defensas de esa
   persona; token inválido → 404.
3. **Descarga** `GET /api/pat/[id]/defensa.ics` (integrante o personal) con su defensa.
4. **Tarjeta «Mi defensa»** (web): fecha, hora (inicio–fin), lugar, tribunal, cuenta regresiva,
   «Agregar a mi calendario» y «Suscribirme» (ventana con el enlace, copiar y pasos para Google y
   Outlook). Aviso en Inicio.
5. **Correo de convocatoria**: adjunta el `.ics` y el enlace de suscripción.
6. **Pruebas e2e**: el `.ics` tiene la defensa; token ajeno o inválido no expone nada.
