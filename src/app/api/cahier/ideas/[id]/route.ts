import { NextResponse } from "next/server";
import { cahierAuth } from "@/lib/cahier/api";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await cahierAuth();
  if ("error" in a) return a.error;
  const { id } = await ctx.params;
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("cahier_ideas").delete().eq("id", id).eq("user_id", a.userId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
