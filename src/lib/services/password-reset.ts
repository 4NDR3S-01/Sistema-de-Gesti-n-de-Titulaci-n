import "server-only";
import { consumeReset, createReset, findValidReset, recentResets, RESET_MINUTES, RESETS_PER_HOUR } from "@/lib/data/password-resets";
import { findUserByCedula, findUserByEmail } from "@/lib/data/users";
import { isAppRole } from "@/lib/auth-roles";
import { isInstitutionalEmail, parseLoginIdentifier } from "@/lib/institution";
import { clearAccountLock, loginAccountKey } from "@/lib/login-rate-limit";
import { appUrl, sendMail } from "@/lib/mail";
import { mailTemplates } from "@/lib/mail-templates";
import { invalid, success, type ServiceResult } from "@/lib/services/result";
import { passwordResetSchema } from "@/lib/validation";

/** Mensaje igual exista o no la cuenta: nadie puede averiguar qué correos están registrados. */
export const RESET_SENT =
  "Si la cuenta existe, enviamos un enlace a su correo institucional. Revisa también «Correo no deseado». El enlace vence en 30 minutos.";

/**
 * Pide el enlace con el correo institucional o la cédula. Siempre responde lo mismo; solo envía
 * el correo si la cuenta existe, está activa y no pidió demasiados enlaces en la última hora.
 */
export async function requestPasswordReset(input: Record<string, unknown>): Promise<ServiceResult<{ message: string }>> {
  const raw = typeof input.identifier === "string" ? input.identifier : "";
  const identifier = parseLoginIdentifier(raw);
  if (!identifier) return invalid({ identifier: ["Escribe tu correo institucional completo o tu cédula de 10 dígitos."] });
  if (identifier.kind === "email" && !isInstitutionalEmail(identifier.value)) {
    return invalid({ identifier: ["Usa tu correo institucional (@live.uleam.edu.ec o @uleam.edu.ec)."] });
  }

  const user = identifier.kind === "email" ? await findUserByEmail(identifier.value) : await findUserByCedula(identifier.value);
  if (user && user.is_active && isAppRole(user.role) && (await recentResets(user.id)) < RESETS_PER_HOUR) {
    const token = await createReset(user.id);
    await sendMail(
      [user.email],
      mailTemplates.passwordReset({ name: user.name, url: `${appUrl()}/recuperar/${token}`, minutes: RESET_MINUTES }),
    );
  }
  return success({ message: RESET_SENT });
}

/** ¿El enlace sigue sirviendo? Para mostrar el formulario o el aviso de enlace vencido. */
export async function resetLinkOwner(token: string) {
  return findValidReset(token);
}

/** Fija la contraseña nueva con el enlace del correo. */
export async function completePasswordReset(token: string, input: Record<string, unknown>): Promise<ServiceResult> {
  const parsed = passwordResetSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.flatten().fieldErrors);
  if (parsed.data.password !== input.confirmPassword) return invalid({ confirmPassword: ["Las contraseñas no coinciden."] });
  const owner = await consumeReset(token, parsed.data.password);
  if (!owner) return invalid({ form: ["El enlace ya se usó o venció. Pide uno nuevo."] });
  // Si estaba bloqueado por intentos fallidos, ya puede entrar con la contraseña nueva.
  await clearAccountLock(loginAccountKey(owner.userId, owner.email));
  await sendMail([owner.email], mailTemplates.passwordChanged({ base: appUrl(), name: owner.name }));
  return success();
}
