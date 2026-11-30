"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/dashboard/cahier", label: "Tableau de bord" },
  { href: "/dashboard/cahier/strategie", label: "Ma stratégie" },
  { href: "/dashboard/cahier/charte", label: "Ma charte éditoriale" },
  { href: "/dashboard/cahier/campagnes", label: "Campagnes" },
  { href: "/dashboard/cahier/series", label: "Séries" },
  { href: "/dashboard/cahier/statistiques", label: "Statistiques" },
];

/** Barre d'onglets du cahier de bord (défile horizontalement sur téléphone). */
export function CahierNav() {
  const path = usePathname();
  return (
    <nav aria-label="Sections du cahier de bord" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0 print:hidden">
      <div className="flex w-max gap-1.5 rounded-full bg-[var(--mocha-light)]/60 p-1.5">
        {TABS.map((t) => {
          const on = t.href === "/dashboard/cahier" ? path === t.href : path.startsWith(t.href);
          return (
            <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined}
              className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-4 text-sm no-underline ${on ? "bg-[var(--cacao)] font-bold text-[var(--ivoire)]" : "text-[var(--cacao)]"}`}>
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
