import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  BellRing,
  CalendarClock,
  Clock,
  FilePen,
  FileText,
  Gavel,
  History,
  IdCard,
  LifeBuoy,
  MapPin,
  Navigation,
  UserRoundSearch,
} from "lucide-react";
import { DefenseCountdown } from "@/components/defense-countdown";
import { CalendarButton } from "@/components/calendar-button";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/current-user";
import { DEFENSE_MINUTES } from "@/lib/ics";
import { longDate } from "@/lib/labels";
import { getStudentDefense, type StudentDefense } from "@/lib/services/defense";

export const metadata: Metadata = { title: "Mi defensa" };

const HERO_PHOTO = "/campus/ingreso-uleam.jpg";

const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];
const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

const initials = (name: string) =>
  name
    .replace(/^(Ing|Lic|Dr|Dra|Mg|Msc|PhD|Abg|Econ|Arq)\.?\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

const dateTime = (iso: string) =>
  new Intl.DateTimeFormat("es-EC", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Guayaquil",
  }).format(new Date(iso));

const waiting: Record<string, { title: string; text: string; action: string }> = {
  DRAFT: {
    title: "Tu registro aún no se envía",
    text: "Cuando completes la propuesta, las firmas y lo envíes, secretaría lo revisará. Con el tema aprobado se te asigna el tribunal.",
    action: "Continuar mi registro",
  },
  PENDING: {
    title: "Tu tema está en revisión",
    text: "Secretaría está revisando tu registro. Cuando lo apruebe, te asignará el tribunal y verás aquí tu defensa.",
    action: "Ver mi registro",
  },
  RETURNED: {
    title: "Tu registro tiene observaciones",
    text: "Corrige lo que te pidió secretaría y vuelve a enviarlo. Tu defensa se programa cuando el tema esté aprobado.",
    action: "Corregir mi registro",
  },
};

export default async function MyDefensePage() {
  const user = await requireUser(["STUDENT"]);
  const data = await getStudentDefense(user);

  if (data.stage === "NO_PROFILE" || data.stage === "NO_REGISTRATION" || data.stage === "IN_PROGRESS") {
    const state = data.registration ? waiting[data.registration.status] : null;
    return (
      <div className="stack">
        <PageHeader title="Mi defensa" description="Tu convocatoria, tu tribunal y todo lo que necesitas para el día de tu defensa." />
        <section className="panel-card">
          {data.stage === "NO_PROFILE" ? (
            <EmptyState icon={UserRoundSearch} title="Tu perfil académico aún no está registrado">
              Pide a secretaría académica que registre tus datos de estudiante.
            </EmptyState>
          ) : (
            <EmptyState
              icon={FilePen}
              title={state?.title ?? "Aún no tienes un registro de tema"}
              action={
                <Link className="btn btn-primary" href="/registro-pat-2">
                  {state?.action ?? "Crear mi registro"}
                </Link>
              }
            >
              {state?.text ??
                "Registra tu modalidad y tema. Cuando secretaría lo apruebe, se te asigna el tribunal y aquí verás tu defensa."}
            </EmptyState>
          )}
        </section>
        {data.journey.length ? <Journey journey={data.journey} /> : null}
      </div>
    );
  }

  if (data.stage === "WAITING_TRIBUNAL") {
    return (
      <div className="stack">
        <PageHeader title="Mi defensa" description="Tu convocatoria, tu tribunal y todo lo que necesitas para el día de tu defensa." />
        <section className="panel-card">
          <EmptyState icon={Gavel} title="Tu tema fue aprobado">
            Secretaría asignará tu tribunal, la fecha y el lugar. Te avisaremos por correo y con una notificación; ese mismo día verás aquí
            tu convocatoria.
          </EmptyState>
        </section>
        <div className="defense-layout">
          <Work data={data} />
          <Journey journey={data.journey} />
        </div>
      </div>
    );
  }

  const defense = data.defense!;
  const [y, m, d] = defense.date.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const done = data.stage === "DONE";

  return (
    <div className="stack">
      <section className={`summons duotone${done ? " is-done" : ""}`} aria-labelledby="summons-date">
        <Image
          className="duotone-bg"
          src={HERO_PHOTO}
          alt=""
          fill
          sizes="(max-width: 960px) 100vw, 1200px"
          preload
          style={{ objectPosition: "center 35%" }}
        />
        <div className="summons-main">
          <div className="summons-when">
            <p className="summons-kicker">
              {done ? "Tu defensa se realizó" : data.results.length ? "Convocatoria a tu nueva defensa" : "Convocatoria a tu defensa"}
            </p>
            <h1 id="summons-date" className="summons-date">
              <span className="summons-day">{d}</span>
              <span className="summons-month">
                <span>{weekday}</span>
                <span>
                  {MONTHS[m - 1]} {y}
                </span>
              </span>
            </h1>
            <ul className="summons-facts">
              <li>
                <Clock aria-hidden="true" /> {defense.time} a {defense.endTime}, hora de Ecuador
              </li>
              <li>
                <MapPin aria-hidden="true" /> {defense.place}
              </li>
            </ul>
          </div>
          <DefenseCountdown startsAt={defense.startsAt} minutes={DEFENSE_MINUTES} />
        </div>
        {defense.change && !done ? (
          <p className="summons-change">
            <History aria-hidden="true" />
            <span>
              Reprogramada el {dateTime(defense.change.changedAt)}: antes era el {longDate(defense.change.before.date)} a las{" "}
              {defense.change.before.time}, en {defense.change.before.place}.
            </span>
          </p>
        ) : null}
        {!done ? (
          <div className="summons-actions">
            <CalendarButton
              download={defense.links.download}
              google={defense.links.google}
              outlook={defense.links.outlook}
              subscribe={defense.links.subscribe}
            />
            <a className="btn btn-glass" href={defense.links.maps} target="_blank" rel="noreferrer">
              <Navigation aria-hidden="true" /> Cómo llegar
            </a>
          </div>
        ) : null}
      </section>

      <div className="defense-layout">
        <div className="stack">
          {data.results.length ? <DefenseResult data={data} scheduledAgain={!done} /> : null}
          <section className="panel-card">
            <header className="panel-card-head">
              <h2>Tu tribunal</h2>
            </header>
            <ul className="tribunal-people">
              {defense.people.map((person, index) => (
                <li key={`${person.role}-${index}`} className={index === 0 ? "is-chair" : undefined}>
                  <span className="tribunal-avatar" aria-hidden="true">
                    {initials(person.name)}
                  </span>
                  <div className="tribunal-person">
                    <strong>{person.name}</strong>
                    {person.title ? <span>{person.title}</span> : null}
                  </div>
                  <div className="tribunal-role">
                    <Badge tone={index === 0 ? "info" : index === 3 ? "neutral" : "success"}>{person.role}</Badge>
                    <small>{person.duty}</small>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <Work data={data} />
        </div>
        <div className="stack">
          <Journey journey={data.journey} />
          {!done ? <DayOf place={defense.place} /> : null}
        </div>
      </div>
    </div>
  );
}

const comma = (value: number) => value.toFixed(2).replace(".", ",");

/** Nota, resultado y actas. Si reprobó, qué sigue. */
function DefenseResult({ data, scheduledAgain }: { data: StudentDefense; scheduledAgain: boolean }) {
  const last = data.results.at(-1)!;
  const kind = data.standing?.kind;
  const next =
    kind === "RETRY"
      ? scheduledAgain
        ? "Tu nueva defensa ya está programada: revisa la fecha arriba."
        : "Tienes otra oportunidad. Secretaría programará tu nueva defensa y te avisará la fecha."
      : kind === "FAILED_FINAL"
        ? "Ya usaste todas las defensas permitidas. Comunícate con secretaría para conocer los siguientes pasos."
        : kind === "WITHDRAWN"
          ? "Tu proceso con este tema quedó cerrado. Si es un error, comunícate con secretaría."
          : "Descarga tu acta: es el respaldo oficial de tu nota.";
  return (
    <section className={`panel-card my-result is-${last.outcome.toLowerCase()}`} aria-labelledby="my-result-title">
      <div className="my-result-main">
        <div>
          <h2 id="my-result-title">{kind === "APPROVED" ? "¡Aprobaste tu defensa!" : "Resultado de tu defensa"}</h2>
          <p>{next}</p>
        </div>
        {last.final !== null ? (
          <div className="my-result-grade">
            <strong className="tabular">{comma(last.final)}</strong>
            <span>sobre 10 · aprueba con {comma(data.standing?.passGrade ?? 7)}</span>
          </div>
        ) : (
          <Badge tone="danger">{last.outcomeLabel}</Badge>
        )}
      </div>
      <ul className="my-result-list">
        {[...data.results].reverse().map((result) => (
          <li key={result.id}>
            <div>
              <strong>{result.attemptLabel}</strong>
              <small>
                {longDate(result.date)}
                {result.written !== null && result.oral !== null
                  ? ` · escrito ${comma(result.written)} (${result.writtenWeight} %), oral ${comma(result.oral)} (${100 - result.writtenWeight} %)`
                  : ""}
              </small>
            </div>
            <Badge tone={result.outcome === "APPROVED" ? "success" : result.outcome === "WITHDRAWN" ? "neutral" : "danger"}>
              {result.outcomeLabel}
              {result.final !== null ? ` · ${comma(result.final)}` : ""}
            </Badge>
            {result.actaUrl ? (
              <a className="btn btn-secondary btn-sm" href={`${result.actaUrl}?descargar=1`}>
                <FileText aria-hidden="true" /> Acta {result.actaNumber}
              </a>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Lo práctico para el día: lo que suele preguntar un estudiante antes de su defensa. */
function DayOf({ place }: { place: string }) {
  return (
    <section className="panel-card">
      <header className="panel-card-head">
        <h2>Para el día de tu defensa</h2>
      </header>
      <ul className="day-of">
        <li>
          <Clock aria-hidden="true" />
          <span>Llega 15 minutos antes a {place}.</span>
        </li>
        <li>
          <IdCard aria-hidden="true" />
          <span>Lleva tu cédula y tu presentación en una memoria USB y en tu correo.</span>
        </li>
        <li>
          <BellRing aria-hidden="true" />
          <span>Si secretaría cambia algo, te avisamos por correo y en la app, y lo verás aquí.</span>
        </li>
        <li>
          <LifeBuoy aria-hidden="true" />
          <span>¿No puedes asistir o ves un dato incorrecto? Comunícate con secretaría académica cuanto antes.</span>
        </li>
      </ul>
    </section>
  );
}

function Work({ data }: { data: StudentDefense }) {
  const r = data.registration!;
  return (
    <section className="panel-card">
      <header className="panel-card-head">
        <h2>Tu trabajo</h2>
      </header>
      <div className="defense-work">
        <p className="defense-work-title">{r.title}</p>
        <dl className="defense-work-facts">
          <div>
            <dt>Opción</dt>
            <dd>{r.option}</dd>
          </div>
          {r.modality ? (
            <div>
              <dt>Modalidad</dt>
              <dd>{r.modality}</dd>
            </div>
          ) : null}
          <div>
            <dt>Carrera</dt>
            <dd>{r.career}</dd>
          </div>
          <div>
            <dt>{r.partner ? "En pareja con" : "Trabajo"}</dt>
            <dd>{r.partner ?? "Individual"}</dd>
          </div>
        </dl>
        <div className="defense-work-actions">
          <a className="btn btn-secondary btn-sm" href={`/api/pat/${r.id}/pdf`} target="_blank" rel="noreferrer">
            <FileText aria-hidden="true" /> Ver mi formato
          </a>
          <Link className="btn btn-ghost btn-sm" href="/registro-pat-2">
            Ir a mi registro
          </Link>
        </div>
      </div>
    </section>
  );
}

function Journey({ journey }: { journey: StudentDefense["journey"] }) {
  const current = journey.findIndex((step) => !step.at);
  return (
    <section className="panel-card">
      <header className="panel-card-head">
        <h2>Tu recorrido</h2>
      </header>
      <ol className="defense-journey">
        {journey.map((step, index) => {
          const state = step.past ? "is-done" : step.at || index === current ? "is-next" : "is-todo";
          return (
            <li key={step.key} className={state}>
              <span className="defense-journey-dot" aria-hidden="true">
                {step.key === "defense" ? <CalendarClock /> : null}
              </span>
              <div>
                <strong>{step.label}</strong>
                <small>{step.at ? dateTime(step.at) : index === current ? "Siguiente paso" : "Pendiente"}</small>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
