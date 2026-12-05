import type { Metadata } from "next";
import { FlashToast } from "@/components/toast";
import { PendingBoard } from "@/components/tribunals/pending-board";
import { TribunalTabs } from "@/components/tribunals/tribunal-tabs";
import { PageHeader, searchParam } from "@/components/ui";
import { staffRoles } from "@/lib/auth-roles";
import { requireUser } from "@/lib/current-user";
import { countResultsToRecord } from "@/lib/services/defense-results";
import { getTribunalBoard } from "@/lib/services/tribunals";

export const metadata: Metadata = { title: "Tribunales: por asignar" };

const flashMessages: Record<string, string> = {
  asignado: "Convocatoria publicada. Se avisó a los estudiantes.",
  anulado: "Convocatoria anulada. Se avisó a los estudiantes y el tema vuelve a «Por asignar».",
  descartado: "Borrador descartado. El horario quedó libre.",
};

const errorMessages: Record<string, string> = {
  "ya-paso": "Esa defensa ya pasó y queda en el historial. Si no se realizó, usa «Reprogramar».",
  "ya-no-existe": "Esa convocatoria ya no existe: otra persona la anuló o la descartó.",
};

export default async function PendingTribunalsPage(props: PageProps<"/tribunales">) {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  await requireUser(staffRoles);
  const params = await props.searchParams;
  const ok = searchParam(params.ok);
  const error = searchParam(params.error);
  const open = Number(searchParam(params.registro)) || undefined;
  const [board, results] = await Promise.all([getTribunalBoard(), countResultsToRecord()]);

  return (
    <>
      <PageHeader
        eyebrow="Secretaría"
        title="Tribunales de defensa"
        description="Arma el tribunal de cada tema aprobado. El sistema te muestra las horas en que los cuatro docentes y el lugar están libres."
      />
      <FlashToast message={ok ? flashMessages[ok] : undefined} />
      <FlashToast message={error ? errorMessages[error] : undefined} tone="error" />
      <TribunalTabs pending={board.candidates.length} results={results} />
      <PendingBoard board={board} open={open} />
    </>
  );
}
