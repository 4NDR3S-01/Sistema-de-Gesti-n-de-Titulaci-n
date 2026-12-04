# Tribunales y disponibilidad docente (Secretaría) — diseño

Aprobado en el chat el 3 de diciembre de 2026. Reemplaza la «Etapa 2» de
`2026-12-03-calendario-tribunales-design.md` en lo que se contradiga.

## Intención

Que secretaría asigne tribunales rápido y sin errores: el sistema encuentra la hora en que los
cuatro docentes y el lugar están libres, en vez de buscarla a mano. Nada se escribe a mano
(fecha y hora se eligen en una matriz) y nada choca (clases, otras defensas, lugar).

## Páginas (dentro de «Tribunales de defensa»)

1. **Por asignar** — tarjetas de los temas aprobados sin tribunal, con «Asignar».
2. **Calendario** (programadas) — semana o mes, lunes a viernes, 07:00–20:00. Cada defensa es un
   bloque; al tocarlo, ventana con estudiante, tema, lugar, tribunal y «Reprogramar» / «Anular».
   En el celular, un día a la vez. Los borradores se ven con borde punteado.
3. **Disponibilidad docente** — buscar un docente y ver su semana: clases (gris), defensas (azul),
   borradores (punteado), horas libres. Cantidad de tribunales del periodo (carga). Tocar una hora
   libre permite proponerlo como integrante del tribunal de un tema (va al borrador de ese tema).
   Secretaría no agrega ni edita docentes (lo hace administración).

## Asignar (una sola ventana)

1. Tema (el tutor se completa con el solicitado por el estudiante; se puede cambiar).
2. Presidente/a y dos evaluadores con el buscador de docentes; lugar.
3. **Matriz de la semana**: verde = los cuatro y el lugar libres; amarillo = alguien ocupado (dice
   quién y por qué). Tocar una celda verde fija fecha y hora. Botón «Buscar el primer horario libre».
4. El servidor vuelve a validar al guardar; el mensaje dice exactamente con qué choca.

## Borrador y publicación

- Una asignación nace como **borrador**: aparta el horario (cuenta como ocupado para otros) pero
  el estudiante no lo ve ni recibe avisos.
- Se completa poco a poco (también desde «Disponibilidad docente»).
- «Publicar convocatoria» exige los cuatro docentes, fecha, hora y lugar; recién entonces se avisa
  al estudiante (correo con .ics, notificación) y aparece en «Mi defensa».
- **Reprogramar** una publicada usa la misma matriz; el estudiante ve «Reprogramada» (evento nuevo
  `TRIBUNAL_RESCHEDULED`, ya no se deduce de eliminar y volver a asignar) y su calendario se
  actualiza. **Anular** la elimina y avisa.

## Reglas (sin cambios)

Defensa de 1 hora, lunes a viernes, inicio en punto 07:00–19:00, no en el pasado; ningún docente
con clase u otra defensa (publicada o borrador) y el lugar libre.

## Horarios de clase (opción A)

- Tabla `teacher_classes` (docente, día 1–5, inicio, fin, materia, `is_demo`) en esta etapa.
- Horarios de ejemplo realistas marcados como demostración para que la matriz funcione ya.
- El editor de horarios y la importación desde Excel quedan para la etapa de Administración.

## App

La app de secretaría conserva sus listas (Por asignar y Programadas) con publicar, reprogramar y
anular; la validación del servidor la protege igual. El calendario grande y la matriz son de la web.

## Lo que queda al constructor

Colores exactos de la matriz, textos de ayuda, orden de los filtros.
