# Calendario de tribunales, docentes con horario e importación desde Excel — diseño

## Intención

Asignar tribunales de forma óptima y sin errores: secretaría ve en un calendario semanal
(lunes a viernes, todas las horas) las defensas y las clases de cada docente, y el sistema
impide asignar una defensa que choque con una clase u otra defensa. Además, administración
carga docentes (con su horario de clases) y estudiantes desde Excel o con ventanas (modales),
sin páginas extra ni datos escritos a mano. Interfaz moderna y clara para cada rol.

## Roles (decidido)

| Rol | Secciones |
|---|---|
| Estudiante | Inicio, Mis datos, Registro de tema PAT 2 (con su defensa) |
| Secretaría | Inicio, Aprobación de PAT 2, Tribunales de defensa (calendario) |
| Administración | Inicio, Estudiantes, Docentes, Usuarios (solo personal), Carreras, Opciones de titulación, Correo y notificaciones, Datos de demostración. También ve Aprobación y Tribunales |

- El docente **no inicia sesión**. Si tiene correo en el catálogo, recibe la convocatoria por
  correo con un archivo `.ics` para agregarla a su calendario (propuesta nuestra).
- Usuarios deja de listar estudiantes: los estudiantes se gestionan en Estudiantes.

## Reglas de la defensa (decidido)

- Dura **1 hora**. Solo de **lunes a viernes**, con inicio en punto entre **07:00 y 19:00**.
- No se guarda (servidor, web y app) si en esa hora:
  - cualquiera de los cuatro docentes (tutor/a, presidente/a, dos evaluadores) tiene **clase**
    (su horario semanal) u **otra defensa**;
  - el **lugar** ya tiene otra defensa;
  - la fecha es pasada o fin de semana.
- El mensaje dice exactamente con qué choca («Ing. Ana Loor tiene clase de Redes de 09:00 a 11:00»).

## Etapas (decidido: por rol, en este orden)

### Etapa 1 — Estudiante
- Tarjeta moderna «Mi defensa»: fecha, hora, lugar, tribunal, cuenta regresiva y botón
  «Agregar a mi calendario» (`.ics`). Aviso destacado en Inicio.

### Sincronización con Gmail u Outlook (decidido: opciones 1 y 2, solo estudiante y docentes)
1. **Archivo `.ics`**: el botón «Agregar a mi calendario» y el correo de convocatoria lo traen;
   un toque lo agrega a Google Calendar u Outlook (no se actualiza solo: los cambios llegan por correo).
2. **Suscripción**: cada estudiante (y cada docente con correo) tiene un enlace privado
   `…/api/calendario/<token>.ics` que agrega una vez en Google Calendar («Desde URL») u Outlook
   («Desde Internet») y se actualiza solo (Google tarda unas horas; Outlook 1–3 h). El enlace es
   secreto, no requiere iniciar sesión y se puede regenerar.
- Secretaría no se suscribe: solo asigna.

### Etapa 2 — Secretaría
- **Tribunales → Calendario semanal** (vista principal): rejilla lunes–viernes × 07:00–20:00,
  navegación por semanas y «Hoy»; en el celular, un día a la vez.
  - Bloques de defensa con el nombre del estudiante; al hacer clic, **ventana con los datos**
    (estudiante, tema, lugar, tribunal, observador) y «Eliminar convocatoria».
  - **Buscar un docente**: pinta sus clases (gris) y sus defensas; las horas libres quedan claras.
  - **Clic en una hora libre** abre la ventana «Asignar tribunal» con fecha y hora ya puestas.
- **Ventana «Asignar tribunal»**: estudiante, fecha, hora, lugar y los cuatro docentes con el
  buscador único; muestra en vivo la disponibilidad de cada docente y del lugar antes de guardar.
- Pestaña **Lista** con buscador (la vista actual) y contador «Por asignar».
- Aprobación de PAT 2: se mantiene; se revisa que se vea moderna y completa.

### Etapa 3 — Administración
- **Docentes**: lista con buscador; ventana para agregar/editar (nombre con grado, título,
  correo opcional); **horario semanal** por docente con una rejilla donde se agregan bloques de
  clase (día, inicio, fin, materia) en una ventana; activar/desactivar.
- **Estudiantes**: «Nuevo estudiante» en ventana (sin ir a otra página).
- **Importar desde Excel** (docentes, horarios de clase y estudiantes): se descarga una
  plantilla; al subirla se muestra una **vista previa** con las filas correctas y las que tienen
  errores (cédula inválida, correo repetido, carrera inexistente, choque de horario); se guarda
  solo al confirmar.
- **Datos de demostración**: botón «Cargar datos de demostración» (docentes con horario,
  estudiantes con datos completos, registros en distintos estados y tribunales) con datos
  realistas (nombres comunes de Ecuador, cédulas con dígito verificador válido, correos con el
  formato institucional); todo marcado como de demostración y con botón «Borrar datos de
  demostración». Se ejecuta en producción (decidido).

## Datos

- `teachers`: + `email` (opcional), + `is_demo`.
- `teacher_classes`: `teacher_id`, `weekday` (1–5), `start_time`, `end_time`, `subject`;
  fin > inicio, dentro de 07:00–21:00; sin solapes del mismo docente.
- `tribunals`: la duración es fija (1 hora, constante); los nombres guardados son los oficiales
  del catálogo (ya se valida), así los choques se comparan por docente.
- `is_demo` en `users`, `students`, `pat_registrations` para borrar la demostración.

## Enfoques (decidido: A en los dos)

- Calendario **hecho a medida** (A) frente a una librería (B): más liviano, con el estilo del
  sistema y exactamente lo necesario.
- Importación **con vista previa** (A) frente a directa (B): los errores se ven antes de guardar.
- Lectura de Excel en el navegador con `read-excel-file` y plantilla con `write-excel-file`
  (pequeñas, MIT); el servidor vuelve a validar todo antes de guardar.

## No objetivos

- El docente no tiene cuenta ni pantalla propia.
- El calendario es de la web; la app conserva su lista de tribunales (la validación de choques
  del servidor también la protege).

## Anti-objetivos

- Guardar una defensa que choque con una clase u otra defensa.
- Datos de demostración imposibles de distinguir o de borrar.
- Mezclar estudiantes en Usuarios o dar a secretaría secciones de administración.

## Lo que queda al constructor

- Colores exactos de los bloques, textos de ayuda y orden de los filtros.
- Formato de la plantilla de Excel (una hoja por tipo, con encabezados en español).
