import { execSync } from "node:child_process";

const DB = process.env.E2E_DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/sistema_titulacion_e2e";
// Recorrido de punta a punta del trámite PAT contra el servidor LOCAL (base desechable e2e).
// Uso: node flujo-completo.mjs <raíz del proyecto> <contraseña de prueba>
import { createRequire } from "node:module";

const [root, password] = process.argv.slice(2);
const require = createRequire(root + "/package.json");
const { PNG } = require("pngjs");
const BASE = "http://localhost:3000";

let failures = 0;
const check = (label, condition, detail = "") => {
  console.log(`${condition ? "✔" : "✘"} ${label}${!condition && detail ? ` → ${detail}` : ""}`);
  if (!condition) failures++;
};

async function call(token, method, path, body, raw) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  let payload;
  if (raw) payload = raw;
  else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const response = await fetch(BASE + path, { method, headers, body: payload });
  const type = response.headers.get("content-type") ?? "";
  const data = type.includes("json") ? await response.json() : await response.arrayBuffer();
  return { status: response.status, data, type, disposition: response.headers.get("content-disposition") ?? "" };
}

const login = async (identifier, audience) => {
  const r = await call(null, "POST", "/api/v1/auth/login", { identifier, password, audience });
  return r;
};

function signaturePng() {
  const png = new PNG({ width: 120, height: 40 });
  for (let y = 0; y < 40; y++)
    for (let x = 0; x < 120; x++) {
      const i = (y * 120 + x) * 4;
      const ink = Math.abs(y - 20 - Math.round(8 * Math.sin(x / 9))) < 2;
      png.data[i] = png.data[i + 1] = png.data[i + 2] = ink ? 20 : 255;
      png.data[i + 3] = ink ? 255 : 0;
    }
  return "data:image/png;base64," + PNG.sync.write(png).toString("base64");
}

const words = (n) => Array.from({ length: n }, (_, i) => `palabra${i}`).join(" ");
const proposal = (extra = {}) => ({
  approvalOption: "Unidad de Titulación",
  modality: "Sistematización de experiencias",
  participationType: "GRUPAL",
  requestedTutor: "Ing. Paola Alcívar Vaca",
  requestedTutorTitle: "Magíster en Agronegocios",
  title: "Harina de cáscara de plátano verde en galletas artesanales",
  proposal: words(900),
  researchLine: "Salud y Calidad de Vida",
  articulationDetails: { vinculacion: "Proyecto Agrovida" },
  ...extra,
});
const personal = (extra = {}) => ({
  level: "Noveno",
  parallel: "A",
  birthDate: "2001-04-02",
  nationality: "Ecuatoriana",
  maritalStatus: "Soltero/a",
  province: "Manabí",
  canton: "Manta",
  parish: "Tarqui",
  hasDisability: false,
  disabilities: [],
  hasNee: false,
  ...extra,
});

// ---------------------------------------------------------------- Accesos
check("login con tipo de cuenta equivocado se rechaza", (await login("juan.perez@live.uleam.edu.ec", "staff")).status === 401);
const juanLogin = await login("juan.perez@live.uleam.edu.ec", "student");
check("login estudiante (correo)", juanLogin.status === 200, JSON.stringify(juanLogin.data));
const anaLogin = await login("1311111114", "student");
check("login estudiante (cédula) creado por secretaría", anaLogin.status === 200, JSON.stringify(anaLogin.data));
const secLogin = await login("secretaria@uleam.edu.ec", "staff");
check("login secretaría", secLogin.status === 200, JSON.stringify(secLogin.data));
const juan = juanLogin.data.token, ana = anaLogin.data.token, sec = secLogin.data.token;

check("estudiante no accede a la bandeja de secretaría", (await call(juan, "GET", "/api/v1/registrations")).status === 403);
check("sin token no hay acceso", (await call(null, "GET", "/api/v1/pat")).status === 401);
const catalog = await call(juan, "GET", "/api/v1/catalog");
check("catálogo trae las 10 líneas y 2 opciones", catalog.data.researchLines?.length === 10 && catalog.data.approvalOptions?.length === 2);
check("versión de la app pública", (await call(null, "GET", "/api/v1/app/latest")).data.version !== undefined);

// ---------------------------------------------------------------- Teléfonos para notificaciones push
check("un token de teléfono inválido se rechaza", (await call(ana, "POST", "/api/v1/me/push", { token: "x" })).status === 422);
check("registrar el teléfono de Ana", (await call(ana, "POST", "/api/v1/me/push", { token: "e2e-token-ana-1234567890", platform: "android" })).status === 200);
check("registrar el teléfono de Juan", (await call(juan, "POST", "/api/v1/me/push", { token: "e2e-token-juan-1234567890", platform: "android" })).status === 200);
check("registrar el teléfono de secretaría", (await call(sec, "POST", "/api/v1/me/push", { token: "e2e-token-sec-1234567890", platform: "android" })).status === 200);

// ---------------------------------------------------------------- Creación
// El rango de 800–1.200 palabras es solo una sugerencia; lo que se rechaza es la propuesta vacía.
// Sin sus datos en «Mis datos» no puede registrar el PAT.
let r = await call(juan, "POST", "/api/v1/pat", proposal());
check("sin datos completos no se registra el PAT", r.status === 422 && r.data.error?.code === "profile_incomplete", JSON.stringify(r.data).slice(0, 200));
r = await call(juan, "PUT", "/api/v1/pat/personal", personal({ hasNee: undefined }));
check("datos sin responder NEE se rechazan", r.status === 422 && JSON.stringify(r.data).includes("hasNee"), JSON.stringify(r.data).slice(0, 200));
r = await call(juan, "POST", "/api/v1/pat", { ...proposal({ proposal: "   " }), ...personal() });
check("propuesta vacía se rechaza (previo)", r.status === 422);
r = await call(juan, "POST", "/api/v1/pat", { ...proposal({ requestedTutor: "Ing. Nadie Inventado" }), ...personal() });
check("un tutor que no está en el catálogo se rechaza", r.status === 422 && JSON.stringify(r.data).includes("requestedTutor"), JSON.stringify(r.data).slice(0, 150));
r = await call(juan, "POST", "/api/v1/pat", { ...proposal({ proposal: "   " }), ...personal() });
check("propuesta vacía se rechaza con mensaje", r.status === 422 && JSON.stringify(r.data).includes("proposal"), JSON.stringify(r.data).slice(0, 200));
r = await call(juan, "POST", "/api/v1/pat", { ...proposal({ articulationDetails: { investigacion: "A", docencia: "B" } }), ...personal() });
check("dos articulaciones a la vez se rechazan", r.status === 422 && JSON.stringify(r.data).includes("articulationDetails"), JSON.stringify(r.data).slice(0, 200));
r = await call(juan, "POST", "/api/v1/pat", { ...proposal({ modality: "" }), ...personal() });
check("Unidad de Titulación sin modalidad se rechaza", r.status === 422 && JSON.stringify(r.data).includes("modality"), JSON.stringify(r.data).slice(0, 200));
r = await call(juan, "PUT", "/api/v1/pat/personal", personal({ hasDisability: true, disabilities: [{ type: "Visual", degree: 30 }], hasNee: true, neeDetail: "Dislexia" }));
check("guardar los datos del formato en Mis datos", r.status === 200, JSON.stringify(r.data).slice(0, 200));
r = await call(juan, "POST", "/api/v1/pat", proposal());
check("crear registro en pareja (UT completa)", r.status === 200 || r.status === 201, JSON.stringify(r.data).slice(0, 300));
r = await call(juan, "POST", "/api/v1/pat", { ...proposal(), ...personal() });
check("no se puede crear un segundo registro", r.status === 409, `${r.status}`);

// ---------------------------------------------------------------- Pareja
const mates = await call(juan, "GET", "/api/v1/students/teammates?q=1311");
const anaRow = mates.data.results?.find((s) => s.email === "ana.zambrano@live.uleam.edu.ec");
check("buscar compañera por cédula", Boolean(anaRow), JSON.stringify(mates.data).slice(0, 300));
r = await call(juan, "POST", "/api/v1/pat/teammate", { studentId: anaRow?.id });
check("invitar a la compañera", r.status === 200, JSON.stringify(r.data));
let anaPat = await call(ana, "GET", "/api/v1/pat");
check("la compañera ve la invitación", anaPat.data.membership?.status === "INVITED", JSON.stringify(anaPat.data.membership));
r = await call(ana, "PUT", "/api/v1/pat/proposal", proposal());
check("la invitada no puede editar la propuesta", r.status >= 400, `${r.status}`);
r = await call(ana, "POST", "/api/v1/pat/invitation", { accept: true });
check("aceptar la invitación", r.status === 200, JSON.stringify(r.data));
r = await call(ana, "PUT", "/api/v1/pat/personal", personal());
check("la compañera guarda sus datos", r.status === 200, JSON.stringify(r.data).slice(0, 200));

// ---------------------------------------------------------------- Firmas y envío
r = await call(juan, "POST", "/api/v1/pat/submit");
check("no se envía sin firmas", r.status >= 400 && JSON.stringify(r.data).toLowerCase().includes("firma"), JSON.stringify(r.data).slice(0, 200));
r = await call(juan, "PUT", "/api/v1/pat/signature", { image: "data:image/png;base64,AAAA", method: "DRAW" });
check("firma inválida se rechaza", r.status >= 400, `${r.status}`);
for (const [name, token] of [["Juan", juan], ["Ana", ana]]) {
  r = await call(token, "PUT", "/api/v1/pat/signature", { image: signaturePng(), method: "DRAW" });
  check(`firma de ${name}`, r.status === 200, JSON.stringify(r.data).slice(0, 200));
}
r = await call(ana, "PUT", "/api/v1/pat/personal", personal());
check("guardar Mis datos sin cambios no anula la firma", r.status === 200 && Boolean((await call(ana, "GET", "/api/v1/pat")).data.members?.find((m) => m.signature)), JSON.stringify(r.data).slice(0, 120));
let juanPat = await call(juan, "GET", "/api/v1/pat");
const id = juanPat.data.registration?.id;
check("registro listo para enviar", juanPat.data.canSubmit === true, JSON.stringify(juanPat.data.requirements));
const pdf = await call(juan, "GET", `/api/pat/${id}/pdf`);
check("descargar PDF del formato", pdf.status === 200 && pdf.type.includes("pdf") && pdf.data.byteLength > 20000, `${pdf.status} ${pdf.type}`);
check("otro estudiante no puede ver el PDF", (await call(null, "GET", `/api/pat/${id}/pdf`)).status >= 400);

// ---------------------------------------------------------------- Un formato por estudiante y privacidad
const text = (r) => Buffer.from(r.data).toString("latin1");
const juanId = juanPat.data.members.find((m) => m.role === "LEADER").student_id;
const anaId = juanPat.data.members.find((m) => m.role === "MEMBER").student_id;
check("el PDF se muestra en el navegador por defecto", pdf.disposition.startsWith("inline"), pdf.disposition);
const download = await call(juan, "GET", `/api/pat/${id}/pdf?descargar=1`);
check("con ?descargar=1 se descarga", download.disposition.startsWith("attachment"), download.disposition);
check("la copia de Juan lleva solo sus datos", text(pdf).includes("(1710034065)") && !text(pdf).includes("(1311111114)"));
const anaCopy = await call(ana, "GET", `/api/pat/${id}/pdf`);
check("Ana recibe su propia copia", anaCopy.status === 200 && text(anaCopy).includes("(1311111114)") && !text(anaCopy).includes("(1710034065)"));
check("Ana no puede pedir la copia de Juan", (await call(ana, "GET", `/api/pat/${id}/pdf?integrante=${juanId}`)).status === 403);
const anaView = await call(ana, "GET", "/api/v1/pat");
const juanSeenByAna = anaView.data.members?.find((m) => m.student_id === juanId);
check(
  "Ana no ve la cédula, la firma ni los datos de Juan",
  juanSeenByAna && !("cedula" in juanSeenByAna) && !("signature" in juanSeenByAna) && !("extra_data" in juanSeenByAna) && juanSeenByAna.signed === true,
  JSON.stringify(juanSeenByAna).slice(0, 200),
);
check("Ana sí ve su propia firma", Boolean(anaView.data.members?.find((m) => m.student_id === anaId)?.signature));
r = await call(ana, "POST", "/api/v1/pat/submit");
check("solo quien creó el registro lo envía", r.status === 403, `${r.status}`);
r = await call(juan, "POST", "/api/v1/pat/submit");
check("enviar a revisión", r.status === 200, JSON.stringify(r.data));
r = await call(juan, "PUT", "/api/v1/pat/proposal", proposal());
check("no se edita mientras está en revisión", r.status === 409, `${r.status}`);
r = await call(ana, "PUT", "/api/v1/pat/personal", personal({ canton: "Chone" }));
check("cambiar Mis datos con el registro en revisión", r.status === 200, JSON.stringify(r.data).slice(0, 200));
const sent = Buffer.from((await call(juan, "GET", `/api/pat/${id}/pdf`)).data).toString("latin1");
check("el PDF enviado no cambia al editar Mis datos", sent.includes("(Manta)") && !sent.includes("(Chone)"));

// ---------------------------------------------------------------- Secretaría: devolver
let inbox = await call(sec, "GET", "/api/v1/registrations");
const listed = JSON.stringify(inbox.data).includes(`"id":${id}`);
check("secretaría ve el registro pendiente", inbox.status === 200 && listed, JSON.stringify(inbox.data).slice(0, 200));
const secAna = await call(sec, "GET", `/api/pat/${id}/pdf?integrante=${anaId}`);
check("secretaría abre la copia de cada integrante", secAna.status === 200 && text(secAna).includes("(1311111114)"), `${secAna.status}`);
r = await call(sec, "POST", `/api/v1/registrations/${id}/review`, { decision: "RETURNED", observations: "corto" });
check("devolver exige observaciones claras", r.status === 422, `${r.status}`);
r = await call(sec, "POST", `/api/v1/registrations/${id}/review`, { decision: "RETURNED", observations: "Ajustar el título: debe ser una oración enunciativa." });
check("devolver con observaciones", r.status === 200, JSON.stringify(r.data));
juanPat = await call(juan, "GET", "/api/v1/pat");
check("el estudiante ve la observación", juanPat.data.registration?.status === "RETURNED" && Boolean(juanPat.data.registration?.observations));

// ---------------------------------------------------------------- Corrección y reenvío
r = await call(juan, "PUT", "/api/v1/pat/proposal", proposal({ title: "Efecto de la harina de cáscara de plátano en galletas" }));
check("corregir la propuesta devuelta", r.status === 200, JSON.stringify(r.data).slice(0, 200));
juanPat = await call(juan, "GET", "/api/v1/pat");
check("las firmas se anulan al cambiar la propuesta", juanPat.data.members?.every((m) => !m.signature), JSON.stringify(juanPat.data.members?.map((m) => Boolean(m.signature))));
for (const token of [juan, ana]) await call(token, "PUT", "/api/v1/pat/signature", { image: signaturePng(), method: "DRAW" });
r = await call(juan, "POST", "/api/v1/pat/submit");
check("reenviar tras corregir", r.status === 200, JSON.stringify(r.data));

// ---------------------------------------------------------------- Ayudas de la revisión
r = await call(sec, "GET", `/api/v1/registrations/${id}`);
check(
  "la revisión trae la verificación y el aviso de reenvío",
  r.data.insights?.checklist?.every((item) => item.state === "ok") && r.data.insights?.resubmission?.changes?.length > 0,
  JSON.stringify(r.data.insights).slice(0, 300),
);

// ---------------------------------------------------------------- Aprobar, revertir y tribunal
r = await call(sec, "POST", `/api/v1/registrations/${id}/review`, { decision: "APPROVED" });
check("aprobar el tema", r.status === 200, JSON.stringify(r.data));
r = await call(sec, "POST", `/api/v1/registrations/${id}/revert`, { reason: "corto" });
check("revertir pide un motivo", r.status === 422 || r.status === 400, `${r.status}`);
r = await call(sec, "POST", `/api/v1/registrations/${id}/revert`, { reason: "Se aprobó por error antes de revisar la modalidad." });
check("revertir una aprobación hecha por error", r.status === 200, JSON.stringify(r.data));
juanPat = await call(juan, "GET", "/api/v1/pat");
check("vuelve a revisión", juanPat.data.registration?.status === "PENDING", juanPat.data.registration?.status);
r = await call(sec, "POST", `/api/v1/registrations/${id}/review`, { decision: "APPROVED" });
check("aprobar de nuevo", r.status === 200, JSON.stringify(r.data));
r = await call(sec, "POST", `/api/v1/registrations/${id}/review`, { decision: "APPROVED" });
check("no se revisa dos veces y dice quién ya lo aprobó", r.status === 409 && JSON.stringify(r.data).includes("ya lo aprobó"), JSON.stringify(r.data).slice(0, 200));
r = await call(juan, "DELETE", "/api/v1/pat");
check("no se elimina un tema aprobado", r.status >= 400, `${r.status}`);
let defense = await call(juan, "GET", "/api/v1/defense");
check("«Mi defensa»: con el tema aprobado espera el tribunal", defense.data.stage === "WAITING_TRIBUNAL" && defense.data.defense === null, JSON.stringify(defense.data).slice(0, 150));
check("el personal no consulta «Mi defensa»", (await call(sec, "GET", "/api/v1/defense")).status === 403);
const tribunal = {
  registrationId: id,
  // Siempre en el futuro, de lunes a viernes y fuera de feriados: la fecha no puede ser pasada.
  defenseDate: (() => {
    const closed = execSync(`psql "${DB}" -tAc "SELECT day FROM closed_days"`).toString().split("\n");
    const day = new Date(Date.now() + 14 * 86400000);
    while ([0, 6].includes(day.getUTCDay()) || closed.includes(day.toISOString().slice(0, 10))) day.setUTCDate(day.getUTCDate() + 1);
    return day.toISOString().slice(0, 10);
  })(),
  defenseTime: "11:00",
  place: "Auditorio Agropecuaria",
  tutor: "Ing. Paola Alcívar Vaca",
  president: "Ing. Valter Mero Rosado",
  memberOne: "Ing. Aldo Mendoza González",
  memberTwo: "Ing. Yessenia García Montes",
  confirmPresident: "on",
  confirmMembers: "on",
  confirmTutor: "on",
};
r = await call(sec, "POST", "/api/v1/tribunals", { ...tribunal, memberOne: "Ing. Docente Inventado" });
check("un docente que no está en el catálogo se rechaza", r.status === 422 && JSON.stringify(r.data).includes("memberOne"), JSON.stringify(r.data).slice(0, 150));
r = await call(sec, "POST", "/api/v1/tribunals", { ...tribunal, defenseDate: "2020-01-15" });
check("una defensa con fecha pasada se rechaza", r.status === 422 && JSON.stringify(r.data).includes("defenseDate"), JSON.stringify(r.data).slice(0, 150));
r = await call(sec, "POST", "/api/v1/tribunals", { ...tribunal, memberTwo: tribunal.president });
check("tribunal con miembros repetidos se rechaza", r.status === 422, `${r.status}`);
r = await call(sec, "POST", "/api/v1/tribunals", { ...tribunal, defenseTime: "11:30" });
check("la defensa empieza en punto", r.status === 422 && JSON.stringify(r.data).includes("en punto"), JSON.stringify(r.data).slice(0, 150));
// Una clase del presidente a esa hora impide la defensa y el mensaje dice con qué choca.
execSync(`psql "${DB}" -qc "INSERT INTO teacher_classes (teacher_id, weekday, start_time, end_time, subject) SELECT id, EXTRACT(ISODOW FROM DATE '${tribunal.defenseDate}'), '10:00', '12:00', 'Redes' FROM teachers WHERE name = '${tribunal.president}'"`);
r = await call(sec, "POST", "/api/v1/tribunals", tribunal);
check("no se asigna si un docente tiene clase", r.status === 422 && JSON.stringify(r.data).includes("tiene clase de Redes de 10:00 a 12:00"), JSON.stringify(r.data).slice(0, 200));
r = await call(sec, "GET", `/api/v1/tribunals/primer-horario?registro=${id}&docente=${encodeURIComponent(tribunal.president)}&desde=${tribunal.defenseDate}`);
check("«primer horario libre» salta la clase", r.status === 200 && r.data.slot?.date === tribunal.defenseDate && r.data.slot?.time === "07:00", JSON.stringify(r.data));
execSync(`psql "${DB}" -qc "DELETE FROM teacher_classes WHERE subject = 'Redes'"`);
// Casos reales: feriado, permiso del docente, docente inactivo y poca anticipación.
execSync(`psql "${DB}" -qc "INSERT INTO closed_days (day, label) VALUES ('${tribunal.defenseDate}', 'Feriado de prueba')"`);
r = await call(sec, "POST", "/api/v1/tribunals", tribunal);
check("no se asigna en un día sin actividad", r.status === 422 && JSON.stringify(r.data).includes("no hay actividad: Feriado de prueba"), JSON.stringify(r.data).slice(0, 200));
execSync(`psql "${DB}" -qc "DELETE FROM closed_days WHERE label = 'Feriado de prueba'"`);
execSync(`psql "${DB}" -qc "INSERT INTO teacher_absences (teacher_id, start_date, end_date, reason) SELECT id, DATE '${tribunal.defenseDate}', DATE '${tribunal.defenseDate}', 'Licencia' FROM teachers WHERE name = '${tribunal.memberOne}'"`);
r = await call(sec, "POST", "/api/v1/tribunals", tribunal);
check("no se asigna a un docente con permiso", r.status === 422 && JSON.stringify(r.data).includes("tiene permiso (Licencia)"), JSON.stringify(r.data).slice(0, 200));
execSync(`psql "${DB}" -qc "DELETE FROM teacher_absences"`);
execSync(`psql "${DB}" -qc "UPDATE teachers SET is_active = FALSE WHERE name = '${tribunal.memberTwo}'"`);
r = await call(sec, "POST", "/api/v1/tribunals", tribunal);
check("un docente inactivo se rechaza con su nombre", r.status === 422 && JSON.stringify(r.data).includes("está inactivo"), JSON.stringify(r.data).slice(0, 200));
execSync(`psql "${DB}" -qc "UPDATE teachers SET is_active = TRUE"`);
{
  // Mañana (si es hábil): menos de 48 horas pide confirmar que se avisará por teléfono.
  const closed = execSync(`psql "${DB}" -tAc "SELECT day FROM closed_days"`).toString().split("\n");
  const tomorrow = new Date(Date.now() - 5 * 3600000 + 86400000).toISOString().slice(0, 10);
  if (![0, 6].includes(new Date(`${tomorrow}T12:00:00Z`).getUTCDay()) && !closed.includes(tomorrow)) {
    r = await call(sec, "POST", "/api/v1/tribunals", { ...tribunal, defenseDate: tomorrow, defenseTime: "19:00" });
    check("con menos de 48 horas pide confirmar el aviso", r.status === 422 && JSON.stringify(r.data).includes("confirmShortNotice"), JSON.stringify(r.data).slice(0, 200));
  }
}
// El presidente tiene correo: recibe su convocatoria (y el aviso si lo reemplazan).
execSync(`psql "${DB}" -qc "UPDATE teachers SET email = 'valter.mero@uleam.edu.ec' WHERE name = '${tribunal.president}'"`);
// Borrador: aparta el horario, pero el estudiante no lo ve hasta publicarlo.
r = await call(sec, "POST", "/api/v1/tribunals/borrador", { registrationId: id, tutor: tribunal.tutor, president: tribunal.president, defenseDate: tribunal.defenseDate, defenseTime: "11:00" });
check("guardar un borrador incompleto", r.status === 200, JSON.stringify(r.data).slice(0, 200));
check("el estudiante no ve el borrador", (await call(juan, "GET", "/api/v1/defense")).data.stage === "WAITING_TRIBUNAL");
r = await call(sec, "GET", "/api/v1/tribunals");
check("el borrador sigue en «Por asignar»", r.data.candidates?.some((c) => c.registration_id === id && c.draft_id && c.president === tribunal.president), JSON.stringify(r.data.candidates).slice(0, 200));
r = await call(sec, "POST", "/api/v1/tribunals", tribunal);
check("asignar tribunal (publica el borrador)", r.status === 201, JSON.stringify(r.data));
r = await call(sec, "POST", "/api/v1/tribunals", tribunal);
check("no se asignan dos tribunales al mismo tema", r.status >= 400, `${r.status}`);
defense = await call(juan, "GET", "/api/v1/defense");
const people = defense.data.defense?.people ?? [];
check("«Mi defensa» programada, de 11:00 a 12:00", defense.data.stage === "SCHEDULED" && defense.data.defense?.endTime === "12:00", JSON.stringify(defense.data.defense).slice(0, 160));
check("el tribunal trae el título académico del catálogo", people.find((p) => p.name === "Ing. Paola Alcívar Vaca")?.title === "Magíster en Agronegocios", JSON.stringify(people));
check("presidente/a primero y tutor/a como observador/a", people[0]?.name === tribunal.president && people[3]?.name === tribunal.tutor);
check("enlaces a Google Calendar, Outlook y Google Maps", ["google", "outlook", "maps"].every((k) => defense.data.defense?.links?.[k]?.startsWith("https://")));
check("la compañera también ve su defensa", (await call(ana, "GET", "/api/v1/defense")).data.stage === "SCHEDULED");
check("sin cambios no se muestra aviso", defense.data.defense?.change === null);
// Secretaría reprograma: el estudiante ve cómo estaba antes.
const assigned = await call(sec, "GET", "/api/v1/tribunals");
const tribunalId = (assigned.data.tribunals ?? assigned.data).find?.((t) => t.registration_id === id)?.id;
r = await call(sec, "PATCH", `/api/v1/tribunals/${tribunalId}`, { ...tribunal, defenseTime: "15:00", place: "Sala de Docentes, bloque B" });
check("secretaría la reprograma", r.status === 200, JSON.stringify(r.data).slice(0, 150));
defense = await call(juan, "GET", "/api/v1/defense");
check(
  "«Tu defensa cambió»: muestra la hora y el lugar anteriores",
  defense.data.defense?.change?.before?.time === "11:00" && defense.data.defense?.change?.before?.place === "Auditorio Agropecuaria" && defense.data.defense?.place === "Sala de Docentes, bloque B",
  JSON.stringify(defense.data.defense?.change),
);
r = await call(sec, "DELETE", `/api/v1/tribunals/${tribunalId}`);
check("secretaría anula la convocatoria", r.status === 200 && r.data.wasPublished === true, JSON.stringify(r.data));
r = await call(sec, "DELETE", `/api/v1/tribunals/${tribunalId}`);
check("anular algo que ya se anuló avisa que ya no existe", r.status === 404 && JSON.stringify(r.data).includes("ya no existe"), JSON.stringify(r.data).slice(0, 150));
r = await call(sec, "POST", "/api/v1/tribunals", tribunal);
check("se devuelve a la convocatoria original", r.status === 201, JSON.stringify(r.data).slice(0, 150));
anaPat = await call(ana, "GET", "/api/v1/pat");
check("la compañera ve su convocatoria", anaPat.data.tribunal?.place === "Auditorio Agropecuaria", JSON.stringify(anaPat.data.tribunal));
{
  // Una defensa que ya pasó no se anula (queda en el historial); se puede reprogramar si no se realizó.
  const current = (await call(sec, "GET", "/api/v1/tribunals")).data.tribunals.find((t) => t.registration_id === id);
  execSync(`psql "${DB}" -qc "UPDATE tribunals SET defense_date = DATE '2026-01-05' WHERE id = ${current.id}"`);
  r = await call(sec, "DELETE", `/api/v1/tribunals/${current.id}`);
  check("una defensa que ya pasó no se anula", r.status === 409 && JSON.stringify(r.data).includes("Reprogramar"), JSON.stringify(r.data).slice(0, 150));
  execSync(`psql "${DB}" -qc "UPDATE tribunals SET defense_date = DATE '${tribunal.defenseDate}' WHERE id = ${current.id}"`);
}
// ---------------------------------------------------------------- Calendario (.ics)
const asText = (res) => (res.data instanceof ArrayBuffer ? new TextDecoder().decode(res.data) : JSON.stringify(res.data));
let ics = await call(juan, "GET", `/api/pat/${id}/defensa`);
check(
  "«Agregar a mi calendario» descarga la defensa en .ics",
  ics.status === 200 && ics.type.includes("text/calendar") && asText(ics).includes("BEGIN:VEVENT") && asText(ics).includes("Auditorio Agropecuaria"),
  `${ics.status} ${ics.type}`,
);
check("la defensa del .ics dura 1 hora (11:00 → 16:00–17:00 UTC)", asText(ics).includes("T160000Z") && asText(ics).includes("T170000Z"));
check("sin sesión no se descarga la defensa", (await call(null, "GET", `/api/pat/${id}/defensa`)).status === 401);
const juanToken = execSync(`psql "${DB}" -tAc "SELECT calendar_token FROM users WHERE email = 'juan.perez@live.uleam.edu.ec'"`).toString().trim();
ics = await call(null, "GET", `/api/calendario/${juanToken}.ics`);
check("la suscripción de Juan trae su defensa sin iniciar sesión", ics.status === 200 && asText(ics).includes("Defensa: "), `${ics.status}`);
check("un enlace de calendario inventado no expone nada", (await call(null, "GET", "/api/calendario/00000000-0000-4000-8000-000000000000.ics")).status === 404);
check("un enlace mal formado se rechaza", (await call(null, "GET", "/api/calendario/hola.ics")).status === 404);
const teacherToken = execSync(`psql "${DB}" -tAc "SELECT calendar_token FROM teachers WHERE name = 'Ing. Valter Mero Rosado'"`).toString().trim();
ics = await call(null, "GET", `/api/calendario/${teacherToken}.ics`);
check("el calendario del docente presidente trae la defensa", ics.status === 200 && asText(ics).includes("Auditorio Agropecuaria"), `${ics.status}`);

const summary = await call(sec, "GET", "/api/v1/staff/summary");
check("resumen de secretaría responde", summary.status === 200, `${summary.status}`);

console.log(failures ? `\n${failures} fallo(s)` : "\nTodo el flujo pasó");
process.exit(failures ? 1 : 0);
