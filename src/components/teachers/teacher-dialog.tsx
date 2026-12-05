"use client";

import { useState } from "react";
import { PencilLine, Plus, Save } from "lucide-react";
import { createTeacherAction, updateTeacherAction } from "@/app/(app)/docentes/actions";
import { Field, FormMessage, SubmitButton } from "@/components/form-controls";
import { Modal } from "@/components/modal";
import { useModalAction } from "@/components/use-modal-action";

type TeacherData = { id: number; name: string; title: string | null; email: string | null };

/** Botón que abre la ventana para agregar un docente o editar sus datos. */
export function TeacherDialogButton({ teacher, className }: { teacher?: TeacherData; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className ?? "btn btn-primary btn-sm"} onClick={() => setOpen(true)}>
        {teacher ? <PencilLine aria-hidden="true" /> : <Plus aria-hidden="true" />} {teacher ? "Editar datos" : "Agregar docente"}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} eyebrow="Docentes" title={teacher ? "Editar docente" : "Agregar docente"}>
        <TeacherForm teacher={teacher} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

function TeacherForm({ teacher, onDone }: { teacher?: TeacherData; onDone: () => void }) {
  const action = teacher ? updateTeacherAction.bind(null, teacher.id) : createTeacherAction;
  const [state, formAction] = useModalAction(action, onDone);
  const errors = state.errors ?? {};
  const value = (key: "name" | "title" | "email") => state.values?.[key] ?? teacher?.[key] ?? "";
  return (
    <form className="modal-form" action={formAction} key={state.submittedAt} noValidate>
      <FormMessage state={state} />
      <Field label="Nombre con su grado" name="name" error={errors.name} hint="Así aparece en el tribunal y en el formato PAT." required>
        <input
          id="name"
          name="name"
          defaultValue={value("name")}
          required
          minLength={5}
          maxLength={150}
          placeholder="Ej. Ing. Ana Pérez Loor"
          autoFocus
        />
      </Field>
      <Field label="Título académico" name="title" error={errors.title} required>
        <input
          id="title"
          name="title"
          defaultValue={value("title")}
          required
          minLength={5}
          maxLength={200}
          placeholder="Ej. Magíster en Ingeniería de Software"
        />
      </Field>
      <Field label="Correo (opcional)" name="email" error={errors.email} hint="Recibe sus convocatorias con el archivo de calendario.">
        <input
          id="email"
          name="email"
          type="email"
          defaultValue={value("email")}
          maxLength={150}
          placeholder="ana.perez@uleam.edu.ec"
          autoComplete="off"
        />
      </Field>
      {teacher ? <p className="modal-note">Si corriges el nombre, también se corrige en sus tribunales.</p> : null}
      <div className="modal-actions">
        <SubmitButton pendingLabel="Guardando…">
          {teacher ? <Save aria-hidden="true" /> : <Plus aria-hidden="true" />} {teacher ? "Guardar cambios" : "Agregar docente"}
        </SubmitButton>
      </div>
    </form>
  );
}
