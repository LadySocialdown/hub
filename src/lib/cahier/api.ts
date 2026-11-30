import "server-only";
import { auth } from "@clerk/nextjs/server";
import { getSettings } from "@/lib/studio/settings";

export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Élève connectée avec ses réglages, ou une réponse d'erreur prête à renvoyer. */
export async function cahierAuth() {
  const { userId } = await auth();
  if (!userId) return { error: Response.json({ error: "Unauthorized" }, { status: 401 }) } as const;
  const settings = await getSettings(userId);
  if (!settings) return { error: Response.json({ error: "Enregistre d'abord tes réglages du studio." }, { status: 400 }) } as const;
  return { userId, settings } as const;
}
