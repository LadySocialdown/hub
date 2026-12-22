"use client";

import { useState } from "react";

/** Demande une page Stripe au serveur puis y emmène l'élève. */
export function useBilling() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function go(action: "abonnement" | "pack" | "carte" | "resilier" | "gerer", n?: number) {
    setBusy(action);
    setError(null);
    try {
      const res = await fetch("/api/studio/billing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, n }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      window.location.assign(json.url);
    } catch (e) {
      setError((e as Error).message || "Le paiement n'a pas pu s'ouvrir. Réessaie dans un instant.");
      setBusy(null);
    }
  }
  return { busy, error, go };
}
