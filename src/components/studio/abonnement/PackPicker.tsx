"use client";

import { useState } from "react";
import { PACKS, euros } from "@/lib/studio/offers";
import { btnPrimary, choice, muted } from "../ui";
import { useBilling } from "./useBilling";

export function PackPicker({ enabled, entitled }: { enabled: boolean; entitled: boolean }) {
  const [sel, setSel] = useState(1);
  const { busy, error, go } = useBilling();
  return (
    <>
      <div role="radiogroup" aria-label="Packs de crédits" className="grid gap-2.5 sm:grid-cols-3">
        {PACKS.map((p, k) => (
          <button key={p.n} type="button" role="radio" aria-checked={k === sel} onClick={() => setSel(k)} className={`flex flex-col items-start gap-1 rounded-2xl p-4 text-left text-[var(--cacao)] ${choice(k === sel)}`}>
            <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--mocha)]">{p.tag}</span>
            <span className="font-serif text-[30px] font-bold leading-none">{p.n} crédits</span>
            <span className="font-bold">{euros(p.cents)}</span>
          </button>
        ))}
      </div>
      <span className={`text-[13px] ${muted}`}>Paiement sécurisé par Stripe. Crédits valables 6 mois, utilisés après ceux du mois.</span>
      <button type="button" disabled={!enabled || !entitled || !!busy} onClick={() => go("pack", PACKS[sel].n)} className={`${btnPrimary} min-h-12 self-start`}>
        {!enabled ? "Bientôt disponible" : busy ? "Ouverture du paiement…" : `Ajouter ${PACKS[sel].n} crédits`}
      </button>
      {enabled && !entitled && <span className={`text-[13px] ${muted}`}>Les packs s&apos;ajoutent à un abonnement au studio.</span>}
      {error && <span role="alert" className="text-sm text-[#8E4E45]">{error}</span>}
    </>
  );
}
