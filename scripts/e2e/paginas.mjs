// Carga cada página web con la sesión de cada rol y detecta errores (servidor LOCAL e2e).
// Uso: node paginas.mjs <contraseña> [id de un registro]
const BASE = "http://localhost:3000";
const password = process.argv[2];
let failures = 0;

async function session(identifier, audience) {
  let jar = "";
  const keep = (response) => {
    for (const c of response.headers.getSetCookie()) jar += (jar ? "; " : "") + c.split(";")[0];
  };
  const csrf = await fetch(`${BASE}/api/auth/csrf`);
  keep(csrf);
  const { csrfToken } = await csrf.json();
  const body = new URLSearchParams({ csrfToken, identifier, password, audience, callbackUrl: `${BASE}/panel` });
  const r = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: "POST", redirect: "manual", body,
    headers: { Cookie: jar, "Content-Type": "application/x-www-form-urlencoded" },
  });
  keep(r);
  return jar;
}

async function visit(jar, path, expect = 200) {
  const r = await fetch(BASE + path, { headers: { Cookie: jar }, redirect: "manual" });
  const html = r.status === 200 ? await r.text() : "";
  const broken = /Algo salió mal|Application error|Unhandled Runtime Error|NEXT_NOT_FOUND/.test(html);
  const ok = r.status === expect && !broken;
  console.log(`${ok ? "✔" : "✘"} ${r.status} ${path}${broken ? " (página de error)" : ""}${r.status !== expect ? ` (esperado ${expect})` : ""}`);
  if (!ok) failures++;
}

/** La página no muestra su contenido y redirige (en el servidor o en el navegador). */
async function blocked(jar, path) {
  const r = await fetch(BASE + path, { headers: { Cookie: jar }, redirect: "manual" });
  const html = r.status === 200 ? await r.text() : "";
  const ok = r.status === 307 || (r.status === 200 && /NEXT_REDIRECT/.test(html) && !/<h1[^>]*>(Nuevo estudiante|Opciones de titulación)<\/h1>/.test(html));
  console.log(`${ok ? "✔" : "✘"} bloqueada ${path}`);
  if (!ok) failures++;
}

const student = await session("juan.perez@live.uleam.edu.ec", "student");
for (const p of ["/panel", "/perfil", "/registro-pat-2", "/registro-pat-2?editar=propuesta", "/registro-pat-2?editar=datos", "/mi-defensa", "/ayuda", "/cuenta", "/app"]) await visit(student, p);

const secretary = await session("secretaria@uleam.edu.ec", "staff");
for (const p of ["/panel", "/estudiantes", "/estudiantes/1/editar", "/aprobacion-pat-2", "/aprobacion-pat-2?estado=APPROVED", "/tribunales", "/tribunales/calendario", "/tribunales/disponibilidad", "/tribunales/resultados", "/ayuda", "/cuenta"]) await visit(secretary, p);
// Solo administración: secretaría no ve el contenido y vuelve a Inicio.
for (const p of ["/estudiantes/nuevo", "/opciones-titulacion", "/docentes", "/admin/importar", "/admin/deteccion"]) await blocked(secretary, p);
const firstReg = process.argv[3];
if (firstReg) await visit(secretary, `/aprobacion-pat-2/${firstReg}`);

const admin = await session("admin@uleam.edu.ec", "staff");
for (const p of ["/panel", "/admin/usuarios", "/admin/usuarios/nuevo", "/admin/usuarios/1/editar", "/admin/carreras", "/admin/correo", "/estudiantes", "/estudiantes/nuevo", "/aprobacion-pat-2", "/tribunales", "/tribunales/resultados", "/opciones-titulacion", "/docentes", "/docentes?vista=dias", "/admin/importar", "/admin/deteccion", "/ayuda"]) await visit(admin, p);

await visit("", "/panel", 307);
await visit("", "/ayuda", 307);
await visit("", "/app");
await visit("", "/no-existe", 404);

console.log(failures ? `\n${failures} página(s) con problemas` : "\nTodas las páginas cargan bien");
process.exit(failures ? 1 : 0);
