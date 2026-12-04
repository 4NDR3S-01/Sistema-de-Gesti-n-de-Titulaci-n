"use client";

import { useState } from "react";
import { Check, Circle, X } from "lucide-react";
import { passwordRules } from "@/lib/password-policy.mjs";

export function NewPasswordInput({
  name,
  required,
  invalid,
}: {
  name: string;
  required?: boolean;
  invalid?: boolean;
}) {
  const [value, setValue] = useState("");
  const rulesId = `${name}-rules`;

  return (
    <>
      <input
        id={name}
        name={name}
        type="password"
        autoComplete="new-password"
        required={required}
        aria-invalid={invalid}
        aria-describedby={invalid ? `${rulesId} ${name}-error` : rulesId}
        value={value}
        onChange={(event) => setValue(event.currentTarget.value)}
      />
      <ul id={rulesId} className="password-rules" aria-label="Requisitos de la contraseña">
        {passwordRules.map(({ label, test }) => {
          const met = test(value);
          const Icon = !value ? Circle : met ? Check : X;
          return (
            <li key={label} data-status={!value ? "neutral" : met ? "met" : "pending"}>
              <Icon aria-hidden="true" />
              {value && <span className="sr-only">{met ? "Cumple." : "Pendiente."} </span>}
              {label}
            </li>
          );
        })}
      </ul>
    </>
  );
}
