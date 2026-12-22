"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MONTHLY_CREDITS, TRIAL_CREDITS } from "@/lib/studio/constants";
import { PACKS, dayMonth, euros } from "@/lib/studio/offers";
import { useBilling } from "./abonnement/useBilling";
import { choice, muted, smallTitle } from "./ui";

type Info = { enabled: boolean; entitled: boolean; trial: boolean; left: number; renewsAt: string | null; included: number };

/** Écran « Plus de crédits » (CreditsEpuises) : acheter un pack, s'abonner ou attendre. */
export function CreditsDialog({
  title,
  remainingPlanned,
  onClose,
}: {
  title: string;
  remainingPlanned: number;
  onClose: () => void;
}) {
  const [sel, setSel] = useState(0);
  const [waited, setWaited] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const [info, setInfo] = useState<Info | null>(null);
  const [now] = useState(() => Date.now());
  const { busy, error, go } = useBilling();
  const renew = info?.renewsAt ? dayMonth(info.renewsAt) : null;
  const days = info?.renewsAt ? Math.max(1, Math.ceil((new Date(info.renewsAt).getTime() - now) / 86400000)) : 0;
  const needsPlan = !!info && !info.entitled;
  const hints = [
    `Il te reste ${remainingPlanned} contenu${remainingPlanned > 1 ? "s" : ""} prévu${remainingPlanned > 1 ? "s" : ""} ce mois-ci : ${remainingPlanned <= 5 ? "5 crédits suffisent." : "un pack plus grand sera plus confortable."}`,
    "De quoi finir le mois et prendre un peu d'avance.",
    "Prépare tout le mois prochain dès maintenant.",
  ];

  useEffect(() => {
    let on = true;
    fetch("/api/studio/billing").then((r) => (r.ok ? r.json() : null)).then((j) => on && j && setInfo(j)).catch(() => {});
    return () => { on = false; };
  }, []);

  useEffect(() => {
    ref.current?.focus();
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-6" style={{ background: "rgba(43,36,34,0.35)" }}>
      <section
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Plus de crédits ce mois-ci"
        className="flex max-h-full w-full max-w-[620px] flex-col gap-[18px] overflow-auto rounded-[28px] bg-[var(--ivoire)] p-6 text-[var(--noir)] outline-none sm:p-8"
        style={{ boxShadow: "0 20px 60px rgba(0,0,0,0.25)" }}
      >
        {!waited ? (
          <>
            <div className="flex flex-col gap-1.5">
              <span className={smallTitle}>{needsPlan ? "Le Studio" : "Plus de crédits"}</span>
              <h1 className="m-0 font-serif text-[34px] font-semibold leading-[1.05] text-[var(--cacao)] sm:text-[40px]">
                {needsPlan && info.trial && !info.left ? <>Ton essai <span className="font-medium italic">est terminé</span></> : needsPlan ? <>Abonne-toi pour <span className="font-medium italic">créer</span></> : <>Ajoute des crédits <span className="font-medium italic">à ton mois</span></>}
              </h1>
              <p className={`m-0 text-[15px] ${muted}`}>
                {needsPlan
                  ? `${info.trial ? (info.left ? `Il te reste ${info.left} crédit${info.left > 1 ? "s" : ""} d'essai. ` : `Tu as utilisé tes ${TRIAL_CREDITS} crédits d'essai. `) : ""}Pour créer « ${title} », il te faut un abonnement au studio : ${MONTHLY_CREDITS} crédits par mois, sans engagement.`
                  : `Pour créer « ${title} », ajoute des crédits${renew ? ` ou attends le renouvellement du ${renew}, dans ${days} jour${days > 1 ? "s" : ""}` : ""}.`}
              </p>
            </div>
            {!needsPlan && <><div role="radiogroup" aria-label="Packs de crédits" className="grid grid-cols-3 gap-2.5">
              {PACKS.map((p, k) => (
                <button
                  key={p.n}
                  type="button"
                  role="radio"
                  aria-checked={k === sel}
                  onClick={() => setSel(k)}
                  className={`flex flex-col items-start gap-1 rounded-2xl p-3.5 text-left text-[var(--cacao)] ${choice(k === sel)}`}
                >
                  <span className="hidden text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--mocha)] sm:block">{p.tag}</span>
                  <span className="font-serif text-[30px] font-bold leading-none">{p.n}</span>
                  <span className="text-[13px]">crédits{info?.enabled ? ` · ${euros(p.cents)}` : ""}</span>
                </button>
              ))}
            </div>
            <span className={`text-[13px] ${muted}`}>{hints[sel]}</span></>}
            <div className="flex flex-wrap gap-2.5">
              {needsPlan ? (
                <Link href="/studio" className="flex min-h-[52px] flex-[1_1_240px] items-center justify-center rounded-full bg-[var(--cacao)] text-[15px] font-bold text-[var(--ivoire)] no-underline">Voir l&apos;abonnement</Link>
              ) : (
                <button type="button" disabled={!info?.enabled || !!busy} onClick={() => go("pack", PACKS[sel].n)} className="min-h-[52px] flex-[1_1_240px] rounded-full border-none bg-[var(--cacao)] text-[15px] font-bold text-[var(--ivoire)] disabled:cursor-not-allowed disabled:opacity-50">
                  {!info ? "Un instant…" : !info.enabled ? "Bientôt disponible" : busy ? "Ouverture du paiement…" : `Ajouter ${PACKS[sel].n} crédits`}
                </button>
              )}
              <button type="button" onClick={() => setWaited(true)} className="min-h-[52px] flex-[1_1_200px] rounded-full border border-[var(--cacao)] bg-transparent text-[15px] text-[var(--cacao)]">
                {renew ? `Attendre le ${renew}` : "Plus tard"}
              </button>
            </div>
            {error && <span role="alert" className="text-sm text-[#8E4E45]">{error}</span>}
            {!needsPlan && <span className={`text-center text-xs ${muted}`}>Les crédits ajoutés restent valables 6 mois.</span>}
          </>
        ) : (
          <div className="flex flex-col items-start gap-2.5">
            <span className={smallTitle}>C&apos;est noté</span>
            <h1 className="m-0 font-serif text-[34px] font-semibold leading-[1.05] text-[var(--cacao)] sm:text-[40px]">Ce contenu t&apos;attend</h1>
            <p className={`m-0 text-[15px] ${muted}`}>
              « {title} » reste dans ton planning en « À créer ». Tu pourras le créer {renew ? `dès le ${renew}, avec tes ${MONTHLY_CREDITS} nouveaux crédits` : "dès que tu auras des crédits"}. En attendant, tu peux toujours modifier tes textes et préparer tes idées.
            </p>
            <Link href="/dashboard/studio" onClick={onClose} className="rounded-full border border-[var(--cacao)] px-[22px] py-3.5 text-[15px] text-[var(--cacao)] no-underline">
              Retour à ma semaine
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
