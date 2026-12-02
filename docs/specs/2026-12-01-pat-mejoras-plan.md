# Mejoras al registro PAT — plan de implementación

**Objetivo:** implementar `docs/specs/2026-12-01-pat-mejoras-design.md` en cuatro etapas que se
prueban y fusionan por separado.

**Arquitectura:** las reglas viven en `src/lib/services/pat-student.ts` (compartidas por la web y
la API de la app), los datos en `src/lib/data/*`, la validación en `src/lib/validation.ts`, el PDF
en `src/lib/pat-pdf.ts`. Las migraciones van en `database/migrations/NNN_*.sql`, idempotentes.

**Stack:** Next.js (app router, server actions), PostgreSQL (`pg`), zod, jsPDF, vitest; app Expo
(React Native) en `mobile/`.

**Diseño:** `docs/specs/2026-12-01-pat-mejoras-design.md`.

## Restricciones globales

- Commits a nombre del autor del repositorio, sin líneas de coautor.
- Migraciones nunca se ejecutan a mano contra la base de la nube; se prueban con
  `DATABASE_URL=postgres://postgres:postgres@localhost:5432/sistema_titulacion_e2e`.
- La app 1.4.0 debe seguir funcionando contra el servidor de cada etapa.
- Textos de interfaz en español, con el tono de los existentes.
- Opciones: `"Trabajo de Integración Curricular"`, `"Unidad de Titulación"`,
  `"Examen de carácter complexivo"` (exactas).

## Riesgos a vigilar en revisión

1. Registro existente con una opción que su carrera ya no ofrece: al editar debe pedir elegir una
   vigente, no romper la página.
2. Complexivo en pareja: el servidor lo rechaza (422 en `participationType`), también por la API.
3. Estudiante con perfil incompleto que llama a `POST /api/v1/pat` directamente: 422
   `profile_incomplete`.
4. Estudiante pidiendo `/api/pat/[id]/pdf?integrante=<otro>` o el escaneado del compañero: 403.
5. Cambio de datos del perfil con un registro ya enviado: el PDF no cambia (copia congelada).

---

## Etapa 1 — Opción por carrera y complexivo

### Tarea 1.1: Migración y opciones

**Archivos:** crear `database/migrations/013_carrera_opcion_aprobacion.sql`; modificar
`src/lib/pat-options.ts`, `src/lib/pat-options.test.ts`.

**Produce:**
- `COMPLEXIVO_OPTION = "Examen de carácter complexivo"`, `UT_OPTION = "Unidad de Titulación"`.
- `patApprovalOptions = [TIC_OPTION, UT_OPTION, COMPLEXIVO_OPTION]`;
  `careerApprovalChoices = [TIC_OPTION, UT_OPTION]`.
- `isComplexivo(option: string | null | undefined): boolean`.
- `approvalOptionsFor(career: { approval_option: string; offers_complexivo: boolean }): string[]`
  → `[career.approval_option, ...(offers ? [COMPLEXIVO_OPTION] : [])]`.

Migración: `careers.approval_option` (default TIC, CHECK de las dos), `careers.offers_complexivo`
(default TRUE), Software → UT, «Tecnologías de la Información» → TIC; `chk_pat_approval_option`
con las tres opciones.

- [ ] Test `approvalOptionsFor` con y sin complexivo; `isComplexivo`.
- [ ] Implementar; `npm test` pasa.
- [ ] Aplicar la migración en la base e2e (`DATABASE_URL=… npm run db:setup`) y comprobar columnas.

### Tarea 1.2: Validación y reglas

**Archivos:** `src/lib/validation.ts`, `src/lib/pat-rules.ts`, sus tests.

- `patProposalSchema`: `title` y `proposal` pasan a opcionales en el objeto y se exigen en
  `superRefine` salvo con complexivo (mismos mensajes de hoy). Con complexivo:
  `participationType === "GRUPAL"` → issue en `participationType`
  («El examen complexivo es individual.»); `transform` deja `modality`, `proposal`,
  `researchLine`, `requestedTutor`, `requestedTutorTitle` en `undefined`,
  `articulationDetails: {}`, `participationType: "INDIVIDUAL"`, `title: COMPLEXIVO_OPTION`.
- `proposalComplete`: con complexivo → `true`.

Tests (validation.test.ts):
- `acepta el complexivo sin tema ni propuesta` → success, `data.title === COMPLEXIVO_OPTION`,
  `data.modality === undefined`.
- `rechaza el complexivo en pareja` → error en `participationType`.
- `la opción de la carrera sigue exigiendo tema, modalidad y propuesta`.
Tests (pat-rules.test.ts): `el complexivo está completo sin propuesta`.

### Tarea 1.3: Servicio, datos y catálogo

**Archivos:** `src/lib/data/students.ts` (`StudentRow` + `career_approval_option`,
`career_offers_complexivo`), `src/lib/services/pat-student.ts`, `src/lib/data/pat.ts`
(`reviewRegistration` sin cambios: el título nunca está vacío), `src/app/api/v1/catalog/route.ts`.

- `createPat` / `editProposal`: si `approvalOption ∉ approvalOptionsFor(career)` →
  `invalid({ approvalOption: ["Elige una de las opciones de tu carrera."] })`.
- `editProposal` con complexivo y compañero activo → `failure(409, "has_teammate",
  "Para elegir el examen complexivo, primero quita a tu compañero/a.")`.
- Catálogo: `approvalOptions` = opciones del estudiante si el usuario es estudiante; si no, la
  lista completa.
- e2e: ampliar `scripts/e2e/caminos-alternativos.mjs` con complexivo individual (creado, PDF con
  «No Aplica.»), complexivo en pareja rechazado, opción ajena a la carrera rechazada.

### Tarea 1.4: PDF

**Archivos:** `src/lib/pat-pdf.ts`, `src/lib/pat-pdf.test.ts`.

- Tabla de aprobación: fila 1 = `this.data.careerOption` (nuevo campo de `PatDocumentData`, de la
  carrera del autor), fila 2 = complexivo; la fila elegida lleva un aspa en «No.». Con complexivo,
  fila 1 sin modalidad ni tema.
- Con complexivo: propuesta «No aplica», línea de investigación sin marcar + nota «No aplica»,
  articulación «No aplica», tutor «No aplica», mecanismo «Individual».
- Quitar las frases «Se especifica aquí si la propuesta…» y «Se específica aquí los nombres y
  apellidos del Docente Tutor solicitado.».

Tests: `con complexivo imprime No aplica y no imprime el título`; `no imprime la instrucción del
mecanismo`; `la fila 1 usa la opción de la carrera`.

### Tarea 1.5: Formularios (web y app) y configuración

**Archivos:** `src/components/pat-form.tsx`, `src/app/(app)/registro-pat-2/page.tsx`,
`mobile/src/components/pat-forms.tsx`, `mobile/src/lib/types.ts`, página de carreras de admin
(`src/app/(app)/admin/carreras/*`), nueva página staff `src/app/(app)/configuracion/carreras/*`,
`src/lib/data/catalogs.ts` (`updateCareerApproval(id, option, offersComplexivo)`), navegación.

- El formulario recibe `approvalOptions: string[]`; al elegir complexivo oculta modalidad, tema,
  propuesta, línea, articulación, tutor y mecanismo y muestra el aviso «El examen complexivo es
  individual y no lleva tema ni propuesta.».
- Carreras: selector «Opción de aprobación» y casilla «Ofrece examen complexivo».
- e2e `paginas.mjs`: la nueva página carga para secretaría.
- Commit y fusión de la etapa 1 tras `lint`, `typecheck`, `test`, `e2e`.

## Etapa 2 — Datos en «Mis datos»

### Tarea 2.1: Migración y datos

`database/migrations/014_datos_informativos_perfil.sql`: `students.personal_data JSONB`,
`students.parallel VARCHAR(10)`, `students.academic_period VARCHAR(10)`; copia desde el último
`pat_members.extra_data` de cada estudiante (sin `level`, `parallel`, `academicPeriod` en el
JSON; esos dos a sus columnas).

`src/lib/data/students.ts`: `StudentRow` + `personal_data`, `parallel`, `academic_period`;
`updateStudentPersonalData(userId, data)`; `updateStudentSelf` sin cédula ni nombres;
`updateStudentByStaff` con paralelo y periodo.

### Tarea 2.2: Perfil completo y bloqueo

`src/lib/pat-rules.ts`: `profileSections(student): { key; label; done; ownedBy: "student" |
"secretaria" }[]` con las seis secciones del diseño y `profileComplete(student): boolean`.

- `createPat` → `failure(422, "profile_incomplete", "Completa tus datos en «Mis datos» antes de
  registrar tu PAT.")` si no está completo; deja de leer datos personales del input.
- Los requisitos y el PDF de un registro no enviado usan el perfil vigente
  (`memberSelect` une `students.personal_data`, `parallel`, `academic_period`); al enviar,
  `submitRegistration` guarda la copia en `pat_members.extra_data` (incluye cédula, nombres,
  carrera, facultad, nivel, paralelo, periodo).
- `/api/v1/pat/personal` y `editPersonal` escriben en el perfil (compatibilidad 1.4.0).
- Cambiar datos del perfil con un registro editable donde el estudiante firmó anula solo su firma
  y su escaneado.

Tests: `profileComplete` con secciones faltantes; e2e: crear PAT con perfil incompleto → 422; PDF
enviado no cambia tras editar el perfil.

### Tarea 2.3: Pantallas

Web: `/perfil` con secciones (identificación de solo lectura, contacto, datos del formato),
`?volver=pat`; `/registro-pat-2` muestra la tarjeta de avance si el perfil no está completo; el
paso 3 pasa a indicador con enlace. Ficha de estudiante de staff con paralelo y periodo.
App: `cuenta/perfil.tsx` con las mismas secciones; `registro.tsx` con la tarjeta; `pat/datos.tsx`
redirige a «Mis datos».

## Etapa 3 — Documento por estudiante y privacidad

### Tarea 3.1: Escaneados por integrante

Migración `015_escaneado_por_integrante.sql`: `pat_scans.student_id` (de `uploaded_by` → estudiante,
o el autor), nueva clave `(registration_id, student_id)`. `saveScan`, `deleteScan`, `getScanFile`
reciben `studentId`. Requisito de firmas: cada integrante firmó o tiene escaneado.

### Tarea 3.2: PDF y escaneado por integrante

`patDocumentData(detail, { withSignatures, studentId })` filtra al integrante. Rutas
`/api/pat/[id]/pdf` y `/escaneado`: estudiante → solo el suyo; staff → `?integrante=`.
`?descargar=1` → `attachment`, si no `inline` (adelanta la etapa 4).

Tests e2e: el compañero recibe 403 al pedir la copia del otro; cada PDF tiene un solo integrante.

### Tarea 3.3: Privacidad en la API y tarjeta del compañero

`GET /api/v1/pat` y la página omiten `cedula`, `signature`, `extra_data`, `personal_data` del
compañero. Web y app: tarjeta «Tu compañero/a» con pasos y «Siguiente:». Secretaría: fila por
integrante con «Ver formato» / «Ver escaneado».

## Etapa 4 — Visor y APK

### Tarea 4.1: Visor web

Componente cliente `src/components/pdf-viewer.tsx` (`<dialog>` con `<iframe>` al PDF inline,
«Descargar» y «Cerrar»); se usa en el registro del estudiante y en la revisión de secretaría.

### Tarea 4.2: Visor en la app y APK 1.5.0

`npx expo install react-native-pdf react-native-blob-util`; pantalla `mobile/src/app/documento.tsx`
que muestra el archivo de la caché con «Compartir». Versión 1.5.0 / versionCode 6; compilar con
`EXPO_PUBLIC_API_URL=https://gestion-titulacion.vercel.app`; publicar en `public/downloads/` y
`src/lib/app-release.ts`; verificar URL y versión.

## Verificación final

`npm run lint`, `npm run typecheck`, `npm test`, `cd mobile && npx tsc --noEmit`, `npm run e2e`,
PDFs renderizados a imagen (carrera UT, TIC, complexivo, pareja por separado). Fusión a `main`,
push, esperar despliegue y comprobar `/api/v1/app/latest`.
