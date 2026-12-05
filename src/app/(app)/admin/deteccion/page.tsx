import type { Metadata } from "next";
import { Cpu, Sparkles } from "lucide-react";
import { saveAiSettingsAction, testAiAction } from "@/app/(app)/admin/deteccion/actions";
import { AiSettingsForm } from "@/components/ai-settings-form";
import { Badge, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/current-user";
import { countAiChecks, getAiSettings, getAiStatus } from "@/lib/data/ai-settings";
import { query } from "@/lib/db";
import { shortDateTime } from "@/lib/labels";
import { SAME_PURPOSE, SIMILAR } from "@/lib/topic-similarity";

export const metadata: Metadata = { title: "Detección de temas" };

export default async function TopicDetectionPage() {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  await requireUser(["ADMIN"]);
  const [settings, status, saved, [topics]] = await Promise.all([
    getAiSettings(),
    getAiStatus(),
    countAiChecks(),
    query<{ total: number }>("SELECT count(*)::int AS total FROM pat_registrations WHERE status <> 'DRAFT'"),
  ]);

  // Falla vigente: el último error es posterior al último acierto.
  const failing = Boolean(status.lastErrorAt && (!status.lastOkAt || status.lastErrorAt > status.lastOkAt));
  const active = settings.enabled && Boolean(settings.apiKey);
  const ai = !settings.apiKey
    ? { tone: "neutral" as const, label: "Sin clave" }
    : !settings.enabled
      ? { tone: "neutral" as const, label: "Apagada" }
      : failing
        ? { tone: "danger" as const, label: "Con fallas" }
        : { tone: "success" as const, label: "Activa" };

  return (
    <>
      <PageHeader
        eyebrow="Administración"
        title="Detección de temas"
        description="Avisa cuando dos temas de PAT persiguen el mismo propósito aunque estén redactados distinto. El algoritmo propio siempre funciona; la IA es opcional y solo confirma."
      />

      <p className={`detection-mode${active && !failing ? " is-ai" : ""}`} role="status">
        <strong>Modo actual:</strong>{" "}
        {active ? (failing ? "Algoritmo (la IA está fallando; se usa el algoritmo mientras tanto)" : "Algoritmo + IA") : "Solo algoritmo"}
      </p>

      <div className="channel-grid detection-grid">
        <section className="panel-card" aria-labelledby="engine-local">
          <header className="panel-card-head">
            <h2 id="engine-local" className="channel-title">
              <Cpu aria-hidden="true" /> Algoritmo propio
            </h2>
            <Badge tone="success">Siempre activo</Badge>
          </header>
          <div className="panel-card-body stack" style={{ gap: 16 }}>
            <p className="text-muted channel-text">
              Compara lo que hace cada tema (título y frases de objetivo, con sinónimos del área) y para qué institución es. Gratis, sin
              conexión externa y en milisegundos.
            </p>
            <dl className="detection-facts is-list">
              <div>
                <dt>Temas comparados</dt>
                <dd>{topics?.total ?? 0}</dd>
              </div>
              <div>
                <dt>Mismo propósito</dt>
                <dd>≥ {Math.round(SAME_PURPOSE * 100)} % y misma institución</dd>
              </div>
              <div>
                <dt>Parecido</dt>
                <dd>≥ {Math.round(SIMILAR * 100)} % en otra institución</dd>
              </div>
            </dl>
            <div>
              <h3 className="detection-steps-title">Cómo trabajan juntos</h3>
              <ol className="detection-steps">
                <li>El algoritmo busca los temas más parecidos al que se revisa.</li>
                <li>Si la IA está activa, confirma o descarta los 4 primeros y explica por qué.</li>
                <li>Si la IA no responde en 6 segundos, se quedó sin cupo o la clave falla, queda el resultado del algoritmo.</li>
              </ol>
            </div>
          </div>
        </section>

        <section className="panel-card" aria-labelledby="engine-ai">
          <header className="panel-card-head">
            <h2 id="engine-ai" className="channel-title">
              <Sparkles aria-hidden="true" /> IA (Groq)
            </h2>
            <Badge tone={ai.tone}>{ai.label}</Badge>
          </header>
          <div className="panel-card-body stack" style={{ gap: 16 }}>
            <p className="text-muted channel-text">
              Revisa los 4 temas más parecidos que encontró el algoritmo y confirma o descarta el mismo propósito, con una explicación. Solo
              se envían títulos y objetivos, nunca datos de los estudiantes. Cada par se consulta una vez.
            </p>
            <dl className="detection-facts">
              <div>
                <dt>Consultas hoy</dt>
                <dd>{status.calls}</dd>
              </div>
              <div>
                <dt>Fallos hoy</dt>
                <dd>{status.failures}</dd>
              </div>
              <div>
                <dt>Respuestas guardadas</dt>
                <dd>{saved}</dd>
              </div>
            </dl>
            {failing && status.lastError ? (
              <p className="ai-test is-error">
                Último fallo{status.lastErrorAt ? ` (${shortDateTime(new Date(status.lastErrorAt))})` : ""}: {status.lastError}
              </p>
            ) : null}
            <AiSettingsForm
              action={saveAiSettingsAction}
              test={testAiAction}
              enabled={settings.enabled}
              model={settings.model}
              keyHint={settings.keyHint}
              keySource={settings.keySource}
            />
          </div>
        </section>
      </div>
    </>
  );
}
