"use client";

import { useState } from "react";
import { Plus, Save, Trash2, TriangleAlert } from "lucide-react";
import { deleteClassAction, saveClassAction } from "@/app/(app)/docentes/actions";
import { ConfirmButton, Field, FormMessage, SubmitButton } from "@/components/form-controls";
import { Modal } from "@/components/modal";
import { longDay } from "@/components/tribunals/dates";
import {
  CLASS_FIRST,
  CLASS_LAST,
  classIssues,
  fromMinutes,
  HALF_HOURS,
  overlapMessage,
  overlappingClass,
  toMinutes,
  WEEKDAYS,
  type ClassBlock,
} from "@/lib/class-rules";
import { useModalAction } from "@/components/use-modal-action";
import { weekday as weekdayOf } from "@/lib/schedule-rules";

export type ScheduleClass = Required<Pick<ClassBlock, "id">> & ClassBlock & { isDemo: boolean };
/** Defensas próximas del docente: una clase nueva no debería caer encima. */
export type UpcomingDefense = { date: string; time: string; student: string };

const ROWS = HALF_HOURS.slice(0, -1); // cada fila es media hora: 07:00 … 20:30
const rowOf = (time: string) => (toMinutes(time) - toMinutes(CLASS_FIRST)) / 30;

/** Rejilla semanal (lunes a viernes, 07:00–21:00) donde se agregan, cambian y quitan clases. */
export function ScheduleEditor({
  teacherId,
  classes,
  defenses,
}: {
  teacherId: number;
  classes: ScheduleClass[];
  defenses: UpcomingDefense[];
}) {
  const [editing, setEditing] = useState<ClassBlock | null>(null);
  const subjects = [...new Set(classes.map((item) => item.subject))];

  const startAt = (weekday: number, start: string) => {
    const end = fromMinutes(Math.min(toMinutes(start) + 120, toMinutes(CLASS_LAST)));
    setEditing({ weekday, start, end, subject: "" });
  };

  return (
    <>
      <div className="schedule-grid" role="grid" aria-label="Horario semanal de clases">
        <div className="schedule-corner" />
        {WEEKDAYS.map((day) => (
          <div key={day} className="schedule-day" role="columnheader">
            {day}
          </div>
        ))}
        {ROWS.map((time, row) => [
          <div key={`h-${time}`} className="schedule-hour" style={{ gridRow: row + 2 }}>
            {time.endsWith(":00") ? time : ""}
          </div>,
          ...WEEKDAYS.map((day, index) => (
            <button
              key={`${day}-${time}`}
              type="button"
              className={`schedule-cell${time.endsWith(":00") ? " is-hour" : ""}`}
              style={{ gridColumn: index + 2, gridRow: row + 2 }}
              onClick={() => startAt(index + 1, time)}
              aria-label={`Agregar clase el ${day.toLowerCase()} a las ${time}`}
            />
          )),
        ])}
        {classes.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`schedule-block${item.isDemo ? " is-demo" : ""}`}
            style={{ gridColumn: item.weekday + 1, gridRow: `${rowOf(item.start) + 2} / ${rowOf(item.end) + 2}` }}
            onClick={() => setEditing(item)}
            title={`${item.subject}, ${item.start} a ${item.end}${item.isDemo ? " (ejemplo)" : ""}`}
          >
            <strong>{item.subject}</strong>
            <small>
              {item.start}–{item.end}
              {item.isDemo ? " · ejemplo" : ""}
            </small>
          </button>
        ))}
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        eyebrow="Horario de clases"
        title={editing?.id ? "Cambiar clase" : "Agregar clase"}
      >
        {editing ? (
          <ClassForm
            key={editing.id ?? `${editing.weekday}-${editing.start}`}
            teacherId={teacherId}
            initial={editing}
            classes={classes}
            defenses={defenses}
            subjects={subjects}
            onDone={() => setEditing(null)}
          />
        ) : null}
      </Modal>
    </>
  );
}

function ClassForm({
  teacherId,
  initial,
  classes,
  defenses,
  subjects,
  onDone,
}: {
  onDone: () => void;
  teacherId: number;
  initial: ClassBlock;
  classes: ScheduleClass[];
  defenses: UpcomingDefense[];
  subjects: string[];
}) {
  const [state, formAction] = useModalAction(saveClassAction.bind(null, teacherId), onDone);
  const [block, setBlock] = useState<ClassBlock>({
    ...initial,
    weekday: Number(state.values?.weekday ?? initial.weekday),
    start: state.values?.start ?? initial.start,
    end: state.values?.end ?? initial.end,
    subject: state.values?.subject ?? initial.subject,
  });
  const set = (change: Partial<ClassBlock>) => setBlock((current) => ({ ...current, ...change }));

  // Se revisa mientras se elige: cruces con otra clase y defensas próximas a esa hora.
  const issues = classIssues({ ...block, subject: block.subject || "xxx" });
  const overlap = Object.keys(issues).length ? null : overlappingClass(classes, block);
  const hits = defenses.filter(
    (defense) =>
      weekdayOf(defense.date) === block.weekday &&
      toMinutes(defense.time) < toMinutes(block.end) &&
      toMinutes(defense.time) + 60 > toMinutes(block.start),
  );
  const errors = state.errors ?? {};
  const unchanged =
    Boolean(initial.id) &&
    block.weekday === initial.weekday &&
    block.start === initial.start &&
    block.end === initial.end &&
    block.subject.trim() === initial.subject;

  return (
    <div className="modal-form">
      <form className="modal-form" action={formAction} noValidate>
        <FormMessage state={state} />
        {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
        <Field label="Materia" name="subject" error={errors.subject} required>
          <input
            id="subject"
            name="subject"
            list="subject-options"
            value={block.subject}
            onChange={(event) => set({ subject: event.target.value })}
            maxLength={120}
            placeholder="Ej. Bases de Datos"
            autoFocus
            required
          />
          <datalist id="subject-options">
            {subjects.map((subject) => (
              <option key={subject} value={subject} />
            ))}
          </datalist>
        </Field>
        <div className="modal-grid-3">
          <Field label="Día" name="weekday" error={errors.weekday ?? (issues.weekday ? [issues.weekday] : undefined)} required>
            <select id="weekday" name="weekday" value={block.weekday} onChange={(event) => set({ weekday: Number(event.target.value) })}>
              {WEEKDAYS.map((day, index) => (
                <option key={day} value={index + 1}>
                  {day}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Desde" name="start" error={errors.start ?? (issues.start ? [issues.start] : undefined)} required>
            <select
              id="start"
              name="start"
              value={block.start}
              onChange={(event) => {
                const start = event.target.value;
                const length = toMinutes(block.end) - toMinutes(block.start);
                set({ start, end: fromMinutes(Math.min(toMinutes(start) + Math.max(length, 30), toMinutes(CLASS_LAST))) });
              }}
            >
              {HALF_HOURS.slice(0, -1).map((time) => (
                <option key={time} value={time}>
                  {time}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Hasta" name="end" error={errors.end ?? (issues.end ? [issues.end] : undefined)} required>
            <select id="end" name="end" value={block.end} onChange={(event) => set({ end: event.target.value })}>
              {HALF_HOURS.slice(1)
                .filter((time) => time > block.start)
                .map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
            </select>
          </Field>
        </div>

        {overlap ? (
          <p className="modal-alert is-danger" role="alert">
            <TriangleAlert aria-hidden="true" /> {overlapMessage(overlap)}
          </p>
        ) : null}
        {hits.length ? (
          <p className="modal-alert" role="status">
            <TriangleAlert aria-hidden="true" />
            <span>
              A esa hora tiene {hits.length === 1 ? "una defensa" : `${hits.length} defensas`}:{" "}
              {hits.map((hit) => `${hit.student} (${longDay(hit.date).toLowerCase()}, ${hit.time})`).join("; ")}. Se marcará como choque en
              Tribunales para que secretaría la reprograme.
            </span>
          </p>
        ) : null}

        <div className="modal-actions">
          <SubmitButton pendingLabel="Guardando…" disabled={Boolean(overlap) || Object.keys(issues).length > 0 || unchanged}>
            {initial.id ? <Save aria-hidden="true" /> : <Plus aria-hidden="true" />} {initial.id ? "Guardar cambios" : "Agregar clase"}
          </SubmitButton>
        </div>
      </form>
      {initial.id ? (
        <form action={deleteClassAction.bind(null, teacherId, initial.id)} className="modal-delete">
          <ConfirmButton
            className="btn btn-ghost btn-sm"
            title="¿Quitar esta clase?"
            message={`${initial.subject}, ${WEEKDAYS[initial.weekday - 1].toLowerCase()} de ${initial.start} a ${initial.end}. Esa hora quedará libre para defensas.`}
            confirmLabel="Quitar"
          >
            <Trash2 aria-hidden="true" /> Quitar clase
          </ConfirmButton>
        </form>
      ) : null}
    </div>
  );
}
