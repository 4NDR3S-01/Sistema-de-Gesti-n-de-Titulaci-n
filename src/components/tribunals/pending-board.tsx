"use client";

import { useEffect, useState } from "react";
import { CalendarClock, Gavel, PencilLine, Search, Trash2, TriangleAlert, UserRound } from "lucide-react";
import { deleteTribunalAction } from "@/app/(app)/tribunales/actions";
import { ConfirmButton } from "@/components/form-controls";
import { EmptyState } from "@/components/ui";
import { AssignDialog, type AssignTarget } from "@/components/tribunals/assign-dialog";
import { longDay } from "@/components/tribunals/dates";
import { defenseConflicts } from "@/lib/schedule-rules";
import { activeOf, busyOf, missingForPublish, type Board, type BoardCandidate } from "@/lib/tribunal-board";

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Temas aprobados que esperan tribunal: tarjetas con su avance y la ventana para asignar. */
export function PendingBoard({ board, open }: { board: Board; open?: number }) {
  const [target, setTarget] = useState<AssignTarget | null>(null);
  const [search, setSearch] = useState("");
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

  const shown = search
    ? board.candidates.filter((item) => normalize(`${item.student} ${item.title} ${item.career}`).includes(normalize(search)))
    : board.candidates;
  const drafts = board.candidates.filter((item) => item.draftId).length;

  return (
    <>
      <div className="board-toolbar">
        <label className="toolbar-search">
          <span className="sr-only">Buscar tema</span>
          <Search aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por estudiante, tema o carrera"
          />
        </label>
        <p className="text-muted">
          {board.candidates.length} {board.candidates.length === 1 ? "tema espera" : "temas esperan"} tribunal
          {drafts ? `, ${drafts} en borrador` : ""}.
        </p>
      </div>

      {shown.length === 0 ? (
        <EmptyState icon={Gavel} title={search ? "Sin resultados" : "Todo asignado"}>
          {search ? "Ningún tema coincide con la búsqueda." : "Cuando apruebes un tema aparecerá aquí para asignarle tribunal."}
        </EmptyState>
      ) : (
        <ul className="pending-grid">
          {shown.map((candidate) => {
            const missing = missingForPublish(candidate.draft);
            const done = 6 - missing.length;
            const block = candidate.draftId ? board.defenses.find((item) => item.id === candidate.draftId) : undefined;
            const { defenseDate: date, defenseTime: time } = candidate.draft;
            const expired = Boolean(
              date && time && (date < board.now.date || (date === board.now.date && Number(time.slice(0, 2)) <= board.now.hour)),
            );
            const conflicts = block ? defenseConflicts(block, busy, board.now, activeOf(board)) : [];
            const waiting = candidate.approvedAt
              ? Math.max(0, Math.floor((Date.parse(`${board.now.date}T12:00:00Z`) - Date.parse(candidate.approvedAt)) / 86_400_000))
              : null;
            return (
              <li key={candidate.registrationId} className={`pending-card${candidate.draftId ? " is-draft" : ""}`}>
                <div className="pending-card-top">
                  <span className={`badge ${candidate.draftId ? "badge-info" : "badge-warning"}`}>
                    {candidate.draftId ? "Borrador" : "Sin tribunal"}
                  </span>
                  {waiting !== null ? (
                    <small className={waiting >= 7 ? "waiting is-late" : "waiting"}>
                      {waiting === 0 ? "Aprobado hoy" : `Aprobado hace ${waiting} ${waiting === 1 ? "día" : "días"}`}
                    </small>
                  ) : null}
                </div>
                <h3>{candidate.student}</h3>
                <p className="pending-title">{candidate.title}</p>
                <p className="text-muted pending-career">{candidate.career}</p>
                {candidate.draftId ? (
                  <div className="pending-progress">
                    <div
                      className="progress-bar"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={6}
                      aria-valuenow={done}
                      aria-label="Avance del borrador"
                    >
                      <span style={{ width: `${(done / 6) * 100}%` }} />
                    </div>
                    <small>{missing.length ? `Falta: ${missing.join(", ")}` : "Listo para publicar"}</small>
                    {candidate.draft.defenseDate ? (
                      <small className="pending-slot">
                        <CalendarClock aria-hidden="true" /> {longDay(candidate.draft.defenseDate)}, {candidate.draft.defenseTime}
                      </small>
                    ) : null}
                    {expired || conflicts.length ? (
                      <div className="pending-alert" role="status">
                        <TriangleAlert aria-hidden="true" />
                        <span>{expired ? "La hora apartada ya pasó: elige otra." : `Choque nuevo: ${conflicts.join(" ")}`}</span>
                      </div>
                    ) : null}
                  </div>
                ) : candidate.requestedTutor ? (
                  <p className="pending-tutor">
                    <UserRound aria-hidden="true" /> Tutor/a sugerido: {candidate.requestedTutor}
                  </p>
                ) : null}
                <div className="pending-actions">
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => start(candidate)}>
                    {candidate.draftId ? <PencilLine aria-hidden="true" /> : <Gavel aria-hidden="true" />}
                    {candidate.draftId ? (missing.length ? "Continuar" : "Revisar y publicar") : "Asignar"}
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
            );
          })}
        </ul>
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
