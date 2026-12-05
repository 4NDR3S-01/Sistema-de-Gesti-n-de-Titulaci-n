import { useEffect, useState } from "react";
import { View } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { CalendarCheck, Gavel, Save, Sparkles } from "lucide-react-native";
import { FormScreen } from "@/components/form-screen";
import { FormError } from "@/components/pat-forms";
import { Banner, Button, Card, Choice, DateField, Field, Input, Loading, Select, T } from "@/components/ui";
import { useForm } from "@/hooks/use-form";
import { useResource } from "@/hooks/use-resource";
import { api, ApiError } from "@/lib/api";
import { longDate } from "@/lib/format";
import type { Candidate, Catalog, Tribunal } from "@/lib/types";
import { showToast } from "@/components/toast";

const checks = [
  ["confirmPresident", "La presidencia corresponde al decano/a o a su delegado/a."],
  ["confirmMembers", "Los dos docentes son de la carrera y tienen título de cuarto nivel."],
  ["confirmTutor", "El tutor/a consta solo como observador/a, no como evaluador/a."],
] as const;

/** La defensa empieza en punto, de 07:00 a 19:00. */
const HOURS = Array.from({ length: 13 }, (_, i) => `${String(7 + i).padStart(2, "0")}:00`);

const ROLES = [
  ["president", "Presidencia", "Decano/a o su delegado/a."],
  ["memberOne", "Docente evaluador 1", undefined],
  ["memberTwo", "Docente evaluador 2", undefined],
  ["tutor", "Tutor/a (observador/a)", undefined],
] as const;

/**
 * Asignar (borrador o publicar) o reprogramar un tribunal. Los docentes se eligen del catálogo y el
 * servidor rechaza cualquier hora que choque con clases, otras defensas o el lugar (dice con qué).
 * Con ?registro=ID asigna; con ?convocatoria=ID reprograma una publicada.
 */
export default function NewTribunal() {
  const { registro, convocatoria } = useLocalSearchParams<{ registro?: string; convocatoria?: string }>();
  const { data } = useResource(() => api.get<{ tribunals: Tribunal[]; candidates: Candidate[] }>("/api/v1/tribunals"), { live: false });
  const { data: catalog } = useResource(() => api.get<Catalog>("/api/v1/catalog"), { live: false });
  const editing = data?.tribunals.find((row) => String(row.id) === convocatoria);
  const form = useForm({ registrationId: registro ?? "" });
  const [finding, setFinding] = useState(false);
  const [hint, setHint] = useState<string>();
  const [moved, setMoved] = useState<string>();
  // Hora al abrir la pantalla: para saber si la defensa es en menos de 48 horas.
  const [openedAt] = useState(() => Date.now());
  const candidate = data?.candidates.find((c) => String(c.registration_id) === form.values.registrationId);
  const { set } = form;

  // Precarga: la convocatoria a reprogramar, o el borrador del tema, o el tutor que sugirió el estudiante.
  useEffect(() => {
    const source = editing ?? candidate;
    if (!source) return;
    const fill: [string, string | null | undefined][] = [
      ["defenseDate", source.defense_date],
      ["defenseTime", source.defense_time?.slice(0, 5)],
      ["place", source.place],
      ["tutor", source.tutor ?? (!editing ? candidate?.requested_tutor : null)],
      ["president", source.president],
      ["memberOne", source.member_one],
      ["memberTwo", source.member_two],
    ];
    if (editing) set("registrationId", String(editing.registration_id));
    for (const [key, value] of fill) if (value && !form.values[key]) set(key, value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing?.id, candidate?.registration_id]);

  if (!data || !catalog) return <Loading />;
  const e = (name: string) => form.errors[name]?.[0];
  const teachers = (catalog.teachers ?? []).map((teacher) => ({ value: teacher.name, label: teacher.name, detail: teacher.title }));
  const people = ROLES.map(([key]) => form.values[key]).filter(Boolean);
  // Menos de 48 horas: se pide confirmar que se avisará también por teléfono (el servidor lo exige).
  const { defenseDate, defenseTime } = form.values;
  const soon =
    Boolean(defenseDate && defenseTime) &&
    new Date(`${defenseDate}T${defenseTime}:00-05:00`).getTime() - openedAt < 48 * 3_600_000 &&
    new Date(`${defenseDate}T${defenseTime}:00-05:00`).getTime() > openedAt;
  // Al reprogramar: qué cambia respecto de la convocatoria publicada.
  const changes = editing
    ? (
        [
          ["Fecha", editing.defense_date, defenseDate],
          ["Hora", editing.defense_time.slice(0, 5), defenseTime],
          ["Lugar", editing.place, form.values.place],
          ["Presidencia", editing.president, form.values.president],
          ["Evaluador 1", editing.member_one, form.values.memberOne],
          ["Evaluador 2", editing.member_two, form.values.memberTwo],
          ["Tutor/a", editing.tutor, form.values.tutor],
        ] as const
      ).filter(([, before, after]) => (before ?? "").trim() !== (after ?? "").trim())
    : [];

  async function findFirst() {
    setFinding(true);
    setHint(undefined);
    try {
      const query = [
        `registro=${form.values.registrationId}`,
        ...people.map((name) => `docente=${encodeURIComponent(name)}`),
        form.values.place ? `lugar=${encodeURIComponent(form.values.place)}` : "",
      ]
        .filter(Boolean)
        .join("&");
      const { slot } = await api.get<{ slot: { date: string; time: string } | null }>(`/api/v1/tribunals/primer-horario?${query}`);
      if (!slot) setHint("No hay una hora libre para todos en los próximos 3 meses.");
      else {
        set("defenseDate", slot.date);
        set("defenseTime", slot.time);
        setHint(`Libre para todos: ${longDate(slot.date)}, ${slot.time}.`);
      }
    } catch (caught) {
      setHint(caught instanceof ApiError ? caught.message : "No se pudo buscar.");
    } finally {
      setFinding(false);
    }
  }

  async function save(kind: "draft" | "publish" | "reschedule") {
    const ok = await form.submit((values) =>
      kind === "draft"
        ? api.post("/api/v1/tribunals/borrador", values)
        : kind === "reschedule"
          ? api.patch(`/api/v1/tribunals/${editing!.id}`, { ...values, confirmShortNotice: values.confirmShortNotice === "1" })
          : api.post("/api/v1/tribunals", {
              ...values,
              confirmPresident: values.confirmPresident === "1",
              confirmMembers: values.confirmMembers === "1",
              confirmTutor: values.confirmTutor === "1",
              confirmShortNotice: values.confirmShortNotice === "1",
            }),
    );
    if (ok) {
      showToast(
        kind === "draft"
          ? "Borrador guardado. El estudiante aún no lo ve."
          : kind === "reschedule"
            ? "Defensa reprogramada. Se avisó a los estudiantes."
            : "Convocatoria publicada. Se avisó a los estudiantes.",
      );
      router.back();
    }
  }

  return (
    <FormScreen
      footer={
        editing ? (
          <Button
            title={changes.length ? "Guardar cambios" : "Aún no cambiaste nada"}
            icon={CalendarCheck}
            size="lg"
            disabled={!changes.length}
            loading={form.submitting}
            onPress={() => save("reschedule")}
          />
        ) : (
          <View style={{ gap: 8 }}>
            <Button title="Publicar convocatoria" icon={Gavel} size="lg" loading={form.submitting} onPress={() => save("publish")} />
            <Button title="Guardar borrador" icon={Save} variant="secondary" disabled={form.submitting} onPress={() => save("draft")} />
          </View>
        )
      }
    >
      <Stack.Screen options={{ title: convocatoria ? "Reprogramar defensa" : "Asignar tribunal" }} />
      <FormError message={form.message} />
      {editing ? (
        <Banner tone={changes.length ? "warning" : "info"} title={`Reprogramar la defensa de ${editing.student_name}`}>
          {changes.length
            ? `Vas a cambiar: ${changes.map(([label, before, after]) => `${label}: ${before || "—"} → ${after || "—"}`).join("; ")}. Se avisa a los estudiantes y a los docentes con correo.`
            : "Cambia lo que necesites. Los estudiantes y los docentes con correo reciben el aviso y su calendario se actualiza."}
        </Banner>
      ) : null}
      <Card style={{ gap: 16 }}>
        <T variant="heading">Tribunal</T>
        {!editing ? (
          <Field label="Estudiante(s)" required error={e("registrationId")}>
            <Select
              title="Tema aprobado"
              value={form.values.registrationId}
              options={data.candidates.map((c) => ({
                value: String(c.registration_id),
                label: `${c.student_name}${c.draft_id ? " (borrador)" : ""}`,
                detail: c.career,
              }))}
              onChange={(v) => form.set("registrationId", v)}
              placeholder={data.candidates.length ? "Selecciona un tema aprobado" : "No hay temas esperando tribunal"}
              invalid={Boolean(e("registrationId"))}
            />
          </Field>
        ) : null}
        {(candidate ?? editing) ? <T variant="small">Tema: {(candidate ?? editing)!.title}</T> : null}
        {ROLES.map(([key, label, roleHint]) => (
          <Field
            key={key}
            label={label}
            required
            error={e(key)}
            hint={key === "tutor" && candidate?.requested_tutor ? `Sugerido por los estudiantes: ${candidate.requested_tutor}.` : roleHint}
          >
            <Select
              title={label}
              searchable
              value={form.values[key] ?? ""}
              options={teachers.map((teacher) => {
                const other = ROLES.find(([role]) => role !== key && form.values[role] === teacher.value);
                return other ? { ...teacher, detail: `Ya es ${other[1].toLowerCase()}: se moverá aquí` } : teacher;
              })}
              onChange={(v) => {
                // Una persona, un solo rol: si ya estaba en otro, se mueve y ese rol queda libre.
                const other = ROLES.find(([role]) => role !== key && form.values[role] === v);
                if (other) form.set(other[0], "");
                form.set(key, v);
                setMoved(other ? `${v} pasó de ${other[1].toLowerCase()} a ${label.toLowerCase()}. Elige a quién va como ${other[1].toLowerCase()}.` : undefined);
              }}
              placeholder="Elige un docente"
              invalid={Boolean(e(key))}
            />
          </Field>
        ))}
        {moved ? (
          <Banner tone="warning" title="Cambio de rol">
            {moved}
          </Banner>
        ) : null}
        {candidate?.requested_tutor && ROLES.some(([key]) => key !== "tutor" && form.values[key] === candidate.requested_tutor) ? (
          <Banner tone="info" title="Revisa el tutor/a">
            {`${candidate.requested_tutor} es el tutor/a que sugirió el estudiante: normalmente asiste como observador/a, no evalúa.`}
          </Banner>
        ) : null}
        <Field label="Lugar" required error={e("place")}>
          <Input value={form.values.place ?? ""} onChangeText={(v) => form.set("place", v)} placeholder="Ej. Auditorio FACCI, edificio B01" invalid={Boolean(e("place"))} />
        </Field>
      </Card>
      <Card style={{ gap: 16 }}>
        <T variant="heading">Fecha y hora</T>
        <T variant="small">Lunes a viernes, 1 hora. El sistema revisa que los cuatro docentes y el lugar estén libres.</T>
        <Button title="Buscar el primer horario libre" icon={Sparkles} variant="secondary" loading={finding} onPress={findFirst} />
        {hint ? <T variant="small">{hint}</T> : null}
        <Field label="Fecha" required error={e("defenseDate")}>
          <DateField value={form.values.defenseDate ?? ""} onChange={(v) => form.set("defenseDate", v)} minimumDate={new Date()} invalid={Boolean(e("defenseDate"))} />
        </Field>
        <Field label="Hora" required error={e("defenseTime")}>
          <Select title="Hora de inicio" value={form.values.defenseTime ?? ""} options={HOURS} onChange={(v) => form.set("defenseTime", v)} placeholder="Elige la hora" invalid={Boolean(e("defenseTime"))} />
        </Field>
        {soon || e("confirmShortNotice") ? (
          <Choice
            selected={form.values.confirmShortNotice === "1"}
            onPress={() => form.set("confirmShortNotice", form.values.confirmShortNotice === "1" ? "" : "1")}
            title="Faltan menos de 48 horas: confirmo que avisaré también por teléfono a los estudiantes y docentes."
            subtitle={e("confirmShortNotice")}
          />
        ) : null}
      </Card>
      {!editing ? (
        <Card style={{ gap: 12 }}>
          <T variant="heading">Para publicar, confirma</T>
          {checks.map(([name, text]) => (
            <Choice key={name} selected={form.values[name] === "1"} onPress={() => form.set(name, form.values[name] === "1" ? "" : "1")} title={text} subtitle={e(name)} />
          ))}
          <T variant="small">El borrador aparta la hora y el estudiante no lo ve hasta que publiques.</T>
        </Card>
      ) : null}
    </FormScreen>
  );
}
