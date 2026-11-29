import { useEffect, useState, type ReactNode } from "react";
import { Alert, Linking, View } from "react-native";
import { Download } from "lucide-react-native";
import { Button, T } from "@/components/ui";
import { checkForUpdate, downloadPage, installedVersion } from "@/lib/app-version";
import { colors } from "@/lib/theme";

/**
 * La app se instala fuera de Play Store y no se actualiza sola: al arrancar
 * avisa si hay una versión nueva y bloquea solo las que el servidor ya no admite.
 */
export function UpdateGate({ children }: { children: ReactNode }) {
  const [required, setRequired] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    checkForUpdate().then(({ status, latest }) => {
      if (!active) return;
      if (status === "required") setRequired(latest);
      else if (status === "optional") {
        Alert.alert("Nueva versión disponible", `Ya está la versión ${latest}. Tienes la ${installedVersion}.`, [
          { text: "Más tarde", style: "cancel" },
          { text: "Actualizar", onPress: () => Linking.openURL(downloadPage) },
        ]);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  if (!required) return <>{children}</>;

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas, padding: 24, justifyContent: "center", gap: 16 }}>
      <T variant="title">Actualiza la app</T>
      <T variant="body" color={colors.ink2}>
        Tu versión ({installedVersion}) ya no funciona con el sistema. Descarga la versión {required} para seguir; tus datos
        están guardados en el servidor y no se pierden.
      </T>
      <Button title="Descargar la versión nueva" icon={Download} full onPress={() => Linking.openURL(downloadPage)} />
    </View>
  );
}
