import { NextResponse } from "next/server";
import { cahierAuth } from "@/lib/cahier/api";
import { weekCount } from "@/lib/cahier/plan";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { StudioFormat, WeekTemplate } from "@/types/studio";

const FORMATS: StudioFormat[] = ["carrousel", "story", "reel"];
const TIME = /^([01]?\d|2[0-3]):[0-5]\d$/;

// Semaine type : jours de publication, format de chaque jour, heure de chaque format.
export async function PUT(req: Request) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const b = (await req.json()) as { week?: Partial<WeekTemplate> };
  const days: Record<string, StudioFormat[]> = {};
  for (let d = 0; d <= 6; d++) {
    const list = b.week?.days?.[String(d)];
    const f = Array.isArray(list) ? FORMATS.filter((x) => list.includes(x)) : [];
    if (f.length) days[String(d)] = f;
  }
  const t = b.week?.times ?? ({} as Record<string, string>);
  const times = Object.fromEntries(FORMATS.map((f) => [f, TIME.test(String(t[f] ?? "")) ? String(t[f]) : f === "reel" ? "12:00" : f === "story" ? "9:00" : a.settings.preferred_time])) as Record<StudioFormat, string>;
  const week: WeekTemplate = { days, times };
  const count = weekCount(week);
  if (!count) return NextResponse.json({ error: "Choisis au moins un jour de publication." }, { status: 400 });
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("studio_settings")
    .update({ week_template: week, posts_per_week: Math.min(14, count), updated_at: new Date().toISOString() })
    .eq("user_id", a.userId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
