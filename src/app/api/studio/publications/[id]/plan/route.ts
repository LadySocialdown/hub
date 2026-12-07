import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { withBrand } from "@/lib/cahier/prompt";
import { GenerationError, generatePlan } from "@/lib/studio/generate";
import { getPublication } from "@/lib/studio/publications";
import { getSettings } from "@/lib/studio/settings";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const maxDuration = 60;

// Écrit le contenu d'une idée (slides, script du reel ou visuels de la story) avant sa création. Gratuit.
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const pub = await getPublication(userId, id);
  if (!pub) return NextResponse.json({ error: "Contenu introuvable." }, { status: 404 });
  if (pub.status !== "a_creer") return NextResponse.json({ error: "Ce contenu est déjà créé : modifie-le directement." }, { status: 409 });
  const settings = await getSettings(userId);
  if (!settings) return NextResponse.json({ error: "Enregistre d'abord tes réglages." }, { status: 400 });
  try {
    const plan = await generatePlan(pub, await withBrand(settings, userId));
    const content = { ...pub.content, plan };
    const { error } = await createServerSupabaseClient().from("studio_publications")
      .update({ content, updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return NextResponse.json({ content });
  } catch (e) {
    const msg = e instanceof GenerationError ? e.message : "Le contenu n'a pas pu être écrit. Réessaie dans un instant.";
    if (!(e instanceof GenerationError)) console.error("[cahier] plan", e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
