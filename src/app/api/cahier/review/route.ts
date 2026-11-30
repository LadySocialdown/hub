import { NextResponse } from "next/server";
import { MONTH_RE, cahierAuth } from "@/lib/cahier/api";
import { defaultMonth, getMonth } from "@/lib/cahier/data";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const txt = (v: unknown) => String(v ?? "").slice(0, 2000);

// Ressenti de la revue (PUT) et application de la répartition proposée au mois suivant (POST).
export async function PUT(req: Request) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const b = (await req.json()) as { month?: string; best?: string; missed?: string; adjust?: string };
  if (!b.month || !MONTH_RE.test(b.month)) return NextResponse.json({ error: "Mois invalide." }, { status: 400 });
  const cur = (await getMonth(a.userId, b.month)) ?? defaultMonth(a.userId, b.month, a.settings.posts_per_week);
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("cahier_months").upsert({
    user_id: a.userId, month: b.month, objective: cur.objective, posts_per_week: cur.posts_per_week, temps_forts: cur.temps_forts,
    review: { best: txt(b.best), missed: txt(b.missed), adjust: txt(b.adjust) }, updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,month" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function POST(req: Request) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const b = (await req.json()) as { month?: string; ratios?: Record<string, number> };
  if (!b.month || !MONTH_RE.test(b.month)) return NextResponse.json({ error: "Mois invalide." }, { status: 400 });
  const ratios: Record<string, number> = {};
  for (const p of a.settings.pillars) {
    const v = Number(b.ratios?.[p.name]);
    if (!Number.isFinite(v) || v < 0 || v > 100) return NextResponse.json({ error: "Répartition invalide." }, { status: 400 });
    ratios[p.name] = Math.round(v);
  }
  const cur = (await getMonth(a.userId, b.month)) ?? defaultMonth(a.userId, b.month, a.settings.posts_per_week);
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("cahier_months").upsert({
    user_id: a.userId, month: b.month, objective: cur.objective, posts_per_week: cur.posts_per_week, temps_forts: cur.temps_forts,
    pillar_ratios: ratios, updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,month" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
