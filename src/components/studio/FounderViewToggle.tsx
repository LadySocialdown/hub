"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye } from "lucide-react";

/** Bouton de la fondatrice : voir la plateforme comme une élève, ou revenir à sa vue (crédits illimités). */
export function FounderViewToggle({ unlimited }: { unlimited: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    await fetch("/api/studio/vue", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: unlimited ? "eleve" : "fondatrice" }) }).catch(() => null);
    router.refresh();
    setBusy(false);
  }
  return (
    <button type="button" onClick={toggle} disabled={busy}
      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--cacao)] px-4 text-[13px] font-bold text-[var(--cacao)] disabled:opacity-60">
      <Eye size={15} aria-hidden="true" />
      {busy ? "Un instant…" : unlimited ? "Passer en vue élève" : "Revenir en vue fondatrice"}
    </button>
  );
}
