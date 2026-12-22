import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { BillingError, billingEnabled, packCheckout, portalUrl, subscriptionCheckout } from "@/lib/studio/billing";
import { getBalance } from "@/lib/studio/credits";

export const dynamic = "force-dynamic";

/** Ce qu'il faut à la fenêtre « Plus de crédits » : vente ouverte, abonnement, renouvellement. */
export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await getBalance(userId);
  return NextResponse.json({ enabled: billingEnabled(), entitled: b.entitled, trial: b.trial, left: b.total, renewsAt: b.renewsAt, included: b.monthlyIncluded });
}

/** Ouvre la page de paiement ou de gestion de Stripe. */
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!billingEnabled()) return NextResponse.json({ error: "Les abonnements ouvrent bientôt." }, { status: 403 });
  const { action, n } = (await req.json().catch(() => ({}))) as { action?: string; n?: number };
  const origin = new URL(req.url).origin;
  try {
    let url: string | null = null;
    if (action === "abonnement") url = await subscriptionCheckout(userId, origin);
    else if (action === "pack") {
      if (!(await getBalance(userId)).entitled) throw new BillingError("Les packs s'ajoutent à un abonnement au studio.");
      url = await packCheckout(userId, Number(n), origin);
    } else if (action === "carte" || action === "resilier" || action === "gerer") url = await portalUrl(userId, action, origin);
    if (!url) return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
    return NextResponse.json({ url });
  } catch (e) {
    if (e instanceof BillingError) return NextResponse.json({ error: e.message }, { status: 409 });
    console.error("[studio] paiement", e);
    return NextResponse.json({ error: "Le paiement n'a pas pu s'ouvrir. Réessaie dans un instant." }, { status: 500 });
  }
}
