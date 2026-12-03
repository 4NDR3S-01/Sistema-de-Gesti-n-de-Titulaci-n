"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Save } from "lucide-react";
import { Field, FormMessage, SubmitButton } from "@/components/form-controls";
import { FormatFields } from "@/components/pat-form";
import { initialFormState, type FormState } from "@/lib/form-state";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

export type MyDataInitial = Record<string, string>;

/** Datos que registra secretaría: se muestran, pero el estudiante no los cambia. */
export type MyDataReadonly = {
  cedula: string;
  name: string;
  lastname: string;
  email: string;
  career: string;
  level: string | null;
  parallel: string | null;
  period: string | null;
};

function Section({ id, title, intro, children }: { id: string; title: string; intro: string; children: React.ReactNode }) {
  return (
    <fieldset className="form-group" id={`seccion-${id}`}>
      <div className="form-group-intro">
        <h2>{title}</h2>
        <p>{intro}</p>
      </div>
      {children}
    </fieldset>
  );
}

function Locked({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <span className="readonly-value">{value || "Sin registrar"}</span>
    </div>
  );
}

/**
 * «Mis datos» en un solo formulario y un solo botón, con las mismas secciones (y nombres) que
 * la barra de avance: Identificación, Datos académicos, Datos personales, Contacto, Residencia
 * y Discapacidad y NEE.
 */
export function MyDataForm({
  action,
  initial,
  locked,
  signed,
  returnTo,
}: {
  action: Action;
  initial: MyDataInitial;
  locked: MyDataReadonly;
  /** Ya firmó un registro en borrador: si cambian sus datos del formato, deberá firmar de nuevo. */
  signed: boolean;
  returnTo?: string;
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  const value = (name: string) => state.values?.[name] ?? initial[name] ?? "";
  const has = (name: string) => (state.values ? name in state.values : name in initial);
  const errors = (state.errors ?? {}) as Record<string, string[] | undefined>;

  return (
    <form className="form-card" action={formAction} key={state.submittedAt} noValidate>
      <FormMessage state={state} />
      {signed && <p className="form-warning">Ya firmaste tu registro PAT: si cambias tus datos del formato, deberás firmar de nuevo.</p>}
      {returnTo ? <input type="hidden" name="volver" value={returnTo} /> : null}

      <Section id="identificacion" title="Identificación" intro="La registra secretaría académica. Si hay un error, comunícate con ellos.">
        <div className="form-grid">
          <Locked label="Cédula" value={locked.cedula} />
          <Locked label="Correo institucional" value={locked.email} />
          <Locked label="Apellidos" value={locked.lastname} />
          <Locked label="Nombres" value={locked.name} />
        </div>
      </Section>

      <Section id="academico" title="Datos académicos" intro="También los registra secretaría académica.">
        <div className="form-grid">
          <Locked label="Carrera" value={locked.career} />
          <Locked label="Nivel" value={locked.level} />
          <Locked label="Paralelo" value={locked.parallel} />
          <Locked label="Periodo académico" value={locked.period} />
          <Field label="Número de cambio de malla" name="curriculumChanges" error={errors.curriculumChanges} hint="Opcional. Déjalo vacío si nunca cambiaste de malla.">
            <input id="curriculumChanges" name="curriculumChanges" type="number" min={0} max={20} defaultValue={value("curriculumChanges")} />
          </Field>
        </div>
      </Section>

      <Section id="personal" title="Datos personales" intro="Aparecen en tu formato PAT-04-F-002.">
        <FormatFields
          value={value}
          has={has}
          errors={errors}
          only="personal"
          before={
            <Field label="Sexo" name="sex" error={errors.sex} required>
              <select id="sex" name="sex" defaultValue={value("sex")} required>
                <option value="">Selecciona una opción</option>
                <option value="MASCULINO">Masculino</option>
                <option value="FEMENINO">Femenino</option>
              </select>
            </Field>
          }
        />
      </Section>

      <Section id="contacto" title="Contacto" intro="Para avisarte de cada paso de tu trámite.">
        <div className="form-grid">
          <Field label="Correo personal" name="personalEmail" error={errors.personalEmail} required>
            <input id="personalEmail" name="personalEmail" type="email" defaultValue={value("personalEmail")} required maxLength={150} autoComplete="email" />
          </Field>
          <Field label="Celular" name="phone" error={errors.phone} hint="Ejemplo: 0991234567." required>
            <input id="phone" name="phone" defaultValue={value("phone")} required inputMode="tel" pattern="09\d{8}" maxLength={10} autoComplete="tel" />
          </Field>
          <Field label="Teléfono convencional" name="landline" error={errors.landline} hint="Opcional. Entre 7 y 10 dígitos.">
            <input id="landline" name="landline" defaultValue={value("landline")} inputMode="tel" pattern="\d{7,10}" maxLength={10} />
          </Field>
          <Field label="Domicilio" name="address" error={errors.address} className="field-full" required>
            <input id="address" name="address" defaultValue={value("address")} required maxLength={200} autoComplete="street-address" />
          </Field>
        </div>
      </Section>

      <Section id="residencia" title="Residencia" intro="Provincia, cantón y parroquia donde vives.">
        <FormatFields value={value} has={has} errors={errors} only="residencia" />
      </Section>

      <Section id="inclusion" title="Discapacidad y NEE" intro="Responde ambas preguntas, aunque la respuesta sea «No».">
        <FormatFields value={value} has={has} errors={errors} only="inclusion" />
      </Section>

      <p className="form-note">
        <span className="field-required">*</span> Campos obligatorios.
      </p>
      <div className="form-actions">
        <Link className="btn btn-ghost" href="/panel">
          Volver al inicio
        </Link>
        <SubmitButton pendingLabel="Guardando…">
          <Save aria-hidden="true" /> Guardar mis datos
        </SubmitButton>
      </div>
    </form>
  );
}
