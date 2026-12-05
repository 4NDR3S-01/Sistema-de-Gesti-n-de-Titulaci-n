"use client";

import { useFormStatus } from "react-dom";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { CircleAlert, LoaderCircle, TriangleAlert } from "lucide-react";
import { toast } from "@/components/toast";
import type { FormState } from "@/lib/form-state";

export function Field({
  label,
  name,
  error,
  hint,
  className,
  required,
  children,
}: {
  label: string;
  name: string;
  error?: string[];
  hint?: string;
  className?: string;
  /** Muestra el asterisco de campo obligatorio. */
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`field${error?.length ? " has-error" : ""}${className ? ` ${className}` : ""}`}>
      <label htmlFor={name}>
        {label}
        {required && (
          <span className="field-required" aria-hidden="true">
            {" "}*
          </span>
        )}
      </label>
      {children}
      {error?.length ? (
        <span className="field-error" id={`${name}-error`}>
          {error[0]}
        </span>
      ) : (
        hint && <span className="field-hint">{hint}</span>
      )}
    </div>
  );
}

export function SubmitButton({
  children,
  pendingLabel = "Guardando…",
  className = "btn btn-primary",
  disabled,
}: {
  children: ReactNode;
  pendingLabel?: string;
  className?: string;
  /** Deshabilitado mientras el formulario tenga algo por corregir. */
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button className={className} type="submit" disabled={pending || disabled}>
      {pending ? (
        <>
          <LoaderCircle className="spin" aria-hidden="true" />
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}

/**
 * Resultado de un formulario: el éxito se avisa con un aviso flotante; el error queda
 * arriba del formulario, junto a los campos que hay que corregir.
 */
export function FormMessage({ state }: { state: FormState }) {
  const shown = useRef<unknown>(null);
  useEffect(() => {
    if (state.status !== "success" || !state.message || shown.current === state.submittedAt) return;
    shown.current = state.submittedAt;
    toast(state.message);
  }, [state]);

  if (state.status !== "error" || !state.message) return null;
  return (
    <div className="alert alert-error" role="alert">
      <CircleAlert aria-hidden="true" />
      <strong>{state.message}</strong>
    </div>
  );
}

/**
 * Botón que pide confirmación en una ventana antes de enviar su formulario.
 * Con `requireText`, la persona debe escribir ese texto para habilitar la acción (acciones graves).
 */
export function ConfirmButton({
  message,
  className,
  disabled,
  children,
  title,
  confirmLabel,
  requireText,
}: {
  message: string;
  className: string;
  disabled?: boolean;
  children: ReactNode;
  /** Título de la ventana; por defecto, el texto del botón. */
  title?: string;
  confirmLabel?: string;
  requireText?: string;
}) {
  const { pending } = useFormStatus();
  const dialog = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState("");
  const inputId = useId();
  const danger = className.includes("danger");
  const blocked = Boolean(requireText) && typed.trim().toUpperCase() !== requireText?.toUpperCase();

  return (
    <>
      <button
        className={className}
        type="button"
        disabled={pending || disabled}
        onClick={() => {
          setTyped("");
          dialog.current?.showModal();
        }}
      >
        {pending ? <LoaderCircle className="spin" aria-hidden="true" /> : null}
        {children}
      </button>
      {/* Puede abrirse dentro de otra ventana: su cierre no debe cerrar (ni vaciar) la de afuera. */}
      <dialog
        ref={dialog}
        className={`confirm-dialog${danger ? " is-danger" : ""}`}
        aria-labelledby={`${inputId}-title`}
        onClose={(event) => event.stopPropagation()}
        onCancel={(event) => event.stopPropagation()}
      >
        <div className="confirm-dialog-body">
          <span className="confirm-dialog-icon" aria-hidden="true">
            {danger ? <TriangleAlert /> : <CircleAlert />}
          </span>
          <div>
            <h2 id={`${inputId}-title`}>{title ?? "¿Confirmas esta acción?"}</h2>
            <p>{message}</p>
            {requireText ? (
              <label className="confirm-dialog-type" htmlFor={inputId}>
                Escribe <strong>{requireText}</strong> para confirmar
                <input id={inputId} value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" />
              </label>
            ) : null}
          </div>
        </div>
        <div className="confirm-dialog-actions">
          <button type="button" className="btn btn-ghost" onClick={() => dialog.current?.close()}>
            Cancelar
          </button>
          {/* Está dentro del mismo formulario: al confirmar, lo envía. */}
          <button
            type="submit"
            className={danger ? "btn btn-danger" : "btn btn-primary"}
            disabled={blocked}
            onClick={() => window.setTimeout(() => dialog.current?.close(), 0)}
          >
            {confirmLabel ?? (danger ? "Sí, continuar" : "Confirmar")}
          </button>
        </div>
      </dialog>
    </>
  );
}
