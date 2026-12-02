import { useEffect, useState } from "react";
import { View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { extractTextFromImage, isSupported as ocrSupported } from "expo-text-extractor";
import { IdCard, ImageUp, User, Users } from "lucide-react-native";
import { Banner, Button, Choice, DateField, Field, Input, Select, T } from "@/components/ui";
import type { FieldErrors } from "@/lib/api";
import { parseCedula, type CedulaData } from "@/lib/cedula";
import { ageFrom } from "@/lib/format";
import { colors } from "@/lib/theme";
import { countWords } from "@/lib/pat-payload";
import type { Catalog } from "@/lib/types";

export type Values = Record<string, string>;
type Setter = (name: string, value: string) => void;

const err = (errors: FieldErrors, name: string) => errors[name]?.[0];

const proposalGuide =
  "Incluye: necesidad o problema, objetivo general y específicos, justificación, beneficiarios, producto o resultado esperado, recursos y cronograma inicial.";

function YesNo({ label, value, onChange, error, hint }: { label: string; value?: string; onChange: (v: string) => void; error?: string; hint?: string }) {
  return (
    <View style={{ gap: 8 }}>
      <T variant="label">
        {label} <T variant="label" color={colors.danger}>*</T>
      </T>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {[
          { value: "true", label: "Sí" },
          { value: "false", label: "No" },
        ].map((option) => (
          <View key={option.value} style={{ flex: 1 }}>
            <Choice type="radio" selected={value === option.value} onPress={() => onChange(option.value)} title={option.label} />
          </View>
        ))}
      </View>
      {hint ? <T variant="small">{hint}</T> : null}
      {error ? (
        <T variant="small" color={colors.danger}>
          {error}
        </T>
      ) : null}
    </View>
  );
}

export const COMPLEXIVO_OPTION = "Examen de carácter complexivo";

export function ProposalFields({
  catalog,
  values,
  set,
  errors,
  warnGroupChange,
}: {
  catalog: Catalog;
  values: Values;
  set: Setter;
  errors: FieldErrors;
  warnGroupChange?: boolean;
}) {
  const titleWords = countWords(values.title);
  const proposalWords = countWords(values.proposal);
  // El examen complexivo es individual y no lleva tema, propuesta, línea, articulación ni tutor.
  const complexivo = values.approvalOption === COMPLEXIVO_OPTION;
  // Si la opción guardada ya no la ofrece la carrera (o no hay ninguna), se propone la primera vigente.
  const options = catalog.approvalOptions;
  const current = values.approvalOption;
  useEffect(() => {
    if (options.length && !options.includes(current ?? "")) set("approvalOption", options[0]);
  }, [options, current, set]);

  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 8 }}>
        <T variant="label">
          Opción de aprobación previo a titulación <T variant="label" color={colors.danger}>*</T>
        </T>
        {catalog.approvalOptions.map((option) => (
          <Choice
            key={option}
            type="radio"
            selected={values.approvalOption === option}
            onPress={() => {
              set("approvalOption", option);
              if (option === COMPLEXIVO_OPTION) set("participationType", "INDIVIDUAL");
            }}
            title={option}
            subtitle={option === COMPLEXIVO_OPTION ? "Examen individual, sin tema ni propuesta" : "Modalidad, tema, propuesta y línea de investigación"}
          />
        ))}
        {err(errors, "approvalOption") ? (
          <T variant="small" color={colors.danger}>
            {err(errors, "approvalOption")}
          </T>
        ) : null}
      </View>

      {complexivo ? (
        <View style={{ gap: 6 }}>
          <T variant="small">
            El examen complexivo es individual y no lleva tema, propuesta, línea de investigación ni tutor. En el formato esas secciones dirán «No aplica».
          </T>
          {warnGroupChange ? (
            <T variant="small" color={colors.danger}>
              Para elegir el examen complexivo, primero quita a tu compañero/a.
            </T>
          ) : null}
        </View>
      ) : (
        <>
      <Field label="Modalidad" required error={err(errors, "modality")} hint="Una sola modalidad, aprobada por tu carrera.">
        <Select title="Modalidad" value={values.modality ?? ""} options={catalog.modalities} onChange={(v) => set("modality", v)} invalid={Boolean(err(errors, "modality"))} />
      </Field>

      <Field
        label="Título del tema propuesto"
        required
        error={err(errors, "title")}
        hint={`Oración enunciativa que concrete el tema. ${titleWords}/12 palabras.`}
      >
        <Input value={values.title ?? ""} onChangeText={(v) => set("title", v)} maxLength={255} multiline style={{ minHeight: 80 }} invalid={Boolean(err(errors, "title")) || titleWords > 12} />
      </Field>

      <>
          <Field
            label="Propuesta del trabajo de titulación"
            required
            error={err(errors, "proposal")}
            hint={`${proposalGuide} Llevas ${proposalWords} palabras. Sugerencia: 800–1.200, sin límite.`}
          >
            <Input value={values.proposal ?? ""} onChangeText={(v) => set("proposal", v)} multiline style={{ minHeight: 220 }} invalid={Boolean(err(errors, "proposal"))} />
          </Field>

          <Field label="Línea de investigación ULEAM (opcional)" error={err(errors, "researchLine")} hint="La que guarde relación directa con tu tema.">
            <Select title="Línea de investigación" value={values.researchLine ?? ""} options={catalog.researchLines} onChange={(v) => set("researchLine", v)} invalid={Boolean(err(errors, "researchLine"))} />
          </Field>

          <View style={{ gap: 8 }}>
            <T variant="label">Articulación con funciones sustantivas (opcional)</T>
            <T variant="small">Marca una sola opción. Si no aplica, déjalo sin marcar.</T>
            {catalog.articulations.map((option) => {
              const selected = values.articulationType === option.value;
              return (
                <Choice
                  key={option.value}
                  selected={selected}
                  onPress={() => set("articulationType", selected ? "" : option.value)}
                  title={option.label}
                />
              );
            })}
            {err(errors, "articulationType") ? (
              <T variant="small" color={colors.danger}>
                {err(errors, "articulationType")}
              </T>
            ) : null}
            {err(errors, "articulationDetails") ? (
              <T variant="small" color={colors.danger}>
                {err(errors, "articulationDetails")}
              </T>
            ) : null}
          </View>
      </>

      <View style={{ gap: 8 }}>
        <T variant="label">
          Mecanismo de desarrollo y presentación <T variant="label" color={colors.danger}>*</T>
        </T>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {[
            { value: "INDIVIDUAL", label: "Individual", detail: "Trabajas solo/a", icon: User },
            { value: "GRUPAL", label: "En pareja", detail: "Con un compañero/a", icon: Users },
          ].map((option) => (
            <View key={option.value} style={{ flex: 1 }}>
              <Choice type="radio" selected={(values.participationType || "INDIVIDUAL") === option.value} onPress={() => set("participationType", option.value)} title={option.label} subtitle={option.detail} />
            </View>
          ))}
        </View>
        {values.participationType === "GRUPAL" ? <T variant="small">Después de guardar podrás buscar e invitar a tu compañero/a.</T> : null}
        {warnGroupChange && values.participationType === "INDIVIDUAL" ? (
          <T variant="small" color={colors.danger}>
            Al guardar como individual se quitará a tu compañero/a del registro.
          </T>
        ) : null}
      </View>

      <Field label="Tutor/a solicitado/a" hint="Nombres y apellidos. Opcional." error={err(errors, "requestedTutor")}>
        <Input value={values.requestedTutor ?? ""} onChangeText={(v) => set("requestedTutor", v)} placeholder="Ej. Ing. Ana Pérez" maxLength={150} />
      </Field>
      <Field label="Título del docente" hint="Debe guardar relación con tu tema." error={err(errors, "requestedTutorTitle")}>
        <Input value={values.requestedTutorTitle ?? ""} onChangeText={(v) => set("requestedTutorTitle", v)} placeholder="Ej. Magíster en Software" maxLength={200} />
      </Field>
        </>
      )}
    </View>
  );
}

export function PersonalFields({ catalog, values, set, errors }: { catalog: Catalog; values: Values; set: Setter; errors: FieldErrors }) {
  const age = ageFrom(values.birthDate);
  const maxBirth = new Date();
  maxBirth.setFullYear(maxBirth.getFullYear() - 16);

  return (
    <View style={{ gap: 16 }}>
      <Field label="Periodo académico" required error={err(errors, "academicPeriod")}>
        <Select title="Periodo académico" value={values.academicPeriod ?? ""} options={catalog.academicPeriods ?? []} onChange={(v) => set("academicPeriod", v)} placeholder="Elegir" invalid={Boolean(err(errors, "academicPeriod"))} />
      </Field>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Field label="Nivel" required error={err(errors, "level")}>
            <Select title="Nivel" value={values.level ?? ""} options={catalog.levels} onChange={(v) => set("level", v)} placeholder="Elegir" invalid={Boolean(err(errors, "level"))} />
          </Field>
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Paralelo" required error={err(errors, "parallel")}>
            <Select title="Paralelo" value={values.parallel ?? ""} options={catalog.parallels} onChange={(v) => set("parallel", v)} placeholder="Elegir" invalid={Boolean(err(errors, "parallel"))} />
          </Field>
        </View>
      </View>
      <Field label="Fecha de nacimiento" required error={err(errors, "birthDate")} hint={age !== null ? `Edad: ${age} años.` : undefined}>
        <DateField value={values.birthDate ?? ""} onChange={(v) => set("birthDate", v)} maximumDate={maxBirth} invalid={Boolean(err(errors, "birthDate"))} />
      </Field>
      <Field label="Nacionalidad" required error={err(errors, "nationality")}>
        <Input value={values.nationality ?? ""} onChangeText={(v) => set("nationality", v)} maxLength={60} />
      </Field>
      <Field label="Estado civil" required error={err(errors, "maritalStatus")}>
        <Select title="Estado civil" value={values.maritalStatus ?? ""} options={catalog.maritalStatuses} onChange={(v) => set("maritalStatus", v)} invalid={Boolean(err(errors, "maritalStatus"))} />
      </Field>
      <Field label="Provincia de residencia" required error={err(errors, "province")}>
        <Select title="Provincia" value={values.province ?? ""} options={catalog.provinces} onChange={(v) => set("province", v)} invalid={Boolean(err(errors, "province"))} />
      </Field>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Field label="Cantón" required error={err(errors, "canton")}>
            <Input value={values.canton ?? ""} onChangeText={(v) => set("canton", v)} placeholder="Ej. Manta" maxLength={80} invalid={Boolean(err(errors, "canton"))} />
          </Field>
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Parroquia" hint="Opcional." error={err(errors, "parish")}>
            <Input value={values.parish ?? ""} onChangeText={(v) => set("parish", v)} placeholder="Ej. Tarqui" maxLength={80} />
          </Field>
        </View>
      </View>

      <YesNo label="¿Posee discapacidad?" value={values.hasDisability} onChange={(v) => set("hasDisability", v)} />
      {values.hasDisability === "true" ? (
        <View style={{ gap: 8 }}>
          <T variant="small">Marca cada tipo que conste en tu carné y escribe su porcentaje.</T>
          {catalog.disabilityTypes.map((type) => {
            const selected = values[`dsel_${type}`] === "1";
            return (
              <View key={type} style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
                <View style={{ flex: 1 }}>
                  <Choice selected={selected} onPress={() => set(`dsel_${type}`, selected ? "" : "1")} title={type} />
                </View>
                {selected ? (
                  <View style={{ width: 96 }}>
                    <Input
                      value={values[`disability_${type}`] ?? ""}
                      onChangeText={(v) => set(`disability_${type}`, v.replace(/\D/g, ""))}
                      keyboardType="number-pad"
                      maxLength={3}
                      placeholder="%"
                      accessibilityLabel={`Grado de discapacidad ${type}`}
                    />
                  </View>
                ) : null}
              </View>
            );
          })}
          {err(errors, "disabilities") ? (
            <T variant="small" color={colors.danger}>
              {err(errors, "disabilities")}
            </T>
          ) : null}
        </View>
      ) : null}

      <YesNo
        label="¿Posee NEE no asociadas a la discapacidad?"
        hint="Necesidades Educativas Especiales legalmente reconocidas."
        value={values.hasNee}
        onChange={(v) => set("hasNee", v)}
        error={err(errors, "hasNee")}
      />
      {values.hasNee === "true" ? (
        <Field label="¿Cuál o cuáles?" required error={err(errors, "neeDetail")}>
          <Input value={values.neeDetail ?? ""} onChangeText={(v) => set("neeDetail", v)} maxLength={200} invalid={Boolean(err(errors, "neeDetail"))} />
        </Field>
      ) : null}
    </View>
  );
}

const scanLabels: { key: keyof CedulaData; label: string }[] = [
  { key: "birthDate", label: "Fecha de nacimiento" },
  { key: "nationality", label: "Nacionalidad" },
  { key: "maritalStatus", label: "Estado civil" },
];

/**
 * Lee la cédula con el OCR del teléfono (la foto no se envía a ningún servidor) y
 * completa los datos informativos que aparecen en ella. El estudiante los revisa antes de guardar.
 */
export function CedulaScanner({ expectedCedula, onData }: { expectedCedula?: string | null; onData: (data: CedulaData) => void }) {
  const [found, setFound] = useState<CedulaData>({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (!ocrSupported) return null;

  const scan = async (source: "camera" | "library") => {
    setProblem(null);
    if (source === "camera") {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setProblem("Activa el permiso de cámara en los ajustes del teléfono para escanear tu cédula.");
        return;
      }
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1 };
    const result = source === "camera" ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled) return;

    setBusy(true);
    try {
      const data = parseCedula(await extractTextFromImage(result.assets[0].uri));
      if (data.cedula && expectedCedula && data.cedula !== expectedCedula) {
        setProblem(`La cédula de la foto (${data.cedula}) no es la de tu ficha. Escanea tu propia cédula.`);
        return;
      }
      const useful = Object.fromEntries(scanLabels.filter(({ key }) => data[key]).map(({ key }) => [key, data[key]])) as CedulaData;
      if (Object.keys(useful).length === 0) {
        setProblem("No pudimos leer los datos. Toma la foto de cerca, con buena luz, sin reflejos y con la cédula completa en el cuadro.");
        return;
      }
      setFound((prev) => ({ ...prev, ...useful }));
      onData(useful);
    } catch {
      setProblem("No se pudo leer la imagen. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  const filled = scanLabels.filter(({ key }) => found[key]);
  const missing = scanLabels.filter(({ key }) => !found[key]);

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
        <IdCard color={colors.uleam} size={22} />
        <View style={{ flex: 1 }}>
          <T variant="label">Llénalo con tu cédula</T>
          <T variant="small">Fotografía tu cédula y completamos fecha de nacimiento, nacionalidad y estado civil. La foto no sale de tu teléfono.</T>
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button
          title={filled.length ? "Escanear el otro lado" : "Escanear cédula"}
          icon={IdCard}
          variant="secondary"
          loading={busy}
          onPress={() => void scan("camera")}
          style={{ flex: 1 }}
        />
        <Button title="" accessibilityLabel="Elegir una foto de la galería" icon={ImageUp} variant="secondary" disabled={busy} onPress={() => void scan("library")} />
      </View>
      {problem ? <Banner tone="warning">{problem}</Banner> : null}
      {filled.length ? (
        <Banner tone="success" title="Datos tomados de tu cédula">
          {`${filled.map(({ label }) => label).join(", ")}. Revísalos abajo.${
            missing.length ? ` Para ${missing.map(({ label }) => label.toLowerCase()).join(" y ")}, escanea el otro lado o complétalo a mano.` : ""
          }`}
        </Banner>
      ) : null}
    </View>
  );
}

export function FormError({ message }: { message?: string }) {
  return message ? <Banner tone="danger">{message}</Banner> : null;
}
