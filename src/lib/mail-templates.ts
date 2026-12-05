import { longDate } from "@/lib/labels";

/**
 * Un aviso listo para enviar: el correo (asunto, texto plano y HTML sencillo) y su versión
 * corta para la notificación del teléfono (`push`, con la ruta que abre).
 */
export type Mail = {
  subject: string;
  text: string;
  html: string;
  push: { title: string; body: string; href: string };
  /** Archivos adjuntos (p. ej. la defensa en .ics para agregarla al calendario). */
  attachments?: { filename: string; content: string; contentType: string }[];
};

const escape = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

type Tone = "info" | "success" | "warning" | "danger";
type Block = {
  /** Etiqueta del paso (p. ej. «Tema aprobado»), con su color. */
  tag: { label: string; tone: Tone };
  heading: string;
  lines: string[];
  quote?: string | null;
  action: { label: string; href: string };
};

const tones: Record<Tone, { bg: string; fg: string }> = {
  info: { bg: "#EAF3F9", fg: "#00578A" },
  success: { bg: "#E7F5EE", fg: "#127A4B" },
  warning: { bg: "#FBF3E2", fg: "#8A5C0C" },
  danger: { bg: "#FDECEB", fg: "#B42318" },
};

const FONT = "'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/**
 * Arma el correo con la misma estructura en todos los avisos: etiqueta del paso, título,
 * explicación, observaciones (si las hay) y un botón. HTML en tablas y estilos en línea
 * (lo que soportan Gmail y Outlook), sin imágenes externas.
 */
function compose(subject: string, block: Block): Mail {
  const text = [
    `${block.tag.label.toUpperCase()}`,
    block.heading,
    "",
    ...block.lines,
    ...(block.quote ? ["", `Observaciones: ${block.quote}`] : []),
    "",
    `${block.action.label}: ${block.action.href}`,
    "",
    "Sistema de Gestión de Titulación. Si tienes dudas, comunícate con secretaría académica de tu facultad.",
  ].join("\n");

  const tone = tones[block.tag.tone];
  const preheader = escape(block.lines[0] ?? block.heading);
  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escape(subject)}</title></head>
<body style="margin:0;padding:0;background:#F2F5F8;">
<span class="preheader" style="display:none!important;visibility:hidden;opacity:0;color:transparent;height:0;width:0;overflow:hidden;mso-hide:all;">${preheader}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2F5F8;">
<tr><td align="center" style="padding:28px 14px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
<tr><td style="padding:0 4px 14px;font-family:${FONT};font-size:13px;font-weight:600;letter-spacing:.2px;color:#00578A;">
<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#00578A;margin-right:8px;vertical-align:middle;"></span>Gestión de Titulación
</td></tr>
<tr><td style="background:#FFFFFF;border:1px solid #E1E7ED;border-radius:16px;padding:32px 28px;font-family:${FONT};color:#14212E;">
<span style="display:inline-block;padding:5px 12px;border-radius:999px;background:${tone.bg};color:${tone.fg};font-size:12px;font-weight:700;letter-spacing:.3px;">${escape(block.tag.label)}</span>
<h1 style="margin:16px 0 12px;font-size:22px;line-height:1.3;font-weight:700;color:#14212E;">${escape(block.heading)}</h1>
${block.lines.map((line) => `<p style="margin:0 0 10px;font-size:15px;line-height:1.6;color:#3C4B5A;">${escape(line)}</p>`).join("")}
${block.quote ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 4px;"><tr><td style="background:#F7F9FB;border-left:4px solid ${tone.fg};border-radius:8px;padding:14px 16px;font-size:14px;line-height:1.55;color:#14212E;"><span style="display:block;font-size:11px;font-weight:700;letter-spacing:.4px;color:#64748B;margin-bottom:4px;">OBSERVACIONES</span>${escape(block.quote)}</td></tr></table>` : ""}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 8px;"><tr><td style="border-radius:10px;background:#00578A;">
<a href="${escape(block.action.href)}" style="display:inline-block;padding:13px 22px;font-family:${FONT};font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:10px;">${escape(block.action.label)} &rarr;</a>
</td></tr></table>
<p style="margin:14px 0 0;font-size:12px;line-height:1.5;color:#64748B;">¿El botón no funciona? Copia este enlace en tu navegador:<br><a href="${escape(block.action.href)}" style="color:#00578A;word-break:break-all;">${escape(block.action.href)}</a></p>
</td></tr>
<tr><td style="padding:18px 8px 0;font-family:${FONT};font-size:12px;line-height:1.6;color:#64748B;text-align:center;">
Recibes este aviso porque participas en un trámite de titulación.<br>Si tienes dudas, comunícate con secretaría académica de tu facultad.
</td></tr>
</table></td></tr></table></body></html>`;

  // La notificación abre la misma pantalla que el botón del correo (ruta sin el dominio).
  const href = block.action.href.replace(/^https?:\/\/[^/]+/, "") || "/";
  return { subject, text, html, push: { title: subject, body: block.lines[0] ?? block.heading, href } };
}

type Base = { base: string };
const registro = (base: string) => ({ label: "Abrir mi registro", href: `${base}/registro-pat-2` });

/** Correos de cada paso del trámite, para estudiantes y secretaría. */
export const mailTemplates = {
  invitation: ({ base, inviter, title }: Base & { inviter: string; title: string }) =>
    compose(`${inviter} te invitó a su trabajo de titulación`, {
      tag: { label: "Invitación", tone: "info" },
      heading: "Tienes una invitación",
      lines: [`${inviter} te invitó a desarrollar en pareja el trabajo «${title}».`, "Entra al sistema para aceptarla o rechazarla."],
      action: { label: "Ver la invitación", href: `${base}/registro-pat-2` },
    }),

  invitationAnswered: ({ base, member, title, accepted }: Base & { member: string; title: string; accepted: boolean }) =>
    compose(accepted ? `${member} aceptó tu invitación` : `${member} rechazó tu invitación`, {
      tag: accepted ? { label: "Invitación aceptada", tone: "success" } : { label: "Invitación rechazada", tone: "warning" },
      heading: accepted ? "Tu compañero/a aceptó" : "Tu invitación fue rechazada",
      lines: accepted
        ? [`${member} ya forma parte de «${title}».`, "Ahora cada uno completa sus datos y firma su formato."]
        : [`${member} no aceptó unirse a «${title}».`, "Puedes invitar a otra persona o cambiar el registro a individual."],
      action: registro(base),
    }),

  teammateRemoved: ({ base, leader, title }: Base & { leader: string; title: string }) =>
    compose("Ya no formas parte de un registro PAT", {
      tag: { label: "Cambio en el registro", tone: "warning" },
      heading: "Te quitaron del registro",
      lines: [`${leader} te quitó del trabajo «${title}».`, "Si quieres, ya puedes registrar tu propio tema."],
      action: registro(base),
    }),

  teammateLeft: ({ base, member, title }: Base & { member: string; title: string }) =>
    compose(`${member} salió de tu registro PAT`, {
      tag: { label: "Cambio en el registro", tone: "warning" },
      heading: "Tu compañero/a salió del trabajo",
      lines: [`${member} ya no forma parte de «${title}».`, "Puedes invitar a otra persona o cambiar el registro a individual."],
      action: registro(base),
    }),

  submittedToStaff: ({ base, students, title, registrationId }: Base & { students: string; title: string; registrationId: number }) =>
    compose(`Nuevo registro PAT por revisar: ${students}`, {
      tag: { label: "Por revisar", tone: "info" },
      heading: "Hay un registro por revisar",
      lines: [`${students} enviaron a revisión el registro «${title}».`],
      action: { label: "Revisar el registro", href: `${base}/aprobacion-pat-2/${registrationId}` },
    }),

  submittedToStudent: ({ base, title }: Base & { title: string }) =>
    compose("Tu registro PAT se envió a revisión", {
      tag: { label: "En revisión", tone: "info" },
      heading: "Registro enviado",
      lines: [`Tu registro «${title}» llegó a secretaría académica.`, "Te avisaremos por este medio cuando lo revisen."],
      action: registro(base),
    }),

  returned: ({ base, title, observations }: Base & { title: string; observations: string | null }) =>
    compose("Tu registro PAT fue devuelto con observaciones", {
      tag: { label: "Devuelto con observaciones", tone: "warning" },
      heading: "Secretaría devolvió tu registro",
      lines: [`Revisa las observaciones de «${title}», corrige lo indicado y vuelve a enviarlo.`],
      quote: observations,
      action: registro(base),
    }),

  approvalReverted: ({ base, title, reason }: Base & { title: string; reason: string }) =>
    compose("Tu tema vuelve a revisión", {
      tag: { label: "En revisión", tone: "warning" },
      heading: "Secretaría revirtió la aprobación",
      lines: [`La aprobación de «${title}» se deshizo y tu registro vuelve a revisión. No tienes que hacer nada por ahora: te avisaremos con la nueva decisión.`],
      quote: reason,
      action: registro(base),
    }),

  approved: ({ base, title, observations }: Base & { title: string; observations: string | null }) =>
    compose("¡Tu tema fue aprobado!", {
      tag: { label: "Tema aprobado", tone: "success" },
      heading: "¡Felicitaciones, tu tema fue aprobado!",
      lines: [`Secretaría aprobó «${title}».`, "El siguiente paso es la asignación de tu tribunal de defensa."],
      quote: observations,
      action: registro(base),
    }),

  tribunalAssigned: ({ base, title, date, time, place, subscribeUrl }: Base & { title: string; date: string; time: string; place: string; subscribeUrl?: string }) =>
    compose("Tu tribunal de defensa fue asignado", {
      tag: { label: "Defensa programada", tone: "success" },
      heading: "Convocatoria a la defensa",
      lines: [
        `Defensa de «${title}»:`,
        `Fecha: ${longDate(date)}`,
        `Hora: ${time.slice(0, 5)} (1 hora)`,
        `Lugar: ${place}`,
        "Abre el archivo adjunto «defensa.ics» para agregarla a tu calendario de Google u Outlook.",
        ...(subscribeUrl ? [`Para que se actualice sola si cambia, suscríbete con tu enlace personal: ${subscribeUrl}`] : []),
      ],
      action: { label: "Ver mi defensa", href: `${base}/mi-defensa` },
    }),

  tribunalRescheduled: ({ base, title, date, time, place, subscribeUrl }: Base & { title: string; date: string; time: string; place: string; subscribeUrl?: string }) =>
    compose("Tu defensa fue reprogramada", {
      tag: { label: "Defensa reprogramada", tone: "warning" },
      heading: "Cambió tu convocatoria a la defensa",
      lines: [
        `Secretaría reprogramó la defensa de «${title}». Estos son los datos nuevos:`,
        `Fecha: ${longDate(date)}`,
        `Hora: ${time.slice(0, 5)} (1 hora)`,
        `Lugar: ${place}`,
        "Abre el archivo adjunto «defensa.ics» para actualizarla en tu calendario. Si te suscribiste con tu enlace personal o la agregaste desde la app, se actualiza sola.",
        ...(subscribeUrl ? [`Tu enlace personal: ${subscribeUrl}`] : []),
      ],
      action: { label: "Ver mi defensa", href: `${base}/mi-defensa` },
    }),

  /** Resultado de la defensa de un integrante (cada uno recibe el suyo). */
  defenseResult: ({
    base,
    title,
    outcome,
    final,
    passGrade,
    retry,
    corrected,
  }: Base & { title: string; outcome: "APPROVED" | "FAILED" | "ABSENT" | "WITHDRAWN"; final: string | null; passGrade: string; retry: boolean; corrected: boolean }) => {
    const next = retry
      ? "Tienes otra oportunidad: secretaría programará tu siguiente defensa y te avisará la fecha."
      : outcome === "APPROVED"
        ? "Puedes descargar tu acta de defensa desde «Mi defensa»."
        : outcome === "WITHDRAWN"
          ? "Tu proceso de titulación con este tema quedó cerrado. Si fue un error, comunícate con secretaría."
          : "Ya usaste todas las defensas permitidas. Comunícate con secretaría para conocer los siguientes pasos.";
    const content = {
      APPROVED: { label: "Aprobado", tone: "success" as const, heading: "¡Felicitaciones, aprobaste tu defensa!" },
      FAILED: { label: "Reprobado", tone: "danger" as const, heading: "No alcanzaste la nota para aprobar" },
      ABSENT: { label: "No se presentó", tone: "danger" as const, heading: "Quedó registrado que no te presentaste" },
      WITHDRAWN: { label: "Desistió", tone: "info" as const, heading: "Quedó registrado que desististe" },
    }[outcome];
    return compose(corrected ? "Se corrigió el resultado de tu defensa" : "Resultado de tu defensa", {
      tag: { label: content.label, tone: content.tone },
      heading: content.heading,
      // La primera línea es también el texto de la notificación del teléfono.
      lines: [
        `${corrected ? "Resultado corregido. " : ""}${final ? `${content.label}: nota final ${final} sobre 10 (se aprueba con ${passGrade}).` : `${content.label}.`}`,
        `Defensa de «${title}».`,
        next,
      ],
      action: { label: "Ver mi defensa", href: `${base}/mi-defensa` },
    });
  },

  tribunalRemoved: ({ base, title }: Base & { title: string }) =>
    compose("Tu convocatoria a la defensa fue anulada", {
      tag: { label: "Defensa anulada", tone: "danger" },
      heading: "Convocatoria anulada",
      lines: [`Secretaría anuló la convocatoria de «${title}».`, "Recibirás un aviso cuando se asigne una nueva."],
      action: { label: "Ver mi defensa", href: `${base}/mi-defensa` },
    }),

  /** Al docente (no inicia sesión): convocatoria nueva o con cambios, con su rol y el .ics. */
  teacherSummons: ({
    base,
    kind,
    role,
    student,
    title,
    date,
    time,
    place,
    subscribeUrl,
  }: Base & { kind: "assigned" | "rescheduled"; role: string; student: string; title: string; date: string; time: string; place: string; subscribeUrl?: string }) =>
    compose(kind === "assigned" ? "Convocatoria a tribunal de defensa" : "Cambió una defensa de su tribunal", {
      tag: kind === "assigned" ? { label: "Tribunal de defensa", tone: "success" } : { label: "Defensa reprogramada", tone: "warning" },
      heading: kind === "assigned" ? "Usted integra un tribunal de defensa" : "Cambiaron los datos de una defensa",
      lines: [
        `Rol: ${role}.`,
        `Estudiante(s): ${student}.`,
        `Tema: «${title}».`,
        `Fecha: ${longDate(date)}`,
        `Hora: ${time.slice(0, 5)} (1 hora)`,
        `Lugar: ${place}`,
        "Abra el archivo adjunto «defensa.ics» para agregarla a su calendario.",
        ...(subscribeUrl ? [`Para ver todas sus defensas y que se actualicen solas, suscríbase con su enlace personal: ${subscribeUrl}`] : []),
      ],
      action: { label: "Abrir el sistema", href: base },
    }),

  /** Al docente que sale de un tribunal (lo reemplazaron o se anuló la convocatoria). */
  teacherReleased: ({ base, student, title, date, time, cancelled }: Base & { student: string; title: string; date: string; time: string; cancelled: boolean }) =>
    compose(cancelled ? "Se anuló una defensa de su tribunal" : "Ya no integra un tribunal de defensa", {
      tag: { label: cancelled ? "Defensa anulada" : "Tribunal actualizado", tone: "danger" },
      heading: cancelled ? "Defensa anulada" : "Ya no integra este tribunal",
      lines: [
        `${cancelled ? "Se anuló" : "Secretaría cambió el tribunal de"} la defensa de ${student}, «${title}», del ${longDate(date)} a las ${time.slice(0, 5)}.`,
        "Puede liberar ese horario en su calendario.",
      ],
      action: { label: "Abrir el sistema", href: base },
    }),

  registrationDeleted: ({ base, title }: Base & { title: string }) =>
    compose("Tu registro PAT fue eliminado", {
      tag: { label: "Registro eliminado", tone: "danger" },
      heading: "Registro eliminado",
      lines: [`Administración eliminó el registro «${title}».`, "Ya puedes registrar un tema nuevo. Si crees que es un error, comunícate con secretaría."],
      action: registro(base),
    }),

  passwordReset: ({ name, url, minutes }: { name: string; url: string; minutes: number }) =>
    compose("Restablece tu contraseña", {
      tag: { label: "Contraseña", tone: "info" },
      heading: `Hola, ${name}`,
      lines: [
        "Pediste restablecer tu contraseña del sistema de titulación. Toca el botón para elegir una nueva.",
        `El enlace sirve una sola vez y vence en ${minutes} minutos.`,
        "Si no lo pediste, ignora este correo: tu contraseña no cambia.",
      ],
      action: { label: "Elegir nueva contraseña", href: url },
    }),

  passwordChanged: ({ base, name }: Base & { name: string }) =>
    compose("Tu contraseña cambió", {
      tag: { label: "Contraseña", tone: "warning" },
      heading: `Hola, ${name}`,
      lines: [
        "Tu contraseña del sistema de titulación se cambió con el enlace del correo, y se cerraron tus sesiones abiertas.",
        "Si no fuiste tú, comunícate de inmediato con secretaría académica de tu facultad.",
      ],
      action: { label: "Iniciar sesión", href: base },
    }),

  test: ({ base, sender }: Base & { sender: string }) =>
    compose("Correo de prueba del sistema de titulación", {
      tag: { label: "Prueba", tone: "info" },
      heading: "El envío de correos funciona",
      lines: [`Este es un correo de prueba enviado por ${sender} desde Administración.`, "Si lo recibiste, los avisos del trámite llegarán a los estudiantes y a secretaría."],
      action: { label: "Abrir el sistema", href: base },
    }),

  draftDeleted: ({ base, leader, title }: Base & { leader: string; title: string }) =>
    compose("Se eliminó el borrador del que formabas parte", {
      tag: { label: "Borrador eliminado", tone: "warning" },
      heading: "Borrador eliminado",
      lines: [`${leader} eliminó el borrador «${title}».`, "Si quieres, ya puedes registrar tu propio tema."],
      action: registro(base),
    }),
};
