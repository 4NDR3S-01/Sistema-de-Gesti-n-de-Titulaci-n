import type { Metadata } from "next";
import { GraduationCap } from "lucide-react";
import { updateCareerApprovalAction } from "@/app/(app)/opciones-titulacion/actions";
import { SubmitButton } from "@/components/form-controls";
import { FlashToast } from "@/components/toast";
import { Badge, EmptyState, PageHeader, searchParam } from "@/components/ui";
import { staffRoles } from "@/lib/auth-roles";
import { requireUser } from "@/lib/current-user";
import { listCareers } from "@/lib/data/catalogs";
import { careerApprovalChoices, COMPLEXIVO_OPTION } from "@/lib/pat-options";

export const metadata: Metadata = { title: "Opciones de titulación" };

export default async function TitlingOptionsPage(props: PageProps<"/opciones-titulacion">) {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  await requireUser(staffRoles);
  const params = await props.searchParams;
  const ok = searchParam(params.ok);
  const error = searchParam(params.error);
  const careers = await listCareers({ onlyActive: true });

  return (
    <>
      <PageHeader
        eyebrow="Secretaría"
        title="Opciones de titulación"
        description="Lo que ve cada estudiante al registrar su PAT: la opción de aprobación de su carrera y, si la carrera lo ofrece, el examen de carácter complexivo."
      />
      <FlashToast message={ok ? "Cambios guardados. Los estudiantes ya ven las opciones nuevas." : undefined} />
      <FlashToast message={error ? "No se pudo guardar. Revisa la opción elegida." : undefined} tone="error" />

      {careers.length === 0 ? (
        <EmptyState icon={GraduationCap} title="Sin carreras activas">
          Administración debe crear o activar las carreras.
        </EmptyState>
      ) : (
        <ul className="stack">
          {careers.map((career) => (
            <li key={career.id} className="panel-card">
              <header className="panel-card-head">
                <h2>{career.name}</h2>
                <Badge tone="neutral">{career.student_count} estudiantes</Badge>
              </header>
              <form className="panel-card-body form-grid" action={updateCareerApprovalAction.bind(null, career.id)}>
                <div className="field">
                  <label className="field-label" htmlFor={`option-${career.id}`}>
                    Opción de aprobación
                  </label>
                  <select id={`option-${career.id}`} name="approvalOption" defaultValue={career.approval_option}>
                    {careerApprovalChoices.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  <span className="field-hint">Aparece en la fila 1 del formato PAT-04-F-002.</span>
                </div>
                <div className="field">
                  <span className="field-label">Examen complexivo</span>
                  <label className="choice">
                    <input type="checkbox" name="offersComplexivo" defaultChecked={career.offers_complexivo} />
                    <span>Ofrece el {COMPLEXIVO_OPTION.toLowerCase()}</span>
                  </label>
                </div>
                <div className="form-actions field-full">
                  <SubmitButton className="btn btn-primary btn-sm" pendingLabel="Guardando…">
                    Guardar
                  </SubmitButton>
                </div>
              </form>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
