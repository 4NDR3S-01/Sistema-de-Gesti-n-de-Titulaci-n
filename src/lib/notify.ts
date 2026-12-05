import "server-only";
import { query } from "@/lib/db";
import { appUrl, sendMail } from "@/lib/mail";
import { mailTemplates, type Mail } from "@/lib/mail-templates";
import { sendPush } from "@/lib/push";
import { calendarTokenForUser, getTribunalByRegistration, type TribunalRow } from "@/lib/data/tribunals";
import { buildCalendar, defenseEvent, fromTribunalRow } from "@/lib/ics";
import type { DefenseOutcome, GradingRules } from "@/lib/defense-grading";

/**
 * Avisos por correo de cada paso del trámite. Se llaman después de que el cambio quedó
 * guardado; si el correo falla, el trámite ya avanzó y solo se registra el error.
 * Cada estudiante recibe el aviso en su correo institucional y en el personal (si lo tiene).
 */

type Person = { student_id: number; user_id: number; name: string; lastname: string; email: string; personal_email: string | null; role: string; status: string };

const addresses = (people: { email: string; personal_email: string | null }[]) =>
  people.flatMap((person) => [person.email, person.personal_email ?? ""]);

const fullName = (person: { name: string; lastname: string }) => `${person.name} ${person.lastname}`;

async function registration(registrationId: number) {
  const [row] = await query<{ title: string }>("SELECT title FROM pat_registrations WHERE id = $1", [registrationId]);
  const people = await query<Person>(
    `SELECT m.student_id, u.id AS user_id, u.name, u.lastname, u.email, s.personal_email, m.role, m.status
     FROM pat_members m JOIN students s ON s.id = m.student_id JOIN users u ON u.id = s.user_id
     WHERE m.registration_id = $1 AND m.status <> 'DECLINED'`,
    [registrationId],
  );
  return row ? { title: row.title, people } : null;
}

type Recipient = { user_id?: number; email: string; personal_email: string | null };

/** Envía el aviso por correo y al teléfono de cada persona (si tiene la app con notificaciones). */
async function deliver(people: Recipient[], mail: Mail) {
  await Promise.all([
    sendMail(addresses(people), mail),
    sendPush(people.flatMap((person) => (person.user_id ? [person.user_id] : [])), mail.push),
  ]);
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
      await deliver([invited], mailTemplates.invitation({ base: appUrl(), inviter: fullName(leader), title: r.title }));
    }),

  invitationAnswered: (registrationId: number, memberStudentId: number, accepted: boolean, memberName: string) =>
    safely(async () => {
      const r = await registration(registrationId);
      const leader = r?.people.find((person) => person.role === "LEADER");
      if (!r || !leader || leader.student_id === memberStudentId) return;
      await deliver([leader], mailTemplates.invitationAnswered({ base: appUrl(), member: memberName, title: r.title, accepted }));
    }),

  /** `removed` se lee antes de quitarlo: después ya no figura en el registro. */
  teammateRemoved: (title: string, leaderName: string, removed: Recipient) =>
    safely(() => deliver([removed], mailTemplates.teammateRemoved({ base: appUrl(), leader: leaderName, title }))),

  teammateLeft: (registrationId: number, memberName: string) =>
    safely(async () => {
      const r = await registration(registrationId);
      const leader = r?.people.find((person) => person.role === "LEADER");
      if (!r || !leader) return;
      await deliver([leader], mailTemplates.teammateLeft({ base: appUrl(), member: memberName, title: r.title }));
    }),

  draftDeleted: (title: string, leaderName: string, others: Recipient[]) =>
    safely(() => deliver(others, mailTemplates.draftDeleted({ base: appUrl(), leader: leaderName, title }))),

  submitted: (registrationId: number) =>
    safely(async () => {
      const r = await registration(registrationId);
      if (!r) return;
      const accepted = r.people.filter((person) => person.status === "ACCEPTED");
      const staff = await query<{ user_id: number; email: string }>(
        `SELECT u.id AS user_id, u.email FROM users u JOIN roles ro ON ro.id = u.role_id WHERE ro.name = 'SECRETARY' AND u.is_active`,
      );
      await Promise.all([
        deliver(accepted, mailTemplates.submittedToStudent({ base: appUrl(), title: r.title })),
        deliver(
          staff.map((row) => ({ ...row, personal_email: null })),
          mailTemplates.submittedToStaff({ base: appUrl(), students: accepted.map(fullName).join(" y "), title: r.title, registrationId }),
        ),
      ]);
    }),

  approvalReverted: (registrationId: number, reason: string) =>
    safely(async () => {
      const r = await registration(registrationId);
      if (!r) return;
      const accepted = r.people.filter((person) => person.status === "ACCEPTED");
      await deliver(accepted, mailTemplates.approvalReverted({ base: appUrl(), title: r.title, reason }));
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
      await deliver(accepted, mail);
    }),

  /** A cada integrante, su propio resultado (la nota de uno no la recibe el otro). */
  defenseResult: (
    registrationId: number,
    entries: { studentId: number; outcome: DefenseOutcome; final: number | null; attempt: number }[],
    rules: GradingRules,
    corrected: boolean,
  ) =>
    safely(async () => {
      const r = await registration(registrationId);
      if (!r) return;
      const comma = (value: number) => value.toFixed(2).replace(".", ",");
      await Promise.all(
        entries.map((entry) => {
          const person = r.people.find((item) => item.student_id === entry.studentId);
          if (!person) return null;
          const retry = (entry.outcome === "FAILED" || entry.outcome === "ABSENT") && entry.attempt < rules.maxAttempts;
          return deliver(
            [person],
            mailTemplates.defenseResult({
              base: appUrl(),
              title: r.title,
              outcome: entry.outcome,
              final: entry.final === null ? null : comma(entry.final),
              passGrade: comma(rules.passGrade),
              retry,
              corrected,
            }),
          );
        }),
      );
    }),

  tribunalAssigned: (registrationId: number) => sendSummons(registrationId, "assigned"),

  /** `before`: la convocatoria antes del cambio, para avisar a quien salió del tribunal. */
  tribunalRescheduled: (registrationId: number, before?: TribunalRow | null) => sendSummons(registrationId, "rescheduled", before),

  tribunalRemoved: (registrationId: number, before?: TribunalRow | null) =>
    safely(async () => {
      const r = await registration(registrationId);
      if (!r) return;
      const accepted = r.people.filter((person) => person.status === "ACCEPTED");
      await Promise.all([
        deliver(accepted, mailTemplates.tribunalRemoved({ base: appUrl(), title: r.title })),
        before ? releaseTeachers(before, roleNames(before).map(([name]) => name), true) : null,
      ]);
    }),

  registrationDeleted: (title: string, members: Recipient[]) =>
    safely(() => deliver(members, mailTemplates.registrationDeleted({ base: appUrl(), title }))),
};

/** Convocatoria nueva o reprogramada: correo con el .ics y el enlace personal de suscripción. */
const ROLE_LABELS = { president: "Presidente/a", member_one: "Evaluador/a 1", member_two: "Evaluador/a 2", tutor: "Tutor/a (observador/a)" } as const;

/** [nombre, rol] de los cuatro integrantes. */
const roleNames = (row: TribunalRow) =>
  (Object.keys(ROLE_LABELS) as (keyof typeof ROLE_LABELS)[]).map((key) => [row[key], ROLE_LABELS[key]] as const).filter(([name]) => Boolean(name));

/** Correo y enlace de calendario de los docentes con esos nombres (solo los que tienen correo). */
async function teacherContacts(names: string[]) {
  if (!names.length) return new Map<string, { email: string; token: string }>();
  const rows = await query<{ name: string; email: string; token: string }>(
    `SELECT name, email, calendar_token::text AS token FROM teachers
     WHERE email IS NOT NULL AND LOWER(name) = ANY($1::text[])`,
    [names.map((name) => name.toLowerCase())],
  );
  return new Map(rows.map((row) => [row.name.toLowerCase(), row]));
}

/** Avisa a los docentes que salen del tribunal (reemplazados o por anulación). */
async function releaseTeachers(before: TribunalRow, names: string[], cancelled: boolean) {
  const contacts = await teacherContacts(names);
  await Promise.all(
    names.map((name) => {
      const contact = contacts.get(name.toLowerCase());
      if (!contact) return null;
      return sendMail(
        [contact.email],
        mailTemplates.teacherReleased({
          base: appUrl(),
          student: before.student_name,
          title: before.title,
          date: before.defense_date,
          time: before.defense_time,
          cancelled,
        }),
      );
    }),
  );
}

function sendSummons(registrationId: number, kind: "assigned" | "rescheduled", before?: TribunalRow | null) {
  return safely(async () => {
    const r = await registration(registrationId);
    const row = await getTribunalByRegistration(registrationId);
    if (!r || !row) return;
    const ics = buildCalendar("Defensa de titulación", [defenseEvent(fromTribunalRow(row), appUrl())]);
    const accepted = r.people.filter((person) => person.status === "ACCEPTED");
    // Cada estudiante recibe su propio enlace de suscripción (es personal).
    await Promise.all(
      accepted.map(async (person) => {
        const token = await calendarTokenForUser(person.user_id);
        const mail = mailTemplates[kind === "assigned" ? "tribunalAssigned" : "tribunalRescheduled"]({
          base: appUrl(),
          title: r.title,
          date: row.defense_date,
          time: row.defense_time,
          place: row.place,
          subscribeUrl: token ? `${appUrl()}/api/calendario/${token}.ics` : undefined,
        });
        await deliver([person], { ...mail, attachments: [{ filename: "defensa.ics", content: ics, contentType: "text/calendar; charset=utf-8; method=PUBLISH" }] });
      }),
    );

    // Los docentes del tribunal (los que tienen correo) reciben su convocatoria con su rol.
    const current = roleNames(row);
    const contacts = await teacherContacts(current.map(([name]) => name));
    await Promise.all(
      current.map(([name, role]) => {
        const contact = contacts.get(name.toLowerCase());
        if (!contact) return null;
        return sendMail([contact.email], {
          ...mailTemplates.teacherSummons({
            base: appUrl(),
            kind,
            role,
            student: row.student_name,
            title: row.title,
            date: row.defense_date,
            time: row.defense_time,
            place: row.place,
            subscribeUrl: `${appUrl()}/api/calendario/${contact.token}.ics`,
          }),
          attachments: [{ filename: "defensa.ics", content: ics, contentType: "text/calendar; charset=utf-8; method=PUBLISH" }],
        });
      }),
    );
    if (before) {
      const stay = new Set(current.map(([name]) => name.toLowerCase()));
      await releaseTeachers(
        before,
        roleNames(before)
          .map(([name]) => name)
          .filter((name) => !stay.has(name.toLowerCase())),
        false,
      );
    }
  });
}
