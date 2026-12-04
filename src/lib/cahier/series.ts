// Modèles de séries, valables pour toute activité (les épisodes sont écrits par l'IA).
import type { StudioFormat } from "@/types/studio";

export type SeriesTemplate = { key: string; name: string; description: string; weekday: number; format: StudioFormat; pillarIndex: number; objective: string };

export const SERIES_TEMPLATES: SeriesTemplate[] = [
  { key: "conseil", name: "Le conseil de la semaine", description: "Un geste simple que ta cliente peut appliquer tout de suite.", weekday: 2, format: "carrousel", pillarIndex: 0, objective: "Apporter de la valeur" },
  { key: "coulisse", name: "La coulisse du vendredi", description: "Un moment vrai de ta semaine de travail.", weekday: 5, format: "story", pillarIndex: 1, objective: "Créer du lien" },
  { key: "question", name: "La question de la semaine", description: "Tu réponds à une vraie question reçue en message ou en commentaire.", weekday: 3, format: "reel", pillarIndex: 0, objective: "Rassurer" },
  { key: "avantapres", name: "L'avant / après", description: "Une transformation que tu as rendue possible.", weekday: 4, format: "carrousel", pillarIndex: 2, objective: "Rassurer" },
  { key: "mythe", name: "Le mythe à démonter", description: "Une idée reçue de ton secteur, et la vérité.", weekday: 1, format: "reel", pillarIndex: 0, objective: "Faire découvrir" },
];

/** La série a-t-elle un épisode à cette date (selon son rythme) ? */
export function seriesOn(s: { weekday: number; frequency?: string; month_weeks?: number[] }, date: Date) {
  if (date.getDay() !== s.weekday) return false;
  if (!s.frequency || s.frequency === "hebdo") return true;
  const nth = Math.ceil(date.getDate() / 7);
  const last = date.getDate() + 7 > new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const weeks = s.month_weeks?.length ? s.month_weeks : s.frequency === "bimensuel" ? [1, 3] : [1];
  return weeks.includes(nth) || (last && weeks.includes(-1));
}

/** Dates des épisodes d'une série dans un mois (AAAA-MM). */
export function seriesDates(month: string, s: { weekday: number; frequency?: string; month_weeks?: number[] }) {
  const [y, m] = month.split("-").map(Number);
  const out: string[] = [];
  for (let d = 1; d <= new Date(y, m, 0).getDate(); d++) {
    if (seriesOn(s, new Date(y, m - 1, d))) out.push(`${month}-${String(d).padStart(2, "0")}`);
  }
  return out;
}

/** Dates d'un jour de la semaine dans un mois (AAAA-MM). */
export function weekdayDates(month: string, weekday: number) {
  const [y, m] = month.split("-").map(Number);
  const out: string[] = [];
  for (let d = 1; d <= new Date(y, m, 0).getDate(); d++) {
    if (new Date(y, m - 1, d).getDay() === weekday) out.push(`${month}-${String(d).padStart(2, "0")}`);
  }
  return out;
}
