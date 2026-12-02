import { router } from "expo-router";
import { Save } from "lucide-react-native";
import { FormScreen } from "@/components/form-screen";
import { FormError, ProposalFields } from "@/components/pat-forms";
import { ProfileGate } from "@/components/profile-gate";
import { Button, Card, Loading, T } from "@/components/ui";
import { useCatalog } from "@/hooks/use-catalog";
import { useForm } from "@/hooks/use-form";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { proposalPayload } from "@/lib/pat-payload";
import { showToast } from "@/components/toast";

export default function CreatePat() {
  const catalog = useCatalog();
  const { me, refresh } = useAuth();
  const form = useForm({ participationType: "INDIVIDUAL" });

  if (!catalog || !me) return <Loading />;
  // Sin «Mis datos» completos no se puede registrar el PAT.
  if (me.profile && !me.profile.complete) return <ProfileGate profile={me.profile} />;

  return (
    <FormScreen
      footer={
        <Button
          title="Guardar borrador"
          icon={Save}
          size="lg"
          loading={form.submitting}
          onPress={async () => {
            if (await form.submit((values) => api.post("/api/v1/pat", proposalPayload(values)))) {
              await refresh();
              showToast("Borrador guardado. Sigue con los pasos de tu registro.");
              router.replace("/(student)/registro");
            }
          }}
        />
      }
    >
      <T variant="small">Se guarda como borrador: aún no llega a secretaría. Tus datos informativos se toman de Mis datos. Después agregarás integrantes (si aplica) y firmarás.</T>
      <FormError message={form.message} />
      <Card style={{ gap: 14 }}>
        <T variant="heading">Propuesta</T>
        <ProposalFields catalog={catalog} values={form.values} set={form.set} errors={form.errors} />
      </Card>
    </FormScreen>
  );
}
