import type { Metadata } from "next";
import Link from "next/link";
import { CalendarOff, CalendarX2, FileSpreadsheet, Plus, Trash2, UserRound } from "lucide-react";
import {
  addAbsenceAction,
  addClosedDayAction,
  clearDemoClassesAction,
  deleteAbsenceAction,
  deleteClosedDayAction,
  deleteTeacherAction,
  setTeacherActiveAction,
} from "@/app/(app)/docentes/actions";
import { ConfirmButton, SubmitButton } from "@/components/form-controls";
import { ScheduleEditor } from "@/components/teachers/schedule-editor";
import { TeacherDialogButton } from "@/components/teachers/teacher-dialog";
import { TeacherList } from "@/components/teachers/teacher-list";
import { FlashToast } from "@/components/toast";
import { longDay } from "@/components/tribunals/dates";
import { Badge, EmptyState, PageHeader, searchParam } from "@/components/ui";
import { requireUser } from "@/lib/current-user";
import { classSummary, listAbsences, listClasses, listClosedDays, listTeachers } from "@/lib/data/teachers";
import { listDefenseBlocks } from "@/lib/data/tribunals";
import { ecuadorNow, shortDate } from "@/lib/schedule-rules";
import { teacherKey } from "@/lib/teacher-rules";

export const metadata: Metadata = { title: "Docentes" };

const flashMessages: Record<string, string> = {
  agregado: "Docente agregado. Ahora carga su horario de clases tocando las horas en la rejilla.",
  actualizado: "Datos del docente actualizados.",
  activado: "Docente activado.",
  desactivado: "Docente desactivado: ya no aparece para elegir.",
  eliminado: "Docente eliminado del catálogo.",
  clase: "Clase agregada al horario.",
  "clase-cambiada": "Clase actualizada.",
  "clase-quitada": "Clase quitada: esa hora queda libre para defensas.",
  "ejemplo-quitado": "Se quitó el horario de ejemplo.",
  permiso: "Permiso registrado: esos días el docente cuenta como ocupado.",
  "permiso-quitado": "Permiso quitado.",
  dia: "Día sin actividad registrado: ese día no se agendan defensas.",
  "dia-quitado": "Día sin actividad quitado.",
};

const errorMessages: Record<string, string> = {
  duplicado: "Ya existe un registro con esos datos.",
  permiso: "Revisa el permiso: fechas (la de fin no antes del inicio) y motivo.",
  dia: "Revisa el día sin actividad: fecha y motivo.",
  desconocido: "No se pudo guardar. Inténtalo de nuevo.",
};

const range = (from: string, to: string) => (from === to ? shortDate(from) : `${shortDate(from)} – ${shortDate(to)}`);

export default async function TeachersPage(props: PageProps<"/docentes">) {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  await requireUser(["ADMIN"]);
  const params = await props.searchParams;
  const ok = searchParam(params.ok);
  const error = searchParam(params.error);
  const detail = searchParam(params.detalle);
  const view = searchParam(params.vista) === "dias" ? "dias" : "docentes";
  const today = ecuadorNow().date;

  const [teachers, summary, defenses] = await Promise.all([listTeachers(), classSummary(), listDefenseBlocks()]);
  const upcoming = (name: string) =>
    defenses.filter(
      (item) => (!item.date || item.date >= today) && item.people.some((person) => person && teacherKey(person) === teacherKey(name)),
    );

  const requested = Number(searchParam(params.docente));
  const current = teachers.find((teacher) => teacher.id === requested) ?? teachers.find((teacher) => teacher.is_active) ?? teachers[0];
  const [classes, absences, closed] = await Promise.all([
    current ? listClasses(current.id) : [],
    listAbsences(),
    view === "dias" ? listClosedDays() : [],
  ]);
  const mine = current ? absences.filter((absence) => absence.teacherId === current.id) : [];
  const coming = current ? upcoming(current.name) : [];
  const demo = classes.some((item) => item.isDemo);

  const items = teachers.map((teacher) => {
    const info = summary.get(teacher.id);
    const warning = !teacher.title
      ? "Falta el título"
      : !info?.count
        ? "Sin horario de clases"
        : info.demo
          ? "Horario de ejemplo"
          : !teacher.email
            ? "Sin correo"
            : null;
    return { id: teacher.id, name: teacher.name, title: teacher.title, active: teacher.is_active, classes: info?.count ?? 0, warning };
  });

  return (
    <>
      <PageHeader
        eyebrow="Administración"
        title="Docentes"
        description="Datos, horario de clases y permisos de cada docente. Secretaría los usa para armar tribunales sin choques."
        actions={
          <div className="page-actions-row">
            <Link className="btn btn-secondary" href="/admin/importar?tipo=docentes">
              <FileSpreadsheet aria-hidden="true" /> Importar desde Excel
            </Link>
            <TeacherDialogButton className="btn btn-primary" />
          </div>
        }
      />
      <FlashToast message={ok ? flashMessages[ok] : undefined} />
      <FlashToast message={error ? (detail ?? errorMessages[error] ?? errorMessages.desconocido) : undefined} tone="error" />

      <nav className="page-tabs" aria-label="Secciones de docentes">
        <Link href="/docentes" aria-current={view === "docentes" ? "page" : undefined}>
          <UserRound aria-hidden="true" /> Docentes <span className="tab-count">{teachers.length}</span>
        </Link>
        <Link href="/docentes?vista=dias" aria-current={view === "dias" ? "page" : undefined}>
          <CalendarOff aria-hidden="true" /> Días sin actividad
        </Link>
      </nav>

      {view === "dias" ? (
        <ClosedDays closed={closed} today={today} />
      ) : !current ? (
        <EmptyState icon={UserRound} title="Aún no hay docentes">
          Agrega los docentes que pueden ser tutores o integrar tribunales, o impórtalos desde Excel.
        </EmptyState>
      ) : (
        <div className="availability">
          <TeacherList teachers={items} selected={current.id} />

          <section className="panel-card teacher-detail" aria-labelledby="teacher-title">
            <header className="teacher-detail-head">
              <div>
                <h2 id="teacher-title">{current.name}</h2>
                <p className="text-muted">{current.title ?? "Sin título registrado: complétalo para que aparezca en el formato."}</p>
                <p className="text-muted">{current.email ?? "Sin correo: no recibe sus convocatorias."}</p>
                <div className="teacher-badges">
                  {!current.is_active ? <Badge tone="danger">Inactivo</Badge> : <Badge tone="success">Activo</Badge>}
                  {coming.length ? (
                    <Badge tone="info">{`${coming.length} ${coming.length === 1 ? "defensa próxima" : "defensas próximas"}`}</Badge>
                  ) : null}
                </div>
              </div>
              <div className="teacher-detail-actions">
                <TeacherDialogButton teacher={current} className="btn btn-secondary btn-sm" />
                <form action={setTeacherActiveAction.bind(null, current.id, !current.is_active)}>
                  <ConfirmButton
                    className="btn btn-ghost btn-sm"
                    title={current.is_active ? "¿Desactivar docente?" : "¿Activar docente?"}
                    message={
                      current.is_active
                        ? coming.length
                          ? `${current.name} está en ${coming.length} ${coming.length === 1 ? "defensa próxima" : "defensas próximas"} (${coming
                              .map((item) => `${item.student}${item.date ? `, ${shortDate(item.date)}` : ""}`)
                              .join("; ")}). Quedarán marcadas en Tribunales para que secretaría lo reemplace.`
                          : `${current.name} dejará de aparecer al asignar tribunales y al registrar el PAT. Los registros que ya lo tienen no cambian.`
                        : `${current.name} volverá a aparecer para elegir.`
                    }
                    confirmLabel={current.is_active ? "Desactivar" : "Activar"}
                  >
                    {current.is_active ? "Desactivar" : "Activar"}
                  </ConfirmButton>
                </form>
                <form action={deleteTeacherAction.bind(null, current.id)}>
                  <ConfirmButton
                    className="btn btn-ghost btn-sm btn-danger-text"
                    title="¿Eliminar docente?"
                    message={`Se borra ${current.name} con su horario y permisos. Su nombre queda en el historial de defensas pasadas. Si integra tribunales próximos, el sistema no lo permitirá. Escribe ELIMINAR para confirmar.`}
                    confirmLabel="Eliminar"
                    requireText="ELIMINAR"
                  >
                    <Trash2 aria-hidden="true" /> Eliminar
                  </ConfirmButton>
                </form>
              </div>
            </header>

            <section className="teacher-section" aria-labelledby="schedule-title">
              <div className="teacher-section-head">
                <h3 id="schedule-title">Horario de clases</h3>
                <p className="text-muted">Toca una hora libre para agregar una clase, o una clase para cambiarla o quitarla.</p>
              </div>
              {demo ? (
                <div className="modal-alert teacher-demo-note">
                  <span>
                    Este horario es <strong>de ejemplo</strong> (cargado para probar). Reemplázalo por el real.
                  </span>
                  <form action={clearDemoClassesAction.bind(null, current.id)}>
                    <ConfirmButton
                      className="btn btn-secondary btn-sm"
                      title="¿Quitar el horario de ejemplo?"
                      message="Se quitan las clases marcadas como ejemplo. Las que agregaste tú se conservan."
                      confirmLabel="Quitar ejemplo"
                    >
                      Quitar horario de ejemplo
                    </ConfirmButton>
                  </form>
                </div>
              ) : null}
              <ScheduleEditor
                teacherId={current.id}
                classes={classes}
                defenses={coming
                  .filter((item) => item.status === "PUBLISHED" && item.date && item.time)
                  .map((item) => ({ date: item.date!, time: item.time!, student: item.student }))}
              />
            </section>

            <section className="teacher-section" aria-labelledby="absence-title">
              <div className="teacher-section-head">
                <h3 id="absence-title">Permisos</h3>
                <p className="text-muted">Mientras tenga permiso cuenta como ocupado y no se le asignan defensas.</p>
              </div>
              {mine.length ? (
                <ul className="catalog-list">
                  {mine.map((absence) => (
                    <li key={absence.id}>
                      <div className="catalog-item">
                        <div>
                          <strong>{absence.reason}</strong>
                          <small>{range(absence.from, absence.to)}</small>
                        </div>
                        <form action={deleteAbsenceAction.bind(null, absence.id, current.id)}>
                          <ConfirmButton
                            className="btn btn-ghost btn-sm"
                            title="¿Quitar el permiso?"
                            message={`${current.name} volverá a contar como libre del ${range(absence.from, absence.to)}.`}
                            confirmLabel="Quitar"
                          >
                            <Trash2 aria-hidden="true" /> Quitar
                          </ConfirmButton>
                        </form>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
              <form className="teacher-form absence-form" action={addAbsenceAction}>
                <input type="hidden" name="teacherId" value={current.id} />
                <div className="field">
                  <label htmlFor="absence-from">Desde</label>
                  <input id="absence-from" name="from" type="date" required min={today} />
                </div>
                <div className="field">
                  <label htmlFor="absence-to">Hasta</label>
                  <input id="absence-to" name="to" type="date" required min={today} />
                </div>
                <div className="field">
                  <label htmlFor="absence-reason">Motivo</label>
                  <input
                    id="absence-reason"
                    name="reason"
                    required
                    minLength={3}
                    maxLength={120}
                    placeholder="Vacaciones, licencia, comisión…"
                  />
                </div>
                <div className="teacher-form-action">
                  <SubmitButton className="btn btn-secondary" pendingLabel="Guardando…">
                    <Plus aria-hidden="true" /> Registrar permiso
                  </SubmitButton>
                </div>
              </form>
            </section>

            {coming.length ? (
              <section className="teacher-section" aria-labelledby="coming-title">
                <div className="teacher-section-head">
                  <h3 id="coming-title">Próximas defensas</h3>
                </div>
                <ul className="catalog-list">
                  {coming.map((item) => (
                    <li key={item.id}>
                      <div className="catalog-item">
                        <div>
                          <strong>{item.student}</strong>
                          <small>
                            {item.date ? `${longDay(item.date)}, ${item.time}` : "Sin fecha"} ·{" "}
                            {item.status === "DRAFT" ? "borrador" : "publicada"}
                          </small>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </section>
        </div>
      )}
    </>
  );
}

function ClosedDays({ closed, today }: { closed: Awaited<ReturnType<typeof listClosedDays>>; today: string }) {
  return (
    <section className="panel-card" aria-labelledby="closed-title">
      <header className="panel-card-head">
        <h2 id="closed-title">Días sin actividad</h2>
        <Badge tone="neutral">{`${closed.length} próximos`}</Badge>
      </header>
      <form className="panel-card-body teacher-form" action={addClosedDayAction}>
        <div className="field">
          <label className="field-label" htmlFor="closed-date">
            Día
          </label>
          <input id="closed-date" name="date" type="date" required min={today} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="closed-label">
            Motivo
          </label>
          <input id="closed-label" name="label" required minLength={3} maxLength={120} placeholder="Feriado, sesión solemne…" />
        </div>
        <div className="teacher-form-action">
          <SubmitButton pendingLabel="Guardando…">
            <CalendarX2 aria-hidden="true" /> Agregar día
          </SubmitButton>
        </div>
      </form>
      <p className="panel-card-body text-muted closed-note">
        Ya están los feriados nacionales de Ecuador y la fundación de Manta. Revisa los traslados que decrete el Gobierno.
      </p>
      <ul className="catalog-list">
        {closed.map((day) => (
          <li key={day.date}>
            <div className="catalog-item">
              <div>
                <strong>{day.label}</strong>
                <small>
                  {shortDate(day.date)} {day.date.slice(0, 4)}
                </small>
              </div>
              <form action={deleteClosedDayAction.bind(null, day.date)}>
                <ConfirmButton
                  className="btn btn-ghost btn-sm"
                  title="¿Quitar este día?"
                  message={`El ${shortDate(day.date)} volverá a ser un día hábil para defensas.`}
                  confirmLabel="Quitar"
                >
                  <Trash2 aria-hidden="true" /> Quitar
                </ConfirmButton>
              </form>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
