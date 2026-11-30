// Score d'équilibre et alertes de la ligne éditoriale. Pur et testable.
import { monthRatios } from "./plan";
import type { MonthObjective, Persona } from "@/types/cahier";
import type { StudioPillar } from "@/types/studio";

type Item = {
  scheduled_date: string;
  pillar: string;
  objective: string;
  format: string;
  parcours?: string | null;
  problem?: string;
  key_message?: string;
};

export type Alert = { id: string; text: string; action: string };

export type BalanceScore = {
  score: number;
  parts: { name: string; value: number }[];
  parcours: { decouverte: number; confiance: number; vente: number };
  alerts: Alert[];
};

const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

function weekKey(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return `${date.getDate()}/${date.getMonth() + 1}`;
}

export function balanceScore(opts: {
  items: Item[];
  pillars: StudioPillar[];
  objective: MonthObjective;
  postsPerWeek: number;
  persona?: Persona | null;
  messages?: string[];
  customRatios?: Record<string, number> | null;
}): BalanceScore {
  const { items, pillars, objective, postsPerWeek } = opts;
  const n = items.length || 1;
  const alerts: Alert[] = [];

  // 1. Piliers : écart à la répartition visée.
  const target = monthRatios(objective, pillars, opts.customRatios);
  const gap = pillars.reduce((acc, p, i) => {
    const real = (items.filter((x) => x.pillar === p.name).length / n) * 100;
    return acc + Math.abs(real - target[i]);
  }, 0);
  const pillarScore = clamp(100 - gap);

  // 2. Parcours client
  const share = (k: string) => Math.round((items.filter((x) => x.parcours === k).length / n) * 100);
  const parcours = { decouverte: share("decouverte"), confiance: share("confiance"), vente: share("vente") };
  const venteMax = objective === "vente" ? 40 : 25;
  const parcoursScore = clamp(100 - Math.max(0, parcours.vente - venteMax) * 3 - Math.max(0, 25 - parcours.decouverte) * 2);

  // 3. Formats : aucun format ne doit dépasser 60 %.
  const fmtMax = Math.max(...["reel", "carrousel", "story"].map((f) => items.filter((x) => x.format === f).length / n));
  const formatScore = clamp(100 - Math.max(0, fmtMax - 0.5) * 200);

  // 4. Régularité : semaines au rythme prévu.
  const weeks = new Map<string, number>();
  items.forEach((x) => weeks.set(weekKey(x.scheduled_date), (weeks.get(weekKey(x.scheduled_date)) ?? 0) + 1));
  const weekCounts = Array.from(weeks.values());
  const regularity = weekCounts.length ? clamp(100 - weekCounts.reduce((a, c) => a + Math.abs(c - postsPerWeek) * 8, 0) / weekCounts.length) : 0;

  // 5. Messages clés : chacun au moins une fois dans le mois.
  const messages = (opts.messages ?? []).filter(Boolean);
  const absent = messages.filter((msg) => !items.some((x) => x.key_message === msg));
  const messageScore = messages.length ? clamp(100 - (absent.length / messages.length) * 70) : 100;

  // Alertes
  for (const [week, count] of weeks) {
    const sales = items.filter((x) => weekKey(x.scheduled_date) === week && x.parcours === "vente").length;
    if (count >= 3 && sales / count > 0.5) {
      alerts.push({ id: "vente-" + week, text: `Semaine du ${week} : ${sales} contenus de vente sur ${count}. Ton audience risque de décrocher.`, action: "Rééquilibrer la semaine" });
    }
  }
  pillars.forEach((p) => {
    if (!items.some((x) => x.pillar === p.name)) {
      alerts.push({ id: "pilier-" + p.name, text: `Aucun contenu « ${p.name} » ce mois-ci.`, action: "Ajouter un contenu " + p.name });
    }
  });
  absent.slice(0, 2).forEach((msg) => {
    alerts.push({ id: "msg-" + msg, text: `Ton message « ${msg} » n'apparaît pas ce mois-ci.`, action: "L'intégrer à une idée" });
  });
  const pts = [...(opts.persona?.problemes ?? []), ...(opts.persona?.objections ?? [])];
  const uncovered = pts.filter((pt) => !items.some((x) => x.problem === pt));
  if (uncovered.length) {
    alerts.push({ id: "pb-" + uncovered[0], text: `« ${uncovered[0]} » n'est traité par aucun contenu.`, action: "Créer un contenu dessus" });
  }

  const parts = [
    { name: "Piliers", value: pillarScore },
    { name: "Parcours client", value: parcoursScore },
    { name: "Formats", value: formatScore },
    { name: "Régularité", value: regularity },
    { name: "Messages clés", value: messageScore },
  ];
  const score = items.length ? clamp(parts.reduce((a, p) => a + p.value, 0) / parts.length) : 0;
  return { score, parts, parcours, alerts: alerts.slice(0, 5) };
}
