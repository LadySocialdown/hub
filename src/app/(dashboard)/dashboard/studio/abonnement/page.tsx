import { auth } from "@clerk/nextjs/server";
import { notFound, redirect } from "next/navigation";
import { SubscriptionView, type UsageRow } from "@/components/studio/abonnement/SubscriptionView";
import { getBetaStatus } from "@/lib/beta";
import { billingEnabled, billingVisible, confirmReturn, getBilling, listInvoices, refreshBilling } from "@/lib/studio/billing";
import { getBalance } from "@/lib/studio/credits";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mon abonnement · Studio de création" };

async function usageRows(userId: string): Promise<UsageRow[]> {
  const supabase = createServerSupabaseClient();
  const { data: rows } = await supabase.from("studio_credit_ledger").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(20);
  const ids = [...new Set((rows ?? []).map((r) => r.publication_id).filter((x): x is string => !!x))];
  const { data: pubs } = ids.length ? await supabase.from("studio_publications").select("id, title").in("id", ids) : { data: [] };
  const titles = new Map((pubs ?? []).map((p) => [p.id, p.title.replace(/\*+/g, "")]));
  return (rows ?? []).map((r) => ({
    id: r.id,
    date: new Date(r.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" }),
    what: [r.reason, r.publication_id && titles.get(r.publication_id)].filter(Boolean).join(" · "),
    delta: r.delta,
  }));
}

export default async function AbonnementPage({ searchParams }: { searchParams: Promise<{ session?: string; maj?: string }> }) {
  const { userId } = await auth();
  if (!userId) redirect("/connexion");
  if (!billingVisible()) notFound();
  const enabled = billingEnabled();
  const sp = await searchParams;

  let notice: string | null = null;
  if (enabled && sp.session) {
    const r = await confirmReturn(userId, sp.session);
    if (r && !r.paid) notice = "Ton paiement est en cours. Tes crédits arrivent dès qu'il est validé.";
    else if (r?.type === "studio_pack") notice = `${r.credits} crédits ajoutés. Ta facture arrive dans « Mes factures ».`;
    else if (r) notice = "Bienvenue dans le studio. Tes crédits du mois sont prêts.";
  } else if (enabled && sp.maj) {
    await refreshBilling(userId).catch((e) => console.error("[studio] mise à jour de l'abonnement", e));
  }

  // Le solde d'abord : il met l'abonnement à jour et verse les crédits de la période.
  const balance = await getBalance(userId);
  const [billing, beta, usage] = await Promise.all([enabled ? getBilling(userId) : null, getBetaStatus(userId), usageRows(userId)]);
  const invoices = billing ? await listInvoices(billing.stripe_customer_id).catch(() => null) : [];
  return <SubscriptionView enabled={enabled} balance={balance} billing={billing} beta={beta.beta ? beta.until : null} usage={usage} invoices={invoices} notice={notice} />;
}
