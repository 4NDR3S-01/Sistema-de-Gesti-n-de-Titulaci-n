"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { staffRoles } from "@/lib/auth-roles";
import { requireUser } from "@/lib/current-user";
import { updateCareerApproval } from "@/lib/data/catalogs";
import { careerApprovalChoices } from "@/lib/pat-options";

const PATH = "/opciones-titulacion";

/** Secretaría y administración eligen la opción de cada carrera y si ofrece el complexivo. */
export async function updateCareerApprovalAction(careerId: number, formData: FormData): Promise<never> {
  await requireUser(staffRoles);
  const option = String(formData.get("approvalOption") ?? "");
  if (!careerApprovalChoices.includes(option as (typeof careerApprovalChoices)[number])) {
    redirect(`${PATH}?error=invalido`);
  }
  const saved = await updateCareerApproval(careerId, option, formData.get("offersComplexivo") === "on");
  revalidatePath(PATH);
  revalidatePath("/admin/carreras");
  revalidatePath("/registro-pat-2");
  redirect(saved ? `${PATH}?ok=guardado` : `${PATH}?error=invalido`);
}
