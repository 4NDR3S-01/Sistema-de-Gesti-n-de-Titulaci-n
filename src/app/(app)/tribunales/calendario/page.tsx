import type { Metadata } from "next";
import { FlashToast } from "@/components/toast";
import { DefenseCalendar } from "@/components/tribunals/defense-calendar";
import { TribunalTabs } from "@/components/tribunals/tribunal-tabs";
import { PageHeader, searchParam } from "@/components/ui";
import { staffRoles } from "@/lib/auth-roles";
import { requireUser } from "@/lib/current-user";
import { getTribunalBoard } from "@/lib/services/tribunals";

export const metadata: Metadata = { title: "Tribunales: calendario" };

const flashMessages: Record<string, string> = {
  anulado: "Convocatoria anulada. Se avisó a los estudiantes y el tema vuelve a «Por asignar».",
  descartado: "Borrador descartado. El horario quedó libre.",
};

export default async function TribunalCalendarPage(props: PageProps<"/tribunales/calendario">) {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  await requireUser(staffRoles);
  const ok = searchParam((await props.searchParams).ok);
  const board = await getTribunalBoard();
  return (
    <>
      <PageHeader
        eyebrow="Secretaría"
        title="Tribunales de defensa"
        description="Las defensas programadas en la semana o el mes. Toca una para ver su tribunal, reprogramarla o anularla."
      />
      <FlashToast message={ok ? flashMessages[ok] : undefined} />
      <TribunalTabs pending={board.candidates.length} />
      <DefenseCalendar board={board} />
    </>
  );
}
