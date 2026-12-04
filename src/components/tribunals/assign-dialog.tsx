"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarCheck, Info, Save, Sparkles, TriangleAlert, X } from "lucide-react";
import { publishAction, rescheduleAction, saveDraftAction, type TribunalActionResult } from "@/app/(app)/tribunales/actions";
import { SearchSelect, type SearchOption } from "@/components/search-select";
import { toast } from "@/components/toast";
import { SlotMatrix } from "@/components/tribunals/slot-matrix";
import { longDay } from "@/components/tribunals/dates";
import {
  describeChanges,
  firstFreeSlot,
  hourLabel,
  isShortNotice,
  mondayOf,
  slotProblems,
  slotWarnings,
  weekMatrix,
  type Busy,
  type MatrixCell,
  type Now,
} from "@/lib/schedule-rules";
import { missingForPublish, placeTeacher, ROLE_LABELS, type BoardTeacher, type DraftFields, type RoleKey } from "@/lib/tribunal-board";

export type AssignTarget = {
  registrationId: number;
  student: string;
  title: string;
  career: string;
  requestedTutor: string | null;
  fields: DraftFields;
  /** assign: borrador o publicar; reschedule: cambiar una convocatoria publicada. */
  mode: "assign" | "reschedule";
};

type Errors = Record<string, string[] | undefined>;

const CHANGE_LABELS = {
  defenseDate: "Fecha",
  defenseTime: "Hora",
  place: "Lugar",
  president: "Presidente/a",
  memberOne: "Evaluador/a 1",
  memberTwo: "Evaluador/a 2",
  tutor: "Tutor/a",
};

const ROLES = [
  { key: "president", label: "Presidente/a", hint: "Decano/a o su delegado/a." },
  { key: "memberOne", label: "Evaluador/a 1", hint: "Docente de la carrera con cuarto nivel." },
  { key: "memberTwo", label: "Evaluador/a 2", hint: "Docente de la carrera con cuarto nivel." },
  { key: "tutor", label: "Tutor/a (observador/a)", hint: "Asiste a la defensa, no evalúa." },
] as const;

/**
 * Ventana para asignar (o reprogramar) un tribunal: docentes y lugar a la izquierda, y la semana
 * con las horas libres para todos a la derecha. Nada se escribe a mano salvo el lugar.
 */
export function AssignDialog({
  target,
  teachers,
  busy,
  places,
  now,
  onClose,
}: {
  target: AssignTarget | null;
  teachers: BoardTeacher[];
  busy: Busy;
  places: string[];
  now: Now;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [fields, setFields] = useState<DraftFields | null>(null);
  const [monday, setMonday] = useState(mondayOf(now.date));
  const [inspect, setInspect] = useState<MatrixCell | null>(null);
  const [confirms, setConfirms] = useState({ confirmPresident: false, confirmMembers: false, confirmTutor: false });
  const [shortNotice, setShortNotice] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string | null>(null);
  // Aviso cuando un docente cambia de rol dentro del mismo tribunal.
  const [moved, setMoved] = useState<string | null>(null);

  // Al abrir: datos del borrador (o de la convocatoria) y el tutor que pidió el estudiante.
  useEffect(() => {
    if (!target) {
      dialog.current?.close();
      return;
    }
    const start = { ...target.fields };
    if (!start.tutor && target.requestedTutor && teachers.some((teacher) => teacher.name === target.requestedTutor)) {
      start.tutor = target.requestedTutor;
    }
    /* eslint-disable react-hooks/set-state-in-effect -- se reinicia el formulario al abrir otro tema */
    setFields(start);
    setMonday(mondayOf(start.defenseDate && start.defenseDate >= now.date ? start.defenseDate : now.date));
    setInspect(null);
    setErrors({});
    setMessage(null);
    setMoved(null);
    setConfirms({ confirmPresident: false, confirmMembers: false, confirmTutor: false });
    setShortNotice(false);
    /* eslint-enable react-hooks/set-state-in-effect */
    if (!dialog.current?.open) dialog.current?.showModal();
  }, [target, teachers, now.date]);

  const wanted = useMemo(
    () => ({
      people: fields ? [fields.tutor, fields.president, fields.memberOne, fields.memberTwo] : [],
      place: fields?.place,
      excludeRegistrationId: target?.registrationId,
    }),
    [fields, target?.registrationId],
  );
  const matrix = useMemo(() => weekMatrix(monday, wanted, busy, now), [monday, wanted, busy, now]);

  if (!target || !fields) return <dialog ref={dialog} className="assign-dialog" onClose={onClose} />;

  const set = (key: keyof DraftFields, value: string) => {
    setFields({ ...fields, [key]: value });
    setErrors({ ...errors, [key]: undefined });
  };
  // Una persona no puede tener dos roles: si ya estaba en otro, se mueve y ese rol queda libre.
  const choose = (role: RoleKey, name: string) => {
    if (!name) {
      set(role, "");
      setMoved(null);
      return;
    }
    const result = placeTeacher(fields, name, role);
    setFields(result.fields);
    setErrors({ ...errors, [role]: undefined, ...(result.movedFrom ? { [result.movedFrom]: undefined } : {}) });
    setMoved(
      result.movedFrom
        ? `${name} pasó de ${ROLE_LABELS[result.movedFrom].toLowerCase()} a ${ROLE_LABELS[role].toLowerCase()}. Elige a quién va como ${ROLE_LABELS[result.movedFrom].toLowerCase()}.`
        : null,
    );
  };
  const selected =
    fields.defenseDate && fields.defenseTime ? { date: fields.defenseDate, hour: Number(fields.defenseTime.slice(0, 2)) } : null;
  // Con una hora elegida, la lista dice quién está ocupado a esa hora y por qué (los libres primero).
  const options = (role: string): SearchOption[] => {
    const elsewhere = (name: string) => ROLES.find((item) => item.key !== role && fields[item.key] === name);
    const list = teachers.map((teacher): SearchOption => {
      const other = elsewhere(teacher.name);
      if (other)
        return {
          value: teacher.name,
          label: teacher.name,
          detail: `Ya es ${other.label.toLowerCase()} en este tribunal: se moverá aquí`,
          tone: "warning",
        };
      const problem = selected
        ? slotProblems(selected.date, selected.hour, { people: [teacher.name], excludeRegistrationId: target.registrationId }, busy, now)[0]
        : undefined;
      return problem
        ? {
            value: teacher.name,
            label: teacher.name,
            detail: `Ocupado a esa hora: ${problem.replace(`${teacher.name} `, "")}`,
            tone: "warning",
          }
        : {
            value: teacher.name,
            label: teacher.name,
            detail: selected ? `Libre a esa hora · ${teacher.title ?? "sin título"}` : teacher.title,
          };
    });
    return selected ? [...list.filter((item) => !item.tone), ...list.filter((item) => item.tone)] : list;
  };
  const selectedProblems = selected ? slotProblems(selected.date, selected.hour, wanted, busy, now) : [];
  const chosenPeople = wanted.people.filter(Boolean).length;
  const missing = missingForPublish(fields);
  const active = { active: teachers.map((teacher) => teacher.name) };
  const warnings = selected
    ? slotWarnings(selected.date, selected.hour, wanted, busy, now, active).filter((warning) => !warning.startsWith("Faltan menos"))
    : [];
  const soon = Boolean(selected && isShortNotice(selected.date, selected.hour, now));
  const changes = target.mode === "reschedule" ? describeChanges(target.fields, fields, CHANGE_LABELS) : [];
  const timeErrors = errors.defenseTime ?? errors.defenseDate;

  const pick = (cell: MatrixCell) => {
    setFields({ ...fields, defenseDate: cell.date, defenseTime: hourLabel(cell.hour) });
    setInspect(null);
    setErrors({ ...errors, defenseDate: undefined, defenseTime: undefined });
  };
  const findFirst = () => {
    const slot = firstFreeSlot(now.date, wanted, busy, now);
    if (!slot) {
      setInspect(null);
      setMessage("No hay una hora libre para todos en los próximos 3 meses. Cambia algún docente o el lugar.");
      return;
    }
    setMessage(null);
    setMonday(mondayOf(slot.date));
    pick({ date: slot.date, hour: slot.hour, problems: [] });
  };

  const submit = (kind: "draft" | "publish" | "reschedule") => {
    setMessage(null);
    const input: Record<string, string> = { registrationId: String(target.registrationId), ...fields };
    if (kind === "publish") for (const [key, value] of Object.entries(confirms)) if (value) input[key] = "on";
    if (kind !== "draft" && shortNotice) input.confirmShortNotice = "on";
    startTransition(async () => {
      let result: TribunalActionResult;
      if (kind === "draft") result = await saveDraftAction(input);
      else if (kind === "publish") result = await publishAction(input);
      else result = await rescheduleAction(target.registrationId, input);
      if (!result.ok) {
        setErrors(result.fields ?? {});
        setMessage(result.message);
        return;
      }
      toast(
        kind === "draft"
          ? "Borrador guardado. El estudiante aún no lo ve."
          : kind === "publish"
            ? "Convocatoria publicada. Se avisó a los estudiantes."
            : "Defensa reprogramada. Se avisó a los estudiantes.",
      );
      dialog.current?.close();
      router.refresh();
    });
  };

  return (
    <dialog ref={dialog} className="assign-dialog" aria-labelledby="assign-title" onClose={onClose}>
      <header className="assign-head">
        <div>
          <p className="page-eyebrow">{target.mode === "reschedule" ? "Reprogramar defensa" : "Asignar tribunal"}</p>
          <h2 id="assign-title">{target.student}</h2>
          <p className="text-muted">{target.title}</p>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => dialog.current?.close()} aria-label="Cerrar">
          <X aria-hidden="true" />
        </button>
      </header>

      <div className="assign-body">
        <section className="assign-people" aria-labelledby="assign-people-title">
          <h3 id="assign-people-title">Tribunal y lugar</h3>
          {ROLES.map((role) => (
            <div className="field" key={role.key}>
              <label className="field-label" htmlFor={`assign-${role.key}`}>
                {role.label}
              </label>
              <SearchSelect
                id={`assign-${role.key}`}
                name={role.key}
                options={options(role.key)}
                value={fields[role.key]}
                onChange={(option) => choose(role.key, option?.value ?? "")}
                placeholder="Busca por nombre o título"
                emptyText="Ningún docente coincide."
                invalid={Boolean(errors[role.key]?.length)}
              />
              {errors[role.key]?.length ? (
                <span className="field-error">{errors[role.key]![0]}</span>
              ) : (
                <small className="field-hint">
                  {role.key === "tutor" && target.requestedTutor ? `Sugerido por el estudiante: ${target.requestedTutor}.` : role.hint}
                </small>
              )}
            </div>
          ))}
          {moved ? (
            <div className="alert alert-warning" role="status">
              <TriangleAlert aria-hidden="true" />
              <strong>Cambio de rol</strong>
              <span>{moved}</span>
            </div>
          ) : null}
          {target.requestedTutor && ROLES.some((role) => role.key !== "tutor" && fields[role.key] === target.requestedTutor) ? (
            <div className="alert alert-info" role="status">
              <Info aria-hidden="true" />
              <strong>Revisa el tutor/a</strong>
              <span>{target.requestedTutor} es el tutor/a que sugirió el estudiante: normalmente asiste como observador/a, no evalúa.</span>
            </div>
          ) : null}
          <div className="field">
            <label className="field-label" htmlFor="assign-place">
              Lugar
            </label>
            <input
              id="assign-place"
              list="assign-places"
              value={fields.place}
              maxLength={200}
              placeholder="Ej. Auditorio FACCI, edificio B01"
              aria-invalid={Boolean(errors.place?.length)}
              onChange={(event) => set("place", event.target.value)}
            />
            <datalist id="assign-places">
              {places.map((place) => (
                <option key={place} value={place} />
              ))}
            </datalist>
            {errors.place?.length ? (
              <span className="field-error">{errors.place[0]}</span>
            ) : (
              <small className="field-hint">Se revisa que no tenga otra defensa a esa hora.</small>
            )}
          </div>
        </section>

        <section className="assign-time" aria-labelledby="assign-time-title">
          <div className="assign-time-head">
            <h3 id="assign-time-title">Fecha y hora</h3>
            <button type="button" className="btn btn-secondary btn-sm" onClick={findFirst}>
              <Sparkles aria-hidden="true" /> Buscar el primer horario libre
            </button>
          </div>
          <p className="text-muted assign-time-hint">
            {chosenPeople === 0
              ? "Elige a los docentes para ver cuándo están libres todos."
              : `Verde: libres ${chosenPeople === 1 ? "el docente elegido" : `los ${chosenPeople} docentes`}${fields.place ? " y el lugar" : ""}. La defensa dura 1 hora.`}
          </p>
          <SlotMatrix
            monday={monday}
            matrix={matrix}
            selected={selected}
            today={now.date}
            onWeek={setMonday}
            onPick={pick}
            onInspect={setInspect}
          />
          <div className="assign-slot" aria-live="polite">
            {inspect ? (
              <div className="assign-slot-busy">
                <strong>
                  {longDay(inspect.date)}, {hourLabel(inspect.hour)} está ocupada:
                </strong>
                <ul>
                  {inspect.problems.map((problem) => (
                    <li key={problem}>{problem}</li>
                  ))}
                </ul>
              </div>
            ) : selected ? (
              <div className={selectedProblems.length ? "assign-slot-busy" : "assign-slot-ok"}>
                <CalendarCheck aria-hidden="true" />
                <span>
                  <strong>
                    {longDay(selected.date)}, de {hourLabel(selected.hour)} a {hourLabel(selected.hour + 1)}
                  </strong>
                  {selectedProblems.length ? <small>{selectedProblems.join(" ")}</small> : <small>Libre para todos.</small>}
                </span>
              </div>
            ) : (
              <p className="text-muted">Toca una hora verde para elegirla.</p>
            )}
            {timeErrors?.length ? <span className="field-error">{timeErrors.join(" ")}</span> : null}
            {warnings.length ? (
              <div className="alert alert-info assign-warnings">
                <Info aria-hidden="true" />
                <strong>Revisa antes de seguir</strong>
                <ul>
                  {warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {soon && !selectedProblems.length ? (
              <label className={`alert alert-warning assign-soon${errors.confirmShortNotice?.length ? " is-invalid" : ""}`}>
                <TriangleAlert aria-hidden="true" />
                <strong>Faltan menos de 48 horas para esta defensa</strong>
                <span>
                  <input type="checkbox" checked={shortNotice} onChange={(event) => setShortNotice(event.target.checked)} /> Confirmo que
                  avisaré también por teléfono a los estudiantes y docentes.
                </span>
              </label>
            ) : null}
          </div>
        </section>
      </div>

      <footer className="assign-foot">
        {message ? (
          <p className="field-error assign-message" role="alert">
            {message}
          </p>
        ) : null}
        {target.mode === "assign" ? (
          <>
            <fieldset className="assign-confirms">
              <legend>Antes de publicar, confirma:</legend>
              {[
                ["confirmPresident", "La presidencia es el decano/a o su delegado/a."],
                ["confirmMembers", "Los evaluadores son de la carrera y tienen cuarto nivel."],
                ["confirmTutor", "El tutor/a consta solo como observador/a."],
              ].map(([key, text]) => (
                <label key={key} className={errors[key]?.length ? "is-invalid" : undefined}>
                  <input
                    type="checkbox"
                    checked={confirms[key as keyof typeof confirms]}
                    onChange={(event) => setConfirms({ ...confirms, [key]: event.target.checked })}
                  />
                  {text}
                </label>
              ))}
            </fieldset>
            <div className="assign-actions">
              <button type="button" className="btn btn-secondary" disabled={pending} onClick={() => submit("draft")}>
                <Save aria-hidden="true" /> Guardar borrador
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={pending || missing.length > 0 || !Object.values(confirms).every(Boolean) || (soon && !shortNotice)}
                onClick={() => submit("publish")}
                title={missing.length ? `Falta: ${missing.join(", ")}.` : undefined}
              >
                <CalendarCheck aria-hidden="true" /> {pending ? "Guardando…" : "Publicar convocatoria"}
              </button>
            </div>
            <small className="text-muted assign-note">
              {missing.length
                ? `Para publicar falta: ${missing.join(", ")}. El borrador aparta el horario y el estudiante no lo ve.`
                : "Al publicar, los estudiantes reciben la convocatoria por correo y en la app."}
            </small>
          </>
        ) : (
          <div className="assign-actions">
            {changes.length ? (
              <div className="assign-changes" aria-live="polite">
                <strong>Vas a cambiar:</strong>
                <ul>
                  {changes.map((change) => (
                    <li key={change.label}>
                      {change.label}: <s>{change.from}</s> <ArrowRight aria-hidden="true" /> <b>{change.to}</b>
                    </li>
                  ))}
                </ul>
                <small className="text-muted">
                  Los estudiantes y los docentes con correo reciben el aviso; su calendario se actualiza.
                </small>
              </div>
            ) : (
              <small className="text-muted assign-note">Aún no cambiaste nada.</small>
            )}
            <button
              type="button"
              className="btn btn-primary"
              disabled={pending || missing.length > 0 || changes.length === 0 || (soon && !shortNotice)}
              onClick={() => submit("reschedule")}
            >
              <CalendarCheck aria-hidden="true" /> {pending ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>
        )}
      </footer>
    </dialog>
  );
}
