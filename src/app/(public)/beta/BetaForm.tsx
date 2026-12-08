"use client";

import { useActionState } from "react";
import { applyBeta, type BetaState } from "./actions";

const initial: BetaState = { ok: false, message: "" };
const input = "w-full rounded-2xl px-5 py-3 text-base bg-white text-[var(--noir)] placeholder:text-[var(--noir)]/45 border border-[var(--mocha-light)] focus:outline-none focus:ring-2 focus:ring-[var(--cacao)]";
const label = "block text-sm font-semibold text-[var(--cacao)] mb-1.5";

export function BetaForm() {
  const [state, action, pending] = useActionState(applyBeta, initial);

  if (state.ok) {
    return (
      <div role="status" className="rounded-2xl bg-white border border-[var(--mocha-light)] p-8 text-center space-y-2">
        <p className="text-2xl font-semibold text-[var(--cacao)]" style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}>Candidature envoyée, merci !</p>
        <p className="text-[var(--noir)] opacity-75">Je lis chaque candidature moi-même. Tu reçois une réponse par email très vite : pense à regarder tes indésirables.</p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-5 text-left" noValidate>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="b-prenom" className={label}>Prénom</label>
          <input id="b-prenom" name="prenom" type="text" autoComplete="given-name" required className={input} />
        </div>
        <div>
          <label htmlFor="b-email" className={label}>Email</label>
          <input id="b-email" name="email" type="email" autoComplete="email" required className={input} />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="b-insta" className={label}>Ton compte Instagram</label>
          <input id="b-insta" name="instagram" type="text" placeholder="@toncompte" className={input} />
        </div>
        <div>
          <label htmlFor="b-abonnes" className={label}>Nombre d&apos;abonnés</label>
          <select id="b-abonnes" name="abonnes" className={input} defaultValue="">
            <option value="">Choisis</option>
            <option>Moins de 500</option>
            <option>500 à 2 000</option>
            <option>2 000 à 10 000</option>
            <option>Plus de 10 000</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="b-activite" className={label}>Ton activité, en une phrase</label>
        <input id="b-activite" name="activite" type="text" required placeholder="Fleuriste à Tours, coach bien-être, créatrice de bijoux…" className={input} />
      </div>
      <div>
        <label htmlFor="b-frein" className={label}>Ce qui te prend le plus de temps sur tes réseaux</label>
        <textarea id="b-frein" name="frein" rows={3} className={input} />
      </div>
      <input type="text" name="site" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <label className="flex items-start gap-3 text-sm text-[var(--noir)]">
        <input type="checkbox" name="engagement" className="mt-1 h-4 w-4 accent-[var(--cacao)]" />
        <span>Je m&apos;engage à tester la plateforme pour de vrai et à partager mon avis honnête pour l&apos;améliorer.</span>
      </label>
      {!state.ok && state.message && <p role="alert" className="text-sm text-[var(--cacao)] bg-[var(--sable)] rounded-xl px-4 py-2.5">{state.message}</p>}
      <button type="submit" disabled={pending}
        className="w-full sm:w-auto px-8 py-4 bg-[var(--cacao)] text-[var(--ivoire)] rounded-full text-base font-semibold hover:bg-[var(--mocha)] transition-colors disabled:opacity-60">
        {pending ? "Envoi…" : "Je candidate"}
      </button>
    </form>
  );
}
