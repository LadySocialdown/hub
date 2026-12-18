import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { withBrand } from "@/lib/cahier/prompt";
import { KPIS } from "@/lib/studio/constants";
import { InsufficientCreditsError, getBalance } from "@/lib/studio/credits";
import { createContent, creationCost } from "@/lib/studio/create";
import { addDays, declineOptions, sourceText } from "@/lib/studio/decline";
import { GenerationError } from "@/lib/studio/generate";
import { getPublication } from "@/lib/studio/publications";
import { getSettings } from "@/lib/studio/settings";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const maxDuration = 60;

/** Décline un contenu déjà créé en un autre format (une déclinaison par appel), ajouté au planning « à relire ». */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const { kind } = (await req.json().catch(() => ({}))) as { kind?: string };
  const src = await getPublication(userId, id);
  if (!src) return NextResponse.json({ error: "Contenu introuvable." }, { status: 404 });
  if (src.status === "a_creer") return NextResponse.json({ error: "Crée d'abord ce contenu avant de le décliner." }, { status: 409 });
  const opt = declineOptions(src.format).find((o) => o.key === kind);
  if (!opt) return NextResponse.json({ error: "Déclinaison inconnue." }, { status: 400 });
  const settings = await getSettings(userId);
  if (!settings) return NextResponse.json({ error: "Enregistre d'abord tes réglages." }, { status: 400 });

  const needed = creationCost(opt.format, opt.frames);
  const balance = await getBalance(userId);
  if (balance.total < needed) return NextResponse.json({ error: "credits", needed, available: balance.total }, { status: 402 });

  const supabase = createServerSupabaseClient();
  const { data: row, error } = await supabase.from("studio_publications").insert({
    user_id: userId,
    scheduled_date: addDays(src.scheduled_date, opt.offset),
    scheduled_time: settings.week_template?.times?.[opt.format] || settings.preferred_time || src.scheduled_time,
    format: opt.format,
    platforms: src.platforms?.length ? src.platforms : ["Instagram"],
    pillar: src.pillar,
    objective: src.objective,
    planned_objective: src.objective,
    kpi: KPIS[src.objective] ?? src.kpi,
    title: opt.title(src.title).slice(0, 140),
    visual_idea: opt.visual,
    problem: src.problem ?? "",
    key_message: src.key_message ?? "",
    parcours: src.parcours ?? null,
    style: src.style,
    source: "declinaison",
    derived_from: src.id,
    content: { derived_text: sourceText(src) },
    status: "a_creer",
  }).select("id").single();
  if (error || !row) return NextResponse.json({ error: "Le contenu n'a pas pu être ajouté au planning." }, { status: 500 });

  try {
    const pub = await getPublication(userId, row.id);
    await createContent(userId, pub!, await withBrand(settings, userId), opt.frames);
    return NextResponse.json({ ok: true, publication: await getPublication(userId, row.id), balance: await getBalance(userId) });
  } catch (e) {
    // La création a échoué : on retire le contenu vide du planning, aucun crédit n'a été pris.
    await supabase.from("studio_publications").delete().eq("id", row.id).eq("user_id", userId).eq("status", "a_creer");
    if (e instanceof InsufficientCreditsError) return NextResponse.json({ error: "credits", needed: e.needed, available: e.available }, { status: 402 });
    const message = e instanceof GenerationError ? e.message : "La déclinaison n'a pas abouti. Réessaie dans un instant.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
