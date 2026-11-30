import { NextResponse } from "next/server";
import { cahierAuth } from "@/lib/cahier/api";
import { SERIES_TEMPLATES } from "@/lib/cahier/series";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Crée une série, depuis un modèle ou à partir d'un nom.
export async function POST(req: Request) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const b = (await req.json()) as { template?: string; name?: string };
  const t = SERIES_TEMPLATES.find((x) => x.key === b.template);
  const pillars = a.settings.pillars;
  const row = t
    ? { name: t.name, description: t.description, weekday: t.weekday, format: t.format, pillar: pillars[Math.min(t.pillarIndex, pillars.length - 1)]?.name ?? "", objective: t.objective }
    : { name: String(b.name ?? "").trim().slice(0, 80), description: "", weekday: 1, format: "carrousel" as const, pillar: pillars[0]?.name ?? "", objective: "Apporter de la valeur" };
  if (!row.name) return NextResponse.json({ error: "Donne un nom à ta série." }, { status: 400 });
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase.from("cahier_series").insert({ user_id: a.userId, ...row, active: true, ideas: [] }).select("*").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
