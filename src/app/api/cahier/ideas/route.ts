import { NextResponse } from "next/server";
import { cahierAuth } from "@/lib/cahier/api";
import { getPublication } from "@/lib/studio/publications";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Ajoute une idée à la réserve : notée à la main, ou retirée du calendrier.
export async function POST(req: Request) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const b = (await req.json()) as { title?: string; pillar?: string; fromPublication?: string };
  const supabase = createServerSupabaseClient();
  let title = String(b.title ?? "").trim().slice(0, 140);
  let pillar = a.settings.pillars.some((p) => p.name === b.pillar) ? String(b.pillar) : a.settings.pillars[0]?.name ?? "";
  let source = "Idée notée";
  if (b.fromPublication) {
    const pub = await getPublication(a.userId, b.fromPublication);
    if (!pub) return NextResponse.json({ error: "Contenu introuvable." }, { status: 404 });
    if (pub.status !== "a_creer") return NextResponse.json({ error: "Ce contenu est déjà créé dans le studio : déplace-le plutôt." }, { status: 400 });
    title = pub.title;
    pillar = pub.pillar;
    source = "Retirée du calendrier";
    const { error } = await supabase.from("studio_publications").delete().eq("id", pub.id).eq("user_id", a.userId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!title) return NextResponse.json({ error: "Écris ton idée." }, { status: 400 });
  const { data, error } = await supabase.from("cahier_ideas").insert({ user_id: a.userId, title, pillar, source }).select("*").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
