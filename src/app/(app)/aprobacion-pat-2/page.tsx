import type { Metadata } from "next";
import { FlashToast } from "@/components/toast";
import Link from "next/link";
import { ClipboardCheck, Search } from "lucide-react";
import {
  Badge,
  EmptyState,
  PageHeader,
  Pagination,
  pageParam,
  searchParam,
} from "@/components/ui";
import { listCareers } from "@/lib/data/catalogs";
import { countRegistrationsByStatus, listRegistrations } from "@/lib/data/pat";
import { LONG_WAIT_DAYS, waitingDays } from "@/lib/review-rules";
import { PAGE_SIZE } from "@/lib/data/users";
import { patStatusLabel, patStatusTone, shortDateTime } from "@/lib/labels";
import { requireUser } from "@/lib/current-user";
import { staffRoles } from "@/lib/auth-roles";

export const metadata: Metadata = { title: "Aprobación de PAT 2" };

const flashMessages: Record<string, string> = {
  aprobado: "Tema aprobado. Ya está en «Por asignar» de Tribunales.",
  devuelto: "Registro devuelto. El estudiante verá tus observaciones en su panel.",
  eliminado: "Registro eliminado. Los estudiantes ya pueden registrar un tema nuevo.",
};

const errorMessages: Record<string, string> = {
  "no-eliminado": "No se pudo eliminar el registro: ya no existe o no tienes permiso.",
};

const tabs = [
  { value: "PENDING", label: "Por revisar" },
  { value: "RETURNED", label: "Devueltos" },
  { value: "APPROVED", label: "Aprobados" },
  { value: "", label: "Todos" },
] as const;

export default async function PatApprovalPage(props: PageProps<"/aprobacion-pat-2">) {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  await requireUser(staffRoles);
  const params = await props.searchParams;
  const rawStatus = searchParam(params.estado);
  const status = rawStatus === "todos" ? "" : (rawStatus ?? "PENDING");
  const search = searchParam(params.q);
  const careerId = Number(searchParam(params.carrera)) || undefined;
  const page = pageParam(params.pagina);
  const ok = searchParam(params.ok);
  const error = searchParam(params.error);

  const [{ rows, total }, counts, careers] = await Promise.all([
    listRegistrations({ status: status || undefined, search, careerId, page }),
    countRegistrationsByStatus(),
    listCareers({ onlyActive: true }),
  ]);
  // eslint-disable-next-line react-hooks/purity -- componente de servidor: se calcula en cada petición
  const now = Date.now();
  const filters = `${search ? `&q=${encodeURIComponent(search)}` : ""}${careerId ? `&carrera=${careerId}` : ""}`;
  const allCount = counts.PENDING + counts.RETURNED + counts.APPROVED;

  return (
    <>
      <PageHeader
        eyebrow="Secretaría"
        title="Aprobación de temas PAT 2"
        description="Revisa cada registro y apruébalo o devuélvelo con observaciones para que el estudiante lo corrija."
      />

      <FlashToast message={ok ? flashMessages[ok] : undefined} />
      <FlashToast message={error ? errorMessages[error] : undefined} tone="error" />

      <section className="panel-card" style={{ marginTop: ok ? 20 : 0 }}>
        <nav className="tabs" aria-label="Estado del registro">
          {tabs.map((tab) => {
            const count = tab.value ? counts[tab.value] : allCount;
            const href = `/aprobacion-pat-2?estado=${tab.value || "todos"}${filters}`;
            return (
              <Link href={href} key={tab.label} aria-current={status === tab.value ? "page" : undefined}>
                {tab.label} <span className="tab-count tabular">{count}</span>
              </Link>
            );
          })}
        </nav>

        <form className="toolbar" role="search">
          <input type="hidden" name="estado" value={status || "todos"} />
          <label className="toolbar-search">
            <span className="sr-only">Buscar registro</span>
            <Search aria-hidden="true" />
            <input type="search" name="q" defaultValue={search} placeholder="Buscar por estudiante, cédula o título" />
          </label>
          <label>
            <span className="sr-only">Carrera</span>
            <select name="carrera" defaultValue={careerId ?? ""}>
              <option value="">Todas las carreras</option>
              {careers.map((career) => (
                <option value={career.id} key={career.id}>
                  {career.name}
                </option>
              ))}
            </select>
          </label>
          <button className="btn btn-secondary" type="submit">
            Buscar
          </button>
        </form>

        {rows.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title={search ? "Sin resultados" : status === "PENDING" ? "No hay registros por revisar" : "No hay registros"}
          >
            {search
              ? "Ningún registro coincide con la búsqueda."
              : status === "PENDING"
                ? "Cuando un estudiante envíe su tema aparecerá aquí."
                : "Todavía no hay registros en este estado."}
          </EmptyState>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Estudiantes</th>
                    <th scope="col">Tema</th>
                    <th scope="col">Enviado</th>
                    <th scope="col">Estado</th>
                    <th scope="col">
                      <span className="sr-only">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td data-label="Estudiantes">
                        <strong>{row.members_label}</strong>
                        <small>{row.career}</small>
                      </td>
                      <td data-label="Tema" className="cell-title">
                        <strong>{row.title}</strong>
                        <small>
                          {row.participation_type === "GRUPAL" ? "En pareja" : "Individual"}
                          {" · "}
                          {row.has_scan ? "Escaneado firmado" : "Firma digital"}
                        </small>
                      </td>
                      <td data-label="Enviado" className="tabular">
                        {row.submitted_at ? shortDateTime(row.submitted_at) : "—"}
                        {row.status === "PENDING" && <WaitingTime days={waitingDays(row.submitted_at, now)} />}
                      </td>
                      <td data-label="Estado">
                        <Badge tone={patStatusTone(row.status)}>{patStatusLabel(row.status)}</Badge>
                      </td>
                      <td className="cell-actions">
                        <Link
                          className={`btn btn-sm ${row.status === "PENDING" ? "btn-primary" : "btn-secondary"}`}
                          href={`/aprobacion-pat-2/${row.id}`}
                        >
                          {row.status === "PENDING" ? "Revisar" : "Ver"}
                        </Link>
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
              basePath="/aprobacion-pat-2"
              params={{ estado: status || "todos", q: search, carrera: careerId ? String(careerId) : undefined }}
            />
          </>
        )}
      </section>
    </>
  );
}

/** Cuánto lleva esperando: resaltado si pasa de unos días. */
function WaitingTime({ days }: { days: number | null }) {
  if (days === null) return null;
  const text = days === 0 ? "Llegó hoy" : days === 1 ? "Espera 1 día" : `Espera ${days} días`;
  return <small className={days >= LONG_WAIT_DAYS ? "waiting is-late" : "waiting"}>{text}</small>;
}
