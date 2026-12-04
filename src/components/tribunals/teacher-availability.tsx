"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, ChevronLeft, ChevronRight, ExternalLink, Search, TriangleAlert, UserPlus, X } from "lucide-react";
import { saveDraftAction } from "@/app/(app)/tribunales/actions";
import { toast } from "@/components/toast";
import { dayLabel, longDay } from "@/components/tribunals/dates";
import {
  addDays,
  hourLabel,
  mondayOf,
  shortDate,
  slotProblems,
  slotWarnings,
  teacherWeek,
  weekDates,
  workload,
  type TeacherCell,
} from "@/lib/schedule-rules";
import { SearchSelect } from "@/components/search-select";
import {
  activeOf,
  busyOf,
  firstEmptyRole,
  missingForPublish,
  placeTeacher,
  ROLE_KEYS,
  ROLE_LABELS,
  type Board,
  type BoardCandidate,
  type RoleKey,
} from "@/lib/tribunal-board";

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Buscar un docente y ver su semana (clases, defensas, borradores y horas libres) y cuántos
 * tribunales integra. Tocar una hora libre permite proponerlo para el tribunal de un tema.
 */
export function TeacherAvailability({ board, initial }: { board: Board; initial?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const busy = useMemo(() => busyOf(board), [board]);
  const [search, setSearch] = useState("");
  const [teacher, setTeacher] = useState(
    initial && board.teachers.some((item) => item.name === initial) ? initial : (board.teachers[0]?.name ?? ""),
  );
  const [monday, setMonday] = useState(mondayOf(board.now.date));
  const [slot, setSlot] = useState<TeacherCell | null>(null);
  const [topic, setTopic] = useState<number | "">("");
  const [role, setRole] = useState<RoleKey>("memberOne");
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
  const noClasses = Boolean(current) && !board.classes.some((block) => block.teacher === teacher);
  const leaves = board.absences.filter((item) => item.teacher === teacher);

  const openPropose = (cell: TeacherCell) => {
    setSlot(cell);
    setError(null);
    setUseSlot(true);
    if (candidate) setRole(firstEmptyRole(candidate.draft));
    dialog.current?.showModal();
  };

  const chooseTopic = (next: BoardCandidate | undefined) => {
    setTopic(next ? next.registrationId : "");
    setError(null);
    if (!next) return;
    // Si ya está en ese tribunal, se queda en su rol; si no, el primer rol libre.
    setRole(ROLE_KEYS.find((key) => next.draft[key] === teacher) ?? firstEmptyRole(next.draft));
    setUseSlot(!next.draft.defenseDate || next.draft.defenseDate < board.now.date);
  };

  // Cómo quedaría el borrador: el docente en el rol elegido (si estaba en otro, se mueve).
  const placed = candidate ? placeTeacher(candidate.draft, teacher, role) : null;
  const merged =
    placed && slot ? { ...placed.fields, ...(useSlot ? { defenseDate: slot.date, defenseTime: hourLabel(slot.hour) } : {}) } : null;
  const wanted = merged
    ? {
        people: [merged.tutor, merged.president, merged.memberOne, merged.memberTwo],
        place: merged.place,
        excludeRegistrationId: candidate?.registrationId,
      }
    : null;
  const when =
    merged?.defenseDate && merged.defenseTime ? { date: merged.defenseDate, hour: Number(merged.defenseTime.slice(0, 2)) } : null;
  const problems = wanted && when ? slotProblems(when.date, when.hour, wanted, busy, board.now) : [];
  const warnings = wanted && when && !problems.length ? slotWarnings(when.date, when.hour, wanted, busy, board.now, activeOf(board)) : [];
  const unchanged = Boolean(candidate && placed && !placed.movedFrom && candidate.draft[role] === teacher && !useSlot);
  // El tutor/a que sugirió el estudiante asiste como observador/a: no conviene que evalúe.
  const tutorNote =
    candidate?.requestedTutor === teacher && role !== "tutor"
      ? `${teacher} es el tutor/a que sugirió el estudiante: normalmente asiste como observador/a, no evalúa.`
      : null;

  const propose = (openAfter: boolean) => {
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
      toast(`${teacher} quedó como ${ROLE_LABELS[role].toLowerCase()} en el borrador de ${candidate.student}.`, {
        detail: "El estudiante aún no lo ve. Complétalo y publícalo en «Por asignar».",
      });
      if (openAfter) router.push(`/tribunales?registro=${candidate.registrationId}`);
      else router.refresh();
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
            {noClasses ? (
              <p className="alert alert-info availability-note">
                <span>
                  Este docente no tiene horario de clases cargado: las horas libres podrían no ser reales. Administración lo carga en
                  «Docentes».
                </span>
              </p>
            ) : null}
            {leaves.length ? (
              <p className="alert alert-warning availability-note">
                <span>
                  Permisos:{" "}
                  {leaves
                    .map(
                      (item) =>
                        `${item.reason} (${item.from === item.to ? shortDate(item.from) : `${shortDate(item.from)} – ${shortDate(item.to)}`})`,
                    )
                    .join(", ")}
                  .
                </span>
              </p>
            ) : null}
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
                        {cell.kind === "past" ? null : cell.kind === "absent" ? `Permiso: ${cell.label}` : cell.label}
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
              <li>
                <span className="teacher-cell is-absent" aria-hidden="true" /> Permiso o feriado
              </li>
            </ul>
          </>
        ) : (
          <p className="text-muted">No hay docentes activos. Administración los agrega en «Docentes».</p>
        )}
      </section>

      <dialog ref={dialog} className="confirm-dialog propose-dialog" aria-labelledby="propose-title">
        {slot ? (
          <div className="propose-body">
            <header className="propose-head">
              <div>
                <p className="page-eyebrow">Proponer para un tribunal</p>
                <h2 id="propose-title">{teacher}</h2>
                <p className="propose-slot">
                  <CalendarClock aria-hidden="true" /> Libre el {longDay(slot.date).toLowerCase()}, de {hourLabel(slot.hour)} a{" "}
                  {hourLabel(slot.hour + 1)}
                </p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => dialog.current?.close()} aria-label="Cerrar">
                <X aria-hidden="true" />
              </button>
            </header>

            {board.candidates.length === 0 ? (
              <p className="text-muted">No hay temas aprobados esperando tribunal.</p>
            ) : (
              <>
                <div className="field">
                  <label className="field-label" htmlFor="propose-topic">
                    Tema
                  </label>
                  <SearchSelect
                    id="propose-topic"
                    name="topic"
                    value={topic === "" ? "" : String(topic)}
                    options={board.candidates.map((item) => {
                      const missing = missingForPublish(item.draft);
                      return {
                        value: String(item.registrationId),
                        label: item.title,
                        detail: `${item.student} · ${item.career} · ${
                          item.draftId ? (missing.length ? `borrador, falta ${missing.join(", ")}` : "borrador listo") : "sin tribunal"
                        }`,
                      };
                    })}
                    onChange={(option) => chooseTopic(board.candidates.find((item) => String(item.registrationId) === option?.value))}
                    placeholder="Busca por tema, estudiante o carrera"
                    emptyText="Ningún tema coincide."
                  />
                  {candidate ? (
                    <small className="field-hint">
                      {candidate.student} · {candidate.career}
                    </small>
                  ) : null}
                </div>

                {candidate && placed ? (
                  <>
                    <fieldset className="propose-roles">
                      <legend className="field-label">Como</legend>
                      {ROLE_KEYS.map((key) => {
                        const occupant = candidate.draft[key];
                        const mine = occupant === teacher;
                        return (
                          <label key={key} className={`propose-role${role === key ? " is-selected" : ""}`}>
                            <input type="radio" name="propose-role" value={key} checked={role === key} onChange={() => setRole(key)} />
                            <span>
                              <strong>{ROLE_LABELS[key]}</strong>
                              <small className={occupant && !mine ? "is-taken" : undefined}>
                                {mine ? "Ya está aquí" : occupant ? `Hoy: ${occupant}` : "Libre"}
                              </small>
                            </span>
                          </label>
                        );
                      })}
                    </fieldset>

                    {placed.replaced || placed.movedFrom ? (
                      <div className="alert alert-warning" role="status">
                        <TriangleAlert aria-hidden="true" />
                        <strong>
                          {placed.replaced
                            ? `Reemplaza a ${placed.replaced} como ${ROLE_LABELS[role].toLowerCase()}.`
                            : `${teacher} pasa de ${ROLE_LABELS[placed.movedFrom!].toLowerCase()} a ${ROLE_LABELS[role].toLowerCase()}.`}
                        </strong>
                        <span>
                          {[
                            placed.replaced ? `${placed.replaced} sale del borrador.` : "",
                            placed.movedFrom
                              ? `Una persona no puede tener dos roles: ${ROLE_LABELS[placed.movedFrom].toLowerCase()} queda libre.`
                              : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        </span>
                      </div>
                    ) : null}
                    {tutorNote ? (
                      <div className="alert alert-info" role="status">
                        <TriangleAlert aria-hidden="true" />
                        <strong>Revisa el rol</strong>
                        <span>{tutorNote}</span>
                      </div>
                    ) : null}

                    <label className="choice propose-use-slot">
                      <input type="checkbox" checked={useSlot} onChange={(event) => setUseSlot(event.target.checked)} />
                      <span>
                        Usar este día y hora para la defensa
                        <small>
                          {candidate.draft.defenseDate
                            ? `Hoy el borrador dice ${longDay(candidate.draft.defenseDate).toLowerCase()}, ${candidate.draft.defenseTime}.`
                            : "El borrador aún no tiene fecha."}
                        </small>
                      </span>
                    </label>

                    {problems.length ? (
                      <div className="alert alert-error" role="alert">
                        <TriangleAlert aria-hidden="true" />
                        <strong>
                          {useSlot ? "Esa hora no sirve para todo el tribunal" : "La hora del borrador no sirve con este cambio"}
                        </strong>
                        <ul>
                          {problems.map((problem) => (
                            <li key={problem}>{problem}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {warnings.length ? (
                      <ul className="alert alert-info propose-warnings">
                        {warnings.map((warning) => (
                          <li key={warning}>{warning}</li>
                        ))}
                      </ul>
                    ) : null}
                  </>
                ) : null}

                {error ? (
                  <p className="field-error" role="alert">
                    {error}
                  </p>
                ) : null}
                <div className="propose-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => dialog.current?.close()}>
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={pending || !candidate || problems.length > 0 || unchanged}
                    onClick={() => propose(true)}
                  >
                    <ExternalLink aria-hidden="true" /> Agregar y abrir
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={pending || !candidate || problems.length > 0 || unchanged}
                    onClick={() => propose(false)}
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
