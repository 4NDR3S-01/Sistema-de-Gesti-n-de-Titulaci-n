# Mejoras al registro PAT — diseño

## Intención

Ajustar el registro PAT-04-F-002 a lo que pidió la coordinación tras probar la V3:

1. Los datos informativos del estudiante son del estudiante, no de cada registro: se llenan en
   «Mis datos».
2. La opción de aprobación depende de la carrera (Software → Unidad de Titulación; TI → Trabajo de
   Integración Curricular) y vuelve el **Examen de carácter complexivo** como opción. Administración
   y secretaría lo configuran por carrera.
3. En pareja debe verse claro quién es el compañero y en qué va, y cada estudiante tiene **su propio
   documento** (Nota 2 del formato: «llenado y presentado de manera individual por cada estudiante»).
   No es ético que un estudiante vea la cédula, la discapacidad o la firma del otro.
4. Ver el PDF sin descargarlo, para no llenar de descargas el equipo o el teléfono.

Referencia: modelo oficial `PAT-04-F-002-Registro-de-modalidad-y-tema-o-nucleo-problemico-de-investigacion-V3.docx`.

## Objetivos

- Cada estudiante llena sus datos informativos una sola vez en «Mis datos» (web y app).
- El formulario del PAT ofrece la opción de la carrera y, si la carrera lo permite, el complexivo.
- El PDF de un registro en pareja es uno por integrante; cada uno ve solo el suyo.
- Secretaría ve el estado de los dos integrantes y abre el documento o escaneado de cada uno.
- «Ver formato» abre el PDF dentro del sistema; «Descargar» es una acción aparte.

## No objetivos

- No cambia la propuesta compartida: en pareja sigue siendo una sola propuesta que edita el autor.
- No cambia el flujo de revisión de secretaría (aprobar / devolver) ni los tribunales.
- No se agregan nuevas carreras ni facultades.

## Anti-objetivos (sería un fracaso aunque funcione)

- Que un PDF ya enviado o aprobado cambie porque el estudiante editó «Mis datos» después.
- Que un estudiante pueda ver, por la web, la app o la API, el PDF, el escaneado, la cédula, la
  discapacidad o la firma de su compañero.
- Que un estudiante tenga que volver a escribir datos que ya había llenado en su registro actual.
- Que la app 1.4.0 instalada deje de funcionar al publicar el servidor nuevo antes del APK.
- Que aparezcan herramientas de asistencia como autoras o colaboradoras en el repositorio, los commits o el APK.

## Enfoques considerados

**Entrega:** por etapas (elegido) frente a todo junto. Por etapas porque la etapa 1 es la más
urgente para la Comisión y es pequeña, y las etapas 2 y 3 migran datos y conviene probarlas por
separado. Cada etapa se prueba (unitarias + e2e) y se fusiona sola; al final se publica el APK.

**Datos informativos:** JSON en el perfil del estudiante con la misma forma que hoy (elegido),
frente a columnas separadas. El JSON reutiliza `patPersonalSchema` y `PatExtraData` sin reescribir
validaciones.

**Visor en la app:** visor PDF nativo `react-native-pdf` (elegido), frente a pdf.js dentro de una
vista web. El nativo es fluido y funciona sin internet una vez descargado; exige reconstruir el APK,
que se publica igual al final.

## Etapa 1 — Opción de aprobación por carrera y complexivo

### Datos

Migración nueva (idempotente):

- `careers.approval_option VARCHAR(100) NOT NULL DEFAULT 'Trabajo de Integración Curricular'`
  con `CHECK (approval_option IN ('Trabajo de Integración Curricular', 'Unidad de Titulación'))`.
- `careers.offers_complexivo BOOLEAN NOT NULL DEFAULT TRUE`.
- Valores iniciales: «Software» → `Unidad de Titulación`; «Tecnologías de la Información» →
  `Trabajo de Integración Curricular`. Ambas con complexivo marcado.
- `pat_registrations.chk_pat_approval_option` admite también `'Examen de carácter complexivo'`.
- `modality` y `problem` ya admiten NULL (migración 009).

### Reglas

- Opciones que ve el estudiante: la `approval_option` de su carrera y, si `offers_complexivo`, el
  complexivo. El servidor rechaza cualquier otra (422), también si la carrera cambió de opción
  después: al editar un registro con la opción antigua, debe elegir una vigente.
- **Con la opción de la carrera** se llena todo como hoy.
- **Con el complexivo** no se piden ni guardan: modalidad, título, propuesta, línea de
  investigación, articulación ni tutor (se guardan vacíos/NULL). La participación es siempre
  **individual**: no se puede elegir «En pareja» ni invitar compañero; si un registro en pareja
  cambia a complexivo, el servidor lo rechaza mientras haya compañero (hay que quitarlo antes).
- `proposalComplete` / requisitos para enviar: con complexivo basta la opción elegida.
- El título del tema es obligatorio salvo con complexivo.

### Formulario (web y app)

- «Opción de aprobación» muestra dos opciones como hoy, pero son las de la carrera (p. ej.
  «Unidad de Titulación» y «Examen de carácter complexivo»). Si la carrera no ofrece complexivo,
  se muestra la única opción ya elegida.
- Al elegir complexivo se ocultan los campos que no aplican y la elección individual/pareja, con
  un aviso: «El examen complexivo es individual y no lleva tema ni propuesta.»

### PDF

Tabla de opción de aprobación, como el modelo:

| Elección | Fila 1 | Fila 2 |
|---|---|---|
| Opción de la carrera | nombre de la opción · modalidad · tema | Examen de carácter complexivo · «No Aplica.» · vacío |
| Complexivo | nombre de la opción de la carrera · vacío · vacío | Examen de carácter complexivo, **marcada** · «No Aplica.» · vacío |

La fila elegida se distingue con un aspa en la celda «No.» (decisión del constructor si se
prefiere otro marcador discreto). Con complexivo, además: propuesta «No aplica», línea de
investigación sin marcar con la nota «No aplica», articulación «No aplica», tutor «No aplica»,
mecanismo «Individual».

### Mecanismo

En el PDF se quita la frase de instrucción «Se especifica aquí si la propuesta será desarrollada
de forma: individual o en pareja…»: queda la banda «MECANISMO DE DESARROLLO Y PRESENTACIÓN» y la
respuesta («Individual» o «Grupal con <apellidos y nombres>»). Lo mismo para la instrucción del
tutor («Se específica aquí los nombres y apellidos del Docente Tutor solicitado.») — decisión
nuestra por coherencia; la nota sobre el título del tutor se conserva.

### Configuración

- Administración: en «Carreras», cada carrera gana «Opción de aprobación» (selector) y la casilla
  «Ofrece examen complexivo».
- Secretaría: hoy no entra a «Carreras» (`/admin` es solo ADMIN). Se agrega una página para staff
  (SECRETARY y ADMIN), p. ej. `/configuracion/carreras`, que solo permite editar esos dos campos;
  crear, renombrar o desactivar sigue siendo solo de administración. (Decisión nuestra.)
- `/api/v1/catalog` devuelve las opciones del estudiante autenticado (no la lista global).

## Etapa 2 — Datos informativos en «Mis datos»

### Datos

- `students.personal_data JSONB NOT NULL DEFAULT '{}'` con los datos que llena el estudiante
  (fecha de nacimiento, nacionalidad, estado civil, provincia, cantón, parroquia, discapacidades,
  NEE).
- `students.parallel VARCHAR(10)` y `students.academic_period VARCHAR(10)`, que registra
  secretaría. El nivel se deriva de `students.semester` como hoy.
- Migración: a cada estudiante se le copia el `extra_data` de su integración más reciente
  (`pat_members`, por `created_at`), si tiene.
- `pat_members.extra_data` pasa a ser la **copia congelada**: se llena al enviar el registro
  (estado SUBMITTED) con los datos vigentes del perfil. Mientras el registro está en borrador o
  devuelto, el PDF y los requisitos usan el perfil vigente.

### Quién edita cada dato

| Solo secretaría o administración (ficha del estudiante) | El estudiante («Mis datos») |
|---|---|
| Cédula, nombres y apellidos, correo institucional | Sexo, estado civil, nacionalidad, fecha de nacimiento |
| Facultad, carrera | Provincia, cantón, parroquia |
| Nivel (sale del semestre de la ficha) | Correo personal, celular, teléfono convencional, dirección |
| Paralelo y periodo académico | Discapacidad y NEE |

- En «Mis datos» los campos de la izquierda se muestran como solo lectura, con la nota «Si hay un
  error, comunícate con secretaría académica». El servidor ignora o rechaza esos campos si los
  envía un estudiante (web, app y API), no solo el formulario.
- La ficha del estudiante de secretaría/administración (`/estudiantes/[id]/editar`) gana
  «Paralelo» y «Periodo académico» (el semestre ya existe; el nivel se deriva de él).
- `studentSelfSchema` deja de aceptar cédula, nombres y apellidos.
- Migración: paralelo y periodo académico se copian a la ficha desde el último registro del
  estudiante, si los tiene.

### Se retira el escaneo de la cédula

La app ya no ofrece «Escanear cédula» (OCR) para llenar datos: la cédula y los datos de
identificación los registra secretaría. Se quitan el componente `CedulaScanner`,
`mobile/src/lib/cedula.ts` y su dependencia de reconocimiento de texto. (Pedido del 2026-12-01.)

### Registro bloqueado hasta completar los datos

- No se puede crear un registro PAT mientras los datos del formato no estén completos. La página
  del PAT muestra, en lugar del formulario, una tarjeta:

```
┌ Registro de modalidad y tema ─────────────────┐
│  Antes de registrar tu PAT                     │
│  Completa tus datos para el formato oficial    │
│  ●●●●○○  4 de 6 secciones listas               │
│  ✓ Identificación      ✓ Contacto              │
│  ✓ Residencia          ✓ Datos académicos      │
│  ○ Discapacidad        ○ NEE                   │
│  [ Completar mis datos → ]                     │
└────────────────────────────────────────────────┘
```

- Si lo que falta lo registra secretaría (paralelo, periodo, semestre, cédula), la sección lo dice
  («Lo registra secretaría académica») y no ofrece un botón que no sirva.
- «Completar mis datos» lleva a «Mis datos» con `?volver=pat`; al guardar con todo completo
  vuelve al PAT.
- El servidor también lo exige al crear (web, app y API) con un error claro (422,
  `profile_incomplete`).
- Igual en la app: misma tarjeta en «Registro» y enlace a «Cuenta → Mis datos».

### Reglas

- «Mis datos» (web `/perfil`, app «Cuenta → Mis datos») gana la sección «Datos informativos del
  formato» con los campos del estudiante de la tabla, con la misma validación de hoy.
- Si el estudiante cambia sus datos informativos y tiene un registro en borrador o devuelto donde
  **ya firmó**, se anula solo su firma y su escaneado, con aviso previo en el formulario. Si el
  registro está enviado o aprobado, el cambio no afecta al documento (usa la copia).
- El registro PAT deja de pedir los datos: el paso «Mis datos informativos» pasa a ser un
  indicador con enlace a «Mis datos» («Completos ✓» / «Faltan datos: completar en Mis datos»).
  Deben estar completos para crear el registro (ver arriba) y se vuelven a comprobar al enviarlo.
- La copia congelada al enviar incluye también los datos de la ficha que salen en el PDF (cédula,
  nombres, carrera, nivel, paralelo, periodo), para que una corrección posterior de secretaría
  no cambie un documento ya enviado o aprobado.
- La API `/api/v1/pat/personal` se mantiene un tiempo y escribe en el perfil, para que la app
  1.4.0 siga funcionando hasta que se actualice.

## Etapa 3 — Un documento por estudiante, compañero y privacidad

### Datos

- `pat_scans`: la clave pasa de `registration_id` a `(registration_id, student_id)`. Migración:
  el escaneado actual se asigna al integrante que lo subió (por `uploaded_by` → estudiante); si no
  se puede determinar, al autor.

### Reglas

- `GET /api/pat/[id]/pdf` genera **solo la copia del integrante que lo pide**. Personal (SECRETARY,
  ADMIN) usa `?integrante=<student_id>` para la copia de cada uno; sin el parámetro, staff recibe
  la del autor. Un estudiante no puede pedir la copia de otro (403).
- `GET /api/pat/[id]/escaneado`: el estudiante ve solo el suyo; staff, el de cualquiera con
  `?integrante=`.
- Cada integrante sube su escaneado o firma en el sistema; cuenta como firmado solo para él.
  Requisito para enviar: **cada** integrante firmó o subió su escaneado.
- Cambiar la propuesta compartida sigue anulando firmas y escaneados de ambos.
- Lo que ve un estudiante del compañero: apellidos y nombres, carrera, correo institucional y
  estado. **No** ve su cédula, su firma, sus datos informativos ni su escaneado.
- La API móvil (`/api/v1/pat`) aplica las mismas reglas: no envía `cedula`, `signature` ni
  `extra_data` del compañero a un estudiante.

### Tarjeta del compañero (web y app)

```
┌ Tu compañero/a ───────────────────────────────┐
│ (AZ) Zambrano Loor Ana María                   │
│      Software · e13...@live.uleam.edu.ec       │
│  ✓ Aceptó la invitación     (28 nov)           │
│  ✓ Completó sus datos                          │
│  … Falta su firma                              │
│  Siguiente: esperar a que Ana firme.           │
│  [Cambiar compañero/a]  [Quitar]               │
└────────────────────────────────────────────────┘
```

- Invitación pendiente: muestra la fecha de envío y permite cancelarla (y volver a invitar).
- La tarjeta propia muestra tu firma o escaneado como hoy.
- En individual no aparece la tarjeta.

### Secretaría

En la revisión de un registro en pareja, una fila por integrante con su estado (firmó en el
sistema / subió escaneado / falta firma) y botones «Ver formato» y «Ver escaneado» de cada uno.

## Etapa 4 — Ver el PDF sin descargar

- Las rutas de PDF y escaneado aceptan `?descargar=1`: sin él responden
  `Content-Disposition: inline`; con él, `attachment`.
- Web: «Ver formato» abre un visor dentro de la página (diálogo a pantalla casi completa con
  `<iframe>` al PDF inline) con «Descargar» y «Cerrar». Mismo visor para escaneados y para
  secretaría.
- App: «Ver formato» abre una pantalla con `react-native-pdf` sobre el archivo guardado en la
  caché (no en Descargas); un botón «Compartir/Guardar» usa el menú del sistema como hoy.
- Al final: APK **1.5.0** (versionCode 6), `minVersion` sigue en 1.2.0 mientras el servidor
  mantenga compatibilidad; se publica en `public/downloads/` y `src/lib/app-release.ts`.

## Compatibilidad

- Cada etapa se despliega sin romper la app 1.4.0: los campos nuevos son opcionales para ella
  y las respuestas conservan los campos que usa (salvo los datos del compañero, que se ocultan;
  la 1.4.0 debe tolerar que falten).
- Migraciones idempotentes, ejecutadas por `vercel-build`. **Antes de cada despliegue** se prueban
  sobre la base e2e local; nunca se corre `db:setup` contra la base de la nube a mano.

## Verificación final

- `npm run lint`, `npm run typecheck`, `npm test`, `npx tsc --noEmit` en `mobile/`.
- `npm run e2e` contra la base desechable, ampliado con: complexivo (individual, sin tema, PDF con
  «No aplica»), opción por carrera, datos en «Mis datos» y copia congelada al enviar, un PDF y un
  escaneado por integrante, y 403 al pedir la copia del compañero.
- PDF revisado a ojo (renderizado a imagen) en: carrera UT, carrera TIC, complexivo, pareja (cada
  copia por separado).
- APK revisado: URL de producción y versión.
- Commits a nombre del autor del repositorio, sin coautores.

## Lo que queda al constructor

- Marcador visual de la fila elegida en la tabla de aprobación (aspa en «No.» u otro discreto).
- Textos exactos de avisos y botones.
- Nombre de la ruta de configuración para secretaría.
- Cómo se ve el visor en pantallas pequeñas (en móvil web puede abrir el PDF en pestaña nueva si el
  navegador no muestra PDFs incrustados).
