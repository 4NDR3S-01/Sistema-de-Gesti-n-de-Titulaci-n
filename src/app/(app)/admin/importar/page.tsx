import type { Metadata } from "next";
import { ImportWizard } from "@/components/import-wizard";
import { PageHeader, searchParam } from "@/components/ui";
import { requireUser } from "@/lib/current-user";

export const metadata: Metadata = { title: "Importar desde Excel" };

export default async function ImportPage(props: PageProps<"/admin/importar">) {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  await requireUser(["ADMIN"]);
  const params = await props.searchParams;
  const kind = searchParam(params.tipo);
  return (
    <>
      <PageHeader
        eyebrow="Administración"
        title="Importar desde Excel"
        description="Carga docentes, sus horarios de clases y estudiantes desde la plantilla. Revisas cada fila antes de guardar."
      />
      <ImportWizard initialTab={kind === "docentes" || kind === "horarios" ? kind : "estudiantes"} />
    </>
  );
}
