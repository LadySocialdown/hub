import { NextResponse } from "next/server";
import { cahierAuth } from "@/lib/cahier/api";
import { getPublication } from "@/lib/studio/publications";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ContentStats } from "@/types/cahier";
import type { StudioPublication } from "@/types/studio";

const KEYS: (keyof ContentStats)[] = ["reach", "saves", "shares", "comments", "profile_visits", "messages"];

// Résultats d'une publication : chiffres, objectif atteint, publiée ou non.
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const { id } = await ctx.params;
  const pub = await getPublication(a.userId, id);
  if (!pub) return NextResponse.json({ error: "Contenu introuvable." }, { status: 404 });
  const b = (await req.json()) as { stats?: ContentStats; source?: string; objective_reached?: boolean | null; published?: boolean };
  const patch: Partial<StudioPublication> = { updated_at: new Date().toISOString() };
  if (b.stats) {
    const stats: ContentStats = {};
    for (const k of KEYS) {
      const v = b.stats[k];
      stats[k] = typeof v === "number" && v >= 0 && v < 1e9 ? Math.round(v) : null;
    }
    patch.stats = stats;
    patch.stats_source = b.source === "capture" ? "capture" : "manuel";
    patch.status = "publie";
  }
  if (b.objective_reached === null || typeof b.objective_reached === "boolean") patch.objective_reached = b.objective_reached;
  if (b.published === true) patch.status = "publie";
  if (b.published === false && pub.status === "publie") patch.status = "cree";
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase.from("studio_publications").update(patch).eq("id", id).eq("user_id", a.userId).select("*").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
