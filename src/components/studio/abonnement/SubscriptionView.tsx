import Link from "next/link";
import { MONTHLY_CREDITS } from "@/lib/studio/constants";
import { SUBSCRIPTION_CENTS, dayMonth, euros } from "@/lib/studio/offers";
import type { StudioInvoice } from "@/lib/studio/billing";
import type { CreditBalance, StudioBilling } from "@/types/studio";
import { btnPrimary, card, muted } from "../ui";
import { ManageButtons } from "./ManageButtons";
import { PackPicker } from "./PackPicker";

export type UsageRow = { id: string; date: string; what: string; delta: number };

const eyebrow = "text-xs font-bold uppercase tracking-[0.1em]";
const h2 = "m-0 font-serif text-[28px] font-semibold text-[var(--cacao)]";

export function SubscriptionView({ enabled, balance, billing, beta, usage, invoices, notice }: {
  enabled: boolean;
  balance: CreditBalance;
  billing: StudioBilling | null;
  beta: string | null;
  usage: UsageRow[];
  /** null : Stripe n'a pas répondu. */
  invoices: StudioInvoice[] | null;
  notice: string | null;
}) {
  const active = billing?.status === "active" || billing?.status === "trialing";
  const unpaid = billing?.status === "past_due" || billing?.status === "unpaid";
  const pct = balance.monthlyIncluded ? Math.round((balance.monthly / balance.monthlyIncluded) * 100) : 0;
  const expiries = balance.packExpiries.slice(0, 2).map((e) => `${e.remaining} jusqu'au ${dayMonth(e.expires_at)}`).join(", ");

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-6 px-4 py-8 md:px-8">
      <div className="flex flex-col gap-1.5">
        <Link href="/dashboard/studio" className="w-fit text-[13px] font-bold uppercase tracking-[0.12em] text-[var(--mocha)] hover:underline">← Retour à ma semaine</Link>
        <h1 className="m-0 font-serif text-[38px] font-semibold leading-[1.05] text-[var(--cacao)] md:text-[48px]">Mon abonnement</h1>
      </div>
      {notice && <div role="status" className="rounded-[14px] bg-[var(--cacao)] px-[18px] py-3.5 text-sm text-[var(--ivoire)]">{notice}</div>}

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[2_1_560px] flex-col gap-5">
          <section aria-label="Mes crédits" className="grid gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-2.5 rounded-[20px] bg-[var(--cacao)] p-[22px] text-[var(--ivoire)]">
              <span className={`${eyebrow} text-[var(--mocha-light)]`}>Crédits du mois</span>
              {balance.unlimited ? (
                <>
                  <span className="font-serif text-[46px] font-bold leading-none">Illimités</span>
                  <span className="text-[13px] text-[var(--mocha-light)]">Compte fondatrice : aucun crédit n&apos;est utilisé.</span>
                </>
              ) : (
                <>
                  <span className="font-serif text-[46px] font-bold leading-none">{balance.monthly} <span className="text-xl">restant{balance.monthly > 1 ? "s" : ""} sur {balance.monthlyIncluded}</span></span>
                  <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-[var(--ivoire)]" style={{ width: `${pct}%` }} /></div>
                  <span className="text-[13px] text-[var(--mocha-light)]">
                    {balance.renewsAt ? `Renouvelés le ${dayMonth(balance.renewsAt)}. Ils ne sont pas reportés.` : balance.entitled ? "Aucun renouvellement prévu." : "Ils arrivent avec ton abonnement."}
                  </span>
                </>
              )}
            </div>
            <div className="flex flex-col gap-2.5 rounded-[20px] border border-[var(--mocha-light)] bg-[var(--ivoire)] p-[22px]">
              <span className={`${eyebrow} text-[var(--mocha)]`}>{balance.trial ? "Crédits d'essai" : "Crédits de packs"}</span>
              <span className="font-serif text-[46px] font-bold leading-none text-[var(--cacao)]">{balance.pack}</span>
              <span className={`text-[13px] ${muted}`}>{balance.trial ? (balance.pack ? `Offerts pour tester le studio. Valables : ${expiries}.` : "Ton essai est terminé. Abonne-toi pour continuer à créer.") : balance.pack ? `Valables : ${expiries}. Utilisés après tes crédits du mois.` : "Un pack sert pour un lancement ou un mois chargé."}</span>
            </div>
          </section>

          <section className={`${card} flex flex-col gap-3.5 p-[22px]`}>
            <h2 className={h2}>Ajouter des crédits</h2>
            <PackPicker enabled={enabled} entitled={balance.entitled} />
          </section>

          <section className={`${card} flex flex-col gap-1 p-[22px]`}>
            <h2 className={`${h2} mb-2`}>Utilisation de mes crédits</h2>
            {usage.length === 0 && <p className={`m-0 text-sm ${muted}`}>Tes créations s&apos;afficheront ici.</p>}
            {usage.map((u) => (
              <div key={u.id} className="flex items-center gap-3 border-t border-[var(--mocha-light)] py-2.5 text-sm">
                <span className={`w-[76px] flex-none ${muted}`}>{u.date}</span>
                <span className="min-w-0 flex-1">{u.what}</span>
                <span className={`flex-none font-bold ${u.delta > 0 ? "text-[#2F4A3A]" : "text-[#8E4E45]"}`}>{u.delta > 0 ? `+${u.delta}` : `−${-u.delta}`}</span>
              </div>
            ))}
          </section>
        </div>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <section className={`${card} flex flex-col gap-2 p-[22px]`}>
            <span className={`${eyebrow} text-[var(--mocha)]`}>Ma formule</span>
            {active || unpaid ? (
              <>
                <span className="font-serif text-[30px] font-bold leading-[1.1] text-[var(--cacao)]">Le Studio · mensuel</span>
                <span className="text-sm">{euros(billing?.price_cents ?? SUBSCRIPTION_CENTS)} par mois</span>
                {unpaid ? (
                  <span role="alert" className="text-sm text-[#8E4E45]">Ton dernier paiement n&apos;est pas passé. Mets ta carte à jour pour recevoir tes crédits.</span>
                ) : billing?.period_end && (
                  <span className={`text-sm ${muted}`}>{billing.cancel_at_period_end ? `Résilié. Tu gardes l'accès jusqu'au ${dayMonth(billing.period_end)}.` : `Prochain paiement le ${dayMonth(billing.period_end)}`}</span>
                )}
                <ManageButtons enabled={enabled} canCancel={!billing?.cancel_at_period_end} />
              </>
            ) : (
              <>
                <span className="font-serif text-[30px] font-bold leading-[1.1] text-[var(--cacao)]">{balance.unlimited ? "Compte fondatrice" : beta ? "Bêta testeuse" : balance.trial ? "Essai du studio" : "Pas encore d'abonnement"}</span>
                <span className={`text-sm ${muted}`}>
                  {balance.unlimited ? "Tu n'as rien à payer." : beta ? `Ton accès est offert jusqu'au ${dayMonth(beta)}.` : `${euros(SUBSCRIPTION_CENTS)} par mois, ${MONTHLY_CREDITS} crédits inclus, sans engagement.`}
                </span>
                {!balance.unlimited && !beta && <Link href="/studio" className={`${btnPrimary} mt-2 no-underline`}>Voir l&apos;abonnement</Link>}
              </>
            )}
          </section>
          <section className={`${card} flex flex-col gap-1 p-[22px]`}>
            <h2 className="m-0 mb-2 font-serif text-[26px] font-semibold text-[var(--cacao)]">Mes factures</h2>
            {invoices === null && <p className={`m-0 text-sm ${muted}`}>Tes factures ne s&apos;affichent pas pour le moment. Recharge la page dans un instant.</p>}
            {invoices?.length === 0 && <p className={`m-0 text-sm ${muted}`}>Aucune facture pour l&apos;instant.</p>}
            {invoices?.map((i) => (
              <div key={i.id} className="flex items-center gap-2.5 border-t border-[var(--mocha-light)] py-2 text-sm">
                <span className="flex-1">{i.label}</span>
                {i.url && <a href={i.url} target="_blank" rel="noopener noreferrer" className="text-[13px] text-[var(--cacao)] underline">Télécharger</a>}
              </div>
            ))}
            <span className={`mt-1.5 text-xs ${muted}`}>TVA non applicable, article 293 B du CGI.</span>
          </section>
        </aside>
      </div>
    </div>
  );
}
