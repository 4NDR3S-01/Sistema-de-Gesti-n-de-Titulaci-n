import type { Metadata } from "next";
import { FlashToast } from "@/components/toast";
import Link from "next/link";
import { Search, UserPlus, Users } from "lucide-react";
import { setUserActiveAction } from "@/app/(app)/admin/usuarios/actions";
import { ConfirmButton } from "@/components/form-controls";
import {
  Badge,
  EmptyState,
  PageHeader,
  Pagination,
  pageParam,
  searchParam,
} from "@/components/ui";
import { getDbRoleLabel } from "@/lib/auth-roles";
import { requireUser } from "@/lib/current-user";
import { listUsers, PAGE_SIZE } from "@/lib/data/users";

const flashMessages: Record<string, string> = {
  creado: "Usuario creado correctamente.",
  actualizado: "Usuario actualizado correctamente.",
  activado: "La cuenta fue activada.",
  desactivado: "La cuenta fue desactivada. Ya no podrá iniciar sesión.",
  eliminado: "La cuenta fue eliminada.",
};

const errorMessages: Record<string, string> = {
  propio: "No puedes desactivar tu propia cuenta.",
  "propio-eliminar": "No puedes eliminar tu propia cuenta.",
  "ultimo-admin": "No puedes desactivar al único administrador activo.",
  "no-existe": "El usuario ya no existe.",
};

const roleFilters = [
  { value: "ADMIN", label: "Administración" },
  { value: "SECRETARY", label: "Secretaría" },
  { value: "COORDINATOR", label: "Coordinación (sin acceso)" },
  { value: "ADVISOR", label: "Docente asesor (sin acceso)" },
];

export const metadata: Metadata = { title: "Personal" };

export default async function UsersPage(props: PageProps<"/admin/usuarios">) {
  const admin = await requireUser(["ADMIN"]);
  const params = await props.searchParams;
  const search = searchParam(params.q);
  const role = searchParam(params.rol);
  const status = searchParam(params.estado);
  const page = pageParam(params.pagina);
  const ok = searchParam(params.ok);
  const error = searchParam(params.error);

  const { rows, total } = await listUsers({ search, role, status, page });
  const hasFilters = Boolean(search || role || status);

  return (
    <>
      <PageHeader
        eyebrow="Administración"
        title="Personal"
        description="Cuentas de acceso del personal. Los estudiantes se gestionan en «Estudiantes»."
        actions={
          <Link className="btn btn-primary" href="/admin/usuarios/nuevo">
            <UserPlus aria-hidden="true" /> Nuevo usuario
          </Link>
        }
      />

      <FlashToast message={ok ? flashMessages[ok] : undefined} />
      <FlashToast message={error ? errorMessages[error] : undefined} tone="error" />

      <section className="panel-card" style={{ marginTop: ok || error ? 20 : 0 }}>
        <form className="toolbar" role="search">
          <label className="toolbar-search">
            <span className="sr-only">Buscar usuario</span>
            <Search aria-hidden="true" />
            <input type="search" name="q" defaultValue={search} placeholder="Buscar por nombre o correo" />
          </label>
          <label>
            <span className="sr-only">Rol</span>
            <select name="rol" defaultValue={role ?? ""}>
              <option value="">Todos los roles</option>
              {roleFilters.map((item) => (
                <option value={item.value} key={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Estado</span>
            <select name="estado" defaultValue={status ?? ""}>
              <option value="">Todos los estados</option>
              <option value="active">Activos</option>
              <option value="inactive">Inactivos</option>
            </select>
          </label>
          <button className="btn btn-secondary" type="submit">
            Filtrar
          </button>
          {hasFilters && (
            <Link className="btn btn-ghost" href="/admin/usuarios">
              Limpiar
            </Link>
          )}
        </form>

        {rows.length === 0 ? (
          <EmptyState icon={Users} title="Sin resultados">
            Ningún usuario coincide con los filtros aplicados.
          </EmptyState>
        ) : (
          <>
            <p className="table-count">
              {total} {total === 1 ? "usuario" : "usuarios"}
            </p>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Usuario</th>
                    <th scope="col">Rol</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Creado</th>
                    <th scope="col">
                      <span className="sr-only">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((user) => (
                    <tr key={user.id}>
                      <td data-label="Usuario">
                        <strong>
                          {user.lastname} {user.name}
                          {user.id === admin.id && <span className="text-muted"> (tú)</span>}
                        </strong>
                        <small>{user.email}</small>
                      </td>
                      <td data-label="Rol">
                        <Badge tone={user.role === "ADMIN" ? "info" : "neutral"}>
                          {getDbRoleLabel(user.role)}
                        </Badge>
                      </td>
                      <td data-label="Estado">
                        <Badge tone={user.is_active ? "success" : "danger"}>
                          {user.is_active ? "Activo" : "Inactivo"}
                        </Badge>
                      </td>
                      <td data-label="Creado" className="tabular">
                        {new Intl.DateTimeFormat("es-EC", { dateStyle: "medium" }).format(user.created_at)}
                      </td>
                      <td className="cell-actions">
                        <Link
                          className="btn btn-secondary btn-sm"
                          href={
                            user.student_id
                              ? `/estudiantes/${user.student_id}/editar`
                              : `/admin/usuarios/${user.id}/editar`
                          }
                        >
                          Editar
                        </Link>
                        {user.id !== admin.id && (
                          <form action={setUserActiveAction.bind(null, user.id, !user.is_active)}>
                            <ConfirmButton
                              className={`btn btn-sm ${user.is_active ? "btn-danger-ghost" : "btn-ghost"}`}
                              message={
                                user.is_active
                                  ? `¿Desactivar la cuenta de ${user.name} ${user.lastname}? No podrá iniciar sesión. Si es estudiante y tiene un registro PAT en curso, su compañero/a podrá salir del trabajo o quitarlo.`
                                  : `¿Activar la cuenta de ${user.name} ${user.lastname}?`
                              }
                            >
                              {user.is_active ? "Desactivar" : "Activar"}
                            </ConfirmButton>
                          </form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              total={total}
              pageSize={PAGE_SIZE}
              basePath="/admin/usuarios"
              params={{ q: search, rol: role, estado: status }}
            />
          </>
        )}
      </section>
    </>
  );
}
