import "server-only";
import { clerkClient } from "@clerk/nextjs/server";
import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { PACK_VALIDITY_MONTHS } from "@/lib/studio/constants";
import { PACKS, SUBSCRIPTION_CENTS } from "@/lib/studio/offers";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { StudioBilling } from "@/types/studio";

const VAT_NOTE = "TVA non applicable, article 293 B du CGI.";

/** Vente ouverte : tant que STUDIO_BILLING ne vaut pas « on », rien ne change pour les élèves. */
export const billingEnabled = () => process.env.STUDIO_BILLING === "on";
/** Écrans visibles : vente ouverte, ou site de test. */
export const billingVisible = () => billingEnabled() || process.env.VERCEL_ENV !== "production";

/** Seuls ces statuts donnent droit aux crédits du mois. */
export const isActive = (b: StudioBilling | null) => b?.status === "active" || b?.status === "trialing";

export async function getBilling(userId: string): Promise<StudioBilling | null> {
  const { data, error } = await createServerSupabaseClient().from("studio_billing").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  return data as StudioBilling | null;
}

/** Abonnement à jour. Si la période est dépassée, on relit Stripe au cas où un webhook aurait été manqué. */
export async function getFreshBilling(userId: string): Promise<StudioBilling | null> {
  const b = await getBilling(userId);
  if (!b?.stripe_sub_id || !isActive(b) || !b.period_end || new Date(b.period_end).getTime() > Date.now()) return b;
  try {
    await syncSubscription(await getStripe().subscriptions.retrieve(b.stripe_sub_id));
    return await getBilling(userId);
  } catch (e) {
    console.error("[studio] relecture de l'abonnement impossible", e);
    return b;
  }
}

/** Recopie l'état d'un abonnement Stripe. Renvoie false si ce n'est pas un abonnement au studio. */
export async function syncSubscription(sub: Stripe.Subscription): Promise<boolean> {
  if (sub.metadata?.type !== "studio_abonnement") return false;
  const userId = sub.metadata.clerk_user_id;
  const item = sub.items.data[0];
  if (!userId || !item) return false;
  const current = await getBilling(userId);
  // Un ancien abonnement terminé ne doit pas effacer celui qui l'a remplacé.
  const live = sub.status === "active" || sub.status === "trialing";
  if (current?.stripe_sub_id && current.stripe_sub_id !== sub.id && isActive(current) && !live) return true;
  const { error } = await createServerSupabaseClient().from("studio_billing").upsert({
    user_id: userId,
    stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
    stripe_sub_id: sub.id,
    status: sub.status,
    period_start: new Date(item.current_period_start * 1000).toISOString(),
    period_end: new Date(item.current_period_end * 1000).toISOString(),
    cancel_at_period_end: sub.cancel_at_period_end || !!sub.cancel_at,
    price_cents: item.price.unit_amount,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (error) throw new Error(error.message);
  return true;
}

/** Verse les crédits d'un pack payé. Rejouable sans risque : un seul versement par paiement. */
async function grantPack(session: Stripe.Checkout.Session) {
  if (session.payment_status !== "paid") return;
  const userId = session.metadata?.clerk_user_id;
  const credits = Number(session.metadata?.credits);
  if (!userId || !Number.isInteger(credits) || credits <= 0) return;
  const paid = new Date(session.created * 1000);
  const expires = new Date(paid);
  expires.setUTCMonth(expires.getUTCMonth() + PACK_VALIDITY_MONTHS);
  // 31 août + 6 mois : on reste sur le dernier jour de février.
  if (expires.getUTCDate() !== paid.getUTCDate()) expires.setUTCDate(0);
  const { error } = await createServerSupabaseClient().from("studio_credit_ledger").insert({
    user_id: userId,
    delta: credits,
    bucket: "pack",
    reason: `Achat d'un pack de ${credits} crédits`,
    expires_at: expires.toISOString(),
    stripe_session_id: session.id,
  });
  if (error && error.code !== "23505") throw new Error(error.message);
}

/** Traite un paiement terminé. Renvoie false si le paiement ne concerne pas le studio. */
export async function fulfillStudioCheckout(session: Stripe.Checkout.Session): Promise<boolean> {
  if (session.metadata?.type === "studio_pack") {
    await grantPack(session);
    return true;
  }
  if (session.metadata?.type === "studio_abonnement") {
    const id = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
    if (id) await syncSubscription(await getStripe().subscriptions.retrieve(id));
    return true;
  }
  return false;
}

/** Au retour de Stripe : crédits et abonnement sont à jour sans attendre le webhook. */
export async function confirmReturn(userId: string, sessionId: string) {
  try {
    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    if (session.metadata?.clerk_user_id !== userId || session.status !== "complete") return null;
    await fulfillStudioCheckout(session);
    return { type: session.metadata.type, credits: Number(session.metadata.credits) || 0, paid: session.payment_status !== "unpaid" };
  } catch (e) {
    console.error("[studio] confirmation du paiement impossible", e);
    return null;
  }
}

async function getOrCreateCustomer(userId: string): Promise<string> {
  const existing = await getBilling(userId);
  if (existing) return existing.stripe_customer_id;
  const user = await (await clerkClient()).users.getUser(userId);
  const email = user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId)?.emailAddress;
  const customer = await getStripe().customers.create({
    email,
    name: [user.firstName, user.lastName].filter(Boolean).join(" ") || undefined,
    preferred_locales: ["fr"],
    invoice_settings: { footer: VAT_NOTE },
    metadata: { clerk_user_id: userId },
  }, { idempotencyKey: `studio-client-${userId}` });
  const { error } = await createServerSupabaseClient().from("studio_billing").insert({ user_id: userId, stripe_customer_id: customer.id });
  if (error && error.code !== "23505") throw new Error(error.message);
  return customer.id;
}

/** Retrouve le tarif Stripe par sa clé, ou le crée. Un nouveau montant crée un nouveau tarif. */
async function getOrCreatePrice(key: string, cents: number, name: string, monthly: boolean) {
  const stripe = getStripe();
  const lookup = `${key}_${cents}`;
  const found = await stripe.prices.list({ lookup_keys: [lookup], active: true, limit: 1 });
  if (found.data[0]) return found.data[0].id;
  const price = await stripe.prices.create({
    currency: "eur",
    unit_amount: cents,
    lookup_key: lookup,
    product_data: { name },
    ...(monthly ? { recurring: { interval: "month" as const } } : {}),
  });
  return price.id;
}

const PAGE = "/dashboard/studio/abonnement";
const CONSENT = "En payant, tu acceptes les conditions générales de vente et tu demandes un accès immédiat au studio.";

export class BillingError extends Error {}

export async function subscriptionCheckout(userId: string, origin: string) {
  const stripe = getStripe();
  const customer = await getOrCreateCustomer(userId);
  const subs = await stripe.subscriptions.list({ customer, status: "all", limit: 20 });
  if (subs.data.some((s) => s.metadata?.type === "studio_abonnement" && !["canceled", "incomplete", "incomplete_expired"].includes(s.status))) {
    throw new BillingError("Tu as déjà un abonnement au studio. Tu peux le gérer depuis « Mon abonnement ».");
  }
  const metadata = { type: "studio_abonnement", clerk_user_id: userId };
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer,
    locale: "fr",
    line_items: [{ price: await getOrCreatePrice("studio_mensuel", SUBSCRIPTION_CENTS, "Le Studio Lady Socialdown", true), quantity: 1 }],
    metadata,
    subscription_data: { metadata },
    custom_text: { submit: { message: CONSENT } },
    success_url: `${origin}${PAGE}?session={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/studio`,
  });
  return session.url;
}

export async function packCheckout(userId: string, n: number, origin: string) {
  const pack = PACKS.find((p) => p.n === n);
  if (!pack) throw new BillingError("Ce pack n'existe pas.");
  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    customer: await getOrCreateCustomer(userId),
    locale: "fr",
    line_items: [{ price: await getOrCreatePrice(`studio_pack_${pack.n}`, pack.cents, `Pack de ${pack.n} crédits, Le Studio`, false), quantity: 1 }],
    metadata: { type: "studio_pack", clerk_user_id: userId, credits: String(pack.n) },
    invoice_creation: { enabled: true, invoice_data: { footer: VAT_NOTE } },
    custom_text: { submit: { message: CONSENT } },
    success_url: `${origin}${PAGE}?session={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}${PAGE}`,
  });
  return session.url;
}

async function portalConfiguration() {
  const stripe = getStripe();
  const list = await stripe.billingPortal.configurations.list({ active: true, limit: 100 });
  const mine = list.data.find((c) => c.metadata?.type === "studio");
  if (mine) return mine.id;
  const created = await stripe.billingPortal.configurations.create({
    metadata: { type: "studio" },
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: "at_period_end" },
    },
  });
  return created.id;
}

/** Page sécurisée de Stripe : changer de carte ou résilier (fin de la période en cours). */
export async function portalUrl(userId: string, action: "carte" | "resilier" | "gerer", origin: string) {
  const b = await getBilling(userId);
  if (!b) throw new BillingError("Aucun paiement enregistré pour l'instant.");
  const back = `${origin}${PAGE}`;
  const session = await getStripe().billingPortal.sessions.create({
    customer: b.stripe_customer_id,
    configuration: await portalConfiguration(),
    locale: "fr",
    return_url: back,
    ...(action === "carte" ? { flow_data: { type: "payment_method_update" as const } } : {}),
    ...(action === "resilier" && b.stripe_sub_id
      ? { flow_data: { type: "subscription_cancel" as const, subscription_cancel: { subscription: b.stripe_sub_id }, after_completion: { type: "redirect" as const, redirect: { return_url: `${back}?maj=1` } } } }
      : {}),
  });
  return session.url;
}

/** Relit l'abonnement chez Stripe, au retour de la page de résiliation. */
export async function refreshBilling(userId: string) {
  const b = await getBilling(userId);
  if (b?.stripe_sub_id) await syncSubscription(await getStripe().subscriptions.retrieve(b.stripe_sub_id));
}

export type StudioInvoice = { id: string; label: string; url: string | null };

export async function listInvoices(customerId: string): Promise<StudioInvoice[]> {
  const { data } = await getStripe().invoices.list({ customer: customerId, status: "paid", limit: 24 });
  return data.map((i) => ({
    id: i.id ?? i.number ?? String(i.created),
    label: `${i.parent?.subscription_details ? "Abonnement" : "Pack de crédits"} · ${new Date(i.created * 1000).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" })}`,
    url: i.invoice_pdf ?? i.hosted_invoice_url ?? null,
  }));
}
