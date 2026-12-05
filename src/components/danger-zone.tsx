import type { ReactNode } from "react";
import { Power, Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/form-controls";

/** Recuadro «Cuenta»: activar/desactivar y eliminar, con confirmación. Solo para administración. */
export function DangerZone({
  name,
  active,
  toggleAction,
  deleteAction,
  deleteNote,
  children,
}: {
  name: string;
  active: boolean;
  toggleAction: () => Promise<void>;
  deleteAction: () => Promise<void>;
  deleteNote: string;
  children?: ReactNode;
}) {
  return (
    <section className="panel-card" aria-labelledby="account-title">
      <header className="panel-card-head">
        <h2 id="account-title">Cuenta</h2>
      </header>
      <div className="panel-card-body danger-zone">
        {children}
        <div className="danger-row">
          <div>
            <strong>{active ? "Desactivar la cuenta" : "Activar la cuenta"}</strong>
            <p className="text-muted">
              {active ? "No podrá iniciar sesión; sus datos y su historial se conservan." : "Podrá volver a iniciar sesión."}
            </p>
          </div>
          <form action={toggleAction}>
            <ConfirmButton
              className="btn btn-secondary btn-sm"
              title={active ? "¿Desactivar la cuenta?" : "¿Activar la cuenta?"}
              message={active ? `${name} no podrá iniciar sesión hasta que la actives.` : `${name} podrá volver a iniciar sesión.`}
              confirmLabel={active ? "Desactivar" : "Activar"}
            >
              <Power aria-hidden="true" /> {active ? "Desactivar" : "Activar"}
            </ConfirmButton>
          </form>
        </div>
        <div className="danger-row">
          <div>
            <strong>Eliminar</strong>
            <p className="text-muted">{deleteNote}</p>
          </div>
          <form action={deleteAction}>
            <ConfirmButton
              className="btn btn-ghost btn-sm btn-danger-text"
              title="¿Eliminar definitivamente?"
              message={`Se elimina ${name}. No se puede deshacer. Escribe ELIMINAR para confirmar.`}
              confirmLabel="Eliminar"
              requireText="ELIMINAR"
            >
              <Trash2 aria-hidden="true" /> Eliminar
            </ConfirmButton>
          </form>
        </div>
      </div>
    </section>
  );
}
