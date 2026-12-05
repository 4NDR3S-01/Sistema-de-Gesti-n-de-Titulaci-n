import type { Metadata } from "next";
import { FlashToast } from "@/components/toast";
import { DefenseCalendar } from "@/components/tribunals/defense-calendar";
import { TribunalTabs } from "@/components/tribunals/tribunal-tabs";
import { PageHeader, searchParam } from "@/components/ui";
import { staffRoles } from "@/lib/auth-roles";
import { requireUser } from "@/lib/current-user";
import { listCareers } from "@/lib/data/catalogs";
import { countResultsToRecord } from "@/lib/services/defense-results";
import { getTribunalBoard } from "@/lib/services/tribunals";

export const metadata: Metadata = { title: "Tribunales: calendario" };

const flashMessages: Record<string, string> = {
  anulado: "Convocatoria anulada. Se avisó a los estudiantes y el tema vuelve a «Por asignar».",
  descartado: "Borrador descartado. El horario quedó libre.",
};

const errorMessages: Record<string, string> = {
  "ya-paso": "Esa defensa ya pasó y queda en el historial. Si no se realizó, usa «Reprogramar».",
  "ya-no-existe": "Esa convocatoria ya no existe: otra persona la anuló o la descartó.",
};

export default async function TribunalCalendarPage(props: PageProps<"/tribunales/calendario">) {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  await requireUser(staffRoles);
  const params = await props.searchParams;
  const ok = searchParam(params.ok);
  const error = searchParam(params.error);
  const [board, careers, results] = await Promise.all([getTribunalBoard(), listCareers({ onlyActive: true }), countResultsToRecord()]);
  return (
    <>
      <PageHeader
        eyebrow="Secretaría"
        title="Tribunales de defensa"
        description="Las defensas programadas en la semana o el mes. Toca una para ver su tribunal, reprogramarla o anularla."
      />
      <FlashToast message={ok ? flashMessages[ok] : undefined} />
      <FlashToast message={error ? errorMessages[error] : undefined} tone="error" />
      <TribunalTabs pending={board.candidates.length} results={results} />
      <DefenseCalendar board={board} careers={careers.map((career) => career.name)} reschedule={Number(searchParam(params.reprogramar)) || undefined} />
    </>
  );
}
