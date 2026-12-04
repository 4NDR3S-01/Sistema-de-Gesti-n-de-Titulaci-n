/** Datos que el servidor entrega a las pantallas de Tribunales (los usan componentes de cliente). */
import type { ClassBlock, DefenseBlock, Now } from "@/lib/schedule-rules";

export type BoardTeacher = { name: string; title: string | null };

export type BoardDefense = DefenseBlock & { title: string; career: string };

/** Tema aprobado sin convocatoria publicada, con su borrador si lo hay. */
export type BoardCandidate = {
  registrationId: number;
  student: string;
  career: string;
  title: string;
  requestedTutor: string | null;
  approvedAt: string | null;
  draftId: number | null;
  draft: DraftFields;
};

export type DraftFields = {
  defenseDate: string;
  defenseTime: string;
  place: string;
  tutor: string;
  president: string;
  memberOne: string;
  memberTwo: string;
};

export type Board = {
  candidates: BoardCandidate[];
  defenses: BoardDefense[];
  classes: ClassBlock[];
  teachers: BoardTeacher[];
  places: string[];
  now: Now;
};

export const emptyDraft: DraftFields = {
  defenseDate: "",
  defenseTime: "",
  place: "",
  tutor: "",
  president: "",
  memberOne: "",
  memberTwo: "",
};

/** Lo que falta para publicar un borrador (vacío = listo). */
export function missingForPublish(draft: DraftFields): string[] {
  const labels: [keyof DraftFields, string][] = [
    ["president", "presidente/a"],
    ["memberOne", "evaluador/a 1"],
    ["memberTwo", "evaluador/a 2"],
    ["tutor", "tutor/a"],
    ["place", "lugar"],
    ["defenseDate", "fecha y hora"],
  ];
  return labels.filter(([key]) => !draft[key]).map(([, label]) => label);
}

/** Campos de un tribunal publicado o en borrador, desde su bloque. */
export function fieldsOf(defense: BoardDefense): DraftFields {
  const [tutor, president, memberOne, memberTwo] = defense.people;
  return {
    defenseDate: defense.date ?? "",
    defenseTime: defense.time ?? "",
    place: defense.place ?? "",
    tutor: tutor ?? "",
    president: president ?? "",
    memberOne: memberOne ?? "",
    memberTwo: memberTwo ?? "",
  };
}
