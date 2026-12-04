import { ScrollView, View } from "react-native";
import { router } from "expo-router";
import { ArrowRight, CircleCheck, CircleDashed } from "lucide-react-native";
import { Button, Card, T } from "@/components/ui";
import { colors } from "@/lib/theme";
import type { Profile } from "@/lib/types";

/** Avance de «Mis datos» por secciones, con lo que registra secretaría marcado. */
export function ProfileProgress({ profile }: { profile: Profile }) {
  const done = profile.sections.filter((section) => section.done).length;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ height: 8, borderRadius: 999, backgroundColor: colors.line, overflow: "hidden" }}>
        <View style={{ height: "100%", width: `${(done / profile.sections.length) * 100}%`, backgroundColor: colors.uleam, borderRadius: 999 }} />
      </View>
      <T variant="small">
        {done} de {profile.sections.length} secciones listas
      </T>
      {profile.sections.map((section) => {
        const Icon = section.done ? CircleCheck : CircleDashed;
        return (
          <View key={section.key} style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
            <Icon size={18} color={section.done ? colors.success : colors.muted} />
            <View style={{ flex: 1 }}>
              <T variant="body" style={{ fontSize: 15 }}>
                {section.label}
              </T>
              {!section.done && section.ownedBy === "secretaria" ? <T variant="caption">Lo registra secretaría académica</T> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Pantalla que reemplaza al formulario del PAT mientras «Mis datos» no esté completo. */
export function ProfileGate({ profile }: { profile: Profile }) {
  const studentPending = profile.sections.some((section) => !section.done && section.ownedBy === "student");
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} showsVerticalScrollIndicator={false}>
      <Card style={{ gap: 14 }}>
        <T variant="heading">Antes de registrar tu PAT</T>
        <T variant="small">Completa tus datos para el formato oficial. Se llenan una sola vez en Mis datos y sirven para tu registro.</T>
        <ProfileProgress profile={profile} />
        {studentPending ? (
          <Button title="Completar mis datos" icon={ArrowRight} size="lg" onPress={() => router.push("/cuenta/perfil")} />
        ) : (
          <T variant="small">Lo que falta lo registra secretaría académica. Comunícate con ellos.</T>
        )}
      </Card>
    </ScrollView>
  );
}
