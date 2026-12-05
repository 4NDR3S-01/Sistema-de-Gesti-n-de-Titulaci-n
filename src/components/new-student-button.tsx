"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { createStudentAction } from "@/app/(app)/estudiantes/actions";
import { Modal } from "@/components/modal";
import { StudentForm } from "@/components/student-form";

type CareerOption = Parameters<typeof StudentForm>[0]["careers"][number];

/** «Nuevo estudiante» en una ventana, sin salir de la lista. */
export function NewStudentButton({ careers }: { careers: CareerOption[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-primary" onClick={() => setOpen(true)} disabled={careers.length === 0}>
        <UserPlus aria-hidden="true" /> Nuevo estudiante
      </button>
      <Modal open={open} onClose={() => setOpen(false)} eyebrow="Gestión académica" title="Nuevo estudiante" wide>
        <p className="modal-note">
          Registra al estudiante y crea su cuenta de acceso. Para cargar muchos a la vez, usa «Importar desde Excel».
        </p>
        <StudentForm action={createStudentAction} careers={careers} mode="create" onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}
