"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardCheck, ClipboardList, UsersRound } from "lucide-react";

const TABS = [
  { href: "/tribunales", label: "Por asignar", icon: ClipboardList },
  { href: "/tribunales/calendario", label: "Calendario", icon: CalendarDays },
  { href: "/tribunales/resultados", label: "Resultados", icon: ClipboardCheck },
  { href: "/tribunales/disponibilidad", label: "Disponibilidad docente", short: "Docentes", icon: UsersRound },
];

/** Las páginas de Tribunales. `results`: defensas que esperan su nota. */
export function TribunalTabs({ pending, results = 0 }: { pending: number; results?: number }) {
  const path = usePathname();
  return (
    <nav className="page-tabs" aria-label="Tribunales">
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const active = path === tab.href || (tab.href === "/tribunales/resultados" && path.startsWith(tab.href));
        return (
          <Link key={tab.href} href={tab.href} aria-current={active ? "page" : undefined}>
            <Icon aria-hidden="true" />
            {"short" in tab ? (
              <>
                <span className="tab-long">{tab.label}</span>
                <span className="tab-short">{tab.short}</span>
              </>
            ) : (
              tab.label
            )}
            {tab.href === "/tribunales" && pending > 0 ? <span className="tab-count tabular">{pending}</span> : null}
            {tab.href === "/tribunales/resultados" && results > 0 ? <span className="tab-count tabular">{results}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
