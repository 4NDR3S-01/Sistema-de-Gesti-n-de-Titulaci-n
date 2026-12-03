"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

/** Texto largo (la propuesta): muestra el comienzo y se despliega completo con un botón. */
export function ExpandableText({ text, className, words = 90 }: { text: string; className?: string; words?: number }) {
  const [open, setOpen] = useState(false);
  const total = text.trim().split(/\s+/).length;
  if (total <= words * 1.3) return <p className={className}>{text}</p>;
  return (
    <div className="expandable">
      <p className={`${className ?? ""}${open ? "" : " is-clamped"}`}>{text}</p>
      <button type="button" className="btn btn-ghost btn-sm expandable-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
        {open ? "Ver menos" : `Ver propuesta completa (${total.toLocaleString("es-EC")} palabras)`}
      </button>
    </div>
  );
}
