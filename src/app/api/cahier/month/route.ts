import { NextResponse } from "next/server";
import { MONTH_RE, DATE_RE, cahierAuth } from "@/lib/cahier/api";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { MonthObjective } from "@/types/cahier";

// Réglages du mois : objectif, rythme réel, temps forts.
export async function PUT(req: Request) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const b = (await req.json()) as Record<string, unknown>;
  const month = String(b.month ?? "");
  if (!MONTH_RE.test(month)) return NextResponse.json({ error: "Mois invalide." }, { status: 400 });
  const objective: MonthObjective = b.objective === "confiance" || b.objective === "vente" ? b.objective : "visibilite";
  const n = Number(b.posts_per_week);
  const ppw: 3 | 5 | 7 = n === 3 || n === 7 ? n : 5;
  const tf = (Array.isArray(b.temps_forts) ? b.temps_forts : [])
    .filter((t): t is { date: string; label: string } => !!t && typeof t === "object" && DATE_RE.test(String((t as Record<string, unknown>).date)))
    .map((t) => ({ date: t.date, label: String(t.label ?? "").trim().slice(0, 60) }))
    .filter((t) => t.label)
    .slice(0, 8);
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("cahier_months").upsert(
    { user_id: a.userId, month, objective, posts_per_week: ppw, temps_forts: tf, ...(b.reset_ratios ? { pillar_ratios: null } : {}), updated_at: new Date().toISOString() },
    { onConflict: "user_id,month" },
  );
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
