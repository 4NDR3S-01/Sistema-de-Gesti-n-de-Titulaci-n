"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardList, UsersRound } from "lucide-react";

const TABS = [
  { href: "/tribunales", label: "Por asignar", icon: ClipboardList },
  { href: "/tribunales/calendario", label: "Calendario", icon: CalendarDays },
  { href: "/tribunales/disponibilidad", label: "Disponibilidad docente", short: "Docentes", icon: UsersRound },
];

/** Las tres páginas de Tribunales. */
export function TribunalTabs({ pending }: { pending: number }) {
  const path = usePathname();
  return (
    <nav className="page-tabs" aria-label="Tribunales">
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const active = path === tab.href;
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
          </Link>
        );
      })}
    </nav>
  );
}
