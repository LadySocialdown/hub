import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { cleanList } from "@/lib/cahier/data";
import { OBJECTIVES } from "@/lib/cahier/plan";
import type { CahierCharte } from "@/types/cahier";

const int = (v: unknown, min: number, max: number, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : d;
};

export async function PUT(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json()) as Partial<CahierCharte>;
  const ctas: Record<string, string[]> = {};
  for (const o of OBJECTIVES) ctas[o] = cleanList(b.ctas?.[o], 10, 140);
  // Mots-clés par pilier (stockés dans la colonne « hashtags »).
  const hashtags: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(b.hashtags ?? {}).slice(0, 6))
    hashtags[k.slice(0, 40)] = (Array.isArray(v) ? v : []).map((x) => String(x).replace(/#/g, "").trim().slice(0, 60)).filter(Boolean).slice(0, 15);
  const row = {
    user_id: userId,
    tutoiement: b.tutoiement !== false,
    emojis: int(b.emojis, 0, 2, 1) as 0 | 1 | 2,
    chaleur: int(b.chaleur, 0, 4, 1),
    legerete: int(b.legerete, 0, 4, 2),
    mots_oui: cleanList(b.mots_oui, 30, 60),
    mots_non: cleanList(b.mots_non, 30, 60),
    emojis_maison: cleanList(b.emojis_maison, 10, 8),
    signature: String(b.signature ?? "").slice(0, 120),
    ctas,
    hashtags,
    updated_at: new Date().toISOString(),
  };
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("cahier_charte").upsert(row);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
