"use client";

import { useActionState, useState, useTransition } from "react";
import { CircleAlert, CircleCheck, KeyRound, LoaderCircle, PlugZap, Save, Trash2 } from "lucide-react";
import type { AiTestResult } from "@/app/(app)/admin/deteccion/actions";
import { Field, FormMessage, SubmitButton } from "@/components/form-controls";
import { initialFormState, type FormState } from "@/lib/form-state";

/** Activar la IA, pegar la clave, elegir el modelo y probar la conexión antes de guardar. */
export function AiSettingsForm({
  action,
  test,
  enabled,
  model,
  keyHint,
  keySource,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  test: (input: { apiKey?: string; model?: string }) => Promise<AiTestResult>;
  enabled: boolean;
  model: string;
  keyHint: string | null;
  keySource: "admin" | "env" | null;
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  const errors = state.errors ?? {};
  const [apiKey, setApiKey] = useState("");
  const [currentModel, setCurrentModel] = useState(state.values?.model ?? model);
  const [models, setModels] = useState<string[]>([]);
  const [result, setResult] = useState<AiTestResult | null>(null);
  const [testing, startTest] = useTransition();

  const runTest = () =>
    startTest(async () => {
      setResult(null);
      try {
        const outcome = await test({ apiKey, model: currentModel });
        setResult(outcome);
        if (outcome.models?.length) setModels(outcome.models);
        if (outcome.model) setCurrentModel(outcome.model);
      } catch {
        setResult({ ok: false, message: "No hay conexión con el servidor. Inténtalo de nuevo." });
      }
    });

  return (
    <form action={formAction} className="ai-form" key={state.submittedAt} noValidate>
      <FormMessage state={state} />

      <label className="choice ai-switch">
        <input type="checkbox" name="enabled" defaultChecked={state.values ? state.values.enabled === "on" : enabled} />
        <span>
          <strong>Usar la IA para confirmar los temas parecidos</strong>
          <small>Si la apagas, o si falla, la detección sigue con el algoritmo propio.</small>
        </span>
      </label>

      <Field
        label="Clave de Groq"
        name="apiKey"
        error={errors.apiKey}
        hint={
          keySource === "admin"
            ? `Guardada (${keyHint}). Déjala vacía para conservarla.`
            : keySource === "env"
              ? `Se usa la de GROQ_API_KEY del servidor (${keyHint}). Pega otra solo si quieres reemplazarla.`
              : "Créala gratis en console.groq.com → API Keys. Se guarda cifrada y no se vuelve a mostrar."
        }
      >
        <input
          id="apiKey"
          name="apiKey"
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder={keyHint ? `Guardada: ${keyHint}` : "gsk_…"}
          value={apiKey}
          onChange={(event) => setApiKey(event.target.value)}
        />
      </Field>

      <Field label="Modelo" name="model" error={errors.model} hint="Prueba la conexión para ver los modelos disponibles con tu clave.">
        {models.length ? (
          <select id="model" name="model" value={currentModel} onChange={(event) => setCurrentModel(event.target.value)}>
            {[...new Set([currentModel, ...models])].map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        ) : (
          <input
            id="model"
            name="model"
            value={currentModel}
            onChange={(event) => setCurrentModel(event.target.value)}
            spellCheck={false}
          />
        )}
      </Field>

      {result ? (
        <p className={`ai-test ${result.ok ? "is-ok" : "is-error"}`} role="status">
          {result.ok ? <CircleCheck aria-hidden="true" /> : <CircleAlert aria-hidden="true" />} {result.message}
        </p>
      ) : null}

      {/* «Guardar» va primero en el código: Enter en un campo guarda (nunca quita la clave). El orden visual lo da el CSS. */}
      <div className="ai-form-actions">
        <SubmitButton className="btn btn-primary is-save" pendingLabel="Guardando…">
          {apiKey ? <KeyRound aria-hidden="true" /> : <Save aria-hidden="true" />} Guardar
        </SubmitButton>
        <button type="button" className="btn btn-secondary" onClick={runTest} disabled={testing || (!apiKey && !keyHint)}>
          {testing ? <LoaderCircle className="spin" aria-hidden="true" /> : <PlugZap aria-hidden="true" />} Probar conexión
        </button>
        {keySource === "admin" ? (
          <button type="submit" name="intent" value="remove-key" className="btn btn-danger-ghost is-remove">
            <Trash2 aria-hidden="true" /> Quitar clave
          </button>
        ) : null}
      </div>
    </form>
  );
}
