import "server-only";
import bcrypt from "bcryptjs";
import { isAppRole, type AppRole } from "@/lib/auth-roles";
import { findUserByCedula, findUserByEmail } from "@/lib/data/users";
import { emailDomain, isInstitutionalEmail, isStudentEmail, parseLoginIdentifier, type LoginIdentifier } from "@/lib/institution";
import { clearSuccessfulLogin, getLoginRateLimitStatus, loginAccountKey, recordFailedLogin } from "@/lib/login-rate-limit";

export type VerifiedUser = { id: number; email: string; name: string; lastname: string; role: AppRole; tokenVersion: number };
export type LoginAudience = "student" | "staff";

export const isLoginAudience = (value: unknown): value is LoginAudience => value === "student" || value === "staff";

/** En desarrollo, explica en la consola del servidor por qué se rechazó un login. */
function logRejected(reason: string) {
  if (process.env.NODE_ENV === "development") console.warn(`[login] ${reason}`);
}

function findLoginUser(identifier: LoginIdentifier | null) {
  if (!identifier) return null;
  if (identifier.kind === "cedula") return findUserByCedula(identifier.value);
  if (isInstitutionalEmail(identifier.value)) return findUserByEmail(identifier.value);
  return null;
}

function throttleKey(raw: string, identifier: LoginIdentifier | null, accountId?: number): string {
  return loginAccountKey(accountId, identifier?.value ?? raw.trim().toLowerCase().slice(0, 256));
}

export async function getCredentialLoginStatus(raw: string, request: Request) {
  const identifier = parseLoginIdentifier(raw);
  const user = await findLoginUser(identifier);
  return getLoginRateLimitStatus(throttleKey(raw, identifier, user?.id), request);
}

/** Verificación compartida por la web y la API móvil. */
export async function verifyCredentials(
  rawIdentifier: unknown,
  rawPassword: unknown,
  rawAudience: unknown,
  request: Request,
): Promise<VerifiedUser | null> {
  if (process.env.PASSWORD_AUTH_ENABLED !== "true") {
    logRejected("PASSWORD_AUTH_ENABLED no está en true");
    return null;
  }
  const identifierText = typeof rawIdentifier === "string" ? rawIdentifier : "";
  const password = typeof rawPassword === "string" ? rawPassword : "";
  const identifier = parseLoginIdentifier(identifierText);
  const user = await findLoginUser(identifier);
  const accountKey = throttleKey(identifierText, identifier, user?.id);

  if ((await getLoginRateLimitStatus(accountKey, request)).blocked) {
    logRejected("demasiados intentos fallidos; bloqueado temporalmente");
    return null;
  }
  const reject = async (reason: string) => {
    await recordFailedLogin(accountKey, request);
    logRejected(reason);
    return null;
  };

  if (!identifier || !password) return reject("faltan datos o el identificador no es válido");
  if (!isLoginAudience(rawAudience)) return reject("tipo de cuenta no indicado");
  const audience = rawAudience;
  const loginValue = identifier.value;

  if (identifier.kind === "email" && !isInstitutionalEmail(loginValue)) {
    return reject("el correo no pertenece a un dominio institucional");
  }
  // La selección estudiante/personal se verifica en el servidor.
  if (audience === "student") {
    if (identifier.kind === "email" && !isStudentEmail(loginValue)) return reject("no es un correo de estudiante");
  } else if (identifier.kind !== "email" || emailDomain(loginValue) !== "uleam.edu.ec") {
    return reject("el personal ingresa con su correo @uleam.edu.ec");
  }

  if (!user) return reject("no existe");
  if (!user.is_active || !isAppRole(user.role)) return reject("cuenta desactivada o rol sin acceso");
  if (audience === "student" && user.role !== "STUDENT") return reject("la cuenta no es de estudiante");
  if (audience === "staff" && user.role !== "SECRETARY" && user.role !== "ADMIN") return reject("la cuenta no es de personal");
  if (!/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(user.password_hash)) {
    return reject("no tiene contraseña asignada (usa npm run db:password)");
  }
  if (!(await bcrypt.compare(password, user.password_hash))) {
    return reject("contraseña incorrecta");
  }

  await clearSuccessfulLogin(accountKey);
  if ((await getLoginRateLimitStatus(accountKey, request)).blocked) return null;
  return { id: user.id, email: user.email, name: user.name, lastname: user.lastname, role: user.role, tokenVersion: user.token_version };
}
