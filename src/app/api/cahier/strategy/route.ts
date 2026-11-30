import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { cleanList } from "@/lib/cahier/data";
import type { CahierStrategy } from "@/types/cahier";

export async function PUT(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json()) as Partial<CahierStrategy>;
  const p = b.persona ?? ({} as CahierStrategy["persona"]);
  const row = {
    user_id: userId,
    persona: {
      nom: String(p.nom ?? "").slice(0, 60),
      portrait: String(p.portrait ?? "").slice(0, 300),
      problemes: cleanList(p.problemes),
      envies: cleanList(p.envies),
      objections: cleanList(p.objections),
      mots: cleanList(p.mots),
    },
    promesse: String(b.promesse ?? "").slice(0, 400),
    messages: cleanList(b.messages, 5, 200),
    preuves: cleanList(b.preuves),
    updated_at: new Date().toISOString(),
  };
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("cahier_strategy").upsert(row);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
