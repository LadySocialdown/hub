import { NextResponse } from "next/server";
import { cahierAuth } from "@/lib/cahier/api";
import { cleanList } from "@/lib/cahier/data";
import { OBJECTIVES } from "@/lib/cahier/plan";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { CahierSeries } from "@/types/cahier";

// Modifie une série (enregistrement automatique depuis la page Séries).
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const { id } = await ctx.params;
  const b = (await req.json()) as Partial<CahierSeries>;
  const patch: Partial<CahierSeries> = {};
  if (typeof b.name === "string" && b.name.trim()) patch.name = b.name.trim().slice(0, 80);
  if (typeof b.description === "string") patch.description = b.description.slice(0, 200);
  if (typeof b.weekday === "number" && b.weekday >= 0 && b.weekday <= 6) patch.weekday = b.weekday;
  if (b.format === "carrousel" || b.format === "story" || b.format === "reel") patch.format = b.format;
  if (typeof b.pillar === "string" && a.settings.pillars.some((p) => p.name === b.pillar)) patch.pillar = b.pillar;
  if (typeof b.objective === "string" && (OBJECTIVES as readonly string[]).includes(b.objective)) patch.objective = b.objective;
  if (typeof b.active === "boolean") patch.active = b.active;
  if (b.ideas !== undefined) patch.ideas = cleanList(b.ideas, 30, 160);
  if (b.frequency === "hebdo" || b.frequency === "bimensuel" || b.frequency === "mensuel") patch.frequency = b.frequency;
  if (Array.isArray(b.month_weeks)) patch.month_weeks = b.month_weeks.map(Number).filter((n) => [1, 2, 3, 4, -1].includes(n)).slice(0, 2);
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("cahier_series").update(patch).eq("id", id).eq("user_id", a.userId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const { id } = await ctx.params;
  const supabase = createServerSupabaseClient();
  // Les épisodes déjà créés restent dans le calendrier ; ceux à créer sont retirés.
  await supabase.from("studio_publications").delete().eq("user_id", a.userId).eq("series_id", id).eq("status", "a_creer");
  const { error } = await supabase.from("cahier_series").delete().eq("id", id).eq("user_id", a.userId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
