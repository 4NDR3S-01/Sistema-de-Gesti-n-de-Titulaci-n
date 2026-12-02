// Caminos alternativos del trámite contra el servidor LOCAL (base desechable e2e, recién reiniciada).
// Uso: node caminos-alternativos.mjs <raíz del proyecto> <contraseña de prueba>
import { createRequire } from "node:module";

const [root, password] = process.argv.slice(2);
const require = createRequire(root + "/package.json");
const { jsPDF } = require("jspdf");
const BASE = "http://localhost:3000";
let failures = 0;
const check = (label, condition, detail = "") => {
  console.log(`${condition ? "✔" : "✘"} ${label}${!condition && detail ? ` → ${detail}` : ""}`);
  if (!condition) failures++;
};
async function call(token, method, path, body, form) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  let payload = form;
  if (!form && body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const response = await fetch(BASE + path, { method, headers, body: payload });
  const type = response.headers.get("content-type") ?? "";
  return { status: response.status, data: type.includes("json") ? await response.json() : await response.arrayBuffer(), type };
}
const login = async (identifier, audience, pass = password) =>
  (await call(null, "POST", "/api/v1/auth/login", { identifier, password: pass, audience })).data.token;
const words = (n) => Array.from({ length: n }, (_, i) => `palabra${i}`).join(" ");
// Los estudiantes de prueba son de Software, cuya opción es la Unidad de Titulación.
const proposal = (extra = {}) => ({
  approvalOption: "Unidad de Titulación",
  modality: "Sistematización de experiencias",
  participationType: "GRUPAL",
  title: "Sistema web para la gestión de titulación universitaria",
  proposal: words(1000),
  researchLine: "Tecnologías de la Información y las Comunicaciones (TICs)",
  articulationDetails: {},
  ...extra,
});
const personal = { level: "Noveno", parallel: "B", birthDate: "2000-01-10", nationality: "Ecuatoriana", maritalStatus: "Casado/a", province: "Manabí", canton: "Portoviejo", hasDisability: false, disabilities: [], hasNee: false };

const juan = await login("juan.perez@live.uleam.edu.ec", "student");
const ana = await login("ana.zambrano@live.uleam.edu.ec", "student");
const sec = await login("secretaria@uleam.edu.ec", "staff");
const anaId = (await call(juan, "GET", "/api/v1/students/teammates?q=zambrano")).data.results?.[0]?.id;

// Rechazar la invitación
let r = await call(juan, "POST", "/api/v1/pat", { ...proposal(), ...personal });
check("crear UT en pareja", r.status < 300, JSON.stringify(r.data).slice(0, 200));
r = await call(juan, "POST", "/api/v1/pat/teammate", { studentId: anaId });
check("invitar", r.status === 200, JSON.stringify(r.data));
r = await call(ana, "POST", "/api/v1/pat/invitation", { accept: false });
check("rechazar la invitación", r.status === 200, JSON.stringify(r.data));
check("tras rechazar, la invitada queda sin registro", (await call(ana, "GET", "/api/v1/pat")).data.registration === null);
let me = await call(juan, "GET", "/api/v1/pat");
check("el autor ve que falta compañero/a", me.data.requirements?.some((x) => x.key === "teammate" && !x.done));

// Reinvitar, aceptar, salir
r = await call(juan, "POST", "/api/v1/pat/teammate", { studentId: anaId });
check("volver a invitar tras un rechazo", r.status === 200, JSON.stringify(r.data));
await call(ana, "POST", "/api/v1/pat/invitation", { accept: true });
r = await call(ana, "POST", "/api/v1/pat/leave");
check("la compañera sale del trabajo", r.status === 200, JSON.stringify(r.data));
check("tras salir, queda sin registro", (await call(ana, "GET", "/api/v1/pat")).data.registration === null);

// Reinvitar y que el autor la quite
await call(juan, "POST", "/api/v1/pat/teammate", { studentId: anaId });
await call(ana, "POST", "/api/v1/pat/invitation", { accept: true });
r = await call(juan, "DELETE", "/api/v1/pat/teammate");
check("el autor quita a la compañera", r.status === 200, JSON.stringify(r.data));
check("la compañera quitada queda sin registro", (await call(ana, "GET", "/api/v1/pat")).data.registration === null);

// Pasar a individual, firmar con escaneado
r = await call(juan, "PUT", "/api/v1/pat/proposal", proposal({ participationType: "INDIVIDUAL" }));
check("cambiar a individual", r.status === 200, JSON.stringify(r.data).slice(0, 200));
const form = new FormData();
form.append("scan", new Blob([Buffer.from("no es pdf")], { type: "application/pdf" }), "falso.pdf");
r = await call(juan, "POST", "/api/v1/pat/scan", undefined, form);
check("un archivo que no es PDF se rechaza", r.status === 422, `${r.status} ${JSON.stringify(r.data).slice(0, 150)}`);
const doc = new jsPDF();
doc.text("Formato firmado", 20, 20);
const pdfForm = new FormData();
pdfForm.append("scan", new Blob([Buffer.from(doc.output("arraybuffer"))], { type: "application/pdf" }), "formato-firmado.pdf");
r = await call(juan, "POST", "/api/v1/pat/scan", undefined, pdfForm);
check("subir el escaneado en PDF", r.status === 200, JSON.stringify(r.data));
me = await call(juan, "GET", "/api/v1/pat");
check("con escaneado se puede enviar", me.data.canSubmit === true, JSON.stringify(me.data.requirements));
const scan = await call(juan, "GET", `/api/pat/${me.data.registration.id}/escaneado`);
check("descargar el escaneado", scan.status === 200 && scan.type.includes("pdf"), `${scan.status}`);
check("la compañera quitada no puede ver el escaneado", (await call(ana, "GET", `/api/pat/${me.data.registration.id}/escaneado`)).status >= 400);
r = await call(juan, "DELETE", "/api/v1/pat/scan");
check("quitar el escaneado", r.status === 200, JSON.stringify(r.data));

// Eliminar borrador
r = await call(juan, "DELETE", "/api/v1/pat");
check("eliminar el borrador", r.status === 200, JSON.stringify(r.data));
check("tras eliminar no hay registro", (await call(juan, "GET", "/api/v1/pat")).data.registration === null);

// Opción de aprobación según la carrera y examen complexivo
const complexivo = { approvalOption: "Examen de carácter complexivo", participationType: "INDIVIDUAL" };
r = await call(juan, "POST", "/api/v1/pat", { ...proposal({ approvalOption: "Trabajo de Integración Curricular" }), ...personal });
check("una opción que no es de su carrera se rechaza", r.status === 422 && JSON.stringify(r.data).includes("approvalOption"), JSON.stringify(r.data).slice(0, 200));
r = await call(juan, "POST", "/api/v1/pat", { ...complexivo, participationType: "GRUPAL", ...personal });
check("el complexivo en pareja se rechaza", r.status === 422 && JSON.stringify(r.data).includes("participationType"), JSON.stringify(r.data).slice(0, 200));
r = await call(juan, "POST", "/api/v1/pat", { ...complexivo, ...personal });
check("crear el complexivo sin tema ni propuesta", r.status < 300, JSON.stringify(r.data).slice(0, 200));
me = await call(juan, "GET", "/api/v1/pat");
check("el complexivo queda individual y sin modalidad", me.data.registration?.participation_type === "INDIVIDUAL" && me.data.registration?.modality === null);
check("el complexivo cumple la propuesta", me.data.requirements?.find((x) => x.key === "proposal")?.done === true);
const pdfComplexivo = await call(juan, "GET", `/api/pat/${me.data.registration.id}/pdf`);
check("el PDF del complexivo se genera", pdfComplexivo.status === 200 && pdfComplexivo.type.includes("pdf"), `${pdfComplexivo.status}`);
r = await call(juan, "PUT", "/api/v1/pat/proposal", proposal({ participationType: "GRUPAL" }));
check("pasar del complexivo a la Unidad de Titulación", r.status === 200, JSON.stringify(r.data).slice(0, 200));
r = await call(juan, "POST", "/api/v1/pat/teammate", { studentId: anaId });
r = await call(juan, "PUT", "/api/v1/pat/proposal", complexivo);
check("con compañero/a no se puede elegir el complexivo", r.status === 409, JSON.stringify(r.data).slice(0, 200));
await call(juan, "DELETE", "/api/v1/pat");

// En pareja, cada integrante sube su propio escaneado
const scanForm = (name) => {
  const f = new FormData();
  f.append("scan", new Blob([Buffer.from(doc.output("arraybuffer"))], { type: "application/pdf" }), name);
  return f;
};
r = await call(juan, "POST", "/api/v1/pat", { ...proposal(), ...personal });
await call(juan, "POST", "/api/v1/pat/teammate", { studentId: anaId });
await call(ana, "POST", "/api/v1/pat/invitation", { accept: true });
await call(ana, "PUT", "/api/v1/pat/personal", personal);
r = await call(juan, "POST", "/api/v1/pat/scan", undefined, scanForm("juan.pdf"));
check("Juan sube su escaneado", r.status === 200, JSON.stringify(r.data).slice(0, 150));
me = await call(juan, "GET", "/api/v1/pat");
check("el escaneado de Juan no cuenta por Ana", me.data.canSubmit === false && me.data.requirements?.some((x) => x.key === "signatures" && !x.done && x.label.includes("Ana")), JSON.stringify(me.data.requirements));
const pairId = me.data.registration.id;
check("Ana no tiene escaneado propio todavía", (await call(ana, "GET", `/api/pat/${pairId}/escaneado`)).status === 404);
const juanStudent = me.data.members.find((m) => m.role === "LEADER").student_id;
check("Ana no puede ver el escaneado de Juan", (await call(ana, "GET", `/api/pat/${pairId}/escaneado?integrante=${juanStudent}`)).status === 403);
r = await call(ana, "POST", "/api/v1/pat/scan", undefined, scanForm("ana.pdf"));
check("Ana sube su escaneado", r.status === 200, JSON.stringify(r.data).slice(0, 150));
me = await call(juan, "GET", "/api/v1/pat");
check("con los dos escaneados se puede enviar", me.data.canSubmit === true, JSON.stringify(me.data.requirements));
check("Ana ve su propio escaneado", (await call(ana, "GET", `/api/pat/${pairId}/escaneado`)).status === 200);
await call(juan, "DELETE", "/api/v1/pat");

// Administración elimina un registro (aunque esté enviado); secretaría no puede
const admin = await login("admin@uleam.edu.ec", "staff");
r = await call(juan, "POST", "/api/v1/pat", { ...proposal({ participationType: "INDIVIDUAL" }), ...personal });
await call(juan, "POST", "/api/v1/pat/scan", undefined, scanForm("juan.pdf"));
r = await call(juan, "POST", "/api/v1/pat/submit");
check("enviar un registro para luego eliminarlo", r.status === 200, JSON.stringify(r.data).slice(0, 150));
// Retirar de revisión: vuelve a borrador sin perder las firmas y secretaría deja de verlo.
const withdrawnId = (await call(juan, "GET", "/api/v1/pat")).data.registration.id;
check("solo el autor puede retirar de revisión", (await call(sec, "POST", "/api/v1/pat/withdraw")).status === 403);
r = await call(juan, "POST", "/api/v1/pat/withdraw");
check("retirar el registro de revisión", r.status === 200, JSON.stringify(r.data).slice(0, 150));
me = await call(juan, "GET", "/api/v1/pat");
check("vuelve a borrador y conserva su escaneado", me.data.registration?.status === "DRAFT" && Boolean(me.data.scan) && me.data.canSubmit === true, JSON.stringify(me.data.registration?.status));
check("secretaría ya no lo ve en la bandeja", !JSON.stringify((await call(sec, "GET", "/api/v1/registrations")).data).includes(`"id":${withdrawnId}`));
check("retirar un borrador no aplica", (await call(juan, "POST", "/api/v1/pat/withdraw")).status === 409);
r = await call(juan, "POST", "/api/v1/pat/submit");
check("volver a enviarlo después de retirarlo", r.status === 200, JSON.stringify(r.data).slice(0, 150));
const toDelete = (await call(juan, "GET", "/api/v1/pat")).data.registration.id;
check("secretaría no puede eliminar registros", (await call(sec, "DELETE", `/api/v1/registrations/${toDelete}`)).status === 403);
check("un estudiante no puede eliminar registros ajenos por esta vía", (await call(ana, "DELETE", `/api/v1/registrations/${toDelete}`)).status >= 400);
r = await call(admin, "DELETE", `/api/v1/registrations/${toDelete}`);
check("administración elimina el registro enviado", r.status === 200, JSON.stringify(r.data).slice(0, 150));
check("el estudiante queda sin registro y puede crear otro", (await call(juan, "GET", "/api/v1/pat")).data.registration === null);
check("eliminar dos veces responde 404", (await call(admin, "DELETE", `/api/v1/registrations/${toDelete}`)).status === 404);

// Perfil y contraseña
r = await call(ana, "PUT", "/api/v1/me/profile", { cedula: "1311111114", name: "Ana Lucía", lastname: "Zambrano Loor", sex: "FEMENINO", phone: "12", address: "Manta" });
check("celular inválido en el perfil se rechaza", r.status === 422, `${r.status}`);
r = await call(ana, "PUT", "/api/v1/me/profile", { cedula: "1311111114", name: "Ana Lucía", lastname: "Zambrano Loor", sex: "FEMENINO", phone: "0987654321", address: "Barrio Jocay, Manta", personalEmail: "ana@example.com" });
check("actualizar el perfil", r.status === 200, JSON.stringify(r.data));
r = await call(ana, "POST", "/api/v1/me/password", { currentPassword: "otra-cosa-1", newPassword: "Nueva-Clave-2026", confirmPassword: "Nueva-Clave-2026" });
check("cambiar contraseña con la actual equivocada falla", r.status >= 400, `${r.status}`);
r = await call(ana, "POST", "/api/v1/me/password", { currentPassword: password, newPassword: "Nueva-Clave-2026", confirmPassword: "Nueva-Clave-2026" });
check("cambiar la contraseña", r.status === 200 && Boolean(r.data.token), JSON.stringify(r.data).slice(0, 100));
check("el token anterior queda revocado", (await call(ana, "GET", "/api/v1/me")).status === 401);
check("entrar con la contraseña nueva", Boolean(await login("ana.zambrano@live.uleam.edu.ec", "student", "Nueva-Clave-2026")));

// Tribunal: eliminar
check("secretaría sin tribunales pendientes no falla", (await call(sec, "GET", "/api/v1/tribunals")).status === 200);

console.log(failures ? `\n${failures} fallo(s)` : "\nTodos los caminos alternativos pasaron");
process.exit(failures ? 1 : 0);
