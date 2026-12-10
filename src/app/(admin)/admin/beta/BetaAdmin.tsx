"use client";

import { useActionState, useTransition } from "react";
import { addBetaTester, removeBetaTester, setFeedbackStatus, type AdminState } from "./actions";
import type { BetaTester, Feedback } from "@/lib/beta";
import { FEEDBACK_KINDS } from "@/lib/beta-kinds";

const input = "w-full rounded-xl px-4 py-2.5 text-sm bg-white text-[var(--noir)] border border-[var(--mocha-light)] focus:outline-none focus:ring-2 focus:ring-[var(--cacao)]";
const label = "block text-xs font-semibold text-[var(--cacao)] mb-1";
const fr = (d: string) => new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });

export function AddBetaForm({ defaultUntil }: { defaultUntil: string }) {
  const [state, action, pending] = useActionState<AdminState | null, FormData>(addBetaTester, null);
  return (
    <form action={action} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div><label htmlFor="bt-email" className={label}>Email de la testeuse</label><input id="bt-email" name="email" type="email" required className={input} /></div>
      <div><label htmlFor="bt-prenom" className={label}>Prénom (pour l&apos;email)</label><input id="bt-prenom" name="prenom" type="text" className={input} /></div>
      <div><label htmlFor="bt-until" className={label}>Fin de la bêta</label><input id="bt-until" name="until" type="date" defaultValue={defaultUntil} required className={input} /></div>
      <div><label htmlFor="bt-credits" className={label}>Crédits offerts en plus</label><input id="bt-credits" name="credits" type="number" min={0} max={500} defaultValue={0} className={input} /></div>
      <div className="sm:col-span-2"><label htmlFor="bt-note" className={label}>Note (pour toi)</label><input id="bt-note" name="note" type="text" placeholder="Fleuriste, 1 200 abonnés…" className={input} /></div>
      <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="invite" defaultChecked className="h-4 w-4 accent-[var(--cacao)]" /> Lui envoyer l&apos;email d&apos;invitation</label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={pending} className="min-h-10 rounded-full bg-[var(--cacao)] px-5 text-sm font-bold text-[var(--ivoire)] disabled:opacity-60">{pending ? "Ajout…" : "Ajouter la bêta testeuse"}</button>
        {state?.message && <p role={state.ok ? "status" : "alert"} className="m-0 text-sm text-[var(--cacao)]">{state.message}</p>}
      </div>
    </form>
  );
}

export function TestersList({ testers, today }: { testers: BetaTester[]; today: string }) {
  const [pending, start] = useTransition();
  if (!testers.length) return <p className="text-sm text-[var(--noir)] opacity-60">Aucune bêta testeuse pour l&apos;instant.</p>;
  return (
    <ul className="divide-y divide-[var(--mocha-light)]">
      {testers.map((t) => (
        <li key={t.email} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="m-0 text-sm font-semibold text-[var(--noir)]">{t.email}</p>
            <p className="m-0 text-xs text-[var(--noir)] opacity-60">
              {t.user_id ? `Active depuis le ${fr(t.activated_at ?? t.created_at)}` : "En attente de sa première connexion"} · jusqu&apos;au {fr(t.until)}
              {t.until < today && " (terminée)"}{t.credits ? ` · ${t.credits} crédits offerts` : ""}{t.note ? ` · ${t.note}` : ""}
            </p>
          </div>
          <button type="button" disabled={pending} onClick={() => { if (confirm(`Retirer ${t.email} de la bêta ?`)) start(() => removeBetaTester(t.email)); }}
            className="min-h-9 rounded-full border border-[var(--mocha-light)] px-3 text-xs text-[var(--cacao)]">Retirer</button>
        </li>
      ))}
    </ul>
  );
}

export function FeedbackList({ items }: { items: Feedback[] }) {
  const [pending, start] = useTransition();
  if (!items.length) return <p className="text-sm text-[var(--noir)] opacity-60">Aucun avis pour l&apos;instant.</p>;
  return (
    <ul className="space-y-3">
      {items.map((f) => (
        <li key={f.id} className={`rounded-2xl border p-4 ${f.status === "nouveau" ? "border-[var(--cacao)] bg-white" : "border-[var(--mocha-light)] bg-white/60 opacity-70"}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="m-0 text-xs font-bold uppercase tracking-wider text-[var(--mocha)]">{FEEDBACK_KINDS.find((k) => k.id === f.kind)?.label} · {f.email ?? "inconnue"} · {fr(f.created_at)}</p>
            <button type="button" disabled={pending} onClick={() => start(() => setFeedbackStatus(f.id, f.status === "nouveau" ? "traite" : "nouveau"))}
              className="min-h-9 rounded-full border border-[var(--mocha-light)] px-3 text-xs text-[var(--cacao)]">{f.status === "nouveau" ? "Marquer comme traité" : "Remettre à traiter"}</button>
          </div>
          <p className="m-0 mt-2 whitespace-pre-wrap text-sm text-[var(--noir)]">{f.message}</p>
          {f.page && <p className="m-0 mt-1 text-xs text-[var(--noir)] opacity-50">Page : {f.page}</p>}
        </li>
      ))}
    </ul>
  );
}
