"use client";

import { useActionState, useState } from "react";
import { Save } from "lucide-react";
import { FormMessage, SubmitButton } from "@/components/form-controls";
import { attemptLabel, computeGrade, MAX_GRADE, type GradingRules } from "@/lib/defense-grading";
import { initialFormState, type FormState } from "@/lib/form-state";

export type GradeMember = {
  studentId: number;
  name: string;
  attempt: number;
  /** Lo ya guardado para esta defensa (al corregir). */
  saved: {
    attendance: "PRESENT" | "ABSENT" | "WITHDRAWN";
    written: number | null;
    president: number | null;
    memberOne: number | null;
    memberTwo: number | null;
  } | null;
};

type Attendance = "PRESENT" | "ABSENT" | "WITHDRAWN" | "SKIP";
const AFTER: { value: Attendance; label: string }[] = [
  { value: "PRESENT", label: "Se presentó" },
  { value: "ABSENT", label: "No se presentó" },
  { value: "WITHDRAWN", label: "Desistió" },
];
// Antes de la defensa solo se puede registrar que alguien desistió.
const BEFORE: { value: Attendance; label: string }[] = [
  { value: "SKIP", label: "Sigue en el proceso" },
  { value: "WITHDRAWN", label: "Desistió" },
];
const FIELDS = ["written", "president", "memberOne", "memberTwo"] as const;
type Field = (typeof FIELDS)[number];

const shown = (value: number | null | undefined) => (value === null || value === undefined ? "" : String(value).replace(".", ","));
const parse = (value: string) => {
  const text = value.trim().replace(",", ".");
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(text)) return null;
  const grade = Number(text);
  return grade <= MAX_GRADE ? grade : null;
};
const comma = (value: number) => value.toFixed(2).replace(".", ",");

/** Notas de cada integrante, con la nota final y el resultado calculados mientras se escribe. */
export function DefenseResultForm({
  action,
  members,
  rules,
  tribunal,
  observations,
  started,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  members: GradeMember[];
  rules: GradingRules;
  tribunal: { president: string; memberOne: string; memberTwo: string };
  observations: string | null;
  started: boolean;
}) {
  const ATTENDANCE = started ? AFTER : BEFORE;
  const fallback: Attendance = started ? "PRESENT" : "SKIP";
  const [state, formAction] = useActionState(action, initialFormState);
  const errors = state.errors ?? {};
  const sent = state.values;
  const [attendance, setAttendance] = useState<Record<number, Attendance>>(() =>
    Object.fromEntries(
      members.map((member) => [
        member.studentId,
        ((sent?.[`m${member.studentId}.attendance`] as Attendance | undefined) ??
          (member.saved?.attendance === "WITHDRAWN" || started ? member.saved?.attendance : undefined) ??
          fallback) as Attendance,
      ]),
    ),
  );
  const [grades, setGrades] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      members.flatMap((member) =>
        FIELDS.map((field) => {
          const key = `m${member.studentId}.${field}`;
          return [key, sent?.[key] ?? shown(member.saved?.[field])];
        }),
      ),
    ),
  );
  const labels: Record<Field, string> = {
    written: `Trabajo escrito (${rules.writtenWeight} %)`,
    president: tribunal.president,
    memberOne: tribunal.memberOne,
    memberTwo: tribunal.memberTwo,
  };

  return (
    <form action={formAction} className="grade-form" key={state.submittedAt} noValidate>
      <FormMessage state={state} />
      {members.map((member) => {
        const key = `m${member.studentId}`;
        const present = attendance[member.studentId] === "PRESENT";
        const skip = attendance[member.studentId] === "SKIP";
        const values = FIELDS.map((field) => parse(grades[`${key}.${field}`] ?? ""));
        const complete = values.every((value) => value !== null);
        const result = complete ? computeGrade(rules, values[0]!, values.slice(1) as number[]) : null;
        const tone = skip ? "" : !present ? "is-muted" : result ? (result.approved ? "is-pass" : "is-fail") : "";
        return (
          <fieldset key={member.studentId} className={`grade-card ${tone}`}>
            <legend className="sr-only">Notas de {member.name}</legend>
            <header className="grade-card-head">
              <div>
                <strong>{member.name}</strong>
                <small>{attemptLabel(member.attempt)}</small>
              </div>
              <div className="grade-final" aria-live="polite">
                {skip ? (
                  <span>Sin cambios</span>
                ) : !present ? (
                  <span>{ATTENDANCE.find((item) => item.value === attendance[member.studentId])?.label}</span>
                ) : result ? (
                  <>
                    <strong className="tabular">{comma(result.final)}</strong>
                    <span>{result.approved ? "Aprueba" : `Reprueba (mínimo ${comma(rules.passGrade)})`}</span>
                  </>
                ) : (
                  <span>Nota final al completar</span>
                )}
              </div>
            </header>

            <div className="attendance-toggle" role="radiogroup" aria-label={`Asistencia de ${member.name}`}>
              {ATTENDANCE.map((item) => (
                <label key={item.value}>
                  <input
                    type="radio"
                    name={`${key}.attendance`}
                    value={item.value}
                    checked={attendance[member.studentId] === item.value}
                    onChange={() => setAttendance((current) => ({ ...current, [member.studentId]: item.value }))}
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>

            {present ? (
              <div className="grade-fields">
                {FIELDS.map((field, index) => {
                  const name = `${key}.${field}`;
                  const error = errors[name]?.[0];
                  return (
                    <label key={field} className={`grade-field${index === 0 ? " is-written" : ""}`}>
                      <span>
                        {labels[field]}
                        {index > 0 ? <small>{index === 1 ? "Presidente/a" : "Miembro"}</small> : null}
                      </span>
                      <input
                        name={name}
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="0 a 10"
                        aria-invalid={error ? true : undefined}
                        value={grades[name] ?? ""}
                        onChange={(event) => setGrades((current) => ({ ...current, [name]: event.target.value }))}
                      />
                      {error ? <em className="field-error">{error}</em> : null}
                    </label>
                  );
                })}
                {result ? (
                  <p className="grade-math tabular">
                    Oral: promedio {comma(result.oral)} · Final: {comma(values[0]!)} × {rules.writtenWeight} % + {comma(result.oral)} ×{" "}
                    {100 - rules.writtenWeight} % = <strong>{comma(result.final)}</strong>
                  </p>
                ) : null}
              </div>
            ) : skip ? (
              <p className="grade-note">Su nota se registra después de la defensa.</p>
            ) : (
              <p className="grade-note">
                {attendance[member.studentId] === "ABSENT"
                  ? member.attempt < rules.maxAttempts
                    ? "Cuenta como una defensa no aprobada. Podrás programarle otra fecha."
                    : "Cuenta como una defensa no aprobada y era su última oportunidad: su caso queda cerrado."
                  : "Cierra su proceso con este tema, sin acta. Úsalo si renunció o se retiró de la carrera."}
              </p>
            )}
          </fieldset>
        );
      })}

      <label className="field">
        <span className="field-label">{started ? "Observaciones del tribunal (opcional)" : "Motivo (opcional)"}</span>
        <textarea name="observations" rows={3} maxLength={1000} defaultValue={sent?.observations ?? observations ?? ""} />
        <small className="field-hint">{started ? "Van en el acta de cada integrante." : "Queda en el historial del registro."}</small>
      </label>

      <div className="form-actions">
        <SubmitButton className="btn btn-primary" pendingLabel="Guardando…">
          <Save aria-hidden="true" /> {started ? "Guardar resultado y generar actas" : "Guardar"}
        </SubmitButton>
      </div>
    </form>
  );
}
