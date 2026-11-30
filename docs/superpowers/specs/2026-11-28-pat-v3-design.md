# PAT-04-F-002 V3 — diseño

## Intención

La Comisión Académica publicó la versión 3 del formato PAT-04-F-002. El sistema
(web, móvil, base de datos y PDF) debe pedir exactamente lo que el formato pide:
texto libre donde el formato deja una celda en blanco y opciones donde el formato
ofrece una lista. Debe ser rápido de llenar, sin pedir datos que ya tenemos.

## Alcance

Incluido: formulario PAT (web y móvil), validación, migración de datos, PDF V3,
vista de revisión de secretaría.

Fuera de alcance (entregas siguientes): memorándum de convocatoria en PDF,
reuniones/actas, catálogo de docentes. El tutor sigue siendo texto libre.

## Campo por campo

| Apartado V3 | Entrada |
|---|---|
| Unidad académica, carrera, nombres, cédula, correos, teléfonos | Del perfil (sin cambios) |
| Periodo, nivel, paralelo, sexo, estado civil, provincia | Opción (sin cambios) |
| Fecha nacimiento, nacionalidad, cantón, parroquia | Texto; edad calculada |
| ¿Posee discapacidad? | Sí/No; si Sí, uno o varios tipos, cada uno con su % (1–100) |
| ¿Posee NEE no asociadas a la discapacidad? | Sí/No; si Sí, «¿Cuál/es?» texto (máx. 200) |
| Opción de aprobación | `Trabajo de Integración Curricular` · `Unidad de Titulación` |
| Modalidad | Opción; solo con TIC. Si no, «No aplica» |
| Título del tema | Texto, máximo 12 palabras (contador) |
| Propuesta del trabajo | Un texto de 800–1.200 palabras con guía de contenidos; solo con TIC. Si no, «No aplica» |
| Línea de investigación ULEAM | Opción única entre las 10 líneas; solo con TIC |
| Articulación (investigación, vinculación, docencia) | Tres textos opcionales (máx. 200 c/u); solo con TIC |
| Mecanismo | Individual / en pareja (sin cambios) |
| Tutor solicitado | Nombre (texto) + título del docente (texto), opcionales |
| Firma | Sin cambios |

Se retira «certificado de votación» y «curso», que el V3 no trae.

## Datos

Migración 009 (idempotente):

- `approval_option`: los valores `Examen de carácter complexivo`, `Trabajo de
  titulación` y `NA` pasan a `Unidad de Titulación`; nueva restricción con las dos
  opciones.
- Nuevas columnas en `pat_registrations`: `research_line VARCHAR(150)`,
  `requested_tutor_title VARCHAR(200)`, `articulation_details JSONB` (`{investigacion,
  vinculacion, docencia}`). `problem` se conserva como columna y pasa a guardar la
  propuesta; `modality` y `problem` se vuelven NULL-ables (no aplican a Unidad de
  Titulación).
- `articulations TEXT[]` se conserva para trazabilidad; las casillas antiguas se
  convierten en `articulation_details` con el texto «Sí» para que el estudiante lo
  complete.
- `extra_data`: `disabilities: [{type, degree}]` reemplaza `disabilityType` /
  `disabilityDegree` (se migra); nuevos `hasNee`, `neeDetail`.
- Registros en borrador o devueltos con campos V3 faltantes no se pueden enviar
  hasta completarlos. Los aprobados no se tocan.

## PDF

Se redibuja siguiendo el V3: datos informativos con la grilla de discapacidad de
7 tipos, NEE, tabla opción/modalidad/título, propuesta, líneas de investigación
con la elegida marcada, articulaciones, mecanismo, tutor y título, firma y notas
1 y 2.

## Decisiones del implementador

- Contador de palabras: separa por espacios en blanco.
- Al cambiar de TIC a Unidad de Titulación se ocultan los campos que no aplican y
  se guardan vacíos.

## Cambio posterior (2026-11-28)

La Comisión aclaró que **la Unidad de Titulación se llena igual que el Trabajo de Integración
Curricular**: modalidad, propuesta de 800–1.200 palabras, línea de investigación y articulaciones son
obligatorios (articulaciones opcionales) para ambas opciones. Ya no hay «No aplica».

## Cambio posterior (2026-11-29)

La Comisión entregó el modelo definitivo `PAT-04-F-002 ... V3-2.pdf`, que se implementa tal cual:

- El estudiante elige **Trabajo de Integración Curricular** o **Unidad de Titulación** (ambas se llenan
  igual). En el PDF la fila 1 muestra la opción elegida con su modalidad y su tema; la fila 2 es fija:
  «Examen de carácter complexivo» con «No Aplica.».
- Solo tres modalidades: Artículo científico, Sistematización de experiencias y Desarrollo o
  Implementación de proceso, producto, servicio, patente, software (migración 010).
- PDF: cabecera «VERSIÓN: 3»; el mecanismo nombra al otro estudiante cuando es en pareja; el tutor
  lleva la nota sobre la relación de su título con el tema.
- Unidad académica: Facultad de Ciencias de la Vida y Tecnologías; carreras: Software y Tecnologías de
  la Información (migración 011; las demás quedan inactivas).
- «Apellidos y nombres del estudiante» se imprime con los apellidos primero; los formularios piden
  primero los apellidos.
- Línea de investigación y articulación son opcionales.
- Mecanismo en el PDF: «Individual» o «Grupal con <nombre del compañero/a>».
