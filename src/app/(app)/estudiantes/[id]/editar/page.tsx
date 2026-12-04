import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { resetStudentPasswordAction, updateStudentAction } from "@/app/(app)/estudiantes/actions";
import { ResetPasswordForm } from "@/components/reset-password-form";
import { StudentForm } from "@/components/student-form";
import { BackLink, PageHeader } from "@/components/ui";
import { listCareers } from "@/lib/data/catalogs";
import { getStudentById } from "@/lib/data/students";
import { requireUser } from "@/lib/current-user";
import { staffRoles } from "@/lib/auth-roles";

export const metadata: Metadata = { title: "Editar estudiante" };

export default async function EditStudentPage(props: PageProps<"/estudiantes/[id]/editar">) {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  await requireUser(staffRoles);
  const { id } = await props.params;
  const studentId = Number(id);
  if (!Number.isInteger(studentId) || studentId <= 0) notFound();

  const [student, careers] = await Promise.all([getStudentById(studentId), listCareers()]);
  if (!student) notFound();

  // Las carreras inactivas solo se ofrecen si el estudiante ya pertenece a ella.
  const options = careers.filter((career) => career.is_active || career.id === student.career_id);

  return (
    <>
      <BackLink href="/estudiantes">Volver a estudiantes</BackLink>
      <PageHeader
        eyebrow="Gestión académica"
        title={`${student.name} ${student.lastname}`}
        description="Corrige los datos personales y académicos del estudiante, o restablece su contraseña si la olvidó."
      />
      <div className="stack">
        <StudentForm
          action={updateStudentAction.bind(null, student.id)}
          careers={options}
          mode="edit"
          initial={{
            name: student.name,
            lastname: student.lastname,
            email: student.email,
            cedula: student.cedula ?? "",
            careerId: String(student.career_id),
            semester: student.semester?.toString() ?? "",
            phone: student.phone ?? "",
            sex: student.sex ?? "",
            personalEmail: student.personal_email ?? "",
            address: student.address ?? "",
            landline: student.landline ?? "",
            curriculumChanges: student.curriculum_changes?.toString() ?? "",
            enrollmentYear: student.enrollment_year?.toString() ?? "",
            parallel: student.parallel ?? "",
            academicPeriod: student.academic_period ?? "",
          }}
        />
        <ResetPasswordForm action={resetStudentPasswordAction.bind(null, student.id)} studentName={student.name} />
      </div>
    </>
  );
}
