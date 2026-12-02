import { useEffect } from "react";
import { router } from "expo-router";
import { Save } from "lucide-react-native";
import { FormScreen } from "@/components/form-screen";
import { FormError, PersonalFields } from "@/components/pat-forms";
import { ProfileProgress } from "@/components/profile-gate";
import { Button, Card, Field, Input, KeyValue, Loading, Select, T } from "@/components/ui";
import { useCatalog } from "@/hooks/use-catalog";
import { useForm } from "@/hooks/use-form";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { personalPayload, personalValues } from "@/lib/pat-payload";
import { showToast } from "@/components/toast";

const levelBySemester: Record<number, string> = { 7: "Séptimo", 8: "Octavo", 9: "Noveno", 10: "Décimo" };

/** «Mis datos»: contacto y datos del formato PAT. Lo de identificación y lo académico lo registra secretaría. */
export default function EditProfile() {
  const { me, refresh } = useAuth();
  const catalog = useCatalog();
  const form = useForm();
  const student = me?.student;
  const { setValues } = form;

  useEffect(() => {
    if (!student) return;
    setValues({
      nationality: "Ecuatoriana",
      province: "Manabí",
      ...personalValues(student.personal_data),
      sex: student.sex ?? "",
      personalEmail: student.personal_email ?? "",
      address: student.address ?? "",
      landline: student.landline ?? "",
      phone: student.phone ?? "",
      curriculumChanges: student.curriculum_changes?.toString() ?? "",
    });
    // Solo al abrir la pantalla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student?.id]);

  if (!student || !catalog || !form.values.nationality) return <Loading />;
  const e = (name: string) => form.errors[name]?.[0];
  const semester = student.semester ?? 0;
  const level = semester > 10 ? "Egresado/a" : levelBySemester[semester];

  return (
    <FormScreen
      footer={
        <Button
          title="Guardar mis datos"
          icon={Save}
          size="lg"
          loading={form.submitting}
          onPress={async () => {
            const saved = await form.submit(async (values) => {
              const { sex, personalEmail, address, landline, phone, curriculumChanges } = values;
              await api.put("/api/v1/me/profile", { sex, personalEmail, address, landline, phone, curriculumChanges });
              await api.put("/api/v1/pat/personal", personalPayload(values, catalog.disabilityTypes));
            });
            if (saved) {
              await refresh();
              showToast("Tus datos se guardaron.");
              router.back();
            }
          }}
        />
      }
    >
      <T variant="small">Se llenan una sola vez y aparecen en tu formato PAT-04-F-002.</T>
      <FormError message={form.message} />
      {me?.profile ? (
        <Card style={{ gap: 12 }}>
          <T variant="heading">{me.profile.complete ? "Tus datos están completos" : "Avance de tus datos"}</T>
          <ProfileProgress profile={me.profile} />
        </Card>
      ) : null}

      <Card style={{ gap: 12 }}>
        <T variant="heading">Identificación y datos académicos</T>
        <T variant="small">Los registra secretaría académica. Si hay un error, comunícate con ellos.</T>
        <KeyValue
          items={[
            { label: "Apellidos y nombres", value: `${student.lastname} ${student.name}`, wide: true },
            { label: "Cédula", value: student.cedula ?? "Sin registrar" },
            { label: "Correo institucional", value: student.email, wide: true },
            { label: "Carrera", value: student.career, wide: true },
            { label: "Nivel", value: level ?? "Sin registrar" },
            { label: "Paralelo", value: student.parallel ?? "Sin registrar" },
            { label: "Periodo académico", value: student.academic_period ?? "Sin registrar" },
          ]}
        />
      </Card>

      <Card style={{ gap: 16 }}>
        <T variant="heading">Contacto</T>
        <Field label="Sexo" required error={e("sex")}>
          <Select title="Sexo" value={form.values.sex} options={[{ value: "MASCULINO", label: "Masculino" }, { value: "FEMENINO", label: "Femenino" }]} onChange={(v) => form.set("sex", v)} invalid={Boolean(e("sex"))} />
        </Field>
        <Field label="Correo personal" required error={e("personalEmail")}>
          <Input value={form.values.personalEmail} onChangeText={(v) => form.set("personalEmail", v)} keyboardType="email-address" autoCapitalize="none" invalid={Boolean(e("personalEmail"))} />
        </Field>
        <Field label="Domicilio" required error={e("address")}>
          <Input value={form.values.address} onChangeText={(v) => form.set("address", v)} autoComplete="street-address" invalid={Boolean(e("address"))} />
        </Field>
        {/* Un campo por fila: en el celular dos teléfonos lado a lado desalinean las etiquetas. */}
        <Field label="Celular" required error={e("phone")} hint="10 dígitos, empieza con 09.">
          <Input
            value={form.values.phone}
            onChangeText={(v) => form.set("phone", v.replace(/\D/g, ""))}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            maxLength={10}
            placeholder="09XXXXXXXX"
            invalid={Boolean(e("phone"))}
          />
        </Field>
        <Field label="Teléfono convencional (opcional)" error={e("landline")} hint="Entre 7 y 10 dígitos, con el código de provincia. Ej.: 052620000.">
          <Input
            value={form.values.landline}
            onChangeText={(v) => form.set("landline", v.replace(/\D/g, ""))}
            keyboardType="phone-pad"
            maxLength={10}
            placeholder="05XXXXXXX"
            invalid={Boolean(e("landline"))}
          />
        </Field>
        <Field label="Número de cambio de malla" hint="Opcional." error={e("curriculumChanges")}>
          <Input value={form.values.curriculumChanges} onChangeText={(v) => form.set("curriculumChanges", v.replace(/\D/g, ""))} keyboardType="number-pad" maxLength={2} />
        </Field>
      </Card>

      <Card style={{ gap: 16 }}>
        <T variant="heading">Datos para el formato PAT</T>
        <PersonalFields catalog={catalog} values={form.values} set={form.set} errors={form.errors} />
      </Card>
    </FormScreen>
  );
}
