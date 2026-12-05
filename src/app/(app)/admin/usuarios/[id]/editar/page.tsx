import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { deleteUserAction, setUserActiveAction, updateUserAction } from "@/app/(app)/admin/usuarios/actions";
import { DangerZone } from "@/components/danger-zone";
import { BackLink, PageHeader } from "@/components/ui";
import { UserForm } from "@/components/user-form";
import { getDbRoleLabel } from "@/lib/auth-roles";
import { getUserById } from "@/lib/data/users";
import { requireUser } from "@/lib/current-user";

export const metadata: Metadata = { title: "Editar usuario" };

export default async function EditUserPage(
  props: PageProps<"/admin/usuarios/[id]/editar">,
) {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  const admin = await requireUser(["ADMIN"]);
  const { id } = await props.params;
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId <= 0) notFound();

  const user = await getUserById(userId);
  if (!user) notFound();
  // Las cuentas de estudiante se editan junto con sus datos académicos.
  if (user.student_id) redirect(`/estudiantes/${user.student_id}/editar`);

  const isStaff = user.role === "ADMIN" || user.role === "SECRETARY";

  return (
    <>
      <BackLink href="/admin/usuarios">Volver a usuarios</BackLink>
      <PageHeader
        eyebrow="Administración"
        title={`${user.name} ${user.lastname}`}
        description="Actualiza los datos, el rol o la contraseña de la cuenta."
      />
      <UserForm
        action={updateUserAction.bind(null, user.id)}
        mode="edit"
        initial={user}
        currentRoleLabel={
          isStaff
            ? undefined
            : user.role === "STUDENT"
              ? "Estudiante (se mantiene; falta registrar sus datos académicos)"
              : `${getDbRoleLabel(user.role)} (sin acceso al sistema)`
        }
      />
      {user.id !== admin.id ? (
        <div style={{ marginTop: 20 }}>
          <DangerZone
            name={`${user.name} ${user.lastname}`}
            active={user.is_active}
            toggleAction={setUserActiveAction.bind(null, user.id, !user.is_active)}
            deleteAction={deleteUserAction.bind(null, user.id)}
            deleteNote="Lo que registró (revisiones, tribunales) se conserva en el historial."
          />
        </div>
      ) : null}
    </>
  );
}
