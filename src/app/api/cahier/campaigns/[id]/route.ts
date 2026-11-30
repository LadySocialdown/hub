import { NextResponse } from "next/server";
import { cahierAuth } from "@/lib/cahier/api";
import { cleanCampaignBase, cleanItems } from "@/lib/cahier/campaign-input";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Enregistrement automatique de la campagne (offre, dates, séquence modifiée).
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const { id } = await ctx.params;
  const b = (await req.json()) as Record<string, unknown>;
  const base = cleanCampaignBase(b);
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("cahier_campaigns").update({
    ...(base.offer ? { offer: base.offer } : {}), ...(base.open_date ? { open_date: base.open_date } : {}),
    teasing_weeks: base.teasing_weeks, open_days: base.open_days, items: cleanItems(b.items),
  }).eq("id", id).eq("user_id", a.userId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const { id } = await ctx.params;
  const supabase = createServerSupabaseClient();
  await supabase.from("studio_publications").delete().eq("user_id", a.userId).eq("campaign_id", id).eq("status", "a_creer");
  const { error } = await supabase.from("cahier_campaigns").delete().eq("id", id).eq("user_id", a.userId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
