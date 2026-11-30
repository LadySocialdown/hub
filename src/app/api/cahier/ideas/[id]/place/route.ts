import { NextResponse } from "next/server";
import { DATE_RE, cahierAuth } from "@/lib/cahier/api";
import { parcoursOf } from "@/lib/cahier/plan";
import { kpiFor } from "@/lib/studio/constants";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Place une idée de la réserve sur un jour du calendrier.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const { id } = await ctx.params;
  const { date } = (await req.json()) as { date?: string };
  if (!date || !DATE_RE.test(date)) return NextResponse.json({ error: "Date invalide." }, { status: 400 });
  const supabase = createServerSupabaseClient();
  const { data: idea } = await supabase.from("cahier_ideas").select("*").eq("id", id).eq("user_id", a.userId).maybeSingle();
  if (!idea) return NextResponse.json({ error: "Idée introuvable." }, { status: 404 });
  const s = a.settings;
  const objective = "Apporter de la valeur";
  const { data, error } = await supabase.from("studio_publications").insert({
    user_id: a.userId, scheduled_date: date, scheduled_time: s.preferred_time, format: "carrousel",
    platforms: s.networks.length ? s.networks : ["Instagram"], pillar: idea.pillar, objective, planned_objective: objective,
    kpi: kpiFor("carrousel", objective), title: idea.title, style: s.default_style, source: "cahier", status: "a_creer",
    parcours: parcoursOf(objective),
  }).select("*").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await supabase.from("cahier_ideas").delete().eq("id", id).eq("user_id", a.userId);
  return NextResponse.json(data);
}
