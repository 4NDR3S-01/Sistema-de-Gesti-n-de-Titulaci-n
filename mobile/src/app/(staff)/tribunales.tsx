import { useState } from "react";
import { Alert, View } from "react-native";
import { router } from "expo-router";
import { CalendarClock, CalendarDays, Gavel, PencilLine, Trash2 } from "lucide-react-native";
import { Badge, Banner, Button, Card, CardHeader, EmptyState, Loading, PageHeader, Screen, T } from "@/components/ui";
import { useResource } from "@/hooks/use-resource";
import { api, ApiError } from "@/lib/api";
import { longDate, todayIso } from "@/lib/format";
import { colors } from "@/lib/theme";
import type { Candidate, Tribunal } from "@/lib/types";

export default function Tribunales() {
  const { data, refreshing, refresh, reload } = useResource(() =>
    api.get<{ tribunals: Tribunal[]; candidates: Candidate[] }>("/api/v1/tribunals"),
  );
  const [error, setError] = useState("");
  if (!data) return <Loading />;
  const today = todayIso();

  /** Anula una convocatoria publicada (avisa al estudiante) o descarta un borrador (sin aviso). */
  function remove(id: number, student: string, draft: boolean) {
    Alert.alert(
      draft ? "Descartar borrador" : "Anular convocatoria",
      draft
        ? `Se libera el horario apartado para ${student}. El estudiante no recibe ningún aviso.`
        : `Se avisará a ${student} y el tema vuelve a «Esperan tribunal». Si solo cambia la fecha, usa «Reprogramar».`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: draft ? "Descartar" : "Anular",
          style: "destructive",
          onPress: async () => {
            try {
              await api.del(`/api/v1/tribunals/${id}`);
              await reload();
            } catch (caught) {
              setError(caught instanceof ApiError ? caught.message : "No se pudo completar.");
            }
          },
        },
      ],
    );
  }

  return (
    <Screen tabbed refreshing={refreshing} onRefresh={refresh}>
      <PageHeader overline="Secretaría" title="Tribunales de defensa" />
      {error ? <Banner tone="danger">{error}</Banner> : null}

      <Card padded={false}>
        <CardHeader title="Esperan tribunal" subtitle="Temas aprobados sin convocatoria publicada" />
        {data.candidates.length === 0 ? (
          <View style={{ padding: 16 }}>
            <T variant="small">No hay temas esperando tribunal.</T>
          </View>
        ) : (
          data.candidates.map((row, index) => (
            <View key={row.registration_id} style={{ padding: 16, gap: 8, borderTopWidth: index ? 1 : 0, borderTopColor: colors.line }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <T variant="label" color={colors.ink} style={{ flex: 1 }}>
                  {row.student_name}
                </T>
                {row.draft_id ? <Badge tone="info">Borrador</Badge> : null}
              </View>
              <T variant="small" numberOfLines={2}>
                {row.title}
              </T>
              {row.draft_id && row.defense_date ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <CalendarClock size={15} color={colors.uleam} />
                  <T variant="small">
                    Apartado: {longDate(row.defense_date)}, {row.defense_time?.slice(0, 5)}
                  </T>
                </View>
              ) : null}
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button
                  title={row.draft_id ? "Continuar" : "Asignar tribunal"}
                  icon={row.draft_id ? PencilLine : Gavel}
                  size="sm"
                  onPress={() => router.push({ pathname: "/staff/tribunal-nuevo", params: { registro: String(row.registration_id) } })}
                />
                {row.draft_id ? (
                  <Button
                    title="Descartar"
                    icon={Trash2}
                    variant="ghost"
                    size="sm"
                    onPress={() => remove(row.draft_id!, row.student_name, true)}
                  />
                ) : null}
              </View>
            </View>
          ))
        )}
      </Card>

      <Card padded={false}>
        <CardHeader title="Convocatorias" right={<T variant="small">{String(data.tribunals.length)}</T>} />
        {data.tribunals.length === 0 ? (
          <EmptyState icon={CalendarDays} title="Sin convocatorias">
            Las defensas que programes aparecerán aquí ordenadas por fecha.
          </EmptyState>
        ) : (
          data.tribunals.map((row, index) => (
            <View
              key={row.id}
              style={{
                padding: 16,
                gap: 4,
                borderTopWidth: index ? 1 : 0,
                borderTopColor: colors.line,
                opacity: row.defense_date < today ? 0.6 : 1,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T variant="label" color={colors.ink}>
                    {row.student_name}
                  </T>
                  <T variant="small" color={colors.uleam} weight="semibold">
                    {longDate(row.defense_date)}, {row.defense_time}
                  </T>
                  <T variant="small">{row.place}</T>
                </View>
              </View>
              <T variant="small">
                Preside: {row.president}. Evaluadores: {row.member_one}; {row.member_two}. Observador/a: {row.tutor}.
              </T>
              {
                <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
                  <Button
                    title="Reprogramar"
                    icon={PencilLine}
                    variant="secondary"
                    size="sm"
                    onPress={() => router.push({ pathname: "/staff/tribunal-nuevo", params: { convocatoria: String(row.id) } })}
                  />
                  {row.defense_date >= today ? (
                    <Button
                      title="Anular"
                      icon={Trash2}
                      variant="ghost"
                      size="sm"
                      onPress={() => remove(row.id, row.student_name, false)}
                    />
                  ) : null}
                </View>
              }
            </View>
          ))
        )}
      </Card>
    </Screen>
  );
}
