"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Search, UserPlus, X } from "lucide-react";
import { saveDraftAction } from "@/app/(app)/tribunales/actions";
import { toast } from "@/components/toast";
import { dayLabel, longDay } from "@/components/tribunals/dates";
import { addDays, hourLabel, mondayOf, slotProblems, teacherWeek, weekDates, workload, type TeacherCell } from "@/lib/schedule-rules";
import type { Board, DraftFields } from "@/lib/tribunal-board";

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const ROLES: { key: keyof DraftFields; label: string }[] = [
  { key: "president", label: "Presidente/a" },
  { key: "memberOne", label: "Evaluador/a 1" },
  { key: "memberTwo", label: "Evaluador/a 2" },
  { key: "tutor", label: "Tutor/a (observador/a)" },
];

/**
 * Buscar un docente y ver su semana (clases, defensas, borradores y horas libres) y cuántos
 * tribunales integra. Tocar una hora libre permite proponerlo para el tribunal de un tema.
 */
export function TeacherAvailability({ board, initial }: { board: Board; initial?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const busy = useMemo(() => ({ classes: board.classes, defenses: board.defenses }), [board]);
  const [search, setSearch] = useState("");
  const [teacher, setTeacher] = useState(
    initial && board.teachers.some((item) => item.name === initial) ? initial : (board.teachers[0]?.name ?? ""),
  );
  const [monday, setMonday] = useState(mondayOf(board.now.date));
  const [slot, setSlot] = useState<TeacherCell | null>(null);
  const [topic, setTopic] = useState<number | "">("");
  const [role, setRole] = useState<keyof DraftFields>("memberOne");
  const [useSlot, setUseSlot] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  const loads = useMemo(() => new Map(board.teachers.map((item) => [item.name, workload(item.name, board.defenses)])), [board]);
  const list = board.teachers.filter((item) => !search || normalize(`${item.name} ${item.title ?? ""}`).includes(normalize(search)));
  const week = useMemo(() => (teacher ? teacherWeek(monday, teacher, busy, board.now) : []), [teacher, monday, busy, board.now]);
  const days = weekDates(monday);
  const current = board.teachers.find((item) => item.name === teacher);
  const load = loads.get(teacher) ?? { published: 0, drafts: 0 };
  const free = week.flat().filter((cell) => cell.kind === "free").length;
  const candidate = board.candidates.find((item) => item.registrationId === topic);

  const openPropose = (cell: TeacherCell) => {
    setSlot(cell);
    setError(null);
    setUseSlot(true);
    dialog.current?.showModal();
  };

  // Con la hora elegida: ¿choca con los demás docentes o el lugar del borrador?
  const merged: DraftFields | null =
    candidate && slot
      ? {
          ...candidate.draft,
          ...Object.fromEntries(ROLES.filter((item) => candidate.draft[item.key] === teacher).map((item) => [item.key, ""])),
          [role]: teacher,
          ...(useSlot ? { defenseDate: slot.date, defenseTime: hourLabel(slot.hour) } : {}),
        }
      : null;
  const problems =
    merged && merged.defenseDate && merged.defenseTime
      ? slotProblems(
          merged.defenseDate,
          Number(merged.defenseTime.slice(0, 2)),
          {
            people: [merged.tutor, merged.president, merged.memberOne, merged.memberTwo],
            place: merged.place,
            excludeRegistrationId: candidate?.registrationId,
          },
          busy,
          board.now,
        )
      : [];
  const replaced = candidate && candidate.draft[role] && candidate.draft[role] !== teacher ? candidate.draft[role] : null;

  const propose = () => {
    if (!candidate || !merged) {
      setError("Elige el tema.");
      return;
    }
    startTransition(async () => {
      const result = await saveDraftAction({ registrationId: String(candidate.registrationId), ...merged });
      if (!result.ok) {
        setError(
          Object.values(result.fields ?? {})
            .flat()
            .filter(Boolean)[0] ?? result.message,
        );
        return;
      }
      dialog.current?.close();
      toast(`${teacher} quedó en el borrador de ${candidate.student}.`, {
        detail: "Ábrelo en «Por asignar» para completarlo y publicarlo.",
      });
      router.refresh();
    });
  };

  return (
    <div className="availability">
      <aside className="panel-card availability-list" aria-label="Docentes">
        <label className="toolbar-search">
          <span className="sr-only">Buscar docente</span>
          <Search aria-hidden="true" />
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar docente" />
        </label>
        <ul>
          {list.map((item) => {
            const counts = loads.get(item.name)!;
            return (
              <li key={item.name}>
                <button type="button" aria-pressed={item.name === teacher} onClick={() => setTeacher(item.name)}>
                  <strong>{item.name}</strong>
                  <small>
                    {counts.published} {counts.published === 1 ? "tribunal" : "tribunales"}
                    {counts.drafts ? ` · ${counts.drafts} en borrador` : ""}
                  </small>
                </button>
              </li>
            );
          })}
          {list.length === 0 ? <li className="text-muted availability-empty">Ningún docente coincide.</li> : null}
        </ul>
      </aside>

      <section className="panel-card availability-week" aria-labelledby="availability-title">
        {current ? (
          <>
            <header className="availability-head">
              <div>
                <h2 id="availability-title">{current.name}</h2>
                <p className="text-muted">{current.title ?? "Sin título registrado"}</p>
              </div>
              <dl className="availability-stats">
                <div>
                  <dt>Tribunales</dt>
                  <dd className="tabular">{load.published}</dd>
                </div>
                <div>
                  <dt>Borradores</dt>
                  <dd className="tabular">{load.drafts}</dd>
                </div>
                <div>
                  <dt>Horas libres</dt>
                  <dd className="tabular">{free}</dd>
                </div>
              </dl>
            </header>
            <div className="slot-matrix-nav">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setMonday(addDays(monday, -7))}
                disabled={monday <= mondayOf(board.now.date)}
                aria-label="Semana anterior"
              >
                <ChevronLeft aria-hidden="true" />
              </button>
              <strong>
                {dayLabel(days[0], { day: "numeric", month: "short" })} –{" "}
                {dayLabel(days[4], { day: "numeric", month: "short", year: "numeric" })}
              </strong>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setMonday(addDays(monday, 7))}
                aria-label="Semana siguiente"
              >
                <ChevronRight aria-hidden="true" />
              </button>
            </div>
            <div className="teacher-grid" role="grid" aria-label={`Semana de ${current.name}`}>
              <div role="row" className="teacher-row is-head">
                <span role="columnheader" aria-hidden="true" />
                {days.map((date) => (
                  <span role="columnheader" key={date} className={date === board.now.date ? "is-today" : undefined}>
                    <small>{dayLabel(date, { weekday: "short" })}</small> <b>{dayLabel(date, { day: "numeric" })}</b>
                  </span>
                ))}
              </div>
              {week.map((row) => (
                <div role="row" className="teacher-row" key={row[0].hour}>
                  <span role="rowheader">{hourLabel(row[0].hour)}</span>
                  {row.map((cell) =>
                    cell.kind === "free" ? (
                      <button
                        key={cell.date}
                        type="button"
                        role="gridcell"
                        className="teacher-cell is-free"
                        onClick={() => openPropose(cell)}
                        aria-label={`${longDay(cell.date)}, ${hourLabel(cell.hour)}: libre. Proponer para un tribunal`}
                      >
                        <UserPlus aria-hidden="true" />
                      </button>
                    ) : (
                      <span key={cell.date} role="gridcell" className={`teacher-cell is-${cell.kind}`} title={cell.label}>
                        {cell.kind === "class" ? cell.label : cell.kind === "defense" || cell.kind === "draft" ? cell.label : null}
                      </span>
                    ),
                  )}
                </div>
              ))}
            </div>
            <ul className="slot-legend" aria-label="Leyenda">
              <li>
                <span className="teacher-cell is-free" aria-hidden="true" /> Libre (tócala para proponerlo)
              </li>
              <li>
                <span className="teacher-cell is-class" aria-hidden="true" /> Clase
              </li>
              <li>
                <span className="teacher-cell is-defense" aria-hidden="true" /> Defensa
              </li>
              <li>
                <span className="teacher-cell is-draft" aria-hidden="true" /> Borrador
              </li>
            </ul>
          </>
        ) : (
          <p className="text-muted">No hay docentes activos. Administración los agrega en «Docentes».</p>
        )}
      </section>

      <dialog ref={dialog} className="confirm-dialog propose-dialog" aria-labelledby="propose-title">
        {slot ? (
          <div className="defense-detail-body">
            <div className="subscribe-head">
              <h2 id="propose-title">Proponer a {teacher}</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => dialog.current?.close()} aria-label="Cerrar">
                <X aria-hidden="true" />
              </button>
            </div>
            <p className="text-muted">
              Libre el {longDay(slot.date).toLowerCase()} a las {hourLabel(slot.hour)}. Queda en el borrador del tema: el estudiante no lo
              ve hasta que publiques.
            </p>
            {board.candidates.length === 0 ? (
              <p className="field-error">No hay temas aprobados esperando tribunal.</p>
            ) : (
              <>
                <div className="field">
                  <label className="field-label" htmlFor="propose-topic">
                    Tema
                  </label>
                  <select
                    id="propose-topic"
                    value={topic}
                    onChange={(event) => setTopic(event.target.value ? Number(event.target.value) : "")}
                  >
                    <option value="">Elige el tema</option>
                    {board.candidates.map((item) => (
                      <option key={item.registrationId} value={item.registrationId}>
                        {item.student}
                        {item.draftId ? " (borrador)" : ""}
                      </option>
                    ))}
                  </select>
                  {candidate ? <small className="field-hint">{candidate.title}</small> : null}
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="propose-role">
                    Como
                  </label>
                  <select id="propose-role" value={role} onChange={(event) => setRole(event.target.value as keyof DraftFields)}>
                    {ROLES.map((item) => (
                      <option key={item.key} value={item.key}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  {replaced ? <small className="field-hint">Reemplaza a {replaced}.</small> : null}
                </div>
                <label className="choice">
                  <input type="checkbox" checked={useSlot} onChange={(event) => setUseSlot(event.target.checked)} />
                  <span>
                    Usar este día y hora para la defensa
                    {candidate?.draft.defenseDate && candidate.draft.defenseDate !== slot.date ? (
                      <small>
                        Hoy el borrador dice {longDay(candidate.draft.defenseDate).toLowerCase()}, {candidate.draft.defenseTime}.
                      </small>
                    ) : null}
                  </span>
                </label>
                {problems.length ? (
                  <div className="assign-slot-busy">
                    <strong>Esa hora no sirve para todo el tribunal:</strong>
                    <ul>
                      {problems.map((problem) => (
                        <li key={problem}>{problem}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {error ? (
                  <p className="field-error" role="alert">
                    {error}
                  </p>
                ) : null}
                <div className="defense-detail-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={pending || !candidate || problems.length > 0}
                    onClick={propose}
                  >
                    <UserPlus aria-hidden="true" /> {pending ? "Guardando…" : "Agregar al borrador"}
                  </button>
                </div>
              </>
            )}
          </div>
        ) : null}
      </dialog>
    </div>
  );
}
