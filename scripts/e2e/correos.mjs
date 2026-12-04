// Comprueba que cada paso del trámite generó su aviso por correo (servidor LOCAL con MAIL_OUTBOX_FILE).
// Uso: node correos.mjs <archivo de bandeja>
import { existsSync, readFileSync } from "node:fs";

const file = process.argv[2];
if (!file || !existsSync(file)) {
  console.log("(sin bandeja de correos: el servidor no tiene MAIL_OUTBOX_FILE; se omiten estas pruebas)");
  process.exit(0);
}
const mails = readFileSync(file, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
let failures = 0;
const check = (label, condition) => {
  console.log(`${condition ? "✔" : "✘"} ${label}`);
  if (!condition) failures++;
};
const sent = (subject, to) => mails.some((m) => m.subject.includes(subject) && (!to || m.to.includes(to)));
const ana = "ana.zambrano@live.uleam.edu.ec";
const juan = "juan.perez@live.uleam.edu.ec";

check("correo de invitación a la compañera", sent("te invitó a su trabajo", ana));
check("correo al autor cuando aceptan", sent("aceptó tu invitación", juan));
check("correo al autor cuando rechazan", sent("rechazó tu invitación", juan));
check("correo al autor cuando la compañera sale", sent("salió de tu registro", juan));
check("correo a quien quitan del registro", sent("Ya no formas parte", ana));
check("correo a secretaría por un registro nuevo", sent("Nuevo registro PAT por revisar", "secretaria@uleam.edu.ec"));
check("correo al estudiante al enviar", sent("se envió a revisión", juan));
check("correo de devolución con observaciones", mails.some((m) => m.subject.includes("devuelto") && m.text.includes("oración enunciativa")));
check("correo de tema aprobado", sent("fue aprobado", juan));
check("correo de tribunal asignado con lugar", mails.some((m) => m.subject.includes("tribunal de defensa fue asignado") && m.text.includes("Lugar:")));
check(
  "el correo de tribunal trae el .ics y el enlace de suscripción",
  mails.some((m) => m.subject.includes("tribunal de defensa fue asignado") && m.attachments?.includes("defensa.ics") && m.text.includes("/api/calendario/")),
);
check("el docente con correo recibe su convocatoria con su rol y el .ics", mails.some((m) => m.subject.includes("Convocatoria a tribunal") && m.to.includes("valter.mero@uleam.edu.ec") && m.text.includes("Rol: Presidente/a") && m.attachments?.includes("defensa.ics")));
check("el docente recibe el cambio de la defensa", sent("Cambió una defensa de su tribunal", "valter.mero@uleam.edu.ec"));
check("el docente recibe la anulación", sent("Se anuló una defensa de su tribunal", "valter.mero@uleam.edu.ec"));
check("correo de registro eliminado por administración", sent("fue eliminado", juan));
check("el correo personal también recibe el aviso", mails.some((m) => m.to.includes("juan.perez@example.com")));
check("ningún correo va a destinatarios vacíos", mails.every((m) => m.to.length > 0 && m.to.every((a) => a.includes("@"))));

// Notificaciones push: la misma bandeja de pruebas, una línea por teléfono.
const pushFile = process.argv[3];
if (pushFile && existsSync(pushFile)) {
  const pushes = readFileSync(pushFile, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
  const pushed = (title, href) => pushes.some((p) => p.title.includes(title) && (!href || p.href.startsWith(href)));
  check("push de invitación al teléfono de Ana", pushed("te invitó a su trabajo", "/registro-pat-2"));
  check("push a secretaría por un registro nuevo", pushed("Nuevo registro PAT por revisar", "/aprobacion-pat-2/"));
  check("push de tema aprobado", pushed("fue aprobado"));
  check("push de tribunal asignado", pushed("tribunal de defensa fue asignado"));
  check("cada push trae título, texto y ruta", pushes.every((p) => p.title && p.body && p.href?.startsWith("/")));
} else {
  console.log("(sin bandeja de push: el servidor no tiene PUSH_OUTBOX_FILE; se omiten estas pruebas)");
}

console.log(failures ? `\n${failures} fallo(s) en correos` : "\nTodos los avisos por correo se generaron");
process.exit(failures ? 1 : 0);
