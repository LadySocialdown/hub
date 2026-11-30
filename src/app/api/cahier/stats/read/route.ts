import { NextResponse } from "next/server";
import { cahierAuth } from "@/lib/cahier/api";
import { GenerationError, askJson } from "@/lib/studio/generate";

export const maxDuration = 60;

const TYPES = ["image/jpeg", "image/png", "image/webp"];

// Lit les chiffres d'une capture des statistiques Instagram (rien n'est enregistré ici).
export async function POST(req: Request) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const { image } = (await req.json()) as { image?: string };
  const m = /^data:(image\/[a-z]+);base64,(.+)$/.exec(image ?? "");
  if (!m || !TYPES.includes(m[1])) return NextResponse.json({ error: "Dépose une image (JPG, PNG ou WebP)." }, { status: 400 });
  if (m[2].length > 6_000_000) return NextResponse.json({ error: "Ta capture est trop lourde." }, { status: 400 });
  try {
    const out = await askJson<Record<string, unknown>>(
      "Tu lis des captures d'écran de statistiques Instagram (en français ou en anglais). Tu réponds UNIQUEMENT par un objet JSON valide.",
      [
        { type: "image", source: { type: "base64", media_type: m[1] as "image/jpeg", data: m[2] } },
        { type: "text", text: `Relève les chiffres visibles sur cette capture. Mets null pour un chiffre absent : n'invente rien.
"1,2 k" ou "1,2K" vaut 1200. Correspondances : comptes touchés (accounts reached), enregistrements (saves), partages (shares), commentaires ou réponses (comments, replies), visites du profil (profile visits / activity), messages ou clics sur le lien (messages, link taps).
{"reach": null, "saves": null, "shares": null, "comments": null, "profile_visits": null, "messages": null, "is_instagram_stats": true}` },
      ],
      400,
    );
    if (out.is_instagram_stats === false) return NextResponse.json({ error: "Cette image ne ressemble pas à des statistiques Instagram." }, { status: 400 });
    const n = (v: unknown) => (typeof v === "number" && v >= 0 && v < 1e9 ? Math.round(v) : null);
    return NextResponse.json({
      reach: n(out.reach), saves: n(out.saves), shares: n(out.shares), comments: n(out.comments), profile_visits: n(out.profile_visits), messages: n(out.messages),
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof GenerationError ? "La capture n'a pas pu être lue. Tape les chiffres à la main." : "La lecture n'a pas abouti." }, { status: 500 });
  }
}
