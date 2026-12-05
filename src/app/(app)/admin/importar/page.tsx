import type { Metadata } from "next";
import Link from "next/link";
import { UserRound, UsersRound } from "lucide-react";
import { ImportWizard } from "@/components/import-wizard";
import { PageHeader, searchParam } from "@/components/ui";
import { requireUser } from "@/lib/current-user";

export const metadata: Metadata = { title: "Importar desde Excel" };

const SECTIONS = {
  docentes: "Carga docentes y sus horarios de clases desde su plantilla. Revisas cada fila antes de guardar.",
  estudiantes: "Carga estudiantes desde su plantilla y crea sus cuentas. Revisas cada fila antes de guardar.",
} as const;

export default async function ImportPage(props: PageProps<"/admin/importar">) {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  await requireUser(["ADMIN"]);
  const params = await props.searchParams;
  const group = searchParam(params.tipo) === "docentes" ? "docentes" : "estudiantes";
  return (
    <>
      <PageHeader eyebrow="Administración" title="Importar desde Excel" description={SECTIONS[group]} />
      <nav className="page-tabs" aria-label="Qué importar">
        <Link href="/admin/importar?tipo=estudiantes" aria-current={group === "estudiantes" ? "page" : undefined}>
          <UsersRound aria-hidden="true" /> Estudiantes
        </Link>
        <Link href="/admin/importar?tipo=docentes" aria-current={group === "docentes" ? "page" : undefined}>
          <UserRound aria-hidden="true" /> Docentes y horarios
        </Link>
      </nav>
      {/* Cada pestaña empieza limpia: su propia plantilla, archivo y revisión. */}
      <ImportWizard key={group} group={group} />
    </>
  );
}
