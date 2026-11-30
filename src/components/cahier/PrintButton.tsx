"use client";

import { useEffect } from "react";
import { Printer } from "lucide-react";

/** Ouvre la fenêtre d'impression (« Enregistrer en PDF » dans le navigateur). */
export function PrintButton({ auto }: { auto?: boolean }) {
  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => window.print(), 600);
    return () => clearTimeout(t);
  }, [auto]);
  return (
    <button type="button" onClick={() => window.print()} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--cacao)] px-5 text-sm font-bold text-[var(--ivoire)] print:hidden">
      <Printer size={16} aria-hidden="true" />
      Enregistrer en PDF
    </button>
  );
}
