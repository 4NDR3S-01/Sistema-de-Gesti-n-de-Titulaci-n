import Link from "next/link";
import { ArrowRight, CircleCheck, CircleDashed } from "lucide-react";
import type { ProfileSection } from "@/lib/profile-rules";

/** Avance de «Mis datos» por secciones; indica qué completa secretaría. */
export function ProfileProgress({
  sections,
  title,
  description,
  action,
  sectionHref,
}: {
  sections: ProfileSection[];
  title: string;
  description: string;
  /** Enlace para completar lo que le toca al estudiante. */
  action?: { href: string; label: string };
  /** Si se indica, cada sección pendiente del estudiante lleva a su lugar en «Mis datos». */
  sectionHref?: (key: string) => string;
}) {
  const done = sections.filter((section) => section.done).length;
  const studentPending = sections.some((section) => !section.done && section.ownedBy === "student");
  return (
    <section className="panel-card profile-progress" aria-labelledby="profile-progress-title">
      <div className="panel-card-body stack" style={{ gap: 14 }}>
        <div>
          <h2 id="profile-progress-title">{title}</h2>
          <p className="text-muted">{description}</p>
        </div>
        <div className="profile-progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={sections.length} aria-valuenow={done}>
          <span style={{ width: `${(done / sections.length) * 100}%` }} />
        </div>
        <p className="text-muted tabular" style={{ fontSize: 13 }}>
          {done} de {sections.length} secciones listas
        </p>
        <ul className="profile-progress-list">
          {sections.map((section) => (
            <li key={section.key} className={section.done ? "is-done" : undefined}>
              {section.done ? <CircleCheck aria-hidden="true" /> : <CircleDashed aria-hidden="true" />}
              <span>
                {sectionHref && !section.done && section.ownedBy === "student" ? (
                  <Link href={sectionHref(section.key)}>{section.label}</Link>
                ) : (
                  section.label
                )}
                {!section.done && section.ownedBy === "secretaria" ? (
                  <small className="text-muted"> · Lo registra secretaría académica</small>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
        {action && studentPending ? (
          <div>
            <Link className="btn btn-primary" href={action.href}>
              {action.label} <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}
