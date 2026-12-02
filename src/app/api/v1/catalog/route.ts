import { handler, ok, requireApiUser } from "@/lib/api/http";
import { getStudentByUserId } from "@/lib/data/students";
import { listTeachers } from "@/lib/data/teachers";
import { studentApprovalOptions } from "@/lib/services/pat-student";
import {
  academicPeriods,
  disabilityTypes,
  ecuadorProvinces,
  maritalStatuses,
  patApprovalOptions,
  patArticulations,
  patLevels,
  patModalities,
  patParallels,
  patResearchLines,
} from "@/lib/pat-options";

/** Opciones de los formularios: la app no las duplica, las pide al servidor. */
export const GET = handler(async (request: Request) => {
  const user = await requireApiUser(request);
  if (user instanceof Response) return user;
  // El estudiante ve solo las opciones de su carrera; el personal, todas.
  const [student, teachers] = await Promise.all([
    user.role === "STUDENT" ? getStudentByUserId(user.id) : null,
    listTeachers({ onlyActive: true }),
  ]);
  return ok({
    approvalOptions: student ? studentApprovalOptions(student) : patApprovalOptions,
    modalities: patModalities,
    // Catálogo de docentes: el tutor/a se elige de aquí y su título se completa solo.
    teachers: teachers.map(({ name, title }) => ({ name, title })),
    articulations: patArticulations,
    researchLines: patResearchLines,
    academicPeriods: academicPeriods(),
    levels: patLevels,
    parallels: patParallels,
    maritalStatuses,
    disabilityTypes,
    provinces: ecuadorProvinces,
  });
});
