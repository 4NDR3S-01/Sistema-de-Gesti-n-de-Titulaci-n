import type { Metadata } from "next";
import { Mail } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/current-user";
import { SUPPORT_EMAIL, helpFor } from "@/lib/help";

export const metadata: Metadata = { title: "Ayuda" };

export default async function HelpPage() {
  const user = await requireUser();
  const topics = helpFor(user.role);

  return (
    <div className="stack">
      <PageHeader title="Ayuda" description="Respuestas a las dudas más comunes. Toca una pregunta para ver la respuesta." />
      <div className="help-layout">
        <div className="stack">
          {topics.map((topic) => (
            <section key={topic.title} className="panel-card">
              <header className="panel-card-head">
                <h2>{topic.title}</h2>
              </header>
              <div className="help-list">
                {topic.items.map((item) => (
                  <details key={item.q} className="help-item">
                    <summary>{item.q}</summary>
                    <p>{item.a}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
        <aside className="panel-card help-contact">
          <h2>¿No encontraste tu respuesta?</h2>
          <p>
            {user.role === "STUDENT"
              ? "Para dudas del trámite, comunícate con secretaría académica de tu facultad."
              : "Para dudas del trámite, comunícate con la coordinación de titulación."}{" "}
            Si algo del sistema no funciona, escribe a soporte técnico contando qué intentabas hacer.
          </p>
          <a className="btn btn-secondary" href={`mailto:${SUPPORT_EMAIL}`}>
            <Mail aria-hidden="true" /> {SUPPORT_EMAIL}
          </a>
        </aside>
      </div>
    </div>
  );
}
