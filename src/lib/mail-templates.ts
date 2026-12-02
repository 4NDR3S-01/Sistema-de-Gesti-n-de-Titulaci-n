import { longDate } from "@/lib/labels";

/**
 * Un aviso listo para enviar: el correo (asunto, texto plano y HTML sencillo) y su versión
 * corta para la notificación del teléfono (`push`, con la ruta que abre).
 */
export type Mail = { subject: string; text: string; html: string; push: { title: string; body: string; href: string } };

const escape = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

type Block = { heading: string; lines: string[]; quote?: string | null; action: { label: string; href: string } };

/** Arma el correo con la misma estructura: título, párrafos, cita opcional y un botón. */
function compose(subject: string, block: Block): Mail {
  const text = [
    block.heading,
    "",
    ...block.lines,
    ...(block.quote ? ["", `«${block.quote}»`] : []),
    "",
    `${block.action.label}: ${block.action.href}`,
    "",
    "— Titulación ULEAM. Este es un aviso automático; no respondas a este correo.",
  ].join("\n");

  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#f5f7fa;font-family:Arial,Helvetica,sans-serif;color:#14212e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f7fa;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #dce3ea;border-radius:12px">
<tr><td style="background:#00578a;color:#ffffff;padding:16px 24px;border-radius:12px 12px 0 0;font-weight:bold;font-size:15px">Titulación ULEAM</td></tr>
<tr><td style="padding:24px">
<h1 style="font-size:19px;margin:0 0 12px">${escape(block.heading)}</h1>
${block.lines.map((line) => `<p style="margin:0 0 10px;font-size:15px;line-height:1.5;color:#3c4b5a">${escape(line)}</p>`).join("")}
${block.quote ? `<blockquote style="margin:14px 0;padding:10px 14px;border-left:4px solid #c98a1b;background:#fbf3e2;color:#14212e;font-size:14px">${escape(block.quote)}</blockquote>` : ""}
<p style="margin:20px 0 0"><a href="${escape(block.action.href)}" style="display:inline-block;background:#00578a;color:#ffffff;text-decoration:none;padding:11px 18px;border-radius:8px;font-weight:bold;font-size:14px">${escape(block.action.label)}</a></p>
</td></tr>
<tr><td style="padding:14px 24px;border-top:1px solid #dce3ea;font-size:12px;color:#64748b">Aviso automático del sistema de titulación. No respondas a este correo.</td></tr>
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
      heading: "Tienes una invitación",
      lines: [`${inviter} te invitó a desarrollar en pareja el trabajo «${title}».`, "Entra al sistema para aceptarla o rechazarla."],
      action: { label: "Ver la invitación", href: `${base}/registro-pat-2` },
    }),

  invitationAnswered: ({ base, member, title, accepted }: Base & { member: string; title: string; accepted: boolean }) =>
    compose(accepted ? `${member} aceptó tu invitación` : `${member} rechazó tu invitación`, {
      heading: accepted ? "Tu compañero/a aceptó" : "Tu invitación fue rechazada",
      lines: accepted
        ? [`${member} ya forma parte de «${title}».`, "Ahora cada uno completa sus datos y firma su formato."]
        : [`${member} no aceptó unirse a «${title}».`, "Puedes invitar a otra persona o cambiar el registro a individual."],
      action: registro(base),
    }),

  teammateRemoved: ({ base, leader, title }: Base & { leader: string; title: string }) =>
    compose("Ya no formas parte de un registro PAT", {
      heading: "Te quitaron del registro",
      lines: [`${leader} te quitó del trabajo «${title}».`, "Si quieres, ya puedes registrar tu propio tema."],
      action: registro(base),
    }),

  teammateLeft: ({ base, member, title }: Base & { member: string; title: string }) =>
    compose(`${member} salió de tu registro PAT`, {
      heading: "Tu compañero/a salió del trabajo",
      lines: [`${member} ya no forma parte de «${title}».`, "Puedes invitar a otra persona o cambiar el registro a individual."],
      action: registro(base),
    }),

  submittedToStaff: ({ base, students, title, registrationId }: Base & { students: string; title: string; registrationId: number }) =>
    compose(`Nuevo registro PAT por revisar: ${students}`, {
      heading: "Hay un registro por revisar",
      lines: [`${students} enviaron a revisión el registro «${title}».`],
      action: { label: "Revisar el registro", href: `${base}/aprobacion-pat-2/${registrationId}` },
    }),

  submittedToStudent: ({ base, title }: Base & { title: string }) =>
    compose("Tu registro PAT se envió a revisión", {
      heading: "Registro enviado",
      lines: [`Tu registro «${title}» llegó a secretaría académica.`, "Te avisaremos por este medio cuando lo revisen."],
      action: registro(base),
    }),

  returned: ({ base, title, observations }: Base & { title: string; observations: string | null }) =>
    compose("Tu registro PAT fue devuelto con observaciones", {
      heading: "Secretaría devolvió tu registro",
      lines: [`Revisa las observaciones de «${title}», corrige lo indicado y vuelve a enviarlo.`],
      quote: observations,
      action: registro(base),
    }),

  approved: ({ base, title, observations }: Base & { title: string; observations: string | null }) =>
    compose("¡Tu tema fue aprobado!", {
      heading: "Tema aprobado",
      lines: [`Secretaría aprobó «${title}».`, "El siguiente paso es la asignación de tu tribunal de defensa."],
      quote: observations,
      action: registro(base),
    }),

  tribunalAssigned: ({ base, title, date, time, place }: Base & { title: string; date: string; time: string; place: string }) =>
    compose("Tu tribunal de defensa fue asignado", {
      heading: "Convocatoria a la defensa",
      lines: [`Defensa de «${title}»:`, `Fecha: ${longDate(date)}`, `Hora: ${time.slice(0, 5)}`, `Lugar: ${place}`],
      action: { label: "Ver la convocatoria", href: `${base}/registro-pat-2` },
    }),

  tribunalRemoved: ({ base, title }: Base & { title: string }) =>
    compose("Tu convocatoria a la defensa fue anulada", {
      heading: "Convocatoria anulada",
      lines: [`Secretaría anuló la convocatoria de «${title}».`, "Recibirás un aviso cuando se asigne una nueva."],
      action: registro(base),
    }),

  registrationDeleted: ({ base, title }: Base & { title: string }) =>
    compose("Tu registro PAT fue eliminado", {
      heading: "Registro eliminado",
      lines: [`Administración eliminó el registro «${title}».`, "Ya puedes registrar un tema nuevo. Si crees que es un error, comunícate con secretaría."],
      action: registro(base),
    }),

  test: ({ base, sender }: Base & { sender: string }) =>
    compose("Correo de prueba del sistema de titulación", {
      heading: "El envío de correos funciona",
      lines: [`Este es un correo de prueba enviado por ${sender} desde Administración.`, "Si lo recibiste, los avisos del trámite llegarán a los estudiantes y a secretaría."],
      action: { label: "Abrir el sistema", href: base },
    }),

  draftDeleted: ({ base, leader, title }: Base & { leader: string; title: string }) =>
    compose("Se eliminó el borrador del que formabas parte", {
      heading: "Borrador eliminado",
      lines: [`${leader} eliminó el borrador «${title}».`, "Si quieres, ya puedes registrar tu propio tema."],
      action: registro(base),
    }),
};
