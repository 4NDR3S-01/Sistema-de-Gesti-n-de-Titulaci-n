import { View } from "react-native";
import { COMPLEXIVO_OPTION } from "@/components/pat-forms";
import { T } from "@/components/ui";
import { colors, radius } from "@/lib/theme";
import type { Registration } from "@/lib/types";

const articulationLabels: Record<string, string> = {
  investigacion: "Investigación",
  vinculacion: "Vinculación",
  docencia: "Docencia",
};

/** Propuesta en solo lectura. */
export function ProposalSummary({ registration: r, collapsed }: { registration: Registration; collapsed?: boolean }) {
  const articulations = Object.entries(r.articulation_details ?? {}).filter(([, value]) => value);
  if (r.approval_option === COMPLEXIVO_OPTION) {
    return (
      <View style={{ gap: 6 }}>
        <T variant="heading">{r.approval_option}</T>
        <T variant="small">Individual. Sin tema, propuesta, línea de investigación ni tutor: en el formato dicen «No aplica».</T>
      </View>
    );
  }
  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 4 }}>
        <T variant="small">{r.approval_option}</T>
        <T variant="small">{r.modality || "Modalidad sin registrar"}</T>
        {r.legacy_modality ? <T variant="caption">Modalidad anterior: {r.legacy_modality}</T> : null}
        <T variant="heading">{r.title}</T>
      </View>
      <>
          <View style={{ gap: 4 }}>
            <T variant="caption">Propuesta del trabajo de titulación</T>
            <T variant="body" color={colors.ink2} numberOfLines={collapsed ? 4 : undefined} style={{ fontSize: 14 }}>
              {r.problem || "Sin registrar"}
            </T>
          </View>
          <T variant="small">Línea de investigación: {r.research_line || "sin registrar"}</T>
          {articulations.map(([key, value]) => (
            <T key={key} variant="small">
              Articulación con {articulationLabels[key] ?? key}: {value}
            </T>
          ))}
      </>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Tag text={r.participation_type === "GRUPAL" ? "En pareja" : "Individual"} />
      </View>
      <T variant="small">
        Tutor/a solicitado/a: {r.requested_tutor || "sin sugerencia"}
        {r.requested_tutor_title ? ` · ${r.requested_tutor_title}` : ""}
      </T>
    </View>
  );
}

function Tag({ text }: { text: string }) {
  return (
    <View style={{ borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
      <T variant="caption" color={colors.ink2}>
        {text}
      </T>
    </View>
  );
}
