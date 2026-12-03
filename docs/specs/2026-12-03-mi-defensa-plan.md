# «Mi defensa» y firma como tinta sobre papel — plan

**Objetivo:** el estudiante tiene una sección propia «Mi defensa» (web y app) moderna y completa,
y su firma siempre se ve como tinta sobre una línea, sin recuadros.

**Diseño:** `docs/specs/2026-12-03-calendario-tribunales-design.md` (etapa 1) + lo aprobado en el chat:
cuenta regresiva en vivo, tribunal con título académico y rol, «Cómo llegar», calendario (archivo,
suscripción, Google, Outlook), datos del trabajo, recorrido del trámite y aviso «Tu defensa cambió».

## Restricciones

- Hora de Ecuador (UTC−5); la defensa dura 1 hora (`DEFENSE_MINUTES`).
- Sin migraciones: el cambio de defensa se deduce de los eventos `TRIBUNAL_ASSIGNED` (detalle
  `AAAA-MM-DD HH:MM, lugar`) que siguen a un `TRIBUNAL_REMOVED`.
- Nada nuevo de pago; textos en español; sin menciones a herramientas de IA.

## Tareas

1. **Firma (web y app):** vista previa al firmar, firma guardada («Ya firmaste») y vista previa de la
   app como hoja blanca con la firma sobre una línea y el nombre debajo; sin cuadritos ni recuadros.
2. **Lógica pura (`src/lib/defense.ts`, con pruebas):**
   - `calendarLinks(defense: DefenseLike): { google: string; outlook: string }` — Google
     `calendar/render?action=TEMPLATE` y Outlook `outlook.office.com/calendar/0/deeplink/compose`,
     con inicio y fin en UTC (1 hora).
   - `mapsLink(place: string): string` — búsqueda de Google Maps con «, ULEAM, Manta».
   - `defenseChange(events: { type: string; detail: string | null; created_at: string }[]):
     { before: { date: string; time: string; place: string }; changedAt: string } | null`.
3. **Servicio `getStudentDefense(user)`** (`src/lib/services/defense.ts`): estado (sin registro,
   en trámite, esperando tribunal, programada, realizada), tribunal con títulos del catálogo,
   compañero/a, tema/modalidad/opción, eventos, cambio, enlaces de calendario y de suscripción.
   Ruta móvil `GET /api/v1/defense`.
4. **Página web `/mi-defensa`** (menú del estudiante) + cuenta regresiva en vivo (componente cliente).
5. **App:** pestaña «Defensa» con lo mismo; APK 1.10.0.
6. **e2e:** `/api/v1/defense` antes y después de asignar; el cambio aparece al reasignar; la página
   responde para el estudiante y no para el personal.
