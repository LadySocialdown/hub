// Calcul du plan du mois : répartition des piliers, créneaux, formats,
// objectifs de contenu, temps forts, séries et campagnes. Pur et testable :
// aucune base de données ni IA ici.
import { seriesOn } from "./series";
import type { CahierSeries, CampaignItem, MonthObjective, Parcours, TempsFort } from "@/types/cahier";
import type { StudioFormat, StudioPillar, WeekTemplate } from "@/types/studio";

export const OBJECTIVE_PRESETS: Record<MonthObjective, { label: string; hint: string }> = {
  visibilite: { label: "Visibilité", hint: "Tu veux te faire connaître : on met l'accent sur ton expertise et tes coulisses pour attirer de nouvelles personnes." },
  confiance: { label: "Confiance", hint: "Tu veux rassurer ta communauté : on renforce les preuves (avis, réalisations) pour qu'elle passe à l'étape suivante." },
  vente: { label: "Vente", hint: "Tu lances ou tu pousses une offre : ton pilier Offre prend plus de place, sans faire disparaître la valeur." },
};

/** Ratios de la maquette pour 4 piliers (Expertise, Coulisses, Preuves, Offre). */
const RATIOS_4: Record<MonthObjective, number[]> = {
  visibilite: [40, 30, 15, 15],
  confiance: [30, 25, 30, 15],
  vente: [25, 15, 25, 35],
};

/** Répartition en % des piliers selon l'objectif, pour 3 à 5 piliers. */
export function pillarRatios(objective: MonthObjective, n: number): number[] {
  if (n === 4) return RATIOS_4[objective];
  const base = RATIOS_4[objective];
  // On projette les 4 ratios de référence sur n piliers (le dernier reste « Offre »).
  const out = Array.from({ length: n }, (_, i) => {
    if (i === n - 1) return base[3];
    const pos = (i / Math.max(1, n - 2)) * 2; // 0 … 2 sur les 3 premiers ratios
    const lo = Math.floor(pos);
    const hi = Math.min(2, lo + 1);
    return base[lo] + (base[hi] - base[lo]) * (pos - lo);
  });
  const sum = out.reduce((a, b) => a + b, 0);
  const pct = out.map((v) => Math.round((v / sum) * 100));
  pct[0] += 100 - pct.reduce((a, b) => a + b, 0);
  return pct;
}

/** Répartition visée : celle appliquée depuis la revue du mois si elle couvre tous les piliers, sinon celle de l'objectif. */
export function monthRatios(objective: MonthObjective, pillars: StudioPillar[], custom?: Record<string, number> | null): number[] {
  if (custom && pillars.every((p) => typeof custom[p.name] === "number")) {
    const vals = pillars.map((p) => Math.max(0, custom[p.name]));
    const sum = vals.reduce((a, b) => a + b, 0);
    if (sum > 0) return vals.map((v) => (v / sum) * 100);
  }
  return pillarRatios(objective, pillars.length);
}

export const OBJECTIVES = [
  "Faire découvrir",
  "Apporter de la valeur",
  "Créer du lien",
  "Rassurer",
  "Faire passer à l'action",
] as const;

export function parcoursOf(objective: string): Parcours {
  if (objective === "Faire découvrir") return "decouverte";
  if (objective === "Faire passer à l'action") return "vente";
  return "confiance";
}

/** Objectifs de contenu par pilier (alternés), comme dans la maquette. */
function objectivesForPillar(index: number, n: number): string[] {
  if (index === n - 1) return ["Faire passer à l'action", "Rassurer"];
  if (index === 0) return ["Apporter de la valeur", "Faire découvrir"];
  if (index === 1) return ["Créer du lien", "Faire découvrir"];
  return ["Rassurer", "Créer du lien"];
}

const DEFAULT_TIME: Record<StudioFormat, string> = { reel: "12:00", carrousel: "18:00", story: "9:00" };

/** Semaine type par défaut selon le rythme, toujours les mêmes jours et les mêmes formats. */
export function defaultWeek(postsPerWeek: number, preferredTime?: string): WeekTemplate {
  const n = postsPerWeek <= 3 ? 3 : postsPerWeek >= 7 ? 7 : 5;
  const days: Record<string, StudioFormat[]> =
    n === 3 ? { 1: ["carrousel"], 3: ["reel"], 5: ["carrousel"] }
    : n === 5 ? { 1: ["carrousel"], 2: ["story"], 3: ["reel"], 4: ["carrousel"], 5: ["story"] }
    : { 1: ["carrousel"], 2: ["story"], 3: ["reel"], 4: ["carrousel"], 5: ["story"], 6: ["reel"], 0: ["story"] };
  return { days, times: { ...DEFAULT_TIME, ...(preferredTime ? { carrousel: preferredTime } : {}) } };
}

/** Nombre de publications par semaine d'une semaine type. */
export const weekCount = (w: WeekTemplate) => Object.values(w.days).reduce((a, f) => a + f.length, 0);
const FORMAT_ORDER: StudioFormat[] = ["story", "reel", "carrousel"];

export type PlanSlot = {
  date: string; // AAAA-MM-JJ
  time: string;
  format: StudioFormat;
  pillar: string;
  objective: string;
  parcours: Parcours;
  source: "cahier" | "serie" | "campagne";
  series_id?: string;
  campaign_title?: string;
  campaign_id?: string;
  temps_fort?: string;
};

export function isoDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function parse(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Plan d'un mois : un créneau par jour de publication, piliers répartis en
 * douceur (méthode du plus grand reste cumulé), renforcés autour des temps
 * forts, puis remplacés par les épisodes de séries et les contenus de campagne.
 */
export function planMonth(opts: {
  month: string;
  objective: MonthObjective;
  postsPerWeek: 3 | 5 | 7;
  pillars: StudioPillar[];
  tempsForts: TempsFort[];
  series?: CahierSeries[];
  campaigns?: { id?: string; offer: string; open_date: string; items: CampaignItem[] }[];
  preferredTime?: string;
  customRatios?: Record<string, number> | null;
  /** Semaine type de l'élève (sinon celle du rythme par défaut). */
  week?: WeekTemplate | null;
}): PlanSlot[] {
  const { month, objective, postsPerWeek, pillars, tempsForts } = opts;
  const [y, m] = month.split("-").map(Number);
  const days = new Date(y, m, 0).getDate();
  const ratios = monthRatios(objective, pillars, opts.customRatios);
  const n = pillars.length;
  const week = opts.week && weekCount(opts.week) > 0 ? opts.week : defaultWeek(postsPerWeek, opts.preferredTime);
  const credit = new Array(n).fill(0);
  const objCursor = new Array(n).fill(0);
  const slots: PlanSlot[] = [];
  for (let d = 1; d <= days; d++) {
    const date = new Date(y, m - 1, d);
    const formats = FORMAT_ORDER.filter((f) => (week.days[String(date.getDay())] ?? []).includes(f));
    const iso = isoDate(date);
    for (const format of formats) {
    // Temps fort dans les 7 jours qui suivent : le dernier pilier (Offre) est renforcé.
    const tf = tempsForts.find((t) => {
      const diff = (parse(t.date).getTime() - date.getTime()) / 86400000;
      return diff >= 0 && diff <= 7;
    });
    for (let i = 0; i < n; i++) credit[i] += ratios[i] + (tf ? (i === n - 1 ? 15 : -15 / Math.max(1, n - 1)) : 0);
    let best = 0;
    for (let i = 1; i < n; i++) if (credit[i] > credit[best]) best = i;
    credit[best] -= 100;
    const objs = objectivesForPillar(best, n);
    const objective = objs[objCursor[best]++ % objs.length];
    slots.push({
      date: iso,
      time: week.times[format] || DEFAULT_TIME[format],
      format,
      pillar: pillars[best]?.name ?? "",
      objective,
      parcours: parcoursOf(objective),
      source: "cahier",
      temps_fort: tf?.label,
    });
    }
  }

  // Séries : chaque épisode prend la place d'une publication prévue, sans jamais
  // en ajouter (le rythme choisi est respecté). Si son jour n'est pas un jour de
  // publication, il prend la publication la plus proche de la même semaine.
  const weekOf = (dt: Date) => { const s = new Date(dt); s.setDate(dt.getDate() - ((dt.getDay() + 6) % 7)); return isoDate(s); };
  for (const s of (opts.series ?? []).filter((x) => x.active)) {
    for (let d = 1; d <= days; d++) {
      const date = new Date(y, m - 1, d);
      if (!seriesOn(s, date)) continue;
      const iso = isoDate(date);
      const free = slots.map((x, idx) => ({ x, idx })).filter(({ x }) => x.source === "cahier");
      let pick = free.find(({ x }) => x.date === iso && x.format === s.format) ?? free.find(({ x }) => x.date === iso);
      if (!pick) {
        const wk = weekOf(date);
        pick = free
          .filter(({ x }) => weekOf(parse(x.date)) === wk)
          .sort((a, b) => Math.abs(parse(a.x.date).getTime() - date.getTime()) - Math.abs(parse(b.x.date).getTime() - date.getTime()))[0];
      }
      if (!pick) continue;
      slots[pick.idx] = {
        date: pick.x.date, time: week.times[s.format] || DEFAULT_TIME[s.format], format: s.format, pillar: s.pillar, objective: s.objective,
        parcours: parcoursOf(s.objective), source: "serie", series_id: s.id,
      };
    }
  }

  // Campagnes : leurs contenus remplacent les créneaux du jour, ou s'ajoutent.
  for (const c of opts.campaigns ?? []) {
    const open = parse(c.open_date);
    for (const it of c.items.filter((x) => !x.removed)) {
      const date = new Date(open);
      date.setDate(date.getDate() + it.offset);
      if (date.getFullYear() !== y || date.getMonth() !== m - 1) continue;
      const iso = isoDate(date);
      const lastPillar = pillars[pillars.length - 1]?.name ?? "";
      const slot: PlanSlot = {
        date: iso, time: week.times[it.format] || DEFAULT_TIME[it.format], format: it.format, pillar: lastPillar, objective: it.objective,
        parcours: parcoursOf(it.objective), source: "campagne", campaign_title: it.title, campaign_id: c.id,
      };
      const at = slots.findIndex((x) => x.date === iso && x.source === "cahier" && x.format === it.format);
      if (at >= 0) slots[at] = slot;
      else slots.push(slot);
    }
  }

  const key = (x: PlanSlot) => x.date + x.time.padStart(5, "0");
  return slots.sort((a, b) => key(a).localeCompare(key(b)));
}

/** Nombre de contenus par pilier et pourcentage réel. */
export function pillarCounts(slots: { pillar: string }[], pillars: StudioPillar[]) {
  return pillars.map((p) => {
    const count = slots.filter((s) => s.pillar === p.name).length;
    return { name: p.name, count, pct: slots.length ? Math.round((count / slots.length) * 100) : 0 };
  });
}
