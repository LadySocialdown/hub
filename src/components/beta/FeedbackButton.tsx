"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { MessageCircleHeart, X } from "lucide-react";
import { FEEDBACK_KINDS, type FeedbackKind } from "@/lib/beta-kinds";
import { sendFeedback } from "./actions";

/** Bouton « Donner mon avis », pour les bêta testeuses (et la fondatrice). */
export function FeedbackButton({ until }: { until: string | null }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<FeedbackKind>("idee");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const pathname = usePathname();
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    area.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (message.trim().length < 3) { setError("Écris quelques mots avant d'envoyer."); return; }
    setState("sending");
    const r = await sendFeedback({ kind, message, page: pathname });
    if (!r.ok) { setError(r.error ?? "Ton avis n'a pas pu être envoyé."); setState("idle"); return; }
    setState("done");
    setMessage("");
  }

  const untilTxt = until ? new Date(`${until}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : null;

  return (
    <>
      <button type="button" onClick={() => { setOpen(true); setState("idle"); }}
        className="fixed bottom-24 right-4 z-40 inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--cacao)] px-4 text-sm font-bold text-[var(--ivoire)] shadow-lg md:bottom-6 md:right-6 print:hidden">
        <MessageCircleHeart size={18} aria-hidden="true" /> Donner mon avis
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="fb-title" onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl bg-[var(--ivoire)] p-6 shadow-2xl sm:rounded-3xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="fb-title" className="m-0 text-2xl font-semibold text-[var(--cacao)]" style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}>Ton avis compte</h2>
                {untilTxt && <p className="m-0 mt-0.5 text-xs text-[var(--mocha)]">Bêta testeuse jusqu&apos;au {untilTxt}</p>}
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Fermer" className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--cacao)]"><X size={20} aria-hidden="true" /></button>
            </div>
            {state === "done" ? (
              <div role="status" className="mt-5 space-y-4">
                <p className="m-0 text-[var(--noir)]">Merci, ton avis est bien arrivé. Je le lis personnellement.</p>
                <button type="button" onClick={() => setState("idle")} className="min-h-10 rounded-full border border-[var(--cacao)] px-4 text-sm font-bold text-[var(--cacao)]">Envoyer un autre avis</button>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-5 space-y-4">
                <div role="radiogroup" aria-label="Type d'avis" className="flex flex-wrap gap-2">
                  {FEEDBACK_KINDS.map((k) => (
                    <button key={k.id} type="button" role="radio" aria-checked={kind === k.id} onClick={() => setKind(k.id)}
                      className={`min-h-10 rounded-full px-4 text-sm font-bold ${kind === k.id ? "bg-[var(--cacao)] text-[var(--ivoire)]" : "border border-[var(--mocha-light)] text-[var(--cacao)]"}`}>
                      {k.label}
                    </button>
                  ))}
                </div>
                <div>
                  <label htmlFor="fb-msg" className="mb-1.5 block text-sm font-semibold text-[var(--cacao)]">
                    {kind === "bug" ? "Qu'est-ce qui s'est passé ?" : kind === "idee" ? "Qu'est-ce qui t'aiderait ?" : kind === "jaime" ? "Qu'est-ce qui te plaît ?" : "Dis-moi tout"}
                  </label>
                  <textarea id="fb-msg" ref={area} rows={5} value={message} onChange={(e) => { setMessage(e.target.value); setError(null); }}
                    className="w-full rounded-2xl border border-[var(--mocha-light)] bg-white px-4 py-3 text-base text-[var(--noir)] focus:outline-none focus:ring-2 focus:ring-[var(--cacao)]" />
                  <p className="m-0 mt-1 text-xs text-[var(--noir)] opacity-60">La page où tu te trouves est jointe à ton message.</p>
                </div>
                {error && <p role="alert" className="m-0 text-sm text-[var(--cacao)]">{error}</p>}
                <button type="submit" disabled={state === "sending"} className="min-h-11 w-full rounded-full bg-[var(--cacao)] text-sm font-bold text-[var(--ivoire)] disabled:opacity-60">
                  {state === "sending" ? "Envoi…" : "Envoyer mon avis"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
