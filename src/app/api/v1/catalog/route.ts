import { handler, ok, requireApiUser } from "@/lib/api/http";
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
  return ok({
    approvalOptions: patApprovalOptions,
    modalities: patModalities,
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
