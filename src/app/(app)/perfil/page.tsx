import type { Metadata } from "next";
import { updateFormatDataAction, updateOwnProfileAction } from "@/app/(app)/perfil/actions";
import { FormatDataForm } from "@/components/pat-form";
import { ProfileProgress } from "@/components/profile-progress";
import { StudentSelfForm } from "@/components/student-form";
import { Alert, PageHeader, searchParam } from "@/components/ui";
import { requireUser } from "@/lib/current-user";
import { getPatDetailForStudent } from "@/lib/data/pat";
import { getStudentByUserId } from "@/lib/data/students";
import { levelForSemester } from "@/lib/pat-defaults";
import { formatFormValues } from "@/lib/pat-document-data";
import { isEditable } from "@/lib/pat-rules";
import { profileComplete, profileSections } from "@/lib/profile-rules";

export const metadata: Metadata = { title: "Mis datos" };

export default async function ProfilePage(props: PageProps<"/perfil">) {
  const user = await requireUser(["STUDENT"]);
  const student = await getStudentByUserId(user.id);
  const returnTo = searchParam((await props.searchParams).volver) === "pat" ? "pat" : undefined;

  if (!student) {
    return (
      <>
        <PageHeader eyebrow="Mi cuenta" title="Mis datos" />
        <Alert tone="warning" title="Tu perfil académico aún no está registrado">
          Comunícate con secretaría académica para que registren tus datos de estudiante.
        </Alert>
      </>
    );
  }

  const detail = await getPatDetailForStudent(student.id);
  const signedDraft =
    Boolean(detail && isEditable(detail.registration.status)) &&
    Boolean(detail?.members.find((member) => member.student_id === student.id)?.signature);
  const sections = profileSections(student);
  const complete = profileComplete(student);

  return (
    <>
      <PageHeader
        eyebrow="Mi cuenta"
        title="Mis datos"
        description="Tus datos personales, de contacto y los del formato oficial PAT-04-F-002. Se llenan una sola vez."
      />
      <div className="stack">
        {returnTo && !complete && (
          <Alert tone="info" title="Completa tus datos para registrar tu PAT">
            Cuando guardes todo lo que te corresponde, volverás al registro automáticamente.
          </Alert>
        )}
        <ProfileProgress
          sections={sections}
          title={complete ? "Tus datos están completos" : "Avance de tus datos"}
          description={
            complete
              ? "Ya puedes registrar tu PAT. Si algo cambia, actualízalo aquí."
              : "Completa las secciones pendientes. Lo que registra secretaría no lo puedes cambiar tú."
          }
        />
        <Alert tone="info" title={`${student.career}, ${student.faculty}`}>
          Nivel: {levelForSemester(student.semester) ?? "sin registrar"} · Paralelo: {student.parallel ?? "sin registrar"} ·
          Periodo académico: {student.academic_period ?? "sin registrar"}. Tu cédula, nombres, carrera y datos
          académicos los registra secretaría académica. Si hay un error, comunícate con ellos.
        </Alert>
        <StudentSelfForm
          action={updateOwnProfileAction}
          returnTo={returnTo}
          initial={{
            cedula: student.cedula ?? "",
            name: student.name,
            lastname: student.lastname,
            email: student.email,
            sex: student.sex ?? "",
            personalEmail: student.personal_email ?? "",
            address: student.address ?? "",
            landline: student.landline ?? "",
            phone: student.phone ?? "",
            curriculumChanges: student.curriculum_changes?.toString() ?? "",
          }}
        />
        <FormatDataForm
          action={updateFormatDataAction}
          initial={formatFormValues({ nationality: "Ecuatoriana", province: "Manabí", ...student.personal_data })}
          signed={signedDraft}
          returnTo={returnTo}
        />
      </div>
    </>
  );
}
