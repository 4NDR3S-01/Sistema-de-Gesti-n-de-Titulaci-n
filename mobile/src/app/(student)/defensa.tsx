import { useEffect, useState, useSyncExternalStore } from "react";
import { Alert, ImageBackground, Linking, Pressable, StyleSheet, View } from "react-native";
import * as IntentLauncher from "expo-intent-launcher";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { CalendarCheck2, CalendarClock, CalendarPlus, Clock, FilePen, Gavel, History, MapPin, Navigation } from "lucide-react-native";
import { Avatar, Badge, Banner, Button, Card, CardHeader, EmptyState, Loading, PageHeader, Screen, T } from "@/components/ui";
import { showToast } from "@/components/toast";
import { useResource } from "@/hooks/use-resource";
import { api } from "@/lib/api";
import { openPdf } from "@/lib/documents";
import { longDate } from "@/lib/format";
import { colors, fonts, radius } from "@/lib/theme";
import { addToPhoneCalendar, isInPhoneCalendar, syncPhoneCalendar } from "@/lib/defense-calendar";
import type { StudentDefense } from "@/lib/types";

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const DEFENSE_MINUTES = 60;

const subscribe = (notify: () => void) => {
  const timer = setInterval(notify, 30_000);
  return () => clearInterval(timer);
};
const now = () => Math.floor(Date.now() / 30_000) * 30_000;

const dateTime = (iso: string) =>
  new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Guayaquil" }).format(new Date(iso));

const waiting: Record<string, { title: string; text: string; action: string }> = {
  DRAFT: { title: "Tu registro aún no se envía", text: "Completa la propuesta, las firmas y envíalo. Con el tema aprobado se te asigna el tribunal.", action: "Continuar mi registro" },
  PENDING: { title: "Tu tema está en revisión", text: "Cuando secretaría lo apruebe, te asignará el tribunal y verás aquí tu defensa.", action: "Ver mi registro" },
  RETURNED: { title: "Tu registro tiene observaciones", text: "Corrígelo y vuelve a enviarlo. Tu defensa se programa con el tema aprobado.", action: "Corregir mi registro" },
};

/**
 * Método manual (sin permiso de calendario): abre la app de calendario con la defensa ya llena y el
 * estudiante toca «Guardar». Ese evento no se actualiza solo. Sin app de calendario, abre Google
 * Calendar en el navegador.
 */
async function openCalendarForm(data: StudentDefense) {
  const defense = data.defense!;
  const begin = Date.parse(defense.startsAt);
  try {
    await IntentLauncher.startActivityAsync("android.intent.action.INSERT", {
      data: "content://com.android.calendar/events",
      extra: {
        title: `Defensa de titulación: ${data.registration?.title ?? ""}`.trim(),
        beginTime: begin,
        endTime: begin + DEFENSE_MINUTES * 60_000,
        eventLocation: defense.place,
        description: `Tribunal: ${defense.people.map((person) => person.name).join(", ")}`,
      },
    });
  } catch {
    try {
      await Linking.openURL(defense.links.google);
    } catch {
      Alert.alert("No se pudo abrir el calendario", "Instala Google Calendar u otra app de calendario e inténtalo de nuevo.");
    }
  }
}

function Countdown({ startsAt }: { startsAt: string }) {
  const current = useSyncExternalStore(subscribe, now);
  const start = Date.parse(startsAt);
  if (current >= start + DEFENSE_MINUTES * 60_000) return <T style={s.state}>Defensa realizada</T>;
  if (current >= start) return <T style={[s.state, { backgroundColor: colors.ochre, color: colors.harbor900 }]}>Tu defensa está en curso</T>;
  const left = Math.ceil((start - current) / 60_000);
  const parts = [
    { value: Math.floor(left / 1440), unit: Math.floor(left / 1440) === 1 ? "día" : "días" },
    { value: Math.floor((left % 1440) / 60), unit: Math.floor((left % 1440) / 60) === 1 ? "hora" : "horas" },
    { value: left % 60, unit: "min" },
  ];
  return (
    <View style={s.countdown} accessibilityLabel={`Faltan ${parts.map((p) => `${p.value} ${p.unit}`).join(", ")}`}>
      {parts.map((part) => (
        <View key={part.unit} style={s.countPart}>
          <T style={s.countValue}>{part.value}</T>
          <T style={s.countUnit}>{part.unit}</T>
        </View>
      ))}
    </View>
  );
}

const comma = (value: number) => value.toFixed(2).replace(".", ",");

/** Nota, resultado y actas (cada una se abre como PDF). */
function DefenseResult({ data, scheduledAgain }: { data: StudentDefense; scheduledAgain: boolean }) {
  const results = data.results ?? [];
  const last = results.at(-1);
  if (!last) return null;
  const kind = data.standing?.kind;
  const color = last.outcome === "APPROVED" ? colors.success : last.outcome === "WITHDRAWN" ? colors.muted : colors.danger;
  const next =
    kind === "RETRY"
      ? scheduledAgain
        ? "Tu nueva defensa ya está programada: revisa la fecha arriba."
        : "Tienes otra oportunidad. Secretaría programará tu nueva defensa y te avisará."
      : kind === "FAILED_FINAL"
        ? "Ya usaste todas las defensas permitidas. Comunícate con secretaría."
        : kind === "WITHDRAWN"
          ? "Tu proceso con este tema quedó cerrado."
          : "Descarga tu acta: es el respaldo oficial de tu nota.";
  const open = (result: (typeof results)[number]) =>
    openPdf(result.actaUrl!, `${result.actaNumber}.pdf`, `Acta ${result.actaNumber}`).catch(() =>
      Alert.alert("No se pudo abrir el acta", "Revisa tu conexión e inténtalo de nuevo."),
    );
  return (
    <Card style={{ gap: 12, borderTopWidth: 3, borderTopColor: color }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <T variant="heading">{kind === "APPROVED" ? "¡Aprobaste tu defensa!" : "Resultado de tu defensa"}</T>
          <T variant="small">{next}</T>
        </View>
        {last.final !== null ? (
          <View style={{ alignItems: "flex-end" }}>
            <T style={{ fontSize: 30, fontWeight: "800", color }}>{comma(last.final)}</T>
            <T variant="small">sobre 10</T>
          </View>
        ) : null}
      </View>
      {[...results].reverse().map((result) => (
        <View key={result.id} style={{ gap: 6, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <T variant="body" style={{ fontWeight: "600", fontSize: 14 }}>
              {result.attemptLabel}
            </T>
            <Badge tone={result.outcome === "APPROVED" ? "success" : result.outcome === "WITHDRAWN" ? "neutral" : "danger"}>
              {`${result.outcomeLabel}${result.final !== null ? ` · ${comma(result.final)}` : ""}`}
            </Badge>
          </View>
          <T variant="small">
            {longDate(result.date)}
            {result.written !== null && result.oral !== null
              ? ` · escrito ${comma(result.written)} (${result.writtenWeight} %), oral ${comma(result.oral)} (${100 - result.writtenWeight} %)`
              : ""}
          </T>
          {result.actaUrl ? (
            <Button title={`Ver acta ${result.actaNumber}`} variant="secondary" size="sm" onPress={() => open(result)} />
          ) : null}
        </View>
      ))}
    </Card>
  );
}

function Work({ data }: { data: StudentDefense }) {
  const r = data.registration!;
  return (
    <Card style={{ gap: 12 }}>
      <CardHeader title="Tu trabajo" />
      <T variant="heading">{r.title}</T>
      {[
        ["Opción", r.option],
        ["Modalidad", r.modality],
        ["Carrera", r.career],
        [r.partner ? "En pareja con" : "Trabajo", r.partner ?? "Individual"],
      ]
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <View key={label} style={{ flexDirection: "row", gap: 12 }}>
            <T variant="small" style={{ width: 104 }}>
              {label}
            </T>
            <T variant="body" style={{ flex: 1, fontSize: 14 }}>
              {value}
            </T>
          </View>
        ))}
      <Button title="Ir a mi registro" variant="secondary" size="sm" onPress={() => router.push("/(student)/registro")} />
    </Card>
  );
}

function Journey({ journey }: { journey: StudentDefense["journey"] }) {
  const current = journey.findIndex((step) => !step.at);
  return (
    <Card style={{ gap: 4 }}>
      <CardHeader title="Recorrido" />
      {journey.map((step, index) => {
        const done = step.past;
        const next = !done && (Boolean(step.at) || index === current);
        const last = index === journey.length - 1;
        return (
          <View key={step.key} style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ alignItems: "center", width: 22 }}>
              <View
                style={[
                  s.dot,
                  done && { backgroundColor: colors.success, borderColor: colors.success },
                  next && { backgroundColor: colors.ochre50, borderColor: colors.ochre },
                ]}
              >
                {step.key === "defense" ? <CalendarClock size={12} color={next ? colors.ochre700 : done ? "#fff" : colors.faint} /> : null}
              </View>
              {!last ? <View style={[s.rail, done && { backgroundColor: colors.success }]} /> : null}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : 14 }}>
              <T variant="label" color={done || next ? colors.ink : colors.muted}>
                {step.label}
              </T>
              <T variant="caption">{step.at ? dateTime(step.at) : index === current ? "Siguiente paso" : "Pendiente"}</T>
            </View>
          </View>
        );
      })}
    </Card>
  );
}

export default function MyDefense() {
  const { data, error, refreshing, refresh, reload } = useResource(() => api.get<StudentDefense>("/api/v1/defense"));
  const [inCalendar, setInCalendar] = useState(false);
  const [adding, setAdding] = useState(false);

  // Cada vez que llegan datos nuevos, el evento del teléfono se pone al día (o se borra si se anuló).
  useEffect(() => {
    if (!data) return;
    let active = true;
    void syncPhoneCalendar(data)
      .then(async (result) => {
        if (!active) return;
        if (result === "updated") showToast("Actualizamos tu calendario con los datos nuevos de tu defensa.");
        if (result === "removed") showToast("Quitamos la defensa de tu calendario: se anuló la convocatoria.", "info");
        setInCalendar(await isInPhoneCalendar());
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [data]);

  async function addToCalendar(current: StudentDefense) {
    setAdding(true);
    try {
      const calendar = await addToPhoneCalendar(current);
      if (calendar) {
        setInCalendar(true);
        Alert.alert("Listo, está en tu calendario", `La guardamos en «${calendar}». Si secretaría cambia la fecha, el lugar o el tribunal, se actualiza sola; si anula la convocatoria, se borra.`);
      } else {
        await openCalendarForm(current);
      }
    } catch {
      await openCalendarForm(current);
    } finally {
      setAdding(false);
    }
  }

  if (error) {
    return (
      <Screen tabbed>
        <PageHeader overline="Mi titulación" title="Mi defensa" />
        <Banner tone="danger" title="No se pudo cargar tu defensa">
          {error.message}
        </Banner>
        <Button title="Reintentar" onPress={reload} />
      </Screen>
    );
  }
  if (!data) return <Loading />;

  if (data.stage !== "SCHEDULED" && data.stage !== "DONE") {
    const state = data.registration ? waiting[data.registration.status] : null;
    return (
      <Screen tabbed refreshing={refreshing} onRefresh={refresh}>
        <PageHeader overline="Mi titulación" title="Mi defensa" subtitle="Tu convocatoria y tu tribunal" />
        <Card>
          {data.stage === "WAITING_TRIBUNAL" ? (
            <EmptyState icon={Gavel} title="Tu tema fue aprobado">
              Secretaría asignará tu tribunal, la fecha y el lugar. Te avisaremos por correo y con una notificación.
            </EmptyState>
          ) : data.stage === "NO_PROFILE" ? (
            <EmptyState icon={FilePen} title="Tu perfil académico aún no está registrado">
              Pide a secretaría académica que registre tus datos de estudiante.
            </EmptyState>
          ) : (
            <EmptyState
              icon={FilePen}
              title={state?.title ?? "Aún no tienes un registro de tema"}
              action={<Button title={state?.action ?? "Crear mi registro"} onPress={() => router.push("/(student)/registro")} />}
            >
              {state?.text ?? "Cuando secretaría apruebe tu tema, se te asigna el tribunal y aquí verás tu defensa."}
            </EmptyState>
          )}
        </Card>
        {data.registration && data.stage === "WAITING_TRIBUNAL" ? <Work data={data} /> : null}
        {data.journey.length ? <Journey journey={data.journey} /> : null}
      </Screen>
    );
  }

  const defense = data.defense!;
  const [y, m, d] = defense.date.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const done = data.stage === "DONE";
  const open = (url: string) => void Linking.openURL(url);

  return (
    <Screen tabbed refreshing={refreshing} onRefresh={refresh}>
      <PageHeader overline="Mi titulación" title="Mi defensa" subtitle="Tu convocatoria y tu tribunal" />
      <View style={s.summons}>
        <ImageBackground source={require("../../../assets/home-photo.jpg")} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <LinearGradient colors={["rgba(4,31,51,0.82)", "rgba(6,49,79,0.94)"]} style={StyleSheet.absoluteFill} />
        <T style={s.kicker}>{done ? "Tu defensa se realizó" : "Convocatoria a tu defensa"}</T>
        <View style={s.dateRow}>
          <T style={s.day}>{d}</T>
          <View style={s.monthBlock}>
            <T style={s.weekday}>{weekday}</T>
            <T style={s.month}>
              {MONTHS[m - 1]} {y}
            </T>
          </View>
        </View>
        <View style={{ gap: 6 }}>
          <View style={s.fact}>
            <Clock size={17} color={colors.ochre} />
            <T style={s.factText}>
              {defense.time} a {defense.endTime}, hora de Ecuador
            </T>
          </View>
          <View style={s.fact}>
            <MapPin size={17} color={colors.ochre} />
            <T style={s.factText}>{defense.place}</T>
          </View>
        </View>
        <Countdown startsAt={defense.startsAt} />
        {!done ? (
          <View style={{ gap: 8 }}>
            <Pressable
              style={[s.primary, adding && { opacity: 0.7 }]}
              onPress={() => void addToCalendar(data)}
              disabled={adding}
              accessibilityRole="button"
              accessibilityHint={inCalendar ? "Vuelve a guardar la defensa en tu calendario" : undefined}
            >
              {inCalendar ? <CalendarCheck2 size={18} color={colors.success} /> : <CalendarPlus size={18} color={colors.harbor} />}
              <T style={s.primaryText}>{inCalendar ? "En tu calendario" : "Agregar a mi calendario"}</T>
            </Pressable>
            <T style={s.calendarHint}>
              {inCalendar ? "Se actualiza sola si secretaría cambia algo." : "Se guarda en el calendario de tu teléfono y se actualiza sola."}
            </T>
            <Pressable style={s.glass} onPress={() => open(defense.links.maps)} accessibilityRole="button">
              <Navigation size={16} color="#fff" />
              <T style={s.glassText}>Cómo llegar</T>
            </Pressable>
          </View>
        ) : null}
      </View>

      {defense.change && !done ? (
        <View style={s.changed}>
          <History size={16} color={colors.ochre} />
          <T variant="small" color={colors.ink2} style={{ flex: 1 }}>
            {`Secretaría la reprogramó el ${dateTime(defense.change.changedAt)}. Antes era el ${longDate(defense.change.before.date)} a las ${defense.change.before.time}, en ${defense.change.before.place}.`}
          </T>
        </View>
      ) : null}

      <DefenseResult data={data} scheduledAgain={!done} />

      <Card padded={false}>
        <View style={{ padding: 16, paddingBottom: 4 }}>
          <CardHeader title="Tu tribunal" />
        </View>
        {defense.people.map((person, index) => (
          <View key={`${person.role}-${index}`} style={[s.person, index > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}>
            <Avatar name={person.name.replace(/^(Ing|Lic|Dr|Dra|Mg|Msc|PhD|Abg|Econ|Arq)\.?\s+/i, "")} size={44} />
            <View style={{ flex: 1, gap: 3 }}>
              <T variant="label" color={colors.ink}>
                {person.name}
              </T>
              {person.title ? <T variant="small">{person.title}</T> : null}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 2 }}>
                <Badge tone={index === 0 ? "info" : index === 3 ? "neutral" : "success"}>{person.role}</Badge>
                <T variant="caption">{person.duty}</T>
              </View>
            </View>
          </View>
        ))}
      </Card>

      <Work data={data} />
      <Journey journey={data.journey} />
    </Screen>
  );
}

const s = StyleSheet.create({
  summons: { borderRadius: radius.lg, overflow: "hidden", padding: 20, gap: 14, backgroundColor: colors.harbor },
  kicker: { color: colors.ochre50, fontFamily: fonts.semibold, fontSize: 14 },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  day: { color: "#fff", fontFamily: fonts.extrabold, fontSize: 76, lineHeight: 80, letterSpacing: -3 },
  monthBlock: { borderLeftWidth: 3, borderLeftColor: colors.ochre, paddingLeft: 14, gap: 2 },
  weekday: { color: "rgba(255,255,255,0.75)", fontFamily: fonts.semibold, fontSize: 16 },
  month: { color: "#fff", fontFamily: fonts.bold, fontSize: 22 },
  fact: { flexDirection: "row", alignItems: "center", gap: 8 },
  factText: { color: "rgba(255,255,255,0.92)", fontFamily: fonts.medium, fontSize: 15, flex: 1 },
  countdown: { flexDirection: "row", gap: 8 },
  countPart: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: radius.sm, borderWidth: 1, borderColor: "rgba(255,255,255,0.22)", backgroundColor: "rgba(4,31,51,0.5)" },
  countValue: { color: "#fff", fontFamily: fonts.bold, fontSize: 30, lineHeight: 34, fontVariant: ["tabular-nums"] },
  countUnit: { color: "rgba(255,255,255,0.72)", fontFamily: fonts.regular, fontSize: 12 },
  state: { alignSelf: "flex-start", color: "#fff", fontFamily: fonts.semibold, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: "rgba(255,255,255,0.14)", overflow: "hidden" },
  primary: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 48, borderRadius: radius.sm, backgroundColor: "#fff" },
  primaryText: { color: colors.harbor, fontFamily: fonts.semibold, fontSize: 15 },
  glass: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, minHeight: 44, paddingHorizontal: 10, borderRadius: radius.sm, borderWidth: 1, borderColor: "rgba(255,255,255,0.35)", backgroundColor: "rgba(255,255,255,0.1)" },
  calendarHint: { color: "rgba(255,255,255,0.8)", fontSize: 12.5, textAlign: "center" },
  changed: { flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: colors.ochre50, borderWidth: 1, borderColor: "rgba(201,138,27,0.25)" },
  glassText: { color: "#fff", fontFamily: fonts.semibold, fontSize: 14 },
  person: { flexDirection: "row", gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.lineStrong, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  rail: { width: 2, flex: 1, backgroundColor: colors.line, marginVertical: 2 },
});
