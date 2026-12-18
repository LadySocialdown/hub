import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { withBrand } from "@/lib/cahier/prompt";
import { InsufficientCreditsError, getBalance } from "@/lib/studio/credits";
import { createContent, creationCost } from "@/lib/studio/create";
import { GenerationError } from "@/lib/studio/generate";
import { getPublication } from "@/lib/studio/publications";
import { getSettings } from "@/lib/studio/settings";

export const maxDuration = 60;

// Génère un contenu « à créer » : carrousel ou reel (1 crédit), story (1 crédit par visuel).
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id, frames: wanted } = (await req.json()) as { id: string; frames?: number };
  const pub = await getPublication(userId, id);
  if (!pub) return NextResponse.json({ error: "Contenu introuvable." }, { status: 404 });
  if (pub.status !== "a_creer") return NextResponse.json({ error: "Ce contenu est déjà créé." }, { status: 409 });
  const settings = await getSettings(userId);
  if (!settings) return NextResponse.json({ error: "Enregistre d'abord tes réglages." }, { status: 400 });

  const frameCount = Math.min(8, Math.max(1, Number(wanted) || 3));
  const needed = creationCost(pub.format, frameCount);
  const balance = await getBalance(userId);
  if (balance.total < needed) {
    return NextResponse.json({ error: "credits", needed, available: balance.total }, { status: 402 });
  }

  try {
    await createContent(userId, pub, await withBrand(settings, userId), frameCount);
    return NextResponse.json({ ok: true, publication: await getPublication(userId, pub.id), balance: await getBalance(userId) });
  } catch (e) {
    if (e instanceof InsufficientCreditsError) {
      return NextResponse.json({ error: "credits", needed: e.needed, available: e.available }, { status: 402 });
    }
    const message = e instanceof GenerationError ? e.message : "La création n'a pas abouti. Réessaie dans un instant.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
