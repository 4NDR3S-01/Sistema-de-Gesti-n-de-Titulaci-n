"use client";

import Link from "next/link";
import { useState } from "react";
import { Search } from "lucide-react";

export type TeacherListItem = { id: number; name: string; title: string | null; active: boolean; classes: number; warning: string | null };

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Lista de docentes con buscador; se desplaza dentro de su recuadro. */
export function TeacherList({ teachers, selected }: { teachers: TeacherListItem[]; selected: number | null }) {
  const [search, setSearch] = useState("");
  const [onlyIssues, setOnlyIssues] = useState(false);
  const shown = teachers.filter(
    (teacher) =>
      (!onlyIssues || teacher.warning) && (!search || normalize(`${teacher.name} ${teacher.title ?? ""}`).includes(normalize(search))),
  );
  const issues = teachers.filter((teacher) => teacher.warning).length;
  return (
    <aside className="panel-card availability-list teacher-directory" aria-label="Docentes">
      <label className="toolbar-search">
        <span className="sr-only">Buscar docente</span>
        <Search aria-hidden="true" />
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar docente" />
      </label>
      {issues ? (
        <label className="check-inline">
          <input type="checkbox" checked={onlyIssues} onChange={(event) => setOnlyIssues(event.target.checked)} />
          Solo los que tienen algo pendiente ({issues})
        </label>
      ) : null}
      <ul>
        {shown.map((teacher) => (
          <li key={teacher.id}>
            <Link
              href={`/docentes?docente=${teacher.id}`}
              scroll={false}
              aria-current={teacher.id === selected ? "true" : undefined}
              className={teacher.active ? undefined : "is-inactive"}
            >
              <strong>{teacher.name}</strong>
              <small className={teacher.warning ? "is-warning" : undefined}>
                {!teacher.active
                  ? "Inactivo"
                  : (teacher.warning ?? `${teacher.classes} ${teacher.classes === 1 ? "clase" : "clases"} a la semana`)}
              </small>
            </Link>
          </li>
        ))}
        {shown.length === 0 ? <li className="text-muted availability-empty">Ningún docente coincide.</li> : null}
      </ul>
    </aside>
  );
}
