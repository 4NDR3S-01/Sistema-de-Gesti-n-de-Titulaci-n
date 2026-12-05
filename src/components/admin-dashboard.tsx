import Link from "next/link";
import { getResultsBoard } from "@/lib/services/defense-results";
import { ChevronRight, FileSpreadsheet, TriangleAlert, UserCog } from "lucide-react";
import { NewStudentButton } from "@/components/new-student-button";
import { TeacherDialogButton } from "@/components/teachers/teacher-dialog";
import { listCareers } from "@/lib/data/catalogs";
import { getAdminDashboard } from "@/lib/data/metrics";

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const n = (value: number) => value.toLocaleString("es-EC");
const plural = (value: number, one: string, many: string) => `${n(value)} ${value === 1 ? one : many}`;

/** Panel del administrador: estadísticas del sistema y accesos para agregar lo importante. */
export async function AdminDashboard() {
  const [data, careers, results] = await Promise.all([getAdminDashboard(), listCareers({ onlyActive: true }), getResultsBoard()]);
  const { students, teachers, staff, pat, defenses } = data;
  const sent = pat.pending + pat.returned + pat.approved;
  const maxCareer = Math.max(1, ...data.byCareer.map((row) => row.students));
  const maxMonth = Math.max(1, ...data.byMonth.map((row) => row.defenses));
  const thisMonth = data.byMonth.at(-2)?.month;

  const tiles = [
    { label: "Estudiantes activos", value: students.active, note: `de ${n(students.total)} registrados`, href: "/estudiantes" },
    {
      label: "Docentes activos",
      value: teachers.active,
      note: teachers.inactive ? `${n(teachers.inactive)} inactivos` : "todos activos",
      href: "/docentes",
    },
    {
      label: "Personal",
      value: staff.admins + staff.secretaries,
      note: `${plural(staff.secretaries, "secretaria", "secretarías")} · ${plural(staff.admins, "admin.", "admins.")}`,
      href: "/admin/usuarios",
    },
    {
      label: "Defensas este mes",
      value: defenses.thisMonth,
      note: `${n(defenses.next7)} en los próximos 7 días`,
      href: "/tribunales/calendario",
    },
  ];

  const attention = [
    {
      count: pat.pending,
      text: (c: number) => `${plural(c, "tema espera", "temas esperan")} revisión de secretaría`,
      href: "/aprobacion-pat-2?estado=PENDING",
    },
    {
      count: defenses.waiting,
      text: (c: number) => `${plural(c, "tema aprobado", "temas aprobados")} sin tribunal publicado`,
      href: "/tribunales",
    },
    {
      count: results.filter((item) => item.state === "TO_RECORD").length,
      text: (c: number) => `${plural(c, "defensa realizada", "defensas realizadas")} sin nota registrada`,
      href: "/tribunales/resultados",
    },
    {
      count: results.filter((item) => item.state === "NEEDS_DATE").length,
      text: (c: number) => `${plural(c, "estudiante reprobado espera", "estudiantes reprobados esperan")} su nueva defensa`,
      href: "/tribunales/resultados",
    },
    { count: teachers.noSchedule, text: (c: number) => `${plural(c, "docente", "docentes")} sin horario de clases`, href: "/docentes" },
    { count: teachers.noTitle, text: (c: number) => `${plural(c, "docente", "docentes")} sin título académico`, href: "/docentes" },
    {
      count: teachers.noEmail,
      text: (c: number) => `${plural(c, "docente", "docentes")} sin correo (no reciben convocatorias)`,
      href: "/docentes",
    },
    {
      count: students.noPassword,
      text: (c: number) => `${plural(c, "estudiante importado", "estudiantes importados")} aún sin crear su contraseña`,
      href: "/estudiantes",
    },
    {
      count: students.incomplete,
      text: (c: number) => `${plural(c, "estudiante", "estudiantes")} con sus datos personales incompletos`,
      href: "/estudiantes",
    },
    {
      count: staff.inactive,
      text: (c: number) => `${plural(c, "cuenta del personal desactivada", "cuentas del personal desactivadas")}`,
      href: "/admin/usuarios?estado=inactive",
    },
  ].filter((item) => item.count > 0);

  return (
    <>
      <section className="admin-actions" aria-label="Agregar">
        <NewStudentButton careers={careers} />
        <TeacherDialogButton className="btn btn-secondary" />
        <Link className="btn btn-secondary" href="/admin/usuarios/nuevo">
          <UserCog aria-hidden="true" /> Nuevo personal
        </Link>
        <Link className="btn btn-secondary" href="/admin/importar">
          <FileSpreadsheet aria-hidden="true" /> Importar desde Excel
        </Link>
      </section>

      <section className="stat-grid" aria-label="Indicadores">
        {tiles.map((tile) => (
          <Link className="stat-tile" href={tile.href} key={tile.label}>
            <span>
              {tile.label} <ChevronRight className="stat-tile-go" aria-hidden="true" />
            </span>
            <strong>{n(tile.value)}</strong>
            <small className="stat-tile-note">{tile.note}</small>
          </Link>
        ))}
      </section>

      {/* Filas de dos tarjetas de igual alto: primero lo que hay que atender, luego las cifras y al final la tendencia. */}
      <div className="dash-pairs">
        <section className="panel-card" aria-labelledby="attention-title">
          <header className="panel-card-head">
            <h2 id="attention-title">Por atender</h2>
          </header>
          {attention.length ? (
            <ul className="link-list">
              {attention.map((item) => (
                <li key={item.href + item.count + item.text(item.count)}>
                  <Link className="link-row is-compact" href={item.href}>
                    <span className="link-row-icon is-warning" aria-hidden="true">
                      <TriangleAlert />
                    </span>
                    <span className="link-row-text">
                      <strong>{item.text(item.count)}</strong>
                    </span>
                    <ChevronRight className="link-row-chevron" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="panel-card-body text-muted">Todo está al día.</p>
          )}
        </section>
        <section className="panel-card" aria-labelledby="pat-title">
          <header className="panel-card-head is-stacked">
            <h2 id="pat-title">Registros PAT 2</h2>
            <p className="text-muted">
              {plural(sent, "enviado", "enviados")} y {n(pat.draft)} en preparación
            </p>
          </header>
          <ul className="bar-list">
            {[
              { label: "Por revisar", value: pat.pending, tone: "warning" },
              { label: "Devueltos con observaciones", value: pat.returned, tone: "danger" },
              { label: "Aprobados", value: pat.approved, tone: "success" },
            ].map((row) => (
              <li key={row.label}>
                <div>
                  <span>{row.label}</span>
                  <strong>{n(row.value)}</strong>
                </div>
                <span className={`bar-track is-${row.tone}`} aria-hidden="true">
                  <span style={{ width: `${sent ? (row.value / sent) * 100 : 0}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="dash-pairs">
        <section className="panel-card" aria-labelledby="career-title">
          <header className="panel-card-head is-stacked">
            <h2 id="career-title">Estudiantes por carrera</h2>
            <p className="text-muted">La parte oscura de cada barra son los que ya tienen su tema aprobado.</p>
          </header>
          {data.byCareer.length ? (
            <ul className="bar-list">
              {data.byCareer.map((row) => (
                <li key={row.career}>
                  <div>
                    <span>{row.career}</span>
                    <strong>
                      {n(row.students)} <span className="text-muted">· {n(row.approved)} aprobados</span>
                    </strong>
                  </div>
                  <span className="bar-track is-stacked" aria-hidden="true">
                    <span style={{ width: `${(row.students / maxCareer) * 100}%` }}>
                      <span style={{ width: `${row.students ? (row.approved / row.students) * 100 : 0}%` }} />
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="panel-card-body text-muted">Aún no hay carreras activas.</p>
          )}
        </section>
        <section className="panel-card" aria-labelledby="tribunal-title">
          <header className="panel-card-head">
            <h2 id="tribunal-title">Tribunales</h2>
            <Link className="btn btn-ghost btn-sm" href="/tribunales">
              Abrir
            </Link>
          </header>
          <dl className="mini-stats">
            <div>
              <dt>Sin tribunal</dt>
              <dd>{n(defenses.waiting)}</dd>
            </div>
            <div>
              <dt>En borrador</dt>
              <dd>{n(defenses.drafts)}</dd>
            </div>
            <div>
              <dt>Esta semana</dt>
              <dd>{n(defenses.next7)}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="panel-card" aria-labelledby="month-title">
        <header className="panel-card-head is-stacked">
          <h2 id="month-title">Defensas por mes</h2>
          <p className="text-muted">{plural(defenses.done, "defensa realizada", "defensas realizadas")} en total.</p>
        </header>
        <ol className="month-chart">
          {data.byMonth.map((row) => (
            <li key={row.month} className={row.month === thisMonth ? "is-current" : undefined}>
              <strong>{row.defenses}</strong>
              <span className="month-bar" style={{ height: `${Math.max(4, (row.defenses / maxMonth) * 100)}%` }} aria-hidden="true" />
              <small>{MONTHS[Number(row.month.slice(5)) - 1]}</small>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
