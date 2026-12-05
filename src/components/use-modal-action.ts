"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { initialFormState, type FormState } from "@/lib/form-state";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

/**
 * Formulario dentro de una ventana: si la acción guarda bien, avisa, cierra la ventana y
 * refresca (o va a `redirectTo`). Si hay errores, la ventana sigue abierta mostrándolos.
 */
export function useModalAction(action: Action, onDone: () => void) {
  const router = useRouter();
  return useActionState(async (prev: FormState, formData: FormData) => {
    const result = await action(prev, formData);
    if (result.status === "success") {
      if (result.message) toast(result.message);
      onDone();
      if (result.redirectTo) router.push(result.redirectTo, { scroll: false });
      else router.refresh();
    }
    return result;
  }, initialFormState);
}
