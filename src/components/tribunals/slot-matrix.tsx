"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { hourLabel, mondayOf, addDays, type MatrixCell } from "@/lib/schedule-rules";
import { dayLabel } from "@/components/tribunals/dates";

/**
 * Semana de lunes a viernes × horas: verde = libre para todos; ámbar = alguien o el lugar están
 * ocupados (al tocarla dice por qué); gris = hora pasada. Tocar una celda libre elige fecha y hora.
 */
export function SlotMatrix({
  monday,
  matrix,
  selected,
  today,
  onWeek,
  onPick,
  onInspect,
}: {
  monday: string;
  matrix: MatrixCell[][];
  selected: { date: string; hour: number } | null;
  today: string;
  onWeek: (monday: string) => void;
  onPick: (cell: MatrixCell) => void;
  onInspect: (cell: MatrixCell) => void;
}) {
  const days = matrix[0]?.map((cell) => cell.date) ?? [];
  const thisWeek = mondayOf(today);
  return (
    <div className="slot-matrix">
      <div className="slot-matrix-nav">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => onWeek(addDays(monday, -7))}
          disabled={monday <= thisWeek}
          aria-label="Semana anterior"
        >
          <ChevronLeft aria-hidden="true" />
        </button>
        <strong>
          {dayLabel(days[0], { day: "numeric", month: "short" })} – {dayLabel(days[4], { day: "numeric", month: "short", year: "numeric" })}
        </strong>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onWeek(addDays(monday, 7))} aria-label="Semana siguiente">
          <ChevronRight aria-hidden="true" />
        </button>
        {monday !== thisWeek ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onWeek(thisWeek)}>
            Esta semana
          </button>
        ) : null}
      </div>
      <div className="slot-grid" role="grid" aria-label="Horarios de la semana">
        <div role="row" className="slot-row is-head">
          <span role="columnheader" aria-hidden="true" />
          {days.map((date) => (
            <span role="columnheader" key={date} className={date === today ? "is-today" : undefined}>
              <small>{dayLabel(date, { weekday: "short" })}</small>
              <b>{dayLabel(date, { day: "numeric" })}</b>
            </span>
          ))}
        </div>
        {matrix.map((row) => (
          <div role="row" className="slot-row" key={row[0].hour}>
            <span role="rowheader">{hourLabel(row[0].hour)}</span>
            {row.map((cell) => {
              const past = cell.problems.includes("Esa hora ya pasó.");
              const free = cell.problems.length === 0;
              const isSelected = selected?.date === cell.date && selected.hour === cell.hour;
              const state = isSelected
                ? free
                  ? "is-selected"
                  : "is-selected is-conflict"
                : past
                  ? "is-past"
                  : free
                    ? "is-free"
                    : "is-busy";
              const label = `${dayLabel(cell.date, { weekday: "long", day: "numeric", month: "long" })}, ${hourLabel(cell.hour)}: ${
                past ? "ya pasó" : free ? "libre" : cell.problems.join(" ")
              }`;
              return (
                <button
                  type="button"
                  role="gridcell"
                  key={cell.date}
                  className={`slot-cell ${state}`}
                  aria-label={label}
                  aria-selected={isSelected}
                  title={past ? undefined : free ? "Libre para todos" : cell.problems.join("\n")}
                  disabled={past}
                  onClick={() => (free ? onPick(cell) : onInspect(cell))}
                >
                  {isSelected ? hourLabel(cell.hour) : null}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <ul className="slot-legend" aria-label="Leyenda">
        <li>
          <span className="slot-cell is-free" aria-hidden="true" /> Libre para todos
        </li>
        <li>
          <span className="slot-cell is-busy" aria-hidden="true" /> Alguien ocupado (tócala para ver quién)
        </li>
        <li>
          <span className="slot-cell is-selected" aria-hidden="true" /> Elegida
        </li>
      </ul>
    </div>
  );
}
