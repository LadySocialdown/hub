import { NextResponse } from "next/server";
import { DATE_RE, cahierAuth } from "@/lib/cahier/api";
import { getPublication } from "@/lib/studio/publications";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Déplace un contenu à une autre date. Sur un jour déjà pris, les deux s'échangent.
export async function POST(req: Request) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const { id, date, swapId } = (await req.json()) as { id?: string; date?: string; swapId?: string };
  if (!id || !date || !DATE_RE.test(date)) return NextResponse.json({ error: "Déplacement invalide." }, { status: 400 });
  const pub = await getPublication(a.userId, id);
  if (!pub) return NextResponse.json({ error: "Contenu introuvable." }, { status: 404 });
  const supabase = createServerSupabaseClient();
  const now = new Date().toISOString();
  if (swapId) {
    const other = await getPublication(a.userId, swapId);
    if (!other) return NextResponse.json({ error: "Contenu introuvable." }, { status: 404 });
    const { error } = await supabase.from("studio_publications").update({ scheduled_date: pub.scheduled_date, updated_at: now }).eq("id", other.id).eq("user_id", a.userId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  const { error } = await supabase.from("studio_publications").update({ scheduled_date: date, updated_at: now }).eq("id", pub.id).eq("user_id", a.userId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
