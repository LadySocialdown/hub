import { NextResponse } from "next/server";
import { cahierAuth } from "@/lib/cahier/api";
import { campaignStructure } from "@/lib/cahier/campaign";
import { cleanCampaignBase } from "@/lib/cahier/campaign-input";
import { titleSequence } from "@/lib/cahier/campaign-server";
import { getCharte, getStrategy } from "@/lib/cahier/data";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const maxDuration = 60;

// Recalcule toute la séquence (après un changement de durée ou d'offre).
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const { id } = await ctx.params;
  const base = cleanCampaignBase(await req.json());
  if (!base.offer || !base.open_date) return NextResponse.json({ error: "Complète l'offre et la date d'ouverture." }, { status: 400 });
  const [strategy, charte] = await Promise.all([getStrategy(a.userId), getCharte(a.userId)]);
  const items = await titleSequence(campaignStructure(base.teasing_weeks, base.open_days), base.offer, a.settings, strategy, charte);
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase.from("cahier_campaigns").update({ ...base, items }).eq("id", id).eq("user_id", a.userId).select("*").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
