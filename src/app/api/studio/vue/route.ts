import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { VIEW_COOKIE, isFounder } from "@/lib/studio/credits";

// Bascule de la fondatrice entre sa vue (crédits illimités) et la vue élève.
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await isFounder(userId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { mode } = (await req.json().catch(() => ({}))) as { mode?: string };
  const res = NextResponse.json({ ok: true });
  if (mode === "eleve") res.cookies.set(VIEW_COOKIE, "eleve", { path: "/", httpOnly: true, sameSite: "lax", secure: true, maxAge: 60 * 60 * 24 * 30 });
  else res.cookies.delete(VIEW_COOKIE);
  return res;
}
