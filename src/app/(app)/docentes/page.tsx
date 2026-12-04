import type { Metadata } from "next";
import { CalendarOff, Plus, Trash2, UserRound } from "lucide-react";
import {
  addAbsenceAction,
  addClosedDayAction,
  createTeacherAction,
  deleteAbsenceAction,
  deleteClosedDayAction,
  setTeacherActiveAction,
  updateTeacherAction,
} from "@/app/(app)/docentes/actions";
import { ConfirmButton, SubmitButton } from "@/components/form-controls";
import { FlashToast } from "@/components/toast";
import { Badge, EmptyState, PageHeader, searchParam } from "@/components/ui";
import { requireUser } from "@/lib/current-user";
import { listAbsences, listClosedDays, listTeachers } from "@/lib/data/teachers";
import { listDefenseBlocks } from "@/lib/data/tribunals";
import { ecuadorNow, shortDate } from "@/lib/schedule-rules";
import { teacherKey } from "@/lib/teacher-rules";

export const metadata: Metadata = { title: "Docentes" };

const flashMessages: Record<string, string> = {
  agregado: "Docente agregado. Ya aparece al asignar tribunales y al registrar el PAT.",
  actualizado: "Datos del docente actualizados.",
  activado: "Docente activado.",
  desactivado: "Docente desactivado: ya no aparece para elegir.",
  permiso: "Permiso registrado: esos días el docente cuenta como ocupado.",
  "permiso-quitado": "Permiso quitado.",
  dia: "Día sin actividad registrado: ese día no se agendan defensas.",
  "dia-quitado": "Día sin actividad quitado.",
};

const errorMessages: Record<string, string> = {
  duplicado: "Ya existe un docente con ese nombre.",
  invalido: "Revisa los datos: nombre (con su grado, p. ej. Ing. Ana Pérez) y título académico.",
  correo: "Revisa el correo del docente: debe ser válido o quedar vacío.",
  permiso: "Revisa el permiso: docente, fechas (la de fin no antes del inicio) y motivo.",
  dia: "Revisa el día sin actividad: fecha y motivo.",
  desconocido: "No se pudo guardar. Inténtalo de nuevo.",
};

export default async function TeachersPage(props: PageProps<"/docentes">) {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  await requireUser(["ADMIN"]);
  const params = await props.searchParams;
  const ok = searchParam(params.ok);
  const error = searchParam(params.error);
  const [teachers, absences, closed, defenses] = await Promise.all([listTeachers(), listAbsences(), listClosedDays(), listDefenseBlocks()]);
  const active = teachers.filter((teacher) => teacher.is_active).length;
  const today = ecuadorNow().date;
  // Defensas próximas de cada docente: al desactivarlo hay que reemplazarlo en ellas.
  const upcoming = (name: string) =>
    defenses.filter(
      (item) => (!item.date || item.date >= today) && item.people.some((person) => person && teacherKey(person) === teacherKey(name)),
    );
  const range = (from: string, to: string) => (from === to ? shortDate(from) : `${shortDate(from)} – ${shortDate(to)}`);

  return (
    <>
      <PageHeader
        eyebrow="Administración"
        title="Docentes"
        description="Catálogo de docentes con su título y correo, sus permisos y los días sin actividad. Se eligen de aquí al asignar tribunales y como tutor/a en el registro PAT."
      />
      <FlashToast message={ok ? flashMessages[ok] : undefined} />
      <FlashToast message={error ? errorMessages[error] : undefined} tone="error" />

      <div className="stack">
        <section className="panel-card" aria-labelledby="new-teacher">
          <header className="panel-card-head">
            <h2 id="new-teacher">Agregar docente</h2>
          </header>
          <form className="panel-card-body teacher-form" action={createTeacherAction}>
            <div className="field">
              <label className="field-label" htmlFor="teacher-name">
                Nombre con su grado
              </label>
              <input id="teacher-name" name="name" required minLength={5} maxLength={150} placeholder="Ej. Ing. Ana Pérez Loor" />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="teacher-title">
                Título académico
              </label>
              <input
                id="teacher-title"
                name="title"
                required
                minLength={5}
                maxLength={200}
                placeholder="Ej. Magíster en Ingeniería de Software"
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="teacher-email">
                Correo (opcional)
              </label>
              <input id="teacher-email" name="email" type="email" maxLength={150} placeholder="ana.perez@uleam.edu.ec" autoComplete="off" />
              <small className="field-hint">Recibe sus convocatorias con el archivo de calendario.</small>
            </div>
            <div className="teacher-form-action">
              <SubmitButton pendingLabel="Agregando…">
                <Plus aria-hidden="true" /> Agregar
              </SubmitButton>
            </div>
          </form>
        </section>

        <section className="panel-card" aria-labelledby="teacher-list">
          <header className="panel-card-head">
            <h2 id="teacher-list">Catálogo</h2>
            <Badge tone="neutral">{`${active} activos de ${teachers.length}`}</Badge>
          </header>
          {teachers.length === 0 ? (
            <EmptyState icon={UserRound} title="Aún no hay docentes">
              Agrega los docentes que pueden ser tutores o integrar tribunales.
            </EmptyState>
          ) : (
            <ul className="catalog-list">
              {teachers.map((teacher) => (
                <li key={teacher.id} className={teacher.is_active ? undefined : "is-inactive"}>
                  <div className="catalog-item">
                    <div>
                      <strong>{teacher.name}</strong>
                      <small>{teacher.title ?? "Sin título registrado: complétalo para que aparezca en el formato."}</small>
                      <small>{teacher.email ?? "Sin correo: no recibe sus convocatorias."}</small>
                    </div>
                    {!teacher.is_active ? (
                      <Badge tone="danger">Inactivo</Badge>
                    ) : !teacher.title ? (
                      <Badge tone="warning">Falta título</Badge>
                    ) : null}
                  </div>
                  <details className="catalog-edit">
                    <summary>Editar</summary>
                    <form className="teacher-form" action={updateTeacherAction.bind(null, teacher.id)}>
                      <input
                        name="name"
                        defaultValue={teacher.name}
                        required
                        minLength={5}
                        maxLength={150}
                        aria-label="Nombre del docente"
                      />
                      <input
                        name="title"
                        defaultValue={teacher.title ?? ""}
                        required
                        minLength={5}
                        maxLength={200}
                        aria-label="Título académico"
                        placeholder="Título académico"
                      />
                      <input
                        name="email"
                        type="email"
                        defaultValue={teacher.email ?? ""}
                        maxLength={150}
                        aria-label="Correo del docente"
                        placeholder="Correo (opcional)"
                      />
                      <div className="teacher-form-action">
                        <SubmitButton className="btn btn-primary btn-sm">Guardar</SubmitButton>
                      </div>
                    </form>
                    <form action={setTeacherActiveAction.bind(null, teacher.id, !teacher.is_active)} style={{ marginTop: 8 }}>
                      <ConfirmButton
                        className="btn btn-ghost btn-sm"
                        title={teacher.is_active ? "¿Desactivar docente?" : "¿Activar docente?"}
                        message={
                          teacher.is_active
                            ? upcoming(teacher.name).length
                              ? `${teacher.name} está en ${upcoming(teacher.name).length} ${upcoming(teacher.name).length === 1 ? "defensa próxima" : "defensas próximas"} (${upcoming(
                                  teacher.name,
                                )
                                  .map((item) => `${item.student}${item.date ? `, ${shortDate(item.date)}` : ""}`)
                                  .join("; ")}). Quedarán marcadas en Tribunales para que secretaría lo reemplace.`
                              : `${teacher.name} dejará de aparecer al asignar tribunales y al registrar el PAT. Los registros que ya lo tienen no cambian.`
                            : `${teacher.name} volverá a aparecer para elegir.`
                        }
                        confirmLabel={teacher.is_active ? "Desactivar" : "Activar"}
                      >
                        {teacher.is_active ? "Desactivar" : "Activar"}
                      </ConfirmButton>
                    </form>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel-card" aria-labelledby="absences-title">
          <header className="panel-card-head">
            <h2 id="absences-title">Permisos de docentes</h2>
            <Badge tone="neutral">{`${absences.length} vigentes`}</Badge>
          </header>
          <form className="panel-card-body teacher-form" action={addAbsenceAction}>
            <div className="field">
              <label className="field-label" htmlFor="absence-teacher">
                Docente
              </label>
              <select id="absence-teacher" name="teacherId" required defaultValue="">
                <option value="" disabled>
                  Elige el docente
                </option>
                {teachers
                  .filter((teacher) => teacher.is_active)
                  .map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {teacher.name}
                    </option>
                  ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="absence-from">
                Desde
              </label>
              <input id="absence-from" name="from" type="date" required min={today} />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="absence-to">
                Hasta
              </label>
              <input id="absence-to" name="to" type="date" required min={today} />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="absence-reason">
                Motivo
              </label>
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
              <SubmitButton pendingLabel="Guardando…">
                <Plus aria-hidden="true" /> Registrar permiso
              </SubmitButton>
            </div>
          </form>
          {absences.length ? (
            <ul className="catalog-list">
              {absences.map((absence) => (
                <li key={absence.id}>
                  <div className="catalog-item">
                    <div>
                      <strong>{absence.teacher}</strong>
                      <small>
                        {absence.reason}: {range(absence.from, absence.to)}
                      </small>
                    </div>
                    <form action={deleteAbsenceAction.bind(null, absence.id)}>
                      <ConfirmButton
                        className="btn btn-ghost btn-sm"
                        title="¿Quitar el permiso?"
                        message={`${absence.teacher} volverá a contar como libre del ${range(absence.from, absence.to)}.`}
                        confirmLabel="Quitar"
                      >
                        <Trash2 aria-hidden="true" /> Quitar
                      </ConfirmButton>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="panel-card-body text-muted">
              No hay permisos vigentes. Mientras un docente tenga permiso, no se le puede asignar a una defensa.
            </p>
          )}
        </section>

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
                <CalendarOff aria-hidden="true" /> Agregar día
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
      </div>
    </>
  );
}
