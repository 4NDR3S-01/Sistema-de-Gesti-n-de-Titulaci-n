// Comprueba que un estudiante no reciba datos de páginas de secretaría o administración.
// Uso: node permisos.mjs <contraseña>
const BASE = "http://localhost:3000";
let jar = "";
const keep = (r) => { for (const c of r.headers.getSetCookie()) jar += (jar ? "; " : "") + c.split(";")[0]; };
const csrf = await fetch(`${BASE}/api/auth/csrf`); keep(csrf);
const { csrfToken } = await csrf.json();
keep(await fetch(`${BASE}/api/auth/callback/credentials`, { method: "POST", redirect: "manual", headers: { Cookie: jar, "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ csrfToken, identifier: "juan.perez@live.uleam.edu.ec", password: process.argv[2], audience: "student" }) }));
const session = await (await fetch(`${BASE}/api/auth/session`, { headers: { Cookie: jar } })).json();
if (session?.user?.role !== "STUDENT") {
  console.error("✘ no se pudo iniciar sesión como estudiante: la prueba no sería válida");
  process.exit(1);
}
for (const p of ["/estudiantes", "/estudiantes/2/editar", "/estudiantes/nuevo", "/admin/usuarios", "/admin/usuarios/5/editar", "/admin/carreras", "/aprobacion-pat-2", "/aprobacion-pat-2/1", "/tribunales", "/opciones-titulacion"]) {
  const html = await (await fetch(BASE + p, { headers: { Cookie: jar } })).text();
  const redirect = /NEXT_REDIRECT|http-equiv="refresh"|"\/panel"/.test(html);
  const leak = /ana\.zambrano|secretaria@uleam|1311111114|Zambrano Loor|admin@uleam|Agrovida|Auditorio Agropecuaria|Facultad de Ingenier/.test(html);
  console.log(`${leak ? "✘" : "✔"} ${p}: ${leak ? "FILTRA DATOS" : "sin datos ajenos"}${redirect ? " (redirige)" : ""}`);
  if (leak) process.exitCode = 1;
  if (leak) for (const m of html.matchAll(/.{120}(ana\.zambrano|secretaria@uleam|1311111114|Zambrano Loor|admin@uleam).{80}/g)) console.log("   …", m[0].replace(/\s+/g, " "));
}
