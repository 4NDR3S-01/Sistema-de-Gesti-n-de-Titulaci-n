import { useState } from "react";
import { LayoutAnimation, Linking, Pressable, StyleSheet, View } from "react-native";
import { ChevronDown, Mail } from "lucide-react-native";
import { Banner, Button, Card, Loading, Screen, SectionTitle, T } from "@/components/ui";
import { useResource } from "@/hooks/use-resource";
import { api } from "@/lib/api";
import { colors } from "@/lib/theme";

type Help = { topics: { title: string; items: { q: string; a: string }[] }[]; supportEmail: string };

/** Preguntas frecuentes del rol (las mismas de la página «Ayuda» de la web). */
export default function HelpScreen() {
  const { data, error, refreshing, refresh, reload } = useResource(() => api.get<Help>("/api/v1/help"));
  const [open, setOpen] = useState<string | null>(null);

  if (error) {
    return (
      <Screen edges={[]}>
        <Banner tone="danger" title="No se pudo cargar la ayuda">
          {error.message}
        </Banner>
        <Button title="Reintentar" variant="secondary" onPress={reload} />
      </Screen>
    );
  }
  if (!data) return <Loading />;

  return (
    <Screen edges={[]} refreshing={refreshing} onRefresh={refresh}>
      <T variant="small">Toca una pregunta para ver la respuesta.</T>
      {data.topics.map((topic) => (
        <View key={topic.title} style={{ gap: 8 }}>
          <SectionTitle>{topic.title}</SectionTitle>
          <Card padded={false}>
            {topic.items.map((item, index) => {
              const expanded = open === item.q;
              return (
                <Pressable
                  key={item.q}
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  onPress={() => {
                    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                    setOpen(expanded ? null : item.q);
                  }}
                  style={[s.item, index > 0 && s.divider]}
                >
                  <View style={s.question}>
                    <T variant="label" color={colors.ink} style={{ flex: 1 }}>
                      {item.q}
                    </T>
                    <ChevronDown size={18} color={colors.uleam} style={expanded ? { transform: [{ rotate: "180deg" }] } : undefined} />
                  </View>
                  {expanded ? (
                    <T variant="small" color={colors.ink2}>
                      {item.a}
                    </T>
                  ) : null}
                </Pressable>
              );
            })}
          </Card>
        </View>
      ))}
      <Card style={{ gap: 10 }}>
        <T variant="label" color={colors.ink}>
          ¿No encontraste tu respuesta?
        </T>
        <T variant="small">Para dudas del trámite, comunícate con secretaría académica. Si algo de la app no funciona, escribe a soporte técnico.</T>
        <Button title={data.supportEmail} icon={Mail} variant="secondary" onPress={() => void Linking.openURL(`mailto:${data.supportEmail}`)} />
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  item: { gap: 8, paddingHorizontal: 16, paddingVertical: 14 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  question: { flexDirection: "row", alignItems: "center", gap: 12 },
});
