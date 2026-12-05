import { useState } from "react";
import { Image, Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { ArrowRight, ChevronDown, ChevronUp, CircleAlert, CircleCheck, CircleX, Copy, CopyX, Eye, Gavel, History, Plus, Undo2 } from "lucide-react-native";
import { Members, Timeline } from "@/components/pat";
import { ProposalSummary } from "@/components/proposal-summary";
import { Badge, Banner, Button, Card, CardHeader, Choice, EmptyState, Field, Input, KeyValue, Loading, Screen, T } from "@/components/ui";
import { useResource } from "@/hooks/use-resource";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { openPdf } from "@/lib/documents";
import { ageFrom, dateTime, statusLabel, statusTone, dayMonthYear } from "@/lib/format";
import { colors } from "@/lib/theme";
import type { Member, PatDetail, ReviewInsights } from "@/lib/types";

const HISTORY_SHOWN = 8;

/** Las mismas observaciones frecuentes de la web. */
const SAME_PURPOSE_OBSERVATION =
  "Ya hay un tema aprobado con el mismo propósito para la misma institución: replantea el objetivo, el alcance o la institución beneficiaria.";

const QUICK_OBSERVATIONS = [
  "El título debe ser una oración enunciativa, clara y sin abreviaturas.",
  "La propuesta no alcanza las 800 palabras sugeridas: amplía el problema, los objetivos y la justificación.",
  "Revisa la ortografía y la redacción de la propuesta.",
  "La modalidad elegida no corresponde con la propuesta: revísala.",
  "Sugiere un tutor/a del catálogo de docentes de tu carrera.",
  "Completa tus datos informativos antes de volver a enviar.",
];

const checkStyle = {
  ok: { icon: CircleCheck, color: colors.success },
  warning: { icon: CircleAlert, color: colors.ochre700 },
  error: { icon: CircleX, color: colors.danger },
} as const;

function Checklist({ items }: { items: ReviewInsights["checklist"] }) {
  return (
    <View style={{ gap: 8, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.canvas }}>
      {items.map((item) => {
        const { icon: Icon, color } = checkStyle[item.state];
        return (
          <View key={item.key} style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
            <Icon color={color} size={18} style={{ marginTop: 1 }} />
            <View style={{ flex: 1 }}>
              <T variant="label" color={colors.ink}>
                {item.label}
              </T>
              {item.detail ? <T variant="small">{item.detail}</T> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function MemberData({ member, signedByScan }: { member: Member; signedByScan: boolean }) {
  const [open, setOpen] = useState(false);
  const x = member.extra_data ?? {};
  const age = ageFrom(x.birthDate);
  return (
    <Card padded={false}>
      <Pressable onPress={() => setOpen(!open)} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16 }} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="heading" style={{ fontSize: 16 }}>
            {member.name} {member.lastname}
          </T>
          <T variant="small" numberOfLines={1}>
            {member.email}
          </T>
        </View>
        {member.signature ? (
          <Image source={{ uri: member.signature }} style={{ width: 90, height: 34 }} resizeMode="contain" accessibilityLabel="Firma" />
        ) : (
          <Badge tone={signedByScan ? "info" : "warning"}>{signedByScan ? "En escaneado" : "Sin firma"}</Badge>
        )}
        {open ? <ChevronUp color={colors.muted} size={20} /> : <ChevronDown color={colors.muted} size={20} />}
      </Pressable>
      {open ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
          <KeyValue
            items={[
              { label: "Cédula", value: member.cedula },
              { label: "Sexo", value: member.sex === "MASCULINO" ? "Masculino" : member.sex === "FEMENINO" ? "Femenino" : null },
              { label: "Nivel y paralelo", value: [x.level, x.parallel && `paralelo ${x.parallel}`].filter(Boolean).join(", ") },
              { label: "Nacimiento", value: x.birthDate ? `${dayMonthYear(x.birthDate)}${age !== null ? ` (${age} años)` : ""}` : null },
              { label: "Nacionalidad", value: x.nationality },
              { label: "Estado civil", value: x.maritalStatus },
              { label: "Residencia", value: [x.parish, x.canton, x.province].filter(Boolean).join(", "), wide: true },
              { label: "Celular", value: member.phone },
              { label: "Teléfono convencional", value: member.landline },
              { label: "Correo personal", value: member.personal_email, wide: true },
              {
                label: "Discapacidad",
                value: x.disabilities?.length ? x.disabilities.map((d) => `${d.type} ${d.degree} %`).join(", ") : "Ninguna",
                wide: true,
              },
              {
                label: "NEE",
                value: x.hasNee === undefined ? null : x.hasNee ? x.neeDetail || "Sí" : "No",
                wide: true,
              },
            ]}
          />
        </View>
      ) : null}
    </Card>
  );
}

export default function Review() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { refresh: refreshMe } = useAuth();
  const { data, error, refreshing, refresh, reload } = useResource(() => api.get<PatDetail>(`/api/v1/registrations/${id}`));
  const [decision, setDecision] = useState<"APPROVED" | "RETURNED" | "">("");
  const [observations, setObservations] = useState("");
  const [duplicateReason, setDuplicateReason] = useState("");
  const [duplicateError, setDuplicateError] = useState<string>();
  const [fieldError, setFieldError] = useState<string>();
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string }>();
  const [busy, setBusy] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string>();
  const [reverting, setReverting] = useState(false);
  const [allHistory, setAllHistory] = useState(false);

  if (error && !data) return <EmptyState icon={Eye} title="No se pudo abrir el registro">{error.message}</EmptyState>;
  if (!data) return <Loading />;
  const { registration: r, members } = data;
  const scans = data.scans ?? [];
  const scanOf = (studentId: number) => scans.find((item) => item.student_id === studentId);
  const accepted = members.filter((m) => m.status === "ACCEPTED");
  const insights = data.insights;
  const sameTopics = insights?.similar.filter((item) => item.level === "same") ?? [];
  const similarTopics = insights?.similar.filter((item) => item.level === "similar").sort((a, b) => b.similarity - a.similarity) ?? [];
  // Temas ya aprobados con el mismo propósito: aprobar este pide justificarlo.
  const conflicts = sameTopics.filter((item) => item.status === "APPROVED");

  function addObservation(value: string) {
    if (observations.includes(value)) return;
    setObservations(observations.trimEnd() ? `${observations.trimEnd()}\n${value}` : value);
  }

  async function revert() {
    setBusy("revert");
    setReasonError(undefined);
    setMessage(undefined);
    try {
      await api.post(`/api/v1/registrations/${r.id}/revert`, { reason });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setMessage({ tone: "success", text: "Aprobación revertida: vuelve a revisión y se avisó a los estudiantes." });
      setReason("");
      setReverting(false);
      await Promise.all([reload(), refreshMe()]);
    } catch (caught) {
      if (caught instanceof ApiError) {
        setReasonError(caught.fields.reason?.[0]);
        if (!caught.fields.reason) setMessage({ tone: "danger", text: caught.message });
      }
    } finally {
      setBusy(null);
    }
  }

  async function decide(thenNext = false) {
    if (!decision) {
      setFieldError("Elige aprobar o devolver.");
      return;
    }
    setBusy(thenNext ? "next" : "decide");
    setFieldError(undefined);
    setDuplicateError(undefined);
    setMessage(undefined);
    try {
      await api.post(`/api/v1/registrations/${r.id}/review`, { decision, observations, duplicateReason });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (thenNext && insights?.nextPendingId) {
        void refreshMe();
        router.replace(`/staff/revision/${insights.nextPendingId}`);
        return;
      }
      setMessage({ tone: "success", text: decision === "APPROVED" ? "Tema aprobado. Ya puedes asignar el tribunal." : "Registro devuelto. Los estudiantes verán tus observaciones." });
      setDecision("");
      setObservations("");
      setDuplicateReason("");
      await Promise.all([reload(), refreshMe()]);
    } catch (caught) {
      if (caught instanceof ApiError) {
        setFieldError(caught.fields.observations?.[0] ?? caught.fields.decision?.[0]);
        setDuplicateError(caught.fields.duplicateReason?.[0]);
        if (!caught.fields.observations && !caught.fields.decision && !caught.fields.duplicateReason) setMessage({ tone: "danger", text: caught.message });
      }
    } finally {
      setBusy(null);
    }
  }

  async function pdf(path: string, name: string, key: string) {
    setBusy(key);
    try {
      await openPdf(path, name, "Formato PAT-04-F-002");
    } catch (caught) {
      setMessage({ tone: "danger", text: caught instanceof ApiError ? caught.message : "No se pudo abrir el documento." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen edges={[]} refreshing={refreshing} onRefresh={refresh}>
      <View style={{ gap: 4 }}>
        <T variant="caption" color={colors.uleam}>
          {r.career}
        </T>
        <T variant="title">{r.members_label}</T>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Badge tone={statusTone(r.status)}>{statusLabel(r.status)}</Badge>
          <T variant="small">
            {r.participation_type === "GRUPAL" ? "En pareja" : "Individual"} · enviado {dateTime(r.submitted_at)}
          </T>
        </View>
      </View>

      {message ? <Banner tone={message.tone}>{message.text}</Banner> : null}

      {insights?.resubmission ? (
        <Card style={{ gap: 8, borderLeftWidth: 4, borderLeftColor: colors.uleam }}>
          <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
            <History color={colors.uleam} size={20} />
            <T variant="heading" style={{ flex: 1, fontSize: 15 }}>
              Reenviado después de una devolución
            </T>
          </View>
          <T variant="small">Lo devolviste el {dateTime(insights.resubmission.returnedAt)} con estas observaciones:</T>
          {insights.resubmission.observations ? (
            <View style={{ backgroundColor: colors.danger50, borderRadius: 8, padding: 10 }}>
              <T variant="small" color={colors.ink}>
                {insights.resubmission.observations}
              </T>
            </View>
          ) : null}
          <T variant="small" color={colors.ink2}>
            <T variant="label" color={colors.ink}>
              Qué cambió:{" "}
            </T>
            {insights.resubmission.changes.length ? insights.resubmission.changes.join("; ") : "no hicieron cambios, solo lo volvieron a enviar."}
          </T>
        </Card>
      ) : null}

      {r.status === "PENDING" ? (
        <Card style={{ gap: 12 }}>
          <T variant="heading">Tu decisión</T>
          {insights ? <Checklist items={insights.checklist} /> : null}
          {sameTopics.length ? (
            <View style={{ gap: 8, padding: 12, borderRadius: 10, backgroundColor: colors.danger50, borderLeftWidth: 4, borderLeftColor: colors.danger }}>
              <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                <CopyX color={colors.danger} size={16} />
                <T variant="label" color={colors.danger} style={{ flex: 1 }}>
                  {conflicts.length ? "Ya hay un tema aprobado con el mismo propósito" : "Otro tema en revisión tiene el mismo propósito"}
                </T>
              </View>
              <T variant="small" color={colors.ink}>
                Están redactados distinto, pero hacen lo mismo para la misma institución.
                {conflicts.length ? " Lo normal es devolver este para que lo replanteen." : " Decide cuál sigue y devuelve el otro."}
              </T>
              {sameTopics.map((item) => (
                <SimilarRow key={item.id} item={item} />
              ))}
            </View>
          ) : null}
          {similarTopics.length ? (
            <View style={{ gap: 8, padding: 12, borderRadius: 10, backgroundColor: colors.ochre50 }}>
              <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                <Copy color={colors.ochre700} size={16} />
                <T variant="label" color={colors.ink}>
                  {similarTopics.length === 1 ? "Un tema parecido" : `${similarTopics.length} temas parecidos`}
                </T>
              </View>
              <T variant="small">Hacen algo parecido, pero para otra institución. No impiden aprobar.</T>
              {similarTopics.map((item) => (
                <SimilarRow key={item.id} item={item} />
              ))}
            </View>
          ) : null}
          <Choice type="radio" tone="success" selected={decision === "APPROVED"} onPress={() => setDecision("APPROVED")} title="Aprobar tema" subtitle="Se crea el proyecto de titulación y queda en «Por asignar» de Tribunales." />
          <Choice type="radio" tone="danger" selected={decision === "RETURNED"} onPress={() => setDecision("RETURNED")} title="Devolver para corrección" subtitle="Los estudiantes podrán editar y reenviar." />
          {decision === "APPROVED" && conflicts.length ? (
            <Field
              label="Por qué se aprueban los dos"
              required
              hint="Por ejemplo, otro alcance u otra área de la institución. Quedará en el historial."
              error={duplicateError}
            >
              <Input value={duplicateReason} onChangeText={setDuplicateReason} multiline maxLength={500} style={{ minHeight: 80 }} />
            </Field>
          ) : null}
          <Field label="Observaciones" required={decision === "RETURNED"} hint={decision === "RETURNED" ? "Indica qué deben corregir." : "Opcional al aprobar."} error={fieldError}>
            <Input value={observations} onChangeText={setObservations} multiline maxLength={2000} style={{ minHeight: 110 }} />
          </Field>
          {decision === "RETURNED" ? (
            <View style={{ gap: 6 }}>
              <T variant="small">Toca para agregar una observación frecuente:</T>
              {(conflicts.length ? [SAME_PURPOSE_OBSERVATION, ...QUICK_OBSERVATIONS] : QUICK_OBSERVATIONS).map((value) => (
                <Pressable
                  key={value}
                  onPress={() => addObservation(value)}
                  accessibilityRole="button"
                  style={({ pressed }) => ({
                    flexDirection: "row",
                    gap: 8,
                    padding: 10,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: pressed ? colors.uleam : colors.line,
                    backgroundColor: observations.includes(value) ? colors.uleam50 : colors.surface,
                  })}
                >
                  <Plus color={colors.uleam} size={16} style={{ marginTop: 2 }} />
                  <T variant="small" color={colors.ink2} style={{ flex: 1 }}>
                    {value}
                  </T>
                </Pressable>
              ))}
            </View>
          ) : null}
          <Button
            title={decision === "RETURNED" ? "Devolver registro" : decision === "APPROVED" ? "Aprobar tema" : "Guardar decisión"}
            icon={decision === "RETURNED" ? Undo2 : CircleCheck}
            variant={decision === "RETURNED" ? "danger" : decision === "APPROVED" ? "success" : "primary"}
            size="lg"
            loading={busy === "decide"}
            onPress={() => decide()}
          />
          {decision && insights?.nextPendingId ? (
            <Button title="Guardar y revisar el siguiente" icon={ArrowRight} variant="ghost" loading={busy === "next"} onPress={() => decide(true)} />
          ) : null}
        </Card>
      ) : (
        <Card style={{ gap: 8 }}>
          <T variant="heading">Decisión registrada</T>
          <T variant="small">
            {r.reviewer_name ?? "Secretaría"} · {dateTime(r.reviewed_at)}
          </T>
          {r.observations ? (
            <View style={{ backgroundColor: colors.canvas, borderRadius: 8, padding: 10 }}>
              <T variant="small" color={colors.ink2}>
                {r.observations}
              </T>
            </View>
          ) : null}
          {r.status === "APPROVED" && !r.has_tribunal ? (
            <>
              <Button title={r.has_draft ? "Continuar el borrador del tribunal" : "Asignar tribunal"} icon={Gavel} onPress={() => router.push({ pathname: "/staff/tribunal-nuevo", params: { registro: String(r.id) } })} />
              {reverting ? (
                <View style={{ gap: 10, marginTop: 6 }}>
                  <Field label="Motivo para revertir" required hint="Vuelve a revisión y se avisa a los estudiantes." error={reasonError}>
                    <Input value={reason} onChangeText={setReason} multiline maxLength={1000} style={{ minHeight: 80 }} />
                  </Field>
                  <Button title="Revertir aprobación" icon={Undo2} variant="danger" loading={busy === "revert"} onPress={revert} />
                </View>
              ) : (
                <Button title="¿Lo aprobaste por error?" variant="ghost" size="sm" onPress={() => setReverting(true)} />
              )}
            </>
          ) : null}
        </Card>
      )}

      <Card padded={false}>
        <CardHeader title="Documentos" subtitle="Cada integrante presenta su propio formato." />
        <View style={{ padding: 16, gap: 14 }}>
          {accepted.map((member) => {
            const scan = scanOf(member.student_id);
            const name = `${member.lastname} ${member.name}`;
            return (
              <View key={member.id} style={{ gap: 8 }}>
                <T variant="label" color={colors.ink}>
                  {name}
                </T>
                <T variant="small">{scan ? "Subió su formato escaneado" : member.signature ? "Firmó en el sistema" : "Sin firma"}</T>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Button title="Ver formato" icon={Eye} variant="secondary" size="sm" style={{ flex: 1 }} loading={busy === `pdf-${member.student_id}`} onPress={() => pdf(`/api/pat/${r.id}/pdf?integrante=${member.student_id}`, `PAT-04-F-002_registro-${r.id}_${member.student_id}.pdf`, `pdf-${member.student_id}`)} />
                  {scan ? <Button title="Ver escaneado" icon={Eye} variant="ghost" size="sm" style={{ flex: 1 }} loading={busy === `scan-${member.student_id}`} onPress={() => pdf(`/api/pat/${r.id}/escaneado?integrante=${member.student_id}`, scan.file_name, `scan-${member.student_id}`)} /> : null}
                </View>
              </View>
            );
          })}
        </View>
      </Card>

      <Card>
        <ProposalSummary registration={r} />
      </Card>

      <T variant="heading">Integrantes</T>
      {accepted.map((member) => (
        <MemberData key={member.id} member={member} signedByScan={Boolean(scanOf(member.student_id))} />
      ))}
      {members.some((m) => m.status === "INVITED") ? (
        <Card padded={false}>
          <Members members={members.filter((m) => m.status === "INVITED")} />
        </Card>
      ) : null}

      <Card padded={false}>
        <CardHeader title="Historial" />
        <View style={{ padding: 16 }}>
          <Timeline events={data.events} limit={allHistory ? undefined : HISTORY_SHOWN} />
          {!allHistory && data.events.length > HISTORY_SHOWN ? (
            <Button title={`Ver todo (${data.events.length} movimientos)`} variant="ghost" size="sm" onPress={() => setAllHistory(true)} />
          ) : null}
        </View>
      </Card>
    </Screen>
  );
}

/** Un tema parecido: título (abre su revisión), quiénes, estado y en qué coinciden. */
// Mismos niveles que la web: rojo (conflicto), naranja (≥ 90 %), ámbar (≥ 75 %), gris (referencia).
const TIERS = {
  conflict: { label: "Conflicto", color: colors.danger, bg: colors.danger50 },
  attention: { label: "Tomar en cuenta", color: "#C2410C", bg: "#FDEEE4" },
  review: { label: "Revisar", color: colors.warning, bg: colors.warning50 },
  reference: { label: "Referencia", color: colors.muted, bg: "#F1F3F6" },
};

function tierOf(item: ReviewInsights["similar"][number]) {
  if (item.level === "same") return TIERS.conflict;
  if (item.similarity >= 0.9) return TIERS.attention;
  if (item.similarity >= 0.75) return TIERS.review;
  return TIERS.reference;
}

function SimilarRow({ item }: { item: ReviewInsights["similar"][number] }) {
  const tier = tierOf(item);
  const percent = Math.round(item.similarity * 100);
  return (
    <Pressable
      onPress={() => router.push(`/staff/revision/${item.id}`)}
      accessibilityRole="link"
      style={{ gap: 3, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, borderLeftWidth: 3, borderLeftColor: tier.color, backgroundColor: tier.bg }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <T style={{ fontSize: 15, fontWeight: "700", color: tier.color }}>{percent}%</T>
        <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: "#FFFFFF", overflow: "hidden" }}>
          <View style={{ width: `${percent}%`, height: 4, backgroundColor: tier.color }} />
        </View>
        <T variant="small" color={tier.color} style={{ fontWeight: "700" }}>
          {tier.label}
        </T>
      </View>
      <T variant="small" color={colors.ink} style={{ fontWeight: "600" }}>
        {item.title}
      </T>
      <T variant="small">
        {item.members ? `${item.members} · ` : ""}
        {item.statusLabel}
        {item.reasons.length ? ` · Coinciden en: ${item.reasons.join(", ")}` : ""}
      </T>
      {item.source === "ai" ? (
        <T variant="small" color={colors.ink}>
          {item.level === "same" ? "Confirmado por IA" : "La IA lo descarta"}
          {item.aiReason ? `: ${item.aiReason}` : ""}
        </T>
      ) : null}
    </Pressable>
  );
}
