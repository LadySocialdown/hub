import { NextResponse } from "next/server";
import { MONTH_RE, cahierAuth } from "@/lib/cahier/api";
import { defaultMonth, getCharte, getMonth, getStrategy, listCampaigns, listSeries } from "@/lib/cahier/data";
import { assignAngles, writeIdeas } from "@/lib/cahier/ideas";
import { isoDate, planMonth } from "@/lib/cahier/plan";
import { kpiFor } from "@/lib/studio/constants";
import { GenerationError } from "@/lib/studio/generate";
import { listPublications } from "@/lib/studio/publications";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const maxDuration = 120;

// Calcule le plan du mois et écrit les idées dans le calendrier (gratuit :
// les crédits ne sont utilisés qu'à la création dans le studio).
export async function POST(req: Request) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const { userId, settings } = a;
  const { month, replace } = (await req.json()) as { month?: string; replace?: boolean };
  if (!month || !MONTH_RE.test(month)) return NextResponse.json({ error: "Mois invalide." }, { status: 400 });

  const [y, m] = month.split("-").map(Number);
  const today = isoDate(new Date());
  const start = `${month}-01`;
  const end = isoDate(new Date(y, m, 0));
  if (end < today) return NextResponse.json({ error: "Ce mois est déjà passé." }, { status: 400 });
  const from = start > today ? start : today;

  const [monthRow, strategy, charte, series, campaigns] = await Promise.all([
    getMonth(userId, month), getStrategy(userId), getCharte(userId), listSeries(userId), listCampaigns(userId),
  ]);
  const mo = monthRow ?? defaultMonth(userId, month, settings.posts_per_week);
  const supabase = createServerSupabaseClient();

  if (replace) {
    const { error } = await supabase.from("studio_publications").delete()
      .eq("user_id", userId).eq("source", "cahier").eq("status", "a_creer").gte("scheduled_date", from).lte("scheduled_date", end);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  const existing = await listPublications(userId, start, end);
  const taken = new Set(existing.map((p) => p.scheduled_date));

  const slots = planMonth({
    month, objective: mo.objective, postsPerWeek: mo.posts_per_week, pillars: settings.pillars, tempsForts: mo.temps_forts,
    series, campaigns: campaigns.filter((c) => c.added_at), preferredTime: settings.preferred_time, customRatios: mo.pillar_ratios, week: settings.week_template,
  }).filter((s) => s.date >= from && !taken.has(s.date));

  if (slots.length) {
    try {
      const angled = assignAngles(slots, strategy);
      const ideas = await writeIdeas({ slots: angled, settings, strategy, charte, series, avoid: existing.map((p) => p.title) });
      const rows = angled.map((s, i) => ({
        user_id: userId,
        scheduled_date: s.date,
        scheduled_time: s.time,
        format: s.format,
        platforms: settings.networks.length ? settings.networks : ["Instagram"],
        pillar: s.pillar,
        objective: s.objective,
        planned_objective: s.objective,
        kpi: kpiFor(s.format, s.objective),
        ...ideas[i],
        title: s.campaign_title ?? ideas[i].title,
        style: settings.default_style,
        source: "cahier" as const,
        status: "a_creer" as const,
        series_id: s.series_id ?? null,
        campaign_id: s.campaign_id ?? null,
        parcours: s.parcours,
        problem: s.problem,
        key_message: s.key_message,
      }));
      const { error } = await supabase.from("studio_publications").insert(rows);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    } catch (e) {
      const message = e instanceof GenerationError ? "Les idées n'ont pas pu être écrites. Réessaie dans un instant." : "Le calcul du mois n'a pas abouti.";
      return NextResponse.json({ error: message }, { status: 500 });
    }
  }

  await supabase.from("cahier_months").upsert(
    { user_id: userId, month, objective: mo.objective, posts_per_week: mo.posts_per_week, temps_forts: mo.temps_forts, generated_at: new Date().toISOString(), updated_at: new Date().toISOString() },
    { onConflict: "user_id,month" },
  );
  return NextResponse.json({ publications: await listPublications(userId, start, end), added: slots.length });
}
