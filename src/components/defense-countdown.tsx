"use client";

import { useSyncExternalStore } from "react";

// Reloj compartido: avisa cada 30 s (la cuenta va por minutos; no hace falta más).
const subscribe = (notify: () => void) => {
  const timer = window.setInterval(notify, 30_000);
  return () => window.clearInterval(timer);
};
const now = () => Math.floor(Date.now() / 30_000) * 30_000;

/** Cuenta regresiva en vivo hasta la defensa: días, horas y minutos. */
export function DefenseCountdown({ startsAt, minutes }: { startsAt: string; minutes: number }) {
  // En el servidor no hay hora del navegador: se muestra al hidratar, sin desajustes.
  const current = useSyncExternalStore(subscribe, now, () => null);
  if (current === null) return <div className="countdown" aria-hidden="true" />;

  const start = Date.parse(startsAt);
  const end = start + minutes * 60_000;
  if (current >= end) return <p className="countdown-state">Defensa realizada</p>;
  if (current >= start) return <p className="countdown-state is-live">Tu defensa está en curso</p>;

  const left = Math.ceil((start - current) / 60_000);
  const parts = [
    { value: Math.floor(left / 1440), unit: left >= 2880 || left < 1440 ? "días" : "día" },
    { value: Math.floor((left % 1440) / 60), unit: "horas" },
    { value: left % 60, unit: "min" },
  ];
  if (parts[1].value === 1) parts[1].unit = "hora";
  return (
    <div className="countdown" role="timer" aria-label={`Faltan ${parts.map((p) => `${p.value} ${p.unit}`).join(", ")}`}>
      {parts.map((part) => (
        <span key={part.unit} className="countdown-part">
          <strong>{part.value}</strong>
          <small>{part.unit}</small>
        </span>
      ))}
    </div>
  );
}
