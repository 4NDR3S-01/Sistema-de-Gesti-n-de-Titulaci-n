import type { Metadata } from "next";
import { Plus, UserRound } from "lucide-react";
import { createTeacherAction, setTeacherActiveAction, updateTeacherAction } from "@/app/(app)/docentes/actions";
import { ConfirmButton, SubmitButton } from "@/components/form-controls";
import { FlashToast } from "@/components/toast";
import { Badge, EmptyState, PageHeader, searchParam } from "@/components/ui";
import { staffRoles } from "@/lib/auth-roles";
import { requireUser } from "@/lib/current-user";
import { listTeachers } from "@/lib/data/teachers";

export const metadata: Metadata = { title: "Docentes" };

const flashMessages: Record<string, string> = {
  agregado: "Docente agregado. Ya aparece al asignar tribunales y al registrar el PAT.",
  actualizado: "Datos del docente actualizados.",
  activado: "Docente activado.",
  desactivado: "Docente desactivado: ya no aparece para elegir.",
};

const errorMessages: Record<string, string> = {
  duplicado: "Ya existe un docente con ese nombre.",
  invalido: "Revisa los datos: nombre (con su grado, p. ej. Ing. Ana Pérez) y título académico.",
  desconocido: "No se pudo guardar. Inténtalo de nuevo.",
};

export default async function TeachersPage(props: PageProps<"/docentes">) {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  await requireUser(staffRoles);
  const params = await props.searchParams;
  const ok = searchParam(params.ok);
  const error = searchParam(params.error);
  const teachers = await listTeachers();
  const active = teachers.filter((teacher) => teacher.is_active).length;

  return (
    <>
      <PageHeader
        eyebrow="Secretaría"
        title="Docentes"
        description="Catálogo de docentes con su título académico. Se eligen de aquí al asignar tribunales y como tutor/a en el registro PAT, así no se escriben a mano."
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
                Nombres y apellidos, con su grado
              </label>
              <input id="teacher-name" name="name" required minLength={5} maxLength={150} placeholder="Ej. Ing. Ana Pérez Loor" />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="teacher-title">
                Título académico
              </label>
              <input id="teacher-title" name="title" required minLength={5} maxLength={200} placeholder="Ej. Magíster en Ingeniería de Software" />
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
                    </div>
                    {!teacher.is_active ? <Badge tone="danger">Inactivo</Badge> : !teacher.title ? <Badge tone="warning">Falta título</Badge> : null}
                  </div>
                  <details className="catalog-edit">
                    <summary>Editar</summary>
                    <form className="teacher-form" action={updateTeacherAction.bind(null, teacher.id)}>
                      <input name="name" defaultValue={teacher.name} required minLength={5} maxLength={150} aria-label="Nombre del docente" />
                      <input name="title" defaultValue={teacher.title ?? ""} required minLength={5} maxLength={200} aria-label="Título académico" placeholder="Título académico" />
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
                            ? `${teacher.name} dejará de aparecer al asignar tribunales y al registrar el PAT. Los registros que ya lo tienen no cambian.`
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
      </div>
    </>
  );
}
