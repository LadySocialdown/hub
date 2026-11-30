import { NextResponse } from "next/server";
import { cahierAuth } from "@/lib/cahier/api";
import { campaignStructure } from "@/lib/cahier/campaign";
import { cleanCampaignBase } from "@/lib/cahier/campaign-input";
import { titleSequence } from "@/lib/cahier/campaign-server";
import { getCharte, getStrategy } from "@/lib/cahier/data";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const maxDuration = 60;

// Crée une campagne et propose sa séquence complète (titres écrits pour l'offre).
export async function POST(req: Request) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const base = cleanCampaignBase(await req.json());
  if (!base.offer) return NextResponse.json({ error: "Écris ce que tu lances." }, { status: 400 });
  if (!base.open_date) return NextResponse.json({ error: "Choisis la date d'ouverture." }, { status: 400 });
  const [strategy, charte] = await Promise.all([getStrategy(a.userId), getCharte(a.userId)]);
  const items = await titleSequence(campaignStructure(base.teasing_weeks, base.open_days), base.offer, a.settings, strategy, charte);
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase.from("cahier_campaigns").insert({ user_id: a.userId, ...base, items }).select("*").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
