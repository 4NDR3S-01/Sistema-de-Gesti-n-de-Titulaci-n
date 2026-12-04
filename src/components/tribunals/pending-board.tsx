"use client";

import { useEffect, useState } from "react";
import { CalendarClock, ChevronLeft, ChevronRight, Gavel, PencilLine, Search, Trash2, TriangleAlert, UserRound } from "lucide-react";
import { deleteTribunalAction } from "@/app/(app)/tribunales/actions";
import { ConfirmButton } from "@/components/form-controls";
import { EmptyState } from "@/components/ui";
import { AssignDialog, type AssignTarget } from "@/components/tribunals/assign-dialog";
import { longDay } from "@/components/tribunals/dates";
import { defenseConflicts } from "@/lib/schedule-rules";
import { activeOf, busyOf, missingForPublish, type Board, type BoardCandidate } from "@/lib/tribunal-board";

type Filter = "all" | "new" | "draft" | "alert";
const PAGE_SIZE = 12;

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Temas aprobados que esperan tribunal: lista compacta con filtros, páginas y la ventana para asignar. */
export function PendingBoard({ board, open }: { board: Board; open?: number }) {
  const [target, setTarget] = useState<AssignTarget | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [career, setCareer] = useState("");
  const [page, setPage] = useState(1);
  const busy = busyOf(board);

  const start = (candidate: BoardCandidate) =>
    setTarget({
      registrationId: candidate.registrationId,
      student: candidate.student,
      title: candidate.title,
      career: candidate.career,
      requestedTutor: candidate.requestedTutor,
      fields: candidate.draft,
      mode: "assign",
    });

  // ?registro=ID (desde Aprobación o Disponibilidad) abre directamente su ventana.
  useEffect(() => {
    const candidate = open ? board.candidates.find((item) => item.registrationId === open) : undefined;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- abrir la ventana pedida en la dirección
    if (candidate) start(candidate);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al llegar a la página
  }, [open]);

  // Cada tema con lo que se muestra de él (avance, choques, espera), calculado una sola vez.
  const rows = board.candidates.map((candidate) => {
    const missing = missingForPublish(candidate.draft);
    const block = candidate.draftId ? board.defenses.find((item) => item.id === candidate.draftId) : undefined;
    const { defenseDate: date, defenseTime: time } = candidate.draft;
    const expired = Boolean(
      date && time && (date < board.now.date || (date === board.now.date && Number(time.slice(0, 2)) <= board.now.hour)),
    );
    const conflicts = block ? defenseConflicts(block, busy, board.now, activeOf(board)) : [];
    const waiting = candidate.approvedAt
      ? Math.max(0, Math.floor((Date.parse(`${board.now.date}T12:00:00Z`) - Date.parse(candidate.approvedAt)) / 86_400_000))
      : null;
    const alert = expired ? "La hora apartada ya pasó: elige otra." : conflicts.length ? `Choque nuevo: ${conflicts.join(" ")}` : null;
    return { candidate, missing, alert, waiting };
  });

  const counts = {
    all: rows.length,
    new: rows.filter((row) => !row.candidate.draftId).length,
    draft: rows.filter((row) => row.candidate.draftId).length,
    alert: rows.filter((row) => row.alert).length,
  };
  const careers = [...new Set(board.candidates.map((item) => item.career))].sort();
  const shown = rows
    .filter((row) =>
      filter === "new"
        ? !row.candidate.draftId
        : filter === "draft"
          ? Boolean(row.candidate.draftId)
          : filter === "alert"
            ? Boolean(row.alert)
            : true,
    )
    .filter((row) => !career || row.candidate.career === career)
    .filter(
      (row) =>
        !search ||
        normalize(`${row.candidate.student} ${row.candidate.title} ${row.candidate.career} ${row.candidate.requestedTutor ?? ""}`).includes(
          normalize(search),
        ),
    )
    // Primero lo que tiene un problema; luego lo que lleva más tiempo esperando.
    .sort((a, b) => Number(Boolean(b.alert)) - Number(Boolean(a.alert)) || (b.waiting ?? 0) - (a.waiting ?? 0));
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const tabs: { key: Filter; label: string; count: number }[] = [
    { key: "all", label: "Todos", count: counts.all },
    { key: "new", label: "Sin tribunal", count: counts.new },
    { key: "draft", label: "Borradores", count: counts.draft },
    ...(counts.alert ? [{ key: "alert" as const, label: "Con aviso", count: counts.alert }] : []),
  ];

  return (
    <>
      <div className="board-toolbar">
        <label className="toolbar-search">
          <span className="sr-only">Buscar tema</span>
          <Search aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Buscar estudiante, tema o tutor"
          />
        </label>
        <div className="segmented" role="tablist" aria-label="Mostrar">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={filter === tab.key}
              className={tab.key === "alert" ? "is-alert" : undefined}
              onClick={() => {
                setFilter(tab.key);
                setPage(1);
              }}
            >
              {tab.label} <span className="segmented-count">{tab.count}</span>
            </button>
          ))}
        </div>
        {careers.length > 1 ? (
          <label className="toolbar-select">
            <span className="sr-only">Carrera</span>
            <select
              value={career}
              onChange={(event) => {
                setCareer(event.target.value);
                setPage(1);
              }}
            >
              <option value="">Todas las carreras</option>
              {careers.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      {shown.length === 0 ? (
        <EmptyState icon={Gavel} title={rows.length ? "Sin resultados" : "Todo asignado"}>
          {rows.length
            ? "Ningún tema coincide con la búsqueda o el filtro."
            : "Cuando apruebes un tema aparecerá aquí para asignarle tribunal."}
        </EmptyState>
      ) : (
        <>
          <ul className="pending-list">
            {visible.map(({ candidate, missing, alert, waiting }) => (
              <li
                key={candidate.registrationId}
                className={`pending-row${candidate.draftId ? " is-draft" : ""}${alert ? " has-alert" : ""}`}
              >
                <div className="pending-row-main">
                  <p className="pending-row-name">
                    <strong>{candidate.student}</strong>
                    <span className={`badge ${candidate.draftId ? "badge-info" : "badge-warning"}`}>
                      {candidate.draftId ? "Borrador" : "Sin tribunal"}
                    </span>
                  </p>
                  <p className="pending-row-title" title={candidate.title}>
                    {candidate.title}
                  </p>
                  <p className="pending-row-meta">
                    {candidate.career}
                    {candidate.requestedTutor ? (
                      <>
                        {" · "}
                        <UserRound aria-hidden="true" /> {candidate.requestedTutor}
                      </>
                    ) : null}
                  </p>
                  {alert ? (
                    <p className="pending-alert" role="status">
                      <TriangleAlert aria-hidden="true" />
                      <span>{alert}</span>
                    </p>
                  ) : null}
                </div>

                <div className="pending-row-state">
                  {candidate.draftId ? (
                    <>
                      <div
                        className="progress-bar"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={6}
                        aria-valuenow={6 - missing.length}
                        aria-label="Avance del borrador"
                      >
                        <span style={{ width: `${((6 - missing.length) / 6) * 100}%` }} />
                      </div>
                      <small>{missing.length ? `Falta: ${missing.join(", ")}` : "Listo para publicar"}</small>
                      {candidate.draft.defenseDate ? (
                        <small className="pending-slot">
                          <CalendarClock aria-hidden="true" /> {longDay(candidate.draft.defenseDate)}, {candidate.draft.defenseTime}
                        </small>
                      ) : null}
                    </>
                  ) : waiting !== null ? (
                    <small className={waiting >= 7 ? "waiting is-late" : "waiting"}>
                      {waiting === 0 ? "Aprobado hoy" : `Espera hace ${waiting} ${waiting === 1 ? "día" : "días"}`}
                    </small>
                  ) : null}
                </div>

                <div className="pending-row-actions">
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => start(candidate)}>
                    {candidate.draftId ? <PencilLine aria-hidden="true" /> : <Gavel aria-hidden="true" />}
                    {candidate.draftId ? (missing.length ? "Continuar" : "Publicar") : "Asignar"}
                  </button>
                  {candidate.draftId ? (
                    <form action={deleteTribunalAction.bind(null, candidate.draftId, "/tribunales")}>
                      <ConfirmButton
                        className="btn btn-ghost btn-sm"
                        title="¿Descartar el borrador?"
                        message="Se libera el horario apartado. El estudiante no recibe ningún aviso."
                        confirmLabel="Descartar"
                      >
                        <Trash2 aria-hidden="true" /> Descartar
                      </ConfirmButton>
                    </form>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          {pages > 1 ? (
            <nav className="pagination" aria-label="Paginación">
              <button type="button" className="btn btn-secondary btn-sm" disabled={current === 1} onClick={() => setPage(current - 1)}>
                <ChevronLeft aria-hidden="true" /> Anterior
              </button>
              <span className="pagination-info">
                {(current - 1) * PAGE_SIZE + 1}–{Math.min(current * PAGE_SIZE, shown.length)} de {shown.length}
              </span>
              <button type="button" className="btn btn-secondary btn-sm" disabled={current === pages} onClick={() => setPage(current + 1)}>
                Siguiente <ChevronRight aria-hidden="true" />
              </button>
            </nav>
          ) : null}
        </>
      )}

      <AssignDialog
        target={target}
        teachers={board.teachers}
        busy={busy}
        places={board.places}
        now={board.now}
        onClose={() => setTarget(null)}
      />
    </>
  );
}
