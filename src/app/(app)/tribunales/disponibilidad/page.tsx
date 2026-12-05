import type { Metadata } from "next";
import { TeacherAvailability } from "@/components/tribunals/teacher-availability";
import { TribunalTabs } from "@/components/tribunals/tribunal-tabs";
import { PageHeader, searchParam } from "@/components/ui";
import { staffRoles } from "@/lib/auth-roles";
import { requireUser } from "@/lib/current-user";
import { countResultsToRecord } from "@/lib/services/defense-results";
import { getTribunalBoard } from "@/lib/services/tribunals";

export const metadata: Metadata = { title: "Tribunales: disponibilidad docente" };

export default async function TeacherAvailabilityPage(props: PageProps<"/tribunales/disponibilidad">) {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  await requireUser(staffRoles);
  const initial = searchParam((await props.searchParams).docente);
  const [board, results] = await Promise.all([getTribunalBoard(), countResultsToRecord()]);
  return (
    <>
      <PageHeader
        eyebrow="Secretaría"
        title="Tribunales de defensa"
        description="Busca un docente para ver sus clases, sus defensas y sus horas libres. Toca una hora libre para proponerlo en el tribunal de un tema."
      />
      <TribunalTabs pending={board.candidates.length} results={results} />
      <TeacherAvailability board={board} initial={initial} />
    </>
  );
}
