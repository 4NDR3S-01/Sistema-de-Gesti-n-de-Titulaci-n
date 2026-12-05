"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarClock, ChevronLeft, ChevronRight, ClipboardCheck, MapPin, PencilLine, Search, Trash2, TriangleAlert, X } from "lucide-react";
import { deleteTribunalAction } from "@/app/(app)/tribunales/actions";
import { ConfirmButton } from "@/components/form-controls";
import { AssignDialog, type AssignTarget } from "@/components/tribunals/assign-dialog";
import { MemoDownload } from "@/components/tribunals/memo-download";
import { dayLabel, longDay } from "@/components/tribunals/dates";
import { addDays, defenseConflicts, DEFENSE_HOURS, FIRST_HOUR, hourLabel, mondayOf, weekDates } from "@/lib/schedule-rules";
import { activeOf, busyOf, fieldsOf, type Board, type BoardDefense } from "@/lib/tribunal-board";

const ROW = 52;
const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const endOf = (time: string) => hourLabel(Number(time.slice(0, 2)) + 1);
const ROLE_LABELS = ["Tutor/a (observador/a)", "Presidente/a", "Evaluador/a 1", "Evaluador/a 2"];

/** Semanas (lunes) cuyos días hábiles tocan el mes de `date`. */
function monthWeeks(date: string): string[] {
  const [y, m] = date.split("-").map(Number);
  const first = `${date.slice(0, 7)}-01`;
  const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const weeks: string[] = [];
  for (let monday = mondayOf(first); monday <= last; monday = addDays(monday, 7)) {
    if (addDays(monday, 4) >= first) weeks.push(monday);
  }
  return weeks;
}

/** Calendario de defensas: semana (o un día en el celular) y mes. Tocar una defensa abre su detalle. */
const targetOf = (item: BoardDefense): AssignTarget => ({
  registrationId: item.registrationId,
  student: item.student,
  title: item.title,
  career: item.career,
  requestedTutor: null,
  fields: fieldsOf(item),
  mode: item.status === "PUBLISHED" ? "reschedule" : "assign",
});

export function DefenseCalendar({ board, careers, reschedule }: { board: Board; careers: string[]; reschedule?: number }) {
  const [view, setView] = useState<"week" | "month">("week");
  const [anchor, setAnchor] = useState(board.now.date);
  const [day, setDay] = useState(() => Math.min(4, Math.max(0, new Date(`${board.now.date}T12:00:00Z`).getUTCDay() - 1)));
  const [drafts, setDrafts] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<BoardDefense | null>(null);
  // Desde Resultados («Programar nueva defensa») se abre directamente la reprogramación.
  const [target, setTarget] = useState<AssignTarget | null>(() => {
    const item = reschedule ? board.defenses.find((defense) => defense.registrationId === reschedule && defense.status === "PUBLISHED") : null;
    return item ? targetOf(item) : null;
  });
  const detail = useRef<HTMLDialogElement>(null);
  const busy = useMemo(() => busyOf(board), [board]);
  // Defensas próximas que ahora chocan (cambió un horario, un permiso, un feriado o un docente se desactivó).
  const conflicts = useMemo(
    () => new Map(board.defenses.map((item) => [item.id, defenseConflicts(item, busy, board.now, activeOf(board))])),
    [board, busy],
  );
  const conflictCount = [...conflicts.values()].filter((list) => list.length).length;
  const closedOn = (date: string) => board.closed.find((day) => day.date === date);

  const scheduled = useMemo(
    () =>
      board.defenses.filter(
        (item) =>
          item.date &&
          item.time &&
          (drafts || item.status === "PUBLISHED") &&
          (!search ||
            normalize([item.student, item.title, item.place ?? "", ...item.people.map((p) => p ?? "")].join(" ")).includes(
              normalize(search),
            )),
      ),
    [board.defenses, drafts, search],
  );
  const onDate = (date: string) => scheduled.filter((item) => item.date === date).sort((a, b) => a.time!.localeCompare(b.time!));

  const monday = mondayOf(anchor);
  const days = weekDates(monday);
  const weekCount = days.reduce((sum, date) => sum + onDate(date).length, 0);

  const move = (step: number) => {
    if (view === "week") setAnchor(addDays(monday, step * 7));
    else {
      const [y, m] = anchor.split("-").map(Number);
      const next = new Date(Date.UTC(y, m - 1 + step, 1));
      setAnchor(next.toISOString().slice(0, 10));
    }
  };
  // Al anular o descartar, la defensa desaparece del tablero: se cierra su ventana.
  useEffect(() => {
    if (open && !board.defenses.some((item) => item.id === open.id)) detail.current?.close();
  }, [board.defenses, open]);

  const isPast = (item: BoardDefense) =>
    Boolean(
      item.date &&
      item.time &&
      (item.date < board.now.date || (item.date === board.now.date && Number(item.time.slice(0, 2)) <= board.now.hour)),
    );

  const show = (item: BoardDefense) => {
    setOpen(item);
    detail.current?.showModal();
  };
  const edit = (item: BoardDefense) => {
    detail.current?.close();
    setTarget(targetOf(item));
  };

  const title =
    view === "week"
      ? `${dayLabel(days[0], { day: "numeric", month: "short" })} – ${dayLabel(days[4], { day: "numeric", month: "short", year: "numeric" })}`
      : dayLabel(anchor, { month: "long", year: "numeric" });

  return (
    <section className="panel-card calendar-card">
      <div className="calendar-toolbar">
        <div className="calendar-nav">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => move(-1)}
            aria-label={view === "week" ? "Semana anterior" : "Mes anterior"}
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <h2 aria-live="polite">{title.charAt(0).toUpperCase() + title.slice(1)}</h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => move(1)}
            aria-label={view === "week" ? "Semana siguiente" : "Mes siguiente"}
          >
            <ChevronRight aria-hidden="true" />
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAnchor(board.now.date)}>
            Hoy
          </button>
        </div>
        <div className="calendar-filters">
          <label className="toolbar-search">
            <span className="sr-only">Buscar defensa</span>
            <Search aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Estudiante, docente o lugar"
            />
          </label>
          <label className="calendar-toggle">
            <input type="checkbox" checked={drafts} onChange={(event) => setDrafts(event.target.checked)} /> Borradores
          </label>
          <div className="segmented" role="group" aria-label="Vista">
            <button type="button" aria-pressed={view === "week"} onClick={() => setView("week")}>
              Semana
            </button>
            <button type="button" aria-pressed={view === "month"} onClick={() => setView("month")}>
              Mes
            </button>
          </div>
        </div>
      </div>

      {conflictCount ? (
        <div className="alert alert-warning calendar-conflicts" role="status">
          <TriangleAlert aria-hidden="true" />
          <strong>{conflictCount === 1 ? "1 defensa tiene un choque nuevo" : `${conflictCount} defensas tienen un choque nuevo`}</strong>
          <span>Están marcadas en rojo. Ábrelas para ver el motivo y reprogramarlas.</span>
        </div>
      ) : null}

      {view === "week" ? (
        <>
          <div className="calendar-days-mobile" role="tablist" aria-label="Día">
            {days.map((date, index) => (
              <button
                key={date}
                type="button"
                role="tab"
                aria-selected={day === index}
                onClick={() => setDay(index)}
                className={date === board.now.date ? "is-today" : undefined}
              >
                <small>{dayLabel(date, { weekday: "short" })}</small>
                <b>{dayLabel(date, { day: "numeric" })}</b>
                {onDate(date).length ? <i aria-label={`${onDate(date).length} defensas`} /> : null}
              </button>
            ))}
          </div>
          <div className="week-grid" style={{ ["--row" as string]: `${ROW}px` }}>
            <div className="week-hours" aria-hidden="true">
              <span className="week-corner" />
              {[...DEFENSE_HOURS, DEFENSE_HOURS.at(-1)! + 1].map((hour) => (
                <span key={hour}>{hourLabel(hour)}</span>
              ))}
            </div>
            {days.map((date, index) => (
              <div
                key={date}
                className={`week-day${index === day ? " is-current" : ""}${date === board.now.date ? " is-today" : ""}${date < board.now.date ? " is-past" : ""}`}
              >
                <h3 className="week-day-head">
                  <small>{dayLabel(date, { weekday: "short" })}</small> <b>{dayLabel(date, { day: "numeric" })}</b>
                </h3>
                <div className="week-day-body">
                  {closedOn(date) ? <p className="week-closed">Sin actividad: {closedOn(date)!.label}</p> : null}
                  {onDate(date).map((item) => {
                    const top = ((minutes(item.time!) - FIRST_HOUR * 60) / 60) * ROW;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`defense-block${item.status === "DRAFT" ? " is-draft" : ""}${conflicts.get(item.id)?.length ? " is-conflict" : ""}`}
                        style={{ top, height: ROW - 4 }}
                        onClick={() => show(item)}
                      >
                        <strong>
                          {conflicts.get(item.id)?.length ? <TriangleAlert aria-label="Choque nuevo" /> : null}
                          <span>{item.student}</span>
                        </strong>
                        <small>
                          {item.time} · {item.place ?? "Sin lugar"}
                        </small>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <p className="calendar-summary text-muted">
            {weekCount === 0 ? "No hay defensas esta semana." : `${weekCount} ${weekCount === 1 ? "defensa" : "defensas"} esta semana.`} Las
            de borde punteado son borradores: el estudiante aún no las ve.
          </p>
        </>
      ) : (
        <div className="month-grid">
          {["lun", "mar", "mié", "jue", "vie"].map((name) => (
            <span key={name} className="month-head">
              {name}
            </span>
          ))}
          {monthWeeks(anchor).flatMap((week) =>
            weekDates(week).map((date) => {
              const items = onDate(date);
              const outside = date.slice(0, 7) !== anchor.slice(0, 7);
              return (
                <div
                  key={date}
                  className={`month-day${outside ? " is-outside" : ""}${date === board.now.date ? " is-today" : ""}${closedOn(date) ? " is-closed" : ""}`}
                  title={closedOn(date)?.label}
                >
                  <button
                    type="button"
                    className="month-day-number"
                    onClick={() => {
                      setAnchor(date);
                      setDay(weekDates(mondayOf(date)).indexOf(date));
                      setView("week");
                    }}
                    aria-label={`Ver la semana del ${longDay(date)}`}
                  >
                    {dayLabel(date, { day: "numeric" })}
                  </button>
                  {items.slice(0, 3).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`month-chip${item.status === "DRAFT" ? " is-draft" : ""}${conflicts.get(item.id)?.length ? " is-conflict" : ""}`}
                      onClick={() => show(item)}
                    >
                      <b>{item.time}</b> {item.student}
                    </button>
                  ))}
                  {items.length > 3 ? <small className="text-muted">y {items.length - 3} más</small> : null}
                </div>
              );
            }),
          )}
        </div>
      )}

      <dialog
        ref={detail}
        className="confirm-dialog defense-detail"
        aria-labelledby="defense-detail-title"
        onClose={(event) => {
          if (event.target === event.currentTarget) setOpen(null);
        }}
      >
        {open ? (
          <div className="defense-detail-body">
            <div className="subscribe-head">
              <span className={`badge ${open.status === "DRAFT" ? "badge-info" : "badge-success"}`}>
                {open.status === "DRAFT" ? "Borrador" : "Publicada"}
              </span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => detail.current?.close()} aria-label="Cerrar">
                <X aria-hidden="true" />
              </button>
            </div>
            <h2 id="defense-detail-title">{open.student}</h2>
            {conflicts.get(open.id)?.length ? (
              <div className="alert alert-error" role="status">
                <TriangleAlert aria-hidden="true" />
                <strong>Choque nuevo: reprográmala</strong>
                <ul>
                  {conflicts.get(open.id)!.map((problem) => (
                    <li key={problem}>{problem}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <p className="text-muted">{open.title}</p>
            <p className="defense-detail-when">
              <CalendarClock aria-hidden="true" /> {longDay(open.date!)}, de {open.time} a {endOf(open.time!)}
            </p>
            <p className="defense-detail-when">
              <MapPin aria-hidden="true" /> {open.place ?? "Sin lugar"}
            </p>
            <dl className="defense-detail-people">
              {[1, 2, 3, 0].map((index) => (
                <div key={index}>
                  <dt>{ROLE_LABELS[index]}</dt>
                  <dd>{open.people[index] ?? <span className="text-muted">Sin elegir</span>}</dd>
                </div>
              ))}
            </dl>
            <div className="defense-detail-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => edit(open)}>
                <PencilLine aria-hidden="true" /> {open.status === "DRAFT" ? "Continuar borrador" : "Reprogramar"}
              </button>
              {open.status === "PUBLISHED" ? (
                <Link className="btn btn-secondary btn-sm" href={`/tribunales/resultados/${open.registrationId}`}>
                  <ClipboardCheck aria-hidden="true" /> {isPast(open) ? "Resultado" : "Desistimiento"}
                </Link>
              ) : null}
              {open.status === "PUBLISHED" && isPast(open) ? (
                <small className="text-muted">Ya pasó: queda en el historial. Si no se realizó, reprográmala.</small>
              ) : (
                <form action={deleteTribunalAction.bind(null, open.id, "/tribunales/calendario")}>
                  <ConfirmButton
                    className="btn btn-danger-ghost btn-sm"
                    title={open.status === "DRAFT" ? "¿Descartar el borrador?" : "¿Anular la convocatoria?"}
                    message={
                      open.status === "DRAFT"
                        ? "Se libera el horario apartado. El estudiante no recibe ningún aviso."
                        : `Se avisará a ${open.student} y el tema vuelve a «Por asignar». Si solo cambia la fecha, usa «Reprogramar».`
                    }
                    confirmLabel={open.status === "DRAFT" ? "Descartar" : "Anular convocatoria"}
                  >
                    <Trash2 aria-hidden="true" /> {open.status === "DRAFT" ? "Descartar" : "Anular"}
                  </ConfirmButton>
                </form>
              )}
            </div>
            <MemoDownload
              key={open.id}
              tribunalId={open.id}
              defenseDate={open.date}
              today={board.now.date}
              teachers={board.teachers}
              careers={careers}
              missing={[
                ...(open.date && open.time ? [] : ["fecha y hora"]),
                ...(open.place ? [] : ["lugar"]),
                ...[1, 2, 3, 0].filter((index) => !open.people[index]).map((index) => ROLE_LABELS[index]),
              ]}
            />
          </div>
        ) : null}
      </dialog>

      <AssignDialog
        target={target}
        teachers={board.teachers}
        busy={busy}
        places={board.places}
        now={board.now}
        onClose={() => setTarget(null)}
      />
    </section>
  );
}
