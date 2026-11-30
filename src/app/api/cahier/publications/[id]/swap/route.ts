import { NextResponse } from "next/server";
import { cahierAuth } from "@/lib/cahier/api";
import { getCharte, getStrategy, listSeries } from "@/lib/cahier/data";
import { writeIdeas } from "@/lib/cahier/ideas";
import { parcoursOf } from "@/lib/cahier/plan";
import { GenerationError } from "@/lib/studio/generate";
import { getPublication, listPublications } from "@/lib/studio/publications";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const maxDuration = 60;

// « Proposer une autre idée » pour un créneau pas encore créé dans le studio.
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const { id } = await ctx.params;
  const pub = await getPublication(a.userId, id);
  if (!pub) return NextResponse.json({ error: "Contenu introuvable." }, { status: 404 });
  if (pub.status !== "a_creer") return NextResponse.json({ error: "Ce contenu est déjà créé : modifie-le dans le studio." }, { status: 400 });

  const [y, m] = pub.scheduled_date.split("-").map(Number);
  const [strategy, charte, series, monthPubs] = await Promise.all([
    getStrategy(a.userId), getCharte(a.userId), listSeries(a.userId),
    listPublications(a.userId, `${y}-${String(m).padStart(2, "0")}-01`, `${y}-${String(m).padStart(2, "0")}-31`),
  ]);
  try {
    const [idea] = await writeIdeas({
      slots: [{
        date: pub.scheduled_date, time: pub.scheduled_time, format: pub.format, pillar: pub.pillar, objective: pub.objective,
        parcours: pub.parcours ?? parcoursOf(pub.objective), source: "cahier", series_id: pub.series_id ?? undefined,
        problem: pub.problem ?? "", key_message: pub.key_message ?? "",
      }],
      settings: a.settings, strategy, charte, series, avoid: monthPubs.map((p) => p.title),
    });
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase.from("studio_publications").update({ ...idea, updated_at: new Date().toISOString() })
      .eq("id", pub.id).eq("user_id", a.userId).select("*").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json({ error: e instanceof GenerationError ? "Pas de nouvelle idée pour l'instant, réessaie dans un instant." : "La suggestion n'a pas abouti." }, { status: 500 });
  }
}
