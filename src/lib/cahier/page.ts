import "server-only";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { MONTH_NAMES } from "@/lib/studio/constants";
import { isoDate, listPublications } from "@/lib/studio/publications";
import { getSettings } from "@/lib/studio/settings";

/** Élève connectée, avec ses réglages (sinon on l'envoie les remplir). */
export async function requireCahierUser() {
  const { userId } = await auth();
  if (!userId) redirect("/connexion");
  const settings = await getSettings(userId);
  if (!settings) redirect("/dashboard/studio/reglages");
  return { userId, settings };
}

export function currentMonth(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function monthBounds(month: string) {
  const [y, m] = month.split("-").map(Number);
  return { from: isoDate(new Date(y, m - 1, 1)), to: isoDate(new Date(y, m, 0)), name: MONTH_NAMES[m - 1], y, m };
}

export async function monthPublications(userId: string, month: string) {
  const b = monthBounds(month);
  return listPublications(userId, b.from, b.to);
}

/** Les trois derniers mois (le plus récent d'abord), pour les statistiques et la revue. */
export function recentMonths(now = new Date()) {
  return [0, 1, 2].map((k) => {
    const d = new Date(now.getFullYear(), now.getMonth() - k, 1);
    const value = currentMonth(d);
    return { value, label: `${MONTH_NAMES[d.getMonth()].charAt(0).toUpperCase()}${MONTH_NAMES[d.getMonth()].slice(1)} ${d.getFullYear()}` };
  });
}
