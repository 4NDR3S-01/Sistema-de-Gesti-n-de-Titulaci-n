"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronsUpDown, Search, X } from "lucide-react";

export type SearchOption = {
  value: string;
  label: string;
  detail?: string | null;
  /** Resalta el detalle como aviso (p. ej. «ocupado a esa hora»). */
  tone?: "warning";
};

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Un solo campo para buscar y elegir (combobox accesible): se escribe, la lista se filtra
 * (sin importar tildes) y se elige con el ratón o con ↑ ↓ Enter. Solo se puede enviar una
 * opción de la lista: lo escrito a mano no se acepta. El valor elegido va en un campo oculto.
 */
export function SearchSelect({
  id,
  name,
  options,
  value,
  onChange,
  placeholder = "Escribe para buscar…",
  emptyText = "Sin resultados",
  invalid,
  required,
}: {
  id: string;
  name: string;
  options: SearchOption[];
  value: string;
  onChange: (option: SearchOption | null) => void;
  placeholder?: string;
  emptyText?: string;
  invalid?: boolean;
  required?: boolean;
}) {
  const listId = useId();
  const selected = options.find((option) => option.value === value) ?? null;
  const [query, setQuery] = useState<string | null>(null); // null: muestra lo elegido
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  // La lista flota sobre la página o la ventana (no queda cortada por su desplazamiento) y se
  // ajusta al espacio libre: hacia abajo si cabe, si no hacia arriba.
  const [place, setPlace] = useState<{ top?: number; bottom?: number; left: number; width: number; maxHeight: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const box = input.current?.closest(".search-select-control")?.getBoundingClientRect();
      if (!box) return;
      const margin = 12;
      const below = window.innerHeight - box.bottom - margin;
      const above = box.top - margin;
      const up = below < 220 && above > below;
      const maxHeight = Math.max(140, Math.min(320, up ? above : below));
      setPlace(
        up
          ? { bottom: window.innerHeight - box.top + 4, left: box.left, width: box.width, maxHeight }
          : { top: box.bottom + 4, left: box.left, width: box.width, maxHeight },
      );
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open]);

  // Con el teclado, la opción marcada siempre queda a la vista.
  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const filtered = useMemo(() => {
    const text = normalize((query ?? "").trim());
    const list = text ? options.filter((option) => normalize(`${option.label} ${option.detail ?? ""}`).includes(text)) : options;
    return list.slice(0, 50);
  }, [options, query]);

  const choose = (option: SearchOption | null) => {
    onChange(option);
    setQuery(null);
    setOpen(false);
  };

  return (
    <div className={`search-select${invalid ? " is-invalid" : ""}`}>
      <input type="hidden" name={name} value={value} />
      <div className="search-select-control">
        <Search aria-hidden="true" className="search-select-icon" />
        <input
          ref={input}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && filtered[active] ? `${listId}-${active}` : undefined}
          aria-invalid={invalid || undefined}
          aria-required={required || undefined}
          autoComplete="off"
          placeholder={placeholder}
          value={query ?? selected?.label ?? ""}
          onFocus={() => setOpen(true)}
          onBlur={() =>
            window.setTimeout(() => {
              setOpen(false);
              setQuery(null);
            }, 120)
          }
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            setOpen(true);
            if (!event.target.value) onChange(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setOpen(true);
              setActive((index) => Math.min(index + 1, filtered.length - 1));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((index) => Math.max(index - 1, 0));
            } else if (event.key === "Enter" && open) {
              // Enter elige la opción marcada y no envía el formulario.
              event.preventDefault();
              if (filtered[active]) choose(filtered[active]);
            } else if (event.key === "Escape") {
              setOpen(false);
              setQuery(null);
            }
          }}
        />
        {selected ? (
          <button
            type="button"
            className="search-select-clear"
            onClick={() => {
              choose(null);
              input.current?.focus();
            }}
            aria-label="Quitar selección"
          >
            <X aria-hidden="true" />
          </button>
        ) : (
          <ChevronsUpDown aria-hidden="true" className="search-select-icon" />
        )}
      </div>
      {open && (
        <ul
          id={listId}
          ref={list}
          role="listbox"
          className="search-select-list is-floating"
          style={place ? { position: "fixed", ...place, right: "auto" } : { visibility: "hidden" }}
        >
          {filtered.length === 0 ? (
            <li className="search-select-empty">{emptyText}</li>
          ) : (
            filtered.map((option, index) => (
              <li
                key={option.value}
                id={`${listId}-${index}`}
                data-index={index}
                role="option"
                aria-selected={option.value === value}
                className={`search-select-option${index === active ? " is-active" : ""}`}
                onMouseDown={(event) => {
                  event.preventDefault();
                  choose(option);
                }}
                onMouseEnter={() => setActive(index)}
              >
                <span>
                  <strong>{option.label}</strong>
                  {option.detail ? <small className={option.tone === "warning" ? "is-warning" : undefined}>{option.detail}</small> : null}
                </span>
                {option.value === value ? <Check aria-hidden="true" /> : null}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
