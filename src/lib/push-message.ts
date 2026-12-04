/** Aviso para el teléfono: título, texto y la pantalla que abre al tocarlo. */
export type PushNotice = { title: string; body: string; href: string };

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/** Mensaje para la API HTTP v1 de Firebase Cloud Messaging. */
export function fcmMessage(token: string, notice: PushNotice) {
  return {
    message: {
      token,
      notification: { title: cut(notice.title, 80), body: cut(notice.body, 240) },
      data: { href: notice.href },
      android: {
        priority: "high" as const,
        notification: { channel_id: "avisos", color: "#00578A" },
      },
    },
  };
}
