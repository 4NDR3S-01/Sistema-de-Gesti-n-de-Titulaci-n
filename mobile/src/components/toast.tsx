import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CircleAlert, CircleCheck, Info } from "lucide-react-native";
import { T } from "@/components/ui";
import { colors, fonts } from "@/lib/theme";

type Tone = "success" | "danger" | "info";
type Toast = { id: number; tone: Tone; text: string };

const listeners = new Set<(toast: Omit<Toast, "id">) => void>();

/** Aviso breve arriba de la pantalla que se cierra solo. Se puede llamar desde cualquier pantalla. */
export function showToast(text: string, tone: Tone = "success") {
  for (const listener of listeners) listener({ text, tone });
}

const icons = { success: CircleCheck, danger: CircleAlert, info: Info };
const accent = { success: colors.success, danger: colors.danger, info: colors.uleam };

/** Va una sola vez en el layout raíz, por encima de todas las pantallas. */
export function ToastHost() {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<Toast | null>(null);
  const [opacity] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const next = useRef(0);

  useEffect(() => {
    const listener = (incoming: Omit<Toast, "id">) => {
      if (timer.current) clearTimeout(timer.current);
      setToast({ ...incoming, id: ++next.current });
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
      timer.current = setTimeout(hide, incoming.tone === "danger" ? 6000 : 3500);
    };
    const hide = () =>
      Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => setToast(null));
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [opacity]);

  if (!toast) return null;
  const Icon = icons[toast.tone];
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[s.wrap, { top: insets.top + 8, opacity, transform: [{ translateY: opacity.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }] }]}
    >
      <Pressable
        onPress={() => Animated.timing(opacity, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => setToast(null))}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={[s.toast, { borderLeftColor: accent[toast.tone] }]}
      >
        <Icon size={20} color={accent[toast.tone]} />
        <View style={{ flex: 1 }}>
          <T variant="body" style={{ fontFamily: fonts.medium, fontSize: 14, color: colors.ink }}>
            {toast.text}
          </T>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: { position: "absolute", left: 12, right: 12, zIndex: 100 },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderLeftWidth: 4,
    backgroundColor: colors.surface ?? "#FFFFFF",
    shadowColor: "#041F33",
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
});
