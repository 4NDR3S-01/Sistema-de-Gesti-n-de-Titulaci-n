// Recuperar la contraseña por correo (servidor LOCAL con MAIL_OUTBOX_FILE).
// Uso: node recuperar.mjs <archivo de bandeja>
import { existsSync, readFileSync } from "node:fs";

const BASE = "http://localhost:3000";
const file = process.argv[2];
if (!file || !existsSync(file)) {
  console.log("(sin bandeja de correos: se omiten las pruebas de recuperar contraseña)");
  process.exit(0);
}
let failures = 0;
const check = (label, condition, detail = "") => {
  console.log(`${condition ? "✔" : "✘"} ${label}${condition ? "" : ` → ${detail}`}`);
  if (!condition) failures++;
};
const ask = async (identifier) => {
  const res = await fetch(`${BASE}/api/v1/auth/recuperar`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier }),
  });
  return { status: res.status, data: await res.json() };
};
const mailsTo = (to) =>
  readFileSync(file, "utf8")
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .filter((m) => m.to.includes(to) && m.subject.includes("Restablece tu contraseña"));
const tokenOf = (mail) => mail.text.match(/\/recuperar\/([A-Za-z0-9_-]+)/)?.[1];
const page = async (token) => (await fetch(`${BASE}/recuperar/${token}`)).text();

const juan = "juan.perez@live.uleam.edu.ec";
const before = mailsTo(juan).length;
const real = await ask(juan);
const fake = await ask("no.existe@live.uleam.edu.ec");
check("pedir el enlace responde bien", real.status === 200, JSON.stringify(real.data));
check("la respuesta no revela si la cuenta existe", real.data.message === fake.data.message, `${real.data.message} | ${fake.data.message}`);
check("solo la cuenta real recibe el correo", mailsTo(juan).length === before + 1 && mailsTo("no.existe@live.uleam.edu.ec").length === 0);
check("un texto que no es correo ni cédula se rechaza", (await ask("hola")).status === 422);
check("un correo que no es institucional se rechaza", (await ask("alguien@gmail.com")).status === 422);

const first = tokenOf(mailsTo(juan).at(-1));
check("el correo trae el enlace", Boolean(first));
check("el enlace abre el formulario", (await page(first)).includes("Elige tu nueva contraseña"));
check("un enlace inventado no sirve", (await page("enlace-inventado-que-no-existe-123456")).includes("El enlace ya no sirve"));

await ask("1311111114"); // Ana, por cédula
check("también se pide con la cédula", mailsTo("ana.zambrano@live.uleam.edu.ec").length >= 1);

await ask(juan);
check("al pedir otro, el anterior deja de servir", (await page(first)).includes("El enlace ya no sirve"));
await ask(juan);
await ask(juan);
check("máximo 3 correos por hora a la misma cuenta", mailsTo(juan).length === before + 3, `${mailsTo(juan).length - before}`);

if (failures) {
  console.log(`\n${failures} prueba(s) de recuperar contraseña fallaron`);
  process.exit(1);
}
console.log("Recuperar contraseña funciona");
