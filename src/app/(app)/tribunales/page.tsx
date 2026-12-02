import type { Metadata } from "next";
import { FlashToast } from "@/components/toast";
import Link from "next/link";
import { CalendarDays, Gavel } from "lucide-react";
import { createTribunalAction, deleteTribunalAction } from "@/app/(app)/tribunales/actions";
import { ConfirmButton } from "@/components/form-controls";
import { TribunalForm } from "@/components/tribunal-form";
import { EmptyState, PageHeader, searchParam } from "@/components/ui";
import { listTeachers } from "@/lib/data/teachers";
import { listApprovedWithoutTribunal, listTribunals } from "@/lib/data/tribunals";
import { longDate } from "@/lib/labels";
import { requireUser } from "@/lib/current-user";
import { staffRoles } from "@/lib/auth-roles";

export const metadata: Metadata = { title: "Tribunales de defensa" };

const flashMessages: Record<string, string> = {
  asignado: "Tribunal asignado. Los integrantes ya ven la convocatoria en su panel.",
  eliminado: "Convocatoria eliminada. El tema vuelve a la lista de pendientes.",
};

export default async function TribunalPage(props: PageProps<"/tribunales">) {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  await requireUser(staffRoles);
  const params = await props.searchParams;
  const ok = searchParam(params.ok);
  const preselected = Number(searchParam(params.registro)) || undefined;
  // Pestañas: lo más consultado (las defensas programadas) se ve primero, sin desplazarse.
  const view = searchParam(params.vista) === "asignar" || preselected ? "asignar" : "programadas";
  const search = (searchParam(params.q) ?? "").trim();
  const [candidates, tribunals, teachers] = await Promise.all([listApprovedWithoutTribunal(), listTribunals(), listTeachers({ onlyActive: true })]);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guayaquil" }).format(new Date());
  const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const matching = search
    ? tribunals.filter((row) =>
        normalize([row.student_name, row.title, row.place, row.tutor, row.president, row.member_one, row.member_two].join(" ")).includes(normalize(search)),
      )
    : tribunals;
  const upcoming = matching.filter((row) => row.defense_date >= today).sort((a, b) => a.defense_date.localeCompare(b.defense_date) || a.defense_time.localeCompare(b.defense_time));
  const past = matching.filter((row) => row.defense_date < today);
  const renderTable = (rows: typeof tribunals, id: string, heading: string, empty: string) => (
    <section className="panel-card" aria-labelledby={`${id}-title`}>
      <header className="panel-card-head">
        <h2 id={`${id}-title`}>{heading}</h2>
        <span className="text-muted tabular" style={{ fontSize: 13 }}>
          {rows.length}
        </span>
      </header>
      {rows.length === 0 ? (
        <EmptyState icon={CalendarDays} title="Sin defensas">
          {empty}
        </EmptyState>
      ) : (
        <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Estudiante</th>
                  <th scope="col">Defensa</th>
                  <th scope="col">Tribunal</th>
                  <th scope="col">
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td data-label="Estudiante" className="cell-title">
                      <strong style={{ fontWeight: 600 }}>{row.student_name}</strong>
                      <small>{row.title}</small>
                    </td>
                    <td data-label="Defensa">
                      <span style={{ color: row.defense_date < today ? "var(--muted)" : undefined }}>
                        {longDate(row.defense_date)}
                      </span>
                      <small>
                        {row.defense_time}, {row.place}
                      </small>
                    </td>
                    <td data-label="Tribunal">
                      {row.president}
                      <small>
                        {row.member_one}; {row.member_two}
                      </small>
                      <small>Observador/a: {row.tutor}</small>
                    </td>
                    <td className="cell-actions">
                      <form action={deleteTribunalAction.bind(null, row.id)}>
                        <ConfirmButton
                          className="btn btn-danger-ghost btn-sm"
                          message={`¿Eliminar la convocatoria de ${row.student_name}? Podrás asignarla de nuevo.`}
                        >
                          Eliminar
                        </ConfirmButton>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
      )}
    </section>
  );

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Secretaría"
        title="Tribunales de defensa"
        description="Asigna el tribunal y la convocatoria de los estudiantes con tema aprobado."
      />

      <FlashToast message={ok ? flashMessages[ok] : undefined} />

      <nav className="tabs" aria-label="Secciones de tribunales">
        <Link href="/tribunales" aria-current={view === "programadas" ? "page" : undefined}>
          Defensas programadas <span className="tab-count">{upcoming.length}</span>
        </Link>
        <Link href="/tribunales?vista=asignar" aria-current={view === "asignar" ? "page" : undefined}>
          Asignar tribunal <span className="tab-count">{candidates.length}</span>
        </Link>
      </nav>

      {view === "asignar" ? (
        <>
      {candidates.length === 0 ? (
          <section className="panel-card">
            <EmptyState icon={Gavel} title="No hay temas esperando tribunal">
              Cuando apruebes un registro PAT 2 podrás asignar aquí su tribunal.{" "}
              <Link href="/aprobacion-pat-2">Ir a la bandeja de aprobación</Link>.
            </EmptyState>
          </section>
        ) : (
          <TribunalForm
            action={createTribunalAction}
            candidates={candidates}
            preselected={preselected}
            minDate={today}
            teachers={teachers}
          />
        )}
  
          </>
      ) : (
        <>
          <form className="search-row" role="search">
            <label className="sr-only" htmlFor="tribunal-q">
              Buscar defensa
            </label>
            <input id="tribunal-q" name="q" type="search" defaultValue={search} placeholder="Busca por estudiante, tema, lugar o docente" />
            <button className="btn btn-secondary" type="submit">
              Buscar
            </button>
            {search ? (
              <Link className="btn btn-ghost" href="/tribunales">
                Limpiar
              </Link>
            ) : null}
          </form>
          {renderTable(upcoming, "upcoming", "Próximas defensas", search ? "Ninguna defensa próxima coincide con la búsqueda." : "No hay defensas próximas. Asígnalas en la pestaña «Asignar tribunal».")}
          {past.length ? renderTable(past, "past", "Defensas ya realizadas", "") : null}
        </>
      )}
    </div>
  );
}
