"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ChevronRight, GraduationCap, NotebookPen, Save, Users, User } from "lucide-react";
import { Field, FormMessage, SubmitButton } from "@/components/form-controls";
import { initialFormState, type FormState } from "@/lib/form-state";
import {
  academicPeriods,
  ageFrom,
  countWords,
  disabilityTypes,
  ecuadorProvinces,
  maritalStatuses,
  isComplexivo,
  patArticulations,
  patLevels,
  patModalities,
  patParallels,
  patResearchLines,
  PROPOSAL_MAX_WORDS,
  PROPOSAL_MIN_WORDS,
  TITLE_MAX_WORDS,
} from "@/lib/pat-options";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;
type Values = Record<string, string>;
type Errors = Record<string, string[] | undefined>;

function Options({ values, placeholder }: { values: readonly string[]; placeholder: string }) {
  return (
    <>
      <option value="">{placeholder}</option>
      {values.map((value) => (
        <option value={value} key={value}>
          {value}
        </option>
      ))}
    </>
  );
}

function useFormValues(action: Action, initial: Values) {
  const [state, formAction] = useActionState(action, initialFormState);
  const value = (name: string) => state.values?.[name] ?? initial[name] ?? "";
  // Tras un error, lo enviado manda: un tipo marcado sin % sigue marcado.
  const has = (name: string) => (state.values ? name in state.values : name in initial);
  return { state, formAction, value, has, errors: (state.errors ?? {}) as Errors };
}

function GroupIntro({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="form-group-intro">
      <h2>{title}</h2>
      <p>{children}</p>
    </div>
  );
}

/* --------------------------------------------------------------- Datos */

function PersonalFields({
  value,
  has,
  errors,
}: {
  value: (name: string) => string;
  has: (name: string) => boolean;
  errors: Errors;
}) {
  const [birthDate, setBirthDate] = useState(value("birthDate"));
  const age = ageFrom(birthDate);
  const [hasDisability, setHasDisability] = useState(value("hasDisability") === "on");
  const [disabilities, setDisabilities] = useState<string[]>(
    disabilityTypes.filter((type) => has(`disability_${type}`)),
  );
  const initialNee = value("hasNee");
  const [hasNee, setHasNee] = useState<boolean | null>(initialNee === "" ? null : initialNee === "true");

  return (
    <div className="form-grid">
      <Field label="Periodo académico" name="academicPeriod" error={errors.academicPeriod} required>
        <select id="academicPeriod" name="academicPeriod" defaultValue={value("academicPeriod")} required>
          <Options values={academicPeriods()} placeholder="Selecciona el periodo" />
        </select>
      </Field>
      <Field label="Nivel" name="level" error={errors.level} required>
        <select id="level" name="level" defaultValue={value("level")} required>
          <Options values={patLevels} placeholder="Selecciona tu nivel" />
        </select>
      </Field>
      <Field label="Paralelo" name="parallel" error={errors.parallel} required>
        <select id="parallel" name="parallel" defaultValue={value("parallel")} required>
          <Options values={patParallels} placeholder="Selecciona tu paralelo" />
        </select>
      </Field>
      <Field
        label="Fecha de nacimiento"
        name="birthDate"
        error={errors.birthDate}
        hint={age !== null ? `Edad: ${age} años.` : undefined}
        required
      >
        <input
          id="birthDate"
          name="birthDate"
          type="date"
          value={birthDate}
          onChange={(event) => setBirthDate(event.target.value)}
          required
        />
      </Field>
      <Field label="Nacionalidad" name="nationality" error={errors.nationality} required>
        <input id="nationality" name="nationality" defaultValue={value("nationality") || "Ecuatoriana"} maxLength={60} required />
      </Field>
      <Field label="Estado civil" name="maritalStatus" error={errors.maritalStatus} required>
        <select id="maritalStatus" name="maritalStatus" defaultValue={value("maritalStatus")} required>
          <Options values={maritalStatuses} placeholder="Selecciona una opción" />
        </select>
      </Field>
      <Field label="Provincia de residencia" name="province" error={errors.province} required>
        <select id="province" name="province" defaultValue={value("province") || "Manabí"} required>
          <Options values={ecuadorProvinces} placeholder="Selecciona la provincia" />
        </select>
      </Field>
      <Field label="Cantón de residencia" name="canton" error={errors.canton} required>
        <input id="canton" name="canton" defaultValue={value("canton")} maxLength={80} placeholder="Ej. Manta" required />
      </Field>
      <Field label="Parroquia de residencia" name="parish" error={errors.parish} hint="Opcional.">
        <input id="parish" name="parish" defaultValue={value("parish")} maxLength={80} placeholder="Ej. Tarqui" />
      </Field>
      <YesNo
        name="hasDisability"
        label="¿Posee discapacidad?"
        checked={hasDisability}
        onChange={setHasDisability}
        checkbox
      />
      {hasDisability && (
        <div className={`field field-full${errors.disabilities?.length ? " has-error" : ""}`}>
          <span className="field-label" id="disabilities-label">
            Tipo y grado de discapacidad <span className="field-required" aria-hidden="true">*</span>
          </span>
          <div className="choice-list choice-grid" role="group" aria-labelledby="disabilities-label">
            {disabilityTypes.map((type) => {
              const selected = disabilities.includes(type);
              return (
                <div className={`choice choice-with-input${selected ? " is-selected" : ""}`} key={type}>
                  <label>
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={(event) =>
                        setDisabilities((current) =>
                          event.target.checked ? [...current, type] : current.filter((item) => item !== type),
                        )
                      }
                    />
                    <span>{type}</span>
                  </label>
                  {selected && (
                    <span className="inline-percent">
                      <input
                        name={`disability_${type}`}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={100}
                        defaultValue={value(`disability_${type}`)}
                        aria-label={`Grado de discapacidad ${type} (%)`}
                        placeholder="Grado"
                      />
                      <span aria-hidden="true">%</span>
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <span className="field-hint">Marca cada tipo que conste en tu carné y escribe su porcentaje.</span>
          {errors.disabilities?.length ? <span className="field-error">{errors.disabilities[0]}</span> : null}
        </div>
      )}
      <YesNo
        name="hasNee"
        label="¿Posee Necesidades Educativas Especiales (NEE) no asociadas a la discapacidad?"
        hint="Solo las legalmente reconocidas."
        checked={hasNee}
        onChange={setHasNee}
        error={errors.hasNee}
      />
      {hasNee === true && (
        <Field label="¿Cuál o cuáles?" name="neeDetail" error={errors.neeDetail} className="field-full" required>
          <input id="neeDetail" name="neeDetail" defaultValue={value("neeDetail")} maxLength={200} required />
        </Field>
      )}
    </div>
  );
}

/** Pregunta Sí/No del formato. Con `checkbox` se envía "on"; si no, "true"/"false". */
function YesNo({
  name,
  label,
  hint,
  checked,
  onChange,
  error,
  checkbox,
}: {
  name: string;
  label: string;
  hint?: string;
  checked: boolean | null;
  onChange: (value: boolean) => void;
  error?: string[];
  checkbox?: boolean;
}) {
  return (
    <div className={`field field-full${error?.length ? " has-error" : ""}`} role="radiogroup" aria-labelledby={`${name}-label`}>
      <span className="field-label" id={`${name}-label`}>
        {label} <span className="field-required" aria-hidden="true">*</span>
      </span>
      <div className="choice-segmented choice-compact">
        {[true, false].map((option) => (
          <label className="choice" key={String(option)}>
            <input
              type="radio"
              name={checkbox ? undefined : name}
              value={String(option)}
              checked={checked === option}
              onChange={() => onChange(option)}
            />
            <span>
              <strong>{option ? "Sí" : "No"}</strong>
            </span>
          </label>
        ))}
      </div>
      {checkbox && checked ? <input type="hidden" name={name} value="on" /> : null}
      {hint && <span className="field-hint">{hint}</span>}
      {error?.length ? <span className="field-error">{error[0]}</span> : null}
    </div>
  );
}

/* --------------------------------------------------------------- Propuesta */

const proposalGuide = [
  "Necesidad o problema identificado",
  "Objetivo general",
  "Objetivos específicos",
  "Justificación",
  "Beneficiarios",
  "Descripción preliminar del producto o resultado esperado",
  "Recursos requeridos",
  "Cronograma inicial",
];

function WordCounter({
  count,
  min,
  max,
  id,
  suggested = false,
}: {
  count: number;
  min?: number;
  max: number;
  id: string;
  suggested?: boolean;
}) {
  if (suggested) {
    return (
      <span id={id} className="counter field-full tabular" aria-live="polite">
        {count.toLocaleString("es-EC")} palabras · sugerencia: {(min ?? 0).toLocaleString("es-EC")}–{max.toLocaleString("es-EC")}
      </span>
    );
  }
  const tone = count > max ? " is-over" : min && count > 0 && count < min ? " is-short" : count >= (min ?? 1) ? " is-ok" : "";
  return (
    <span id={id} className={`counter field-full tabular${tone}`} aria-live="polite">
      {count} {min ? `/ ${min.toLocaleString("es-EC")}–${max.toLocaleString("es-EC")}` : `/ ${max}`} palabras
    </span>
  );
}

function ProposalFields({
  value,
  errors,
  warnGroupChange,
  approvalOptions,
}: {
  value: (name: string) => string;
  errors: Errors;
  warnGroupChange?: boolean;
  /** Opciones que ofrece la carrera del estudiante. */
  approvalOptions: string[];
}) {
  const [participation, setParticipation] = useState(value("participationType") || "INDIVIDUAL");
  // Un registro con una opción que su carrera ya no ofrece debe elegir una vigente.
  const saved = value("approvalOption");
  const [approval, setApproval] = useState(approvalOptions.includes(saved) ? saved : approvalOptions[0]);
  const complexivo = isComplexivo(approval);
  const [titleWords, setTitleWords] = useState(countWords(value("title")));
  const [proposalWords, setProposalWords] = useState(countWords(value("proposal")));
  // Solo se permite marcar una articulación; no se pide nombre.
  const legacyArticulation = patArticulations.find((option) => value(`articulation_${option.value}`));
  const [articulationType, setArticulationType] = useState(
    value("articulationType") || legacyArticulation?.value || "",
  );

  return (
    <div className="form-grid">
      <div className="field field-full" role="radiogroup" aria-labelledby="approval-label">
        <span className="field-label" id="approval-label">
          Opción de aprobación previo a titulación <span className="field-required" aria-hidden="true">*</span>
        </span>
        <div className="choice-segmented">
          {approvalOptions.map((option) => {
            const Icon = isComplexivo(option) ? GraduationCap : NotebookPen;
            return (
              <label className="choice" key={option}>
                <input
                  type="radio"
                  name="approvalOption"
                  value={option}
                  checked={approval === option}
                  onChange={() => setApproval(option)}
                />
                <Icon aria-hidden="true" className="choice-icon" />
                <span>
                  <strong>{option}</strong>
                  <small>{isComplexivo(option) ? "Examen individual, sin tema ni propuesta" : "Modalidad, tema, propuesta y línea de investigación"}</small>
                </span>
              </label>
            );
          })}
        </div>
        {errors.approvalOption?.length ? <span className="field-error">{errors.approvalOption[0]}</span> : null}
      </div>

      {complexivo ? (
        <div className="field field-full">
          <p className="form-note">
            El examen complexivo es individual y no lleva tema, propuesta, línea de investigación ni tutor.
            En el formato esas secciones dirán «No aplica».
          </p>
          <input type="hidden" name="participationType" value="INDIVIDUAL" />
          {warnGroupChange && (
            <span className="field-error">Para elegir el examen complexivo, primero quita a tu compañero/a.</span>
          )}
        </div>
      ) : (
        <>

        <Field label="Modalidad" name="modality" error={errors.modality} className="field-full" hint="Una sola modalidad, aprobada por tu carrera." required>
          <select id="modality" name="modality" defaultValue={value("modality")} required>
            <Options values={patModalities} placeholder="Selecciona la modalidad" />
          </select>
        </Field>

      <Field
        label="Título del tema propuesto"
        name="title"
        error={errors.title}
        className="field-full"
        hint="Oración enunciativa que concrete el tema a investigar."
        required
      >
        <input
          id="title"
          name="title"
          defaultValue={value("title")}
          maxLength={255}
          onChange={(event) => setTitleWords(countWords(event.target.value))}
          aria-describedby="title-counter"
          required
        />
      </Field>
      <WordCounter id="title-counter" count={titleWords} max={TITLE_MAX_WORDS} />

          <details className="disclosure field-full">
            <summary>
              <ChevronRight aria-hidden="true" /> Qué debe incluir la propuesta
            </summary>
            <div className="disclosure-body">
              <ol className="guide-list">
                {proposalGuide.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ol>
              <p className="field-hint">Debe evidenciar pertinencia y viabilidad, con relación entre problema, objetivos y resultado.</p>
            </div>
          </details>
          <Field
            label="Propuesta del trabajo de titulación"
            name="proposal"
            error={errors.proposal}
            className="field-full"
            hint={`Sin límite de palabras. Se sugiere entre ${PROPOSAL_MIN_WORDS} y ${PROPOSAL_MAX_WORDS.toLocaleString("es-EC")}.`}
            required
          >
            <textarea
              id="proposal"
              name="proposal"
              rows={14}
              defaultValue={value("proposal")}
              onChange={(event) => setProposalWords(countWords(event.target.value))}
              aria-describedby="proposal-counter"
              required
            />
          </Field>
          <WordCounter
            id="proposal-counter"
            count={proposalWords}
            min={PROPOSAL_MIN_WORDS}
            max={PROPOSAL_MAX_WORDS}
            suggested
          />

          <div className={`field field-full${errors.researchLine?.length ? " has-error" : ""}`} role="radiogroup" aria-labelledby="line-label">
            <span className="field-label" id="line-label">
              Línea de investigación ULEAM <span className="text-muted">(opcional)</span>
            </span>
            <div className="choice-list">
              <label className="choice">
                <input type="radio" name="researchLine" value="" defaultChecked={!value("researchLine")} />
                <span>Sin línea de investigación</span>
              </label>
              {patResearchLines.map((line) => (
                <label className="choice" key={line}>
                  <input type="radio" name="researchLine" value={line} defaultChecked={value("researchLine") === line} />
                  <span>{line}</span>
                </label>
              ))}
            </div>
            <span className="field-hint">La que guarde relación directa con tu tema.</span>
            {errors.researchLine?.length ? <span className="field-error">{errors.researchLine[0]}</span> : null}
          </div>

          <div className="field field-full">
            <span className="field-label" id="articulation-label">
              Articulación con funciones sustantivas <span className="text-muted">(opcional)</span>
            </span>
            <span className="field-hint">
              Marca una sola opción. Si no aplica, déjalo sin marcar.
            </span>
            <div className="choice-list" role="group" aria-labelledby="articulation-label">
              {patArticulations.map((option) => {
                const checked = articulationType === option.value;
                return (
                  <label className="choice" key={option.value}>
                    <input
                      type="checkbox"
                      name="articulationType"
                      value={option.value}
                      checked={checked}
                      onChange={(event) => setArticulationType(event.target.checked ? option.value : "")}
                    />
                    <span>
                      <strong>{option.label}</strong>
                    </span>
                  </label>
                );
              })}
            </div>
            {errors.articulationType?.length ? <span className="field-error">{errors.articulationType[0]}</span> : null}
            {errors.articulationDetails?.length ? <span className="field-error">{errors.articulationDetails[0]}</span> : null}
          </div>
      <div className="field field-full" role="radiogroup" aria-labelledby="participation-label">
        <span className="field-label" id="participation-label">
          Mecanismo de desarrollo y presentación <span className="field-required" aria-hidden="true">*</span>
        </span>
        <div className="choice-segmented">
          {[
            ["INDIVIDUAL", "Individual", "Trabajas solo/a", User],
            ["GRUPAL", "En pareja", "Con un compañero/a de tu carrera", Users],
          ].map(([option, title, detail, Icon]) => {
            const IconComponent = Icon as typeof User;
            return (
              <label className="choice" key={option as string}>
                <input
                  type="radio"
                  name="participationType"
                  value={option as string}
                  checked={participation === option}
                  onChange={() => setParticipation(option as string)}
                />
                <IconComponent aria-hidden="true" className="choice-icon" />
                <span>
                  <strong>{title as string}</strong>
                  <small>{detail as string}</small>
                </span>
              </label>
            );
          })}
        </div>
        {participation === "GRUPAL" && (
          <span className="field-hint">
            Después de guardar podrás buscar e invitar a tu compañero/a. Él o ella verá el mismo registro.
          </span>
        )}
        {warnGroupChange && participation === "INDIVIDUAL" && (
          <span className="field-error">Al guardar como individual se quitará a tu compañero/a del registro.</span>
        )}
      </div>

      <Field label="Tutor/a solicitado/a" name="requestedTutor" error={errors.requestedTutor} hint="Nombres y apellidos. Opcional.">
        <input id="requestedTutor" name="requestedTutor" defaultValue={value("requestedTutor")} maxLength={150} placeholder="Ej. Ing. Ana Pérez" />
      </Field>
      <Field
        label="Título del docente"
        name="requestedTutorTitle"
        error={errors.requestedTutorTitle}
        hint="Debe guardar relación con tu tema. Puedes consultarlo en la web de la Senescyt."
      >
        <input id="requestedTutorTitle" name="requestedTutorTitle" defaultValue={value("requestedTutorTitle")} maxLength={200} placeholder="Ej. Magíster en Ingeniería de Software" />
      </Field>
        </>
      )}
    </div>
  );
}

/* --------------------------------------------------------------- Formularios */

/** Primer paso: crea el borrador con la propuesta y los datos de quien lo inicia. */
export function PatCreateForm({ action, approvalOptions }: { action: Action; approvalOptions: string[] }) {
  const { state, formAction, value, has, errors } = useFormValues(action, {});
  return (
    <form className="form-card" action={formAction} key={state.submittedAt} noValidate>
      <FormMessage state={state} />
      <fieldset className="form-group">
        <GroupIntro title="Propuesta">
          Opción de aprobación, tema y propuesta del formato V3. Si trabajas en pareja, tu compañero/a verá esta misma propuesta.
        </GroupIntro>
        <ProposalFields value={value} errors={errors} approvalOptions={approvalOptions} />
      </fieldset>
      <fieldset className="form-group">
        <GroupIntro title="Tus datos informativos">
          Datos del formato oficial que no están en tu ficha. Cada integrante completa los suyos.
        </GroupIntro>
        <PersonalFields value={value} has={has} errors={errors} />
      </fieldset>
      <p className="form-note">
        Se guarda como borrador: aún no llega a secretaría. Después agregarás integrantes (si aplica) y firmarás.
      </p>
      <div className="form-actions">
        <Link className="btn btn-ghost" href="/panel">
          Cancelar
        </Link>
        <SubmitButton pendingLabel="Guardando…">
          <Save aria-hidden="true" /> Guardar borrador
        </SubmitButton>
      </div>
    </form>
  );
}

export function PatProposalForm({
  action,
  initial,
  hasTeammate,
  signed,
  approvalOptions,
}: {
  action: Action;
  initial: Values;
  hasTeammate: boolean;
  signed: boolean;
  approvalOptions: string[];
}) {
  const { state, formAction, value, errors } = useFormValues(action, initial);
  return (
    <form className="form-card" action={formAction} key={state.submittedAt} noValidate>
      <FormMessage state={state} />
      {signed && (
        <p className="form-warning">
          Al guardar cambios se anularán las firmas y el escaneado: todos deberán firmar de nuevo.
        </p>
      )}
      <fieldset className="form-group">
        <GroupIntro title="Propuesta">Lo que cambies aquí lo verán todos los integrantes.</GroupIntro>
        <ProposalFields value={value} errors={errors} warnGroupChange={hasTeammate} approvalOptions={approvalOptions} />
      </fieldset>
      <div className="form-actions">
        <Link className="btn btn-ghost" href="/registro-pat-2">
          Cancelar
        </Link>
        <SubmitButton pendingLabel="Guardando…">
          <Save aria-hidden="true" /> Guardar propuesta
        </SubmitButton>
      </div>
    </form>
  );
}

export function PatPersonalForm({
  action,
  initial,
  signed,
}: {
  action: Action;
  initial: Values;
  signed: boolean;
}) {
  const { state, formAction, value, has, errors } = useFormValues(action, initial);
  return (
    <form className="form-card" action={formAction} key={state.submittedAt} noValidate>
      <FormMessage state={state} />
      {signed && <p className="form-warning">Al guardar cambios tu firma se borrará y deberás firmar de nuevo.</p>}
      <fieldset className="form-group">
        <GroupIntro title="Tus datos informativos">
          Aparecen en tu página del formato PAT-04-F-002. Tus datos de contacto se toman de{" "}
          <Link href="/perfil">Mis datos</Link>.
        </GroupIntro>
        <PersonalFields value={value} has={has} errors={errors} />
      </fieldset>
      <div className="form-actions">
        <Link className="btn btn-ghost" href="/registro-pat-2">
          Cancelar
        </Link>
        <SubmitButton pendingLabel="Guardando…">
          <Save aria-hidden="true" /> Guardar mis datos
        </SubmitButton>
      </div>
    </form>
  );
}
