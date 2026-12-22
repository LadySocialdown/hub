import "server-only";
import { clerkClient } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { isAdminEmail } from "@/lib/auth";
import { getBetaStatus, primaryEmail } from "@/lib/beta";
import { billingEnabled, billingVisible, getFreshBilling, isActive } from "@/lib/studio/billing";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { MONTHLY_CREDITS, PACK_VALIDITY_MONTHS, TRIAL_CREDITS } from "@/lib/studio/constants";
import type { CreditBalance, CreditLedgerRow } from "@/types/studio";

export class InsufficientCreditsError extends Error {
  constructor(public needed: number, public available: number) {
    super(`Crédits insuffisants : ${needed} nécessaires, ${available} disponibles.`);
  }
}

function currentPeriod(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function endOfMonth(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 1).toISOString();
}

/** Compte de la fondatrice (ADMIN_EMAIL) : crédits illimités. */
const founderCache = new Map<string, boolean>();
export async function isFounder(userId: string): Promise<boolean> {
  if (founderCache.has(userId)) return founderCache.get(userId)!;
  try {
    const user = await (await clerkClient()).users.getUser(userId);
    const email = user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId)?.emailAddress;
    const yes = isAdminEmail(email);
    founderCache.set(userId, yes);
    return yes;
  } catch {
    return false;
  }
}

/** Cookie de la « vue élève » : la fondatrice voit et utilise la plateforme comme une élève. */
export const VIEW_COOKIE = "lsd_vue";

/** Crédits illimités : compte fondatrice, sauf en vue élève. */
export async function founderMode(userId: string): Promise<{ founder: boolean; unlimited: boolean }> {
  const founder = await isFounder(userId);
  if (!founder) return { founder: false, unlimited: false };
  let eleve = false;
  try {
    eleve = (await cookies()).get(VIEW_COOKIE)?.value === "eleve";
  } catch {
    eleve = false;
  }
  return { founder: true, unlimited: !eleve };
}

/** Période de crédits en cours. `renews` : 20 nouveaux crédits sont prévus à la fin. */
type CreditPeriod = { key: string; end: string; entitled: boolean; renews: boolean; trial?: boolean };

/**
 * Qui reçoit les crédits du mois : tout le monde tant que la vente n'est pas ouverte,
 * puis les abonnées (à la date de leur paiement), les bêta testeuses et la fondatrice
 * (au 1er du mois).
 */
async function creditPeriod(userId: string): Promise<CreditPeriod> {
  const calendar = { key: currentPeriod(), end: endOfMonth(), entitled: true, renews: true };
  if (!billingEnabled()) return calendar;
  const b = await getFreshBilling(userId);
  if (b && isActive(b) && b.period_start && b.period_end) {
    return { key: b.period_start.slice(0, 10), end: b.period_end, entitled: true, renews: !b.cancel_at_period_end };
  }
  if (await isFounder(userId)) return calendar;
  const beta = await getBetaStatus(userId);
  if (beta.beta) return { ...calendar, renews: !!beta.until && beta.until >= calendar.end.slice(0, 10) };
  // L'essai est réservé aux élèves qui n'ont jamais eu d'abonnement ni d'accès bêta.
  const trial = !b?.stripe_sub_id && !beta.until && (await ensureTrial(userId));
  return { ...calendar, entitled: false, renews: false, trial };
}

/** Élève d'une formation ou d'un mentorat (accès ouvert, ou dossier CPF financé). */
async function isStudent(userId: string): Promise<boolean> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase.from("course_enrollments").select("id").eq("user_id", userId).limit(1);
  if (error) throw new Error(error.message);
  if (data?.length) return true;
  const email = await primaryEmail(userId);
  if (!email) return false;
  const { data: cpf } = await supabase.from("cpf_students").select("id").eq("email", email).in("statut_dossier", ["valide", "termine"]).limit(1);
  return !!cpf?.length;
}

/** Verse les crédits d'essai d'une élève, une seule fois dans la vie du compte. */
async function ensureTrial(userId: string): Promise<boolean> {
  const supabase = createServerSupabaseClient();
  // La clé unique des paiements garantit aussi le versement unique de l'essai.
  const key = `essai_${userId}`;
  const { data } = await supabase.from("studio_credit_ledger").select("id").eq("stripe_session_id", key).limit(1);
  if (data?.length) return true;
  if (!(await isStudent(userId))) return false;
  const expires = new Date();
  expires.setMonth(expires.getMonth() + PACK_VALIDITY_MONTHS);
  const { error } = await supabase.from("studio_credit_ledger").insert({
    user_id: userId, delta: TRIAL_CREDITS, bucket: "pack", reason: "Crédits d'essai offerts",
    expires_at: expires.toISOString(), stripe_session_id: key,
  });
  if (error && error.code !== "23505") throw new Error(error.message);
  return true;
}

/** Verse les 20 crédits du mois s'ils ne l'ont pas encore été (idempotent). */
export async function ensureMonthlyGrant(userId: string): Promise<CreditPeriod> {
  const p = await creditPeriod(userId);
  if (!p.entitled) return p;
  const supabase = createServerSupabaseClient();
  const period = p.key;
  const { data } = await supabase
    .from("studio_credit_ledger")
    .select("id")
    .eq("user_id", userId)
    .eq("bucket", "mensuel")
    .eq("period", period)
    .gt("delta", 0)
    .limit(1);
  if (data && data.length) return p;
  const { error } = await supabase.from("studio_credit_ledger").insert({
    user_id: userId,
    delta: MONTHLY_CREDITS,
    bucket: "mensuel",
    reason: "Crédits du mois",
    period,
    expires_at: p.end,
  });
  // 23505 : déjà versé par une requête concurrente.
  if (error && error.code !== "23505") throw new Error(error.message);
  return p;
}

async function loadLedger(userId: string): Promise<CreditLedgerRow[]> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("studio_credit_ledger")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as CreditLedgerRow[];
}

function computeBalance(rows: CreditLedgerRow[], p: CreditPeriod) {
  const period = p.key;
  const now = Date.now();
  const monthlyRows = rows.filter((r) => r.bucket === "mensuel" && r.period === period);
  const monthlyGranted = monthlyRows.filter((r) => r.delta > 0).reduce((a, r) => a + r.delta, 0);
  const monthlyUsed = -monthlyRows.filter((r) => r.delta < 0).reduce((a, r) => a + r.delta, 0);
  const lots = rows
    .filter((r) => r.bucket === "pack" && r.delta > 0 && (!r.expires_at || new Date(r.expires_at).getTime() > now))
    .map((lot) => {
      const used = -rows.filter((r) => r.lot_id === lot.id && r.delta < 0).reduce((a, r) => a + r.delta, 0);
      return { id: lot.id, remaining: Math.max(0, lot.delta - used), expires_at: lot.expires_at ?? "" };
    })
    .filter((l) => l.remaining > 0)
    .sort((a, b) => (a.expires_at < b.expires_at ? -1 : 1));
  const monthly = Math.max(0, monthlyGranted - monthlyUsed);
  const pack = lots.reduce((a, l) => a + l.remaining, 0);
  return { monthly, monthlyUsed, monthlyIncluded: monthlyGranted || (p.entitled ? MONTHLY_CREDITS : 0), lots, pack, period };
}

export async function getBalance(userId: string): Promise<CreditBalance> {
  const p = await ensureMonthlyGrant(userId);
  const b = computeBalance(await loadLedger(userId), p);
  const { founder, unlimited } = await founderMode(userId);
  return {
    unlimited,
    founder,
    monthly: b.monthly,
    monthlyIncluded: b.monthlyIncluded,
    monthlyUsed: b.monthlyUsed,
    pack: b.pack,
    packExpiries: b.lots.map((l) => ({ remaining: l.remaining, expires_at: l.expires_at })),
    total: unlimited ? 9999 : b.monthly + b.pack,
    renewsAt: p.renews ? p.end : null,
    entitled: p.entitled,
    trial: !!p.trial,
    billing: billingVisible(),
  };
}

/**
 * Débite `count` crédits : d'abord ceux du mois, puis les packs les plus proches
 * de l'expiration. Lève InsufficientCreditsError si le solde ne suffit pas.
 */
export async function consumeCredits(userId: string, count: number, publicationId: string | null, reason: string) {
  if (count <= 0) return;
  if ((await founderMode(userId)).unlimited) return;
  const b = computeBalance(await loadLedger(userId), await ensureMonthlyGrant(userId));
  const available = b.monthly + b.pack;
  if (available < count) throw new InsufficientCreditsError(count, available);

  const rows: {
    user_id: string; delta: number; bucket: "mensuel" | "pack"; reason: string;
    publication_id: string | null; period?: string; lot_id?: string;
  }[] = [];
  let left = count;
  const fromMonthly = Math.min(left, b.monthly);
  if (fromMonthly > 0) {
    rows.push({ user_id: userId, delta: -fromMonthly, bucket: "mensuel", reason, publication_id: publicationId, period: b.period });
    left -= fromMonthly;
  }
  for (const lot of b.lots) {
    if (left <= 0) break;
    const take = Math.min(left, lot.remaining);
    rows.push({ user_id: userId, delta: -take, bucket: "pack", reason, publication_id: publicationId, lot_id: lot.id });
    left -= take;
  }
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("studio_credit_ledger").insert(rows);
  if (error) throw new Error(error.message);
}

/** Crédits déjà débités pour une publication. */
export async function creditsUsedFor(userId: string, publicationId: string) {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("studio_credit_ledger")
    .select("delta")
    .eq("user_id", userId)
    .eq("publication_id", publicationId);
  if (error) throw new Error(error.message);
  return -(data ?? []).filter((r) => r.delta < 0).reduce((a, r) => a + r.delta, 0);
}
