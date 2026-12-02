import "server-only";
import { query } from "@/lib/db";
import { appUrl, sendMail } from "@/lib/mail";
import { mailTemplates } from "@/lib/mail-templates";

/**
 * Avisos por correo de cada paso del trámite. Se llaman después de que el cambio quedó
 * guardado; si el correo falla, el trámite ya avanzó y solo se registra el error.
 * Cada estudiante recibe el aviso en su correo institucional y en el personal (si lo tiene).
 */

type Person = { student_id: number; name: string; lastname: string; email: string; personal_email: string | null; role: string; status: string };

const addresses = (people: { email: string; personal_email: string | null }[]) =>
  people.flatMap((person) => [person.email, person.personal_email ?? ""]);

const fullName = (person: { name: string; lastname: string }) => `${person.name} ${person.lastname}`;

async function registration(registrationId: number) {
  const [row] = await query<{ title: string }>("SELECT title FROM pat_registrations WHERE id = $1", [registrationId]);
  const people = await query<Person>(
    `SELECT m.student_id, u.name, u.lastname, u.email, s.personal_email, m.role, m.status
     FROM pat_members m JOIN students s ON s.id = m.student_id JOIN users u ON u.id = s.user_id
     WHERE m.registration_id = $1 AND m.status <> 'DECLINED'`,
    [registrationId],
  );
  return row ? { title: row.title, people } : null;
}

/** Corre el aviso sin dejar que un error de correo o de consulta afecte la respuesta. */
async function safely(task: () => Promise<unknown>) {
  try {
    await task();
  } catch (error) {
    console.error("No se pudo preparar el aviso por correo", error);
  }
}

/** Título e integrantes de un registro, para avisar a quien deja de estar en él. */
export const registrationSnapshot = (registrationId: number) => registration(registrationId).catch(() => null);

export const notify = {
  invitation: (registrationId: number, invitedStudentId: number) =>
    safely(async () => {
      const r = await registration(registrationId);
      const invited = r?.people.find((person) => person.student_id === invitedStudentId);
      const leader = r?.people.find((person) => person.role === "LEADER");
      if (!r || !invited || !leader) return;
      await sendMail(addresses([invited]), mailTemplates.invitation({ base: appUrl(), inviter: fullName(leader), title: r.title }));
    }),

  invitationAnswered: (registrationId: number, memberStudentId: number, accepted: boolean, memberName: string) =>
    safely(async () => {
      const r = await registration(registrationId);
      const leader = r?.people.find((person) => person.role === "LEADER");
      if (!r || !leader || leader.student_id === memberStudentId) return;
      await sendMail(addresses([leader]), mailTemplates.invitationAnswered({ base: appUrl(), member: memberName, title: r.title, accepted }));
    }),

  /** `removed` se lee antes de quitarlo: después ya no figura en el registro. */
  teammateRemoved: (title: string, leaderName: string, removed: { email: string; personal_email: string | null }) =>
    safely(() => sendMail(addresses([removed]), mailTemplates.teammateRemoved({ base: appUrl(), leader: leaderName, title }))),

  teammateLeft: (registrationId: number, memberName: string) =>
    safely(async () => {
      const r = await registration(registrationId);
      const leader = r?.people.find((person) => person.role === "LEADER");
      if (!r || !leader) return;
      await sendMail(addresses([leader]), mailTemplates.teammateLeft({ base: appUrl(), member: memberName, title: r.title }));
    }),

  draftDeleted: (title: string, leaderName: string, others: { email: string; personal_email: string | null }[]) =>
    safely(() => sendMail(addresses(others), mailTemplates.draftDeleted({ base: appUrl(), leader: leaderName, title }))),

  submitted: (registrationId: number) =>
    safely(async () => {
      const r = await registration(registrationId);
      if (!r) return;
      const accepted = r.people.filter((person) => person.status === "ACCEPTED");
      const staff = await query<{ email: string }>(
        `SELECT u.email FROM users u JOIN roles ro ON ro.id = u.role_id WHERE ro.name = 'SECRETARY' AND u.is_active`,
      );
      await Promise.all([
        sendMail(addresses(accepted), mailTemplates.submittedToStudent({ base: appUrl(), title: r.title })),
        sendMail(
          staff.map((row) => row.email),
          mailTemplates.submittedToStaff({ base: appUrl(), students: accepted.map(fullName).join(" y "), title: r.title, registrationId }),
        ),
      ]);
    }),

  reviewed: (registrationId: number, decision: "APPROVED" | "RETURNED", observations: string | null | undefined) =>
    safely(async () => {
      const r = await registration(registrationId);
      if (!r) return;
      const accepted = r.people.filter((person) => person.status === "ACCEPTED");
      const mail =
        decision === "APPROVED"
          ? mailTemplates.approved({ base: appUrl(), title: r.title, observations: observations ?? null })
          : mailTemplates.returned({ base: appUrl(), title: r.title, observations: observations ?? null });
      await sendMail(addresses(accepted), mail);
    }),

  tribunalAssigned: (registrationId: number) =>
    safely(async () => {
      const r = await registration(registrationId);
      const [tribunal] = await query<{ date: string; time: string; place: string }>(
        "SELECT to_char(defense_date, 'YYYY-MM-DD') AS date, to_char(defense_time, 'HH24:MI') AS time, place FROM tribunals WHERE registration_id = $1",
        [registrationId],
      );
      if (!r || !tribunal) return;
      const accepted = r.people.filter((person) => person.status === "ACCEPTED");
      await sendMail(addresses(accepted), mailTemplates.tribunalAssigned({ base: appUrl(), title: r.title, ...tribunal }));
    }),

  tribunalRemoved: (registrationId: number) =>
    safely(async () => {
      const r = await registration(registrationId);
      if (!r) return;
      const accepted = r.people.filter((person) => person.status === "ACCEPTED");
      await sendMail(addresses(accepted), mailTemplates.tribunalRemoved({ base: appUrl(), title: r.title }));
    }),

  registrationDeleted: (title: string, members: { email: string; personal_email: string | null }[]) =>
    safely(() => sendMail(addresses(members), mailTemplates.registrationDeleted({ base: appUrl(), title }))),
};
