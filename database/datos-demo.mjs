/**
 * Llena la base con datos de prueba creíbles para el prototipo: secretaría, docentes con horario,
 * permisos, cientos de estudiantes y sus registros PAT en todos los estados (borrador, en
 * revisión, devuelto, aprobado), tribunales en borrador, defensas próximas y defensas pasadas.
 *
 * Uso:
 *   npm run db:demo -- --clave='Contraseña-De-Prueba'        carga los datos
 *   npm run db:demo -- --borrar                               quita solo lo que cargó este script
 *
 * Usa DATABASE_URL (o las DB_*) igual que db:setup. Si la base no está en este equipo pide
 * además --nube, para no llenar por error una base en internet.
 */
import nextEnv from "@next/env";
import bcrypt from "bcryptjs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { writeFileSync } from "node:fs";
import pg from "pg";
import { PNG } from "pngjs";
import { pgConfig } from "./pg-config.mjs";
import * as N from "./datos-demo/nombres.mjs";
import { articulaciones, observacionesDevolucion, propuesta, temas } from "./datos-demo/temas.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
nextEnv.loadEnvConfig(root);

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, ...value] = arg.replace(/^--/, "").split("=");
    return [key, value.length ? value.join("=") : true];
  }),
);
const TOTAL_STUDENTS = Number(args.estudiantes ?? 340);

// ---------- azar reproducible: mismas personas en cada carga ----------
function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261203);
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = (list) => list[Math.floor(rand() * list.length)];
const chance = (p) => rand() < p;
const shuffle = (list) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
const weighted = (items) => {
  const total = items.reduce((sum, item) => sum + item.peso, 0);
  let r = rand() * total;
  for (const item of items) if ((r -= item.peso) < 0) return item;
  return items[items.length - 1];
};
const plain = (text) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");

// ---------- fechas (hora de Ecuador) ----------
const DAY = 86_400_000;
const ecuadorToday = () => new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10);
const TODAY = ecuadorToday();
const addDays = (date, days) => new Date(Date.parse(`${date}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10);
const weekdayOf = (date) => ((new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;
/** Un instante de un día a cierta hora de Ecuador. */
const at = (date, hour, minute = int(0, 59)) => new Date(`${date}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00-05:00`);
const NOW = new Date();
const before = (date) => (date > NOW ? new Date(NOW.getTime() - int(5, 90) * 60_000) : date);

// ---------- cédulas válidas (provincia, tercer dígito y verificador) ----------
const provincias = [
  { code: "13", peso: 78 },
  { code: "09", peso: 7 },
  { code: "17", peso: 5 },
  { code: "08", peso: 4 },
  { code: "23", peso: 3 },
  { code: "12", peso: 3 },
];
function cedula() {
  const body = weighted(provincias).code + String(int(0, 5)) + String(int(0, 999_999)).padStart(6, "0");
  const sum = body.split("").reduce((total, digit, index) => {
    let product = Number(digit) * (index % 2 === 0 ? 2 : 1);
    if (product > 9) product -= 9;
    return total + product;
  }, 0);
  return body + ((10 - (sum % 10)) % 10);
}

// ---------- firmas dibujadas (PNG pequeño, distinto para cada persona) ----------
function firma() {
  const png = new PNG({ width: 300, height: 100 });
  const dot = (x, y) => {
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const px = Math.round(x + dx);
        const py = Math.round(y + dy);
        if (px < 0 || py < 0 || px >= 300 || py >= 100) continue;
        const i = (py * 300 + px) * 4;
        png.data[i] = 22;
        png.data[i + 1] = 38;
        png.data[i + 2] = 110;
        png.data[i + 3] = 255;
      }
  };
  const loops = int(3, 6);
  const amp = int(14, 28);
  const phase = rand() * Math.PI;
  for (let t = 0; t <= 1; t += 0.0015) {
    const x = 25 + t * 240 + Math.sin(t * loops * 2 * Math.PI) * 14;
    const y = 52 + Math.cos(t * loops * 2 * Math.PI + phase) * amp * (1 - t * 0.5);
    dot(x, y);
  }
  for (let t = 0; t <= 1; t += 0.004) dot(40 + t * 220, 78 + Math.sin(t * 3) * 4); // rúbrica
  return `data:image/png;base64,${PNG.sync.write(png).toString("base64")}`;
}

// ---------- conexión ----------
const config = pgConfig(process.env.DB_NAME || "sistema_titulacion");
const host = config.connectionString ? new URL(config.connectionString).hostname : config.host;
const local = ["localhost", "127.0.0.1", "::1"].includes(host);
if (!local && !args.nube) {
  console.error(`La base está en ${host}, no en este equipo. Si de verdad quieres llenarla, agrega --nube.`);
  process.exit(1);
}
const db = new pg.Client(config);
await db.connect();
const q = (text, params) => db.query(text, params);

async function borrar() {
  const exists = (await q("SELECT to_regclass('public.demo_rows') IS NOT NULL AS ok")).rows[0].ok;
  if (!exists) return console.log("No hay datos de prueba cargados por este script.");
  await q("BEGIN");
  await q("DELETE FROM pat_registrations WHERE student_id IN (SELECT id FROM demo_rows WHERE tabla = 'students')");
  await q("DELETE FROM users WHERE id IN (SELECT id FROM demo_rows WHERE tabla = 'users')");
  await q("DELETE FROM teachers WHERE id IN (SELECT id FROM demo_rows WHERE tabla = 'teachers')");
  await q("DROP TABLE demo_rows");
  await q("COMMIT");
  console.log("Datos de prueba eliminados.");
}

if (args.borrar) {
  await borrar();
  await db.end();
  process.exit(0);
}

const password = typeof args.clave === "string" ? args.clave : process.env.DEMO_PASSWORD;
if (!password || password.length < 8) {
  console.error("Indica la contraseña de prueba de todas las cuentas: --clave='…' (mínimo 8 caracteres).");
  process.exit(1);
}
if ((await q("SELECT to_regclass('public.demo_rows') IS NOT NULL AS ok")).rows[0].ok) {
  console.error("Los datos de prueba ya están cargados. Para recargarlos: npm run db:demo -- --borrar");
  process.exit(1);
}

console.log(`Cargando datos de prueba en ${host}…`);
const hash = await bcrypt.hash(password, 10);
const careers = (
  await q(
    `SELECT c.id, c.name, c.approval_option, f.name AS faculty FROM careers c JOIN faculties f ON f.id = c.faculty_id
     WHERE c.is_active ORDER BY c.id`,
  )
).rows;
const careerSoftware = careers.find((c) => /software/i.test(c.name)) ?? careers[0];
const careerTi = careers.find((c) => /informaci/i.test(c.name)) ?? careers[careers.length - 1];
const closed = new Set((await q("SELECT to_char(day, 'YYYY-MM-DD') AS d FROM closed_days")).rows.map((r) => r.d));
const takenEmails = new Set((await q("SELECT lower(email) AS e FROM users")).rows.map((r) => r.e));
const takenCedulas = new Set((await q("SELECT cedula FROM students WHERE cedula IS NOT NULL")).rows.map((r) => r.cedula));
const takenCodes = new Set((await q("SELECT student_code FROM students WHERE student_code IS NOT NULL")).rows.map((r) => r.student_code));
const takenTeachers = new Set((await q("SELECT lower(name) AS n FROM teachers")).rows.map((r) => r.n));

await q("BEGIN");
await q("CREATE TABLE demo_rows (tabla TEXT NOT NULL, id INTEGER NOT NULL)");
const track = (tabla, id) => q("INSERT INTO demo_rows (tabla, id) VALUES ($1, $2)", [tabla, id]);

function persona(sexo) {
  const mujer = sexo === "FEMENINO";
  const first = pick(mujer ? N.nombresMujer : N.nombresHombre);
  const second = first.includes(" ") || !chance(0.75) ? "" : ` ${pick(mujer ? N.segundosMujer : N.segundosHombre)}`;
  const a = pick(N.apellidos);
  let b = pick(N.apellidos);
  while (b === a) b = pick(N.apellidos);
  return { name: first + second, lastname: `${a} ${b}`, first: first.split(" ")[0], a, b };
}
function uniqueEmail(p, domain) {
  const options = [`${plain(p.first)}.${plain(p.a)}`, `${plain(p.first)}.${plain(p.a)}${plain(p.b)[0]}`, `${plain(p.first)}.${plain(p.a)}.${plain(p.b)}`];
  for (let n = 2; options.length < 12; n++) options.push(`${plain(p.first)}.${plain(p.a)}${n}`);
  const email = options.map((o) => `${o}@${domain}`).find((e) => !takenEmails.has(e));
  takenEmails.add(email);
  return email;
}
async function user(p, email, roleId, active = true) {
  const { rows } = await q(
    `INSERT INTO users (name, lastname, email, password_hash, role_id, is_active, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [p.name, p.lastname, email, hash, roleId, active, new Date(NOW.getTime() - int(60, 400) * DAY)],
  );
  await track("users", rows[0].id);
  return rows[0].id;
}

// ---------- secretaría ----------
const secretarias = [];
for (const sexo of ["FEMENINO", "FEMENINO", "MASCULINO"]) {
  const p = persona(sexo);
  const email = uniqueEmail(p, "uleam.edu.ec");
  secretarias.push({ id: await user(p, email, 5), email, nombre: `${p.name} ${p.lastname}` });
}

// ---------- docentes, horarios y permisos ----------
const docentes = [];
while (docentes.length < 38) {
  const sexo = chance(0.45) ? "FEMENINO" : "MASCULINO";
  const p = persona(sexo);
  const perfil = pick(N.titulosDocente);
  const first = p.name.split(" ")[0];
  const name = `${perfil.grado} ${first} ${p.a} ${p.b}`;
  if (takenTeachers.has(name.toLowerCase())) continue;
  takenTeachers.add(name.toLowerCase());
  const email = uniqueEmail({ ...p, first }, "uleam.edu.ec");
  const active = docentes.length < 36; // los dos últimos ya no trabajan en la facultad
  const { rows } = await q("INSERT INTO teachers (name, title, email, is_active) VALUES ($1, $2, $3, $4) RETURNING id", [
    name,
    perfil.titulo,
    email,
    active,
  ]);
  await track("teachers", rows[0].id);
  const clases = [];
  if (active) {
    const starts = shuffle([7, 9, 11, 13, 15, 17]);
    for (let k = 0, n = int(4, 7); k < n; k++) {
      const weekday = int(1, 5);
      const start = pick(starts);
      if (clases.some((c) => c.weekday === weekday && c.start === start)) continue;
      const block = { weekday, start, end: start + 2, subject: pick(perfil.materias) };
      clases.push(block);
      await q(
        "INSERT INTO teacher_classes (teacher_id, weekday, start_time, end_time, subject, is_demo) VALUES ($1, $2, make_time($3, 0, 0), make_time($4, 0, 0), $5, FALSE)",
        [rows[0].id, weekday, block.start, block.end, block.subject],
      );
    }
  }
  docentes.push({ id: rows[0].id, name, title: perfil.titulo, active, clases });
}
const activos = docentes.filter((d) => d.active);
const permisos = [];
for (const [desde, dias] of [
  [-20, 5],
  [4, 3],
  [9, 5],
  [15, 10],
  [1, 1],
]) {
  const d = pick(activos);
  const p = { teacher: d.name, from: addDays(TODAY, desde), to: addDays(TODAY, desde + dias - 1), reason: pick(N.motivosPermiso) };
  permisos.push(p);
  await q("INSERT INTO teacher_absences (teacher_id, start_date, end_date, reason) VALUES ($1, $2, $3, $4)", [d.id, p.from, p.to, p.reason]);
}

// ---------- agenda: respeta clases, permisos, feriados, otras defensas y lugares ----------
const slots = new Map(); // fecha|hora -> { people:Set, places:Set }
const perDay = new Map(); // docente|fecha -> defensas
const workingDays = (from, to) => {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) if (weekdayOf(d) <= 5 && !closed.has(d)) out.push(d);
  return out;
};
function free(teacher, date, hour) {
  if (permisos.some((p) => p.teacher === teacher.name && p.from <= date && p.to >= date)) return false;
  const day = weekdayOf(date);
  if (teacher.clases.some((c) => c.weekday === day && c.start < hour + 1 && c.end > hour)) return false;
  if (slots.get(`${date}|${hour}`)?.people.has(teacher.name)) return false;
  return (perDay.get(`${teacher.name}|${date}`) ?? 0) < 2;
}
function book(date, hour, place, people) {
  const key = `${date}|${hour}`;
  const slot = slots.get(key) ?? { people: new Set(), places: new Set() };
  for (const name of people) {
    slot.people.add(name);
    perDay.set(`${name}|${date}`, (perDay.get(`${name}|${date}`) ?? 0) + 1);
  }
  if (place) slot.places.add(place);
  slots.set(key, slot);
}
function schedule(days, tutor) {
  for (let attempt = 0; attempt < 400; attempt++) {
    const date = pick(days);
    const hour = int(8, 17);
    const place = pick(N.lugares);
    if (slots.get(`${date}|${hour}`)?.places.has(place)) continue;
    if (!free(tutor, date, hour)) continue;
    const others = shuffle(activos.filter((d) => d.name !== tutor.name)).filter((d) => free(d, date, hour));
    if (others.length < 3) continue;
    const [president, memberOne, memberTwo] = others;
    book(date, hour, place, [tutor.name, president.name, memberOne.name, memberTwo.name]);
    return { date, hour, place, president: president.name, memberOne: memberOne.name, memberTwo: memberTwo.name };
  }
  return null;
}

// ---------- estudiantes ----------
const estudiantes = [];
for (let i = 0; i < TOTAL_STUDENTS; i++) {
  const sexo = chance(0.48) ? "FEMENINO" : "MASCULINO";
  const p = persona(sexo);
  const email = uniqueEmail(p, "live.uleam.edu.ec");
  let ced = cedula();
  while (takenCedulas.has(ced)) ced = cedula();
  takenCedulas.add(ced);
  const semester = pick([8, 9, 9, 9, 10, 10, 10, 11]);
  const enrollment = 2026 - Math.ceil(semester / 2) - (semester > 10 ? int(0, 2) : 0);
  let code = `${enrollment}${String(int(100_000, 999_999))}`;
  while (takenCodes.has(code)) code = `${enrollment}${String(int(100_000, 999_999))}`;
  takenCodes.add(code);
  const career = chance(0.58) ? careerSoftware : careerTi;
  const lugar = weighted(N.cantones);
  const disability = chance(0.04);
  const nee = chance(0.03);
  const personal = {
    birthDate: `${int(1997, 2004)}-${String(int(1, 12)).padStart(2, "0")}-${String(int(1, 28)).padStart(2, "0")}`,
    nationality: chance(0.95) ? "Ecuatoriana" : pick(["Venezolana", "Colombiana"]),
    maritalStatus: chance(0.86) ? "Soltero/a" : pick(["Casado/a", "Unión de hecho", "Divorciado/a"]),
    province: "Manabí",
    canton: lugar.canton,
    parish: pick(lugar.parroquias),
    hasDisability: disability,
    disabilities: disability ? [{ type: pick(["Física", "Visual", "Auditiva"]), degree: pick([30, 35, 40, 45, 50]) }] : [],
    hasNee: nee,
    ...(nee ? { neeDetail: pick(["Dislexia", "Trastorno por déficit de atención (TDAH)", "Baja visión"]) } : {}),
  };
  estudiantes.push({
    ...p,
    sexo,
    email,
    cedula: ced,
    code,
    semester,
    enrollment,
    career,
    personal,
    phone: `09${pick(["8", "9", "6", "7", "5", "3"])}${String(int(0, 9_999_999)).padStart(7, "0")}`,
    landline: chance(0.35) ? `05${String(int(2_000_000, 2_999_999))}` : null,
    personalEmail: `${plain(p.first)}${plain(p.a)}${int(10, 99)}@${pick(N.dominiosPersonales)}`,
    address: `${pick(lugar.lugares)}, ${lugar.canton}`,
    parallel: pick(["A", "A", "B", "B", "C"]),
  });
}

// Los últimos quedan sin registro; algunos de ellos aún no llenan «Mis datos» y dos están inactivos.
const SIN_REGISTRO = 60;
for (const [index, e] of estudiantes.entries()) {
  const incomplete = index >= TOTAL_STUDENTS - 22;
  const inactive = index >= TOTAL_STUDENTS - 2;
  e.userId = await user(e, e.email, 4, !inactive);
  const { rows } = await q(
    `INSERT INTO students (user_id, student_code, cedula, career_id, semester, phone, sex, personal_email, address, landline,
                           curriculum_changes, enrollment_year, personal_data, parallel, academic_period)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 0, $11, $12, $13, '2026-2') RETURNING id`,
    [
      e.userId,
      e.code,
      e.cedula,
      e.career.id,
      e.semester,
      incomplete ? null : e.phone,
      e.sexo,
      incomplete ? null : e.personalEmail,
      incomplete ? null : e.address,
      incomplete ? null : e.landline,
      e.enrollment,
      JSON.stringify(incomplete ? {} : e.personal),
      e.parallel,
    ],
  );
  e.id = rows[0].id;
  await track("students", e.id);
  e.firma = firma();
}

// ---------- registros PAT en todos los estados ----------
const level = (s) => (s > 10 ? "Egresado/a" : { 7: "Séptimo", 8: "Octavo", 9: "Noveno", 10: "Décimo" }[s]);
const snapshot = (e) => ({
  ...e.personal,
  level: level(e.semester),
  parallel: e.parallel,
  academicPeriod: "2026-2",
  identity: {
    name: e.name,
    lastname: e.lastname,
    email: e.email,
    cedula: e.cedula,
    sex: e.sexo,
    personal_email: e.personalEmail,
    phone: e.phone,
    landline: e.landline,
    semester: e.semester,
    career: e.career.name,
    faculty: e.career.faculty,
  },
});
const event = (registrationId, actorId, type, detail, when) =>
  q("INSERT INTO pat_events (registration_id, actor_id, type, detail, created_at) VALUES ($1, $2, $3, $4, $5)", [
    registrationId,
    actorId,
    type,
    detail ?? null,
    before(when),
  ]);

const plans = [
  ...Array(32).fill("DRAFT"),
  ...Array(48).fill("PENDING"),
  ...Array(22).fill("RETURNED"),
  ...Array(36).fill("APPROVED"),
  ...Array(10).fill("TRIBUNAL_DRAFT"),
  ...Array(36).fill("FUTURE"),
  ...Array(46).fill("PAST"),
];
const pool = { [careerSoftware.id]: [], [careerTi.id]: [] };
for (const e of estudiantes.slice(0, TOTAL_STUDENTS - SIN_REGISTRO)) pool[e.career.id].push(e);
const temasPorCarrera = {
  [careerSoftware.id]: temas(rand, "software", 400),
  [careerTi.id]: temas(rand, "ti", 400),
};
const pastDays = workingDays(addDays(TODAY, -95), addDays(TODAY, -1));
const futureDays = workingDays(addDays(TODAY, 3), addDays(TODAY, 32));
const counts = {};
const ejemplos = {};

// Primero las defensas pasadas y próximas (necesitan horario libre), luego el resto.
const order = shuffle(plans).sort((a, b) => ["PAST", "FUTURE", "TRIBUNAL_DRAFT"].indexOf(b) - ["PAST", "FUTURE", "TRIBUNAL_DRAFT"].indexOf(a));
for (const plan of order) {
  const careerId = chance(0.58) ? careerSoftware.id : careerTi.id;
  const list = pool[careerId].length >= 2 ? pool[careerId] : pool[careerId === careerSoftware.id ? careerTi.id : careerSoftware.id];
  if (!list.length) break;
  const leader = list.shift();
  const grupal = list.length > 0 && chance(plan === "DRAFT" ? 0.3 : 0.2);
  const member = grupal ? list.shift() : null;
  const tema = temasPorCarrera[leader.career.id].shift();
  const tutor = pick(activos);
  const status = ["APPROVED", "TRIBUNAL_DRAFT", "FUTURE", "PAST"].includes(plan) ? "APPROVED" : plan;
  const leaderSecretaria = pick(secretarias);

  // Fechas del recorrido, de atrás hacia adelante.
  let defense = null;
  let submitted;
  let reviewed = null;
  let published = null;
  if (plan === "PAST" || plan === "FUTURE") {
    defense = schedule(plan === "PAST" ? pastDays : futureDays, tutor);
    if (!defense) continue;
    const defenseAt = at(defense.date, defense.hour, 0);
    published = before(new Date(defenseAt.getTime() - int(6, 14) * DAY));
    reviewed = new Date(published.getTime() - int(2, 20) * DAY);
    submitted = new Date(reviewed.getTime() - int(1, 6) * DAY);
  } else if (plan === "APPROVED" || plan === "TRIBUNAL_DRAFT") {
    reviewed = new Date(NOW.getTime() - int(1, 40) * DAY);
    submitted = new Date(reviewed.getTime() - int(1, 6) * DAY);
  } else if (plan === "RETURNED") {
    reviewed = new Date(NOW.getTime() - int(1, 25) * DAY);
    submitted = new Date(reviewed.getTime() - int(1, 5) * DAY);
  } else if (plan === "PENDING") {
    submitted = new Date(NOW.getTime() - int(1, 20 * 24) * 3_600_000);
  }
  const created = new Date((submitted ?? NOW).getTime() - int(3, 20) * DAY);

  const complete = plan !== "DRAFT" || chance(0.7);
  const modality = chance(0.75) ? "Desarrollo o Implementación de proceso, producto, servicio, patente, software." : pick(["Artículo científico", "Sistematización de experiencias"]);
  const keys = shuffle(["investigacion", "vinculacion", "docencia"]).slice(0, int(0, 2));
  const details = Object.fromEntries(keys.map((k) => [k, pick(articulaciones[k])]));
  const observations = status === "RETURNED" ? shuffle(observacionesDevolucion).slice(0, int(1, 3)).join("\n") : null;

  const { rows } = await q(
    `INSERT INTO pat_registrations (student_id, approval_option, modality, participation_type, requested_tutor, requested_tutor_title,
       title, problem, research_line, articulation_details, status, observations, reviewed_by, reviewed_at, submitted_at,
       created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17) RETURNING id`,
    [
      leader.id,
      leader.career.approval_option,
      modality,
      grupal ? "GRUPAL" : "INDIVIDUAL",
      tutor.name,
      tutor.title,
      tema.titulo,
      complete ? propuesta(rand, tema) : null,
      "Tecnologías de la Información y las Comunicaciones (TICs)",
      JSON.stringify(details),
      status,
      observations,
      reviewed ? leaderSecretaria.id : null,
      reviewed,
      status === "DRAFT" ? null : submitted,
      created,
      reviewed ?? submitted ?? created,
    ],
  );
  const regId = rows[0].id;
  await event(regId, leader.userId, "CREATED", null, created);

  // Integrantes: el compañero puede tener la invitación pendiente si aún es borrador.
  const frozen = status === "PENDING" || status === "APPROVED";
  const memberState = member ? (plan === "DRAFT" && chance(0.45) ? "INVITED" : "ACCEPTED") : null;
  const signedLeader = plan !== "DRAFT" || (complete && chance(0.5));
  await q(
    `INSERT INTO pat_members (registration_id, student_id, role, status, extra_data, signature, signature_method, signed_at, responded_at, created_at)
     VALUES ($1, $2, 'LEADER', 'ACCEPTED', $3, $4, $5, $6, $7, $7)`,
    [
      regId,
      leader.id,
      JSON.stringify(frozen ? snapshot(leader) : {}),
      signedLeader ? leader.firma : null,
      signedLeader ? "DRAW" : null,
      signedLeader ? before(new Date(created.getTime() + 2 * DAY)) : null,
      created,
    ],
  );
  if (member) {
    const invited = before(new Date(created.getTime() + 3_600_000));
    const accepted = memberState === "ACCEPTED";
    const signed = accepted && (plan !== "DRAFT" || chance(0.4));
    await q(
      `INSERT INTO pat_members (registration_id, student_id, role, status, extra_data, signature, signature_method, signed_at, responded_at, created_at)
       VALUES ($1, $2, 'MEMBER', $3, $4, $5, $6, $7, $8, $9)`,
      [
        regId,
        member.id,
        memberState,
        JSON.stringify(frozen && accepted ? snapshot(member) : {}),
        signed ? member.firma : null,
        signed ? "DRAW" : null,
        signed ? before(new Date(created.getTime() + 2.5 * DAY)) : null,
        accepted ? before(new Date(invited.getTime() + int(1, 30) * 3_600_000)) : null,
        invited,
      ],
    );
    await event(regId, leader.userId, "INVITED", `${member.name} ${member.lastname}`, invited);
    if (accepted) await event(regId, member.userId, "ACCEPTED", null, new Date(invited.getTime() + 3_600_000));
    if (signed) await event(regId, member.userId, "SIGNED", "Firma dibujada", new Date(created.getTime() + 2.5 * DAY));
  }
  if (signedLeader) await event(regId, leader.userId, "SIGNED", "Firma dibujada", new Date(created.getTime() + 2 * DAY));

  if (status !== "DRAFT") {
    // Algunos en revisión ya fueron devueltos una vez y los corrigieron.
    if (status === "PENDING" && chance(0.3)) {
      const first = new Date(submitted.getTime() - int(5, 10) * DAY);
      await event(regId, leader.userId, "SUBMITTED", null, first);
      await event(regId, pick(secretarias).id, "RETURNED", pick(observacionesDevolucion), new Date(first.getTime() + DAY));
      await event(regId, leader.userId, "PROPOSAL_UPDATED", null, new Date(first.getTime() + 2 * DAY));
    }
    await event(regId, leader.userId, "SUBMITTED", null, submitted);
  }
  if (reviewed) await event(regId, leaderSecretaria.id, status === "RETURNED" ? "RETURNED" : "APPROVED", observations, reviewed);

  // Tribunales.
  if (plan === "PAST" || plan === "FUTURE") {
    const time = `${String(defense.hour).padStart(2, "0")}:00`;
    await q(
      `INSERT INTO tribunals (registration_id, defense_date, defense_time, place, tutor, president, member_one, member_two,
         created_by, status, published_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'PUBLISHED', $10, $10, $10)`,
      [regId, defense.date, time, defense.place, tutor.name, defense.president, defense.memberOne, defense.memberTwo, leaderSecretaria.id, published],
    );
    await event(regId, leaderSecretaria.id, "TRIBUNAL_ASSIGNED", `${defense.date} ${time}, ${defense.place}`, published);
  } else if (plan === "TRIBUNAL_DRAFT") {
    // Borrador a medio armar: unos ya tienen fecha y presidente; otros solo el tutor.
    const withSlot = chance(0.6) ? schedule(futureDays, tutor) : null;
    await q(
      `INSERT INTO tribunals (registration_id, defense_date, defense_time, place, tutor, president, member_one, created_by, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'DRAFT', $9, $9)`,
      [
        regId,
        withSlot?.date ?? null,
        withSlot ? `${String(withSlot.hour).padStart(2, "0")}:00` : null,
        withSlot?.place ?? null,
        tutor.name,
        withSlot?.president ?? null,
        withSlot && chance(0.5) ? withSlot.memberOne : null,
        leaderSecretaria.id,
        before(new Date(reviewed.getTime() + DAY)),
      ],
    );
  }

  counts[plan] = (counts[plan] ?? 0) + 1;
  const label = {
    DRAFT: "Borrador sin enviar",
    PENDING: "En revisión (espera a secretaría)",
    RETURNED: "Devuelto con observaciones",
    APPROVED: "Aprobado, espera tribunal",
    TRIBUNAL_DRAFT: "Aprobado, tribunal en borrador",
    FUTURE: "Defensa próxima publicada",
    PAST: "Defensa ya realizada",
  }[plan];
  (ejemplos[label] ??= []).length < 3 && ejemplos[label].push(`${leader.name} ${leader.lastname} — ${leader.email} · cédula ${leader.cedula}${member ? ` (con ${member.email})` : ""}`);
}

await q("COMMIT");

const total = (await q("SELECT (SELECT count(*) FROM users) AS u, (SELECT count(*) FROM students) AS s, (SELECT count(*) FROM pat_registrations) AS r, (SELECT count(*) FROM tribunals) AS t")).rows[0];
console.log(`Listo: ${total.u} usuarios, ${total.s} estudiantes, ${total.r} registros PAT, ${total.t} tribunales.`);
console.log(counts);

// Lista de cuentas para probar cada caso (no se sube a git: *.local.md).
const lines = [
  "# Cuentas de prueba del prototipo",
  "",
  `Contraseña de todas las cuentas: \`${password}\``,
  "Se entra con el correo o con la cédula (estudiantes).",
  "",
  "## Secretaría",
  ...secretarias.map((s) => `- ${s.nombre} — ${s.email}`),
  "",
  ...Object.entries(ejemplos).flatMap(([label, list]) => [`## ${label}`, ...list.map((x) => `- ${x}`), ""]),
  "## Sin registro PAT",
  ...estudiantes.slice(TOTAL_STUDENTS - SIN_REGISTRO, TOTAL_STUDENTS - 22).slice(0, 3).map((e) => `- ${e.name} ${e.lastname} — ${e.email} · cédula ${e.cedula}`),
  "",
  "## Sin llenar «Mis datos»",
  ...estudiantes.slice(TOTAL_STUDENTS - 22, TOTAL_STUDENTS - 2).slice(0, 3).map((e) => `- ${e.name} ${e.lastname} — ${e.email}`),
  "",
];
writeFileSync(join(root, "database/cuentas-demo.local.md"), lines.join("\n"));
console.log("Cuentas para probar cada caso: database/cuentas-demo.local.md");
await db.end();
