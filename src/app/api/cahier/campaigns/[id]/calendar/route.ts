import { NextResponse } from "next/server";
import { cahierAuth } from "@/lib/cahier/api";
import { syncCampaign } from "@/lib/cahier/campaign-server";
import { getCharte, getStrategy } from "@/lib/cahier/data";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { CahierCampaign } from "@/types/cahier";

export const maxDuration = 120;

// Envoie (ou met à jour) la campagne dans le calendrier.
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const { id } = await ctx.params;
  const supabase = createServerSupabaseClient();
  const { data } = await supabase.from("cahier_campaigns").select("*").eq("id", id).eq("user_id", a.userId).maybeSingle();
  if (!data) return NextResponse.json({ error: "Campagne introuvable." }, { status: 404 });
  const [strategy, charte] = await Promise.all([getStrategy(a.userId), getCharte(a.userId)]);
  try {
    const added = await syncCampaign(a.userId, data as CahierCampaign, a.settings, strategy, charte);
    return NextResponse.json({ added, added_at: new Date().toISOString() });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message || "L'envoi dans le calendrier n'a pas abouti." }, { status: 500 });
  }
}
