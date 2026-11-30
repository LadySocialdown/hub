// Calculs de la revue du mois. Pur et testable.
import type { StudioPillar, StudioPublication } from "@/types/studio";
import { FORMAT_LABEL } from "@/lib/studio/constants";
import { OBJECTIVE_METRIC } from "./stats";

export type ReviewRow = { pub: StudioPublication; metric: string; result: number | null; average: number | null; suggested: boolean | null };
type Group = { name: string; evaluated: number; hit: number; rate: number };

function groups(rows: ReviewRow[], key: (p: StudioPublication) => string): Group[] {
  const map = new Map<string, Group>();
  for (const r of rows) {
    if (r.pub.objective_reached == null) continue;
    const k = key(r.pub);
    const g = map.get(k) ?? { name: k, evaluated: 0, hit: 0, rate: 0 };
    g.evaluated++;
    if (r.pub.objective_reached) g.hit++;
    g.rate = g.hit / g.evaluated;
    map.set(k, g);
  }
  return Array.from(map.values()).sort((a, b) => b.rate - a.rate || b.evaluated - a.evaluated);
}

export function reviewMonth(pubs: StudioPublication[], pillars: StudioPillar[], currentRatios: number[]) {
  const published = pubs.filter((p) => p.status === "publie");
  // Moyenne du mois pour chaque chiffre suivi : sert de repère « atteint ou pas ».
  const avg = (metric: string) => {
    const vals = published.map((p) => (p.stats as Record<string, number | null> | null)?.[metric]).filter((v): v is number => typeof v === "number");
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  };
  const rows: ReviewRow[] = pubs.map((pub) => {
    const metric = OBJECTIVE_METRIC[pub.objective] ?? "reach";
    const result = (pub.stats as Record<string, number | null> | null)?.[metric] ?? null;
    const average = avg(metric);
    return { pub, metric, result, average, suggested: result != null && average != null ? result >= average : null };
  });
  const evaluated = rows.filter((r) => r.pub.objective_reached != null);
  const hit = evaluated.filter((r) => r.pub.objective_reached).length;
  const byPillar = groups(rows, (p) => p.pillar);
  const byFormat = groups(rows, (p) => FORMAT_LABEL[p.format]);
  const best = (g: Group[]) => g.find((x) => x.evaluated >= 2) ?? null;

  // Proposition : +5 points aux piliers qui marchent nettement mieux, −5 aux autres.
  const overall = evaluated.length ? hit / evaluated.length : 0;
  let ratios = pillars.map((p, i) => {
    const g = byPillar.find((x) => x.name === p.name);
    let v = currentRatios[i] ?? 0;
    if (g && g.evaluated >= 2) {
      if (g.rate >= overall + 0.15) v += 5;
      else if (g.rate <= overall - 0.15) v -= 5;
    }
    return Math.max(10, v);
  });
  const sum = ratios.reduce((a, b) => a + b, 0) || 1;
  ratios = ratios.map((v) => Math.round((v / sum) * 100));
  ratios[0] += 100 - ratios.reduce((a, b) => a + b, 0);
  const proposal = pillars.map((p, i) => ({ name: p.name, from: Math.round(currentRatios[i] ?? 0), to: ratios[i] }));
  const changed = proposal.some((p) => p.from !== p.to);

  const lessons: string[] = [];
  const bp = best(byPillar);
  const worst = [...byPillar].reverse().find((x) => x.evaluated >= 2 && x !== bp);
  if (bp) lessons.push(`Ton pilier « ${bp.name} » a atteint son objectif ${bp.hit} fois sur ${bp.evaluated}.`);
  if (worst && worst.rate < overall) lessons.push(`« ${worst.name} » a moins bien fonctionné (${worst.hit} sur ${worst.evaluated}) : change d'angle ou de format plutôt que de l'abandonner.`);
  const bf = best(byFormat);
  if (bf) lessons.push(`Le format ${bf.name.toLowerCase()} est celui qui marche le mieux ce mois-ci.`);
  const missed = pubs.length - published.length;
  if (missed > 0) lessons.push(`${missed} contenu${missed > 1 ? "s" : ""} prévu${missed > 1 ? "s" : ""} n'${missed > 1 ? "ont" : "a"} pas été publié${missed > 1 ? "s" : ""} : un rythme plus léger vaut mieux qu'un calendrier qu'on ne tient pas.`);

  return { rows, published: published.length, planned: pubs.length, evaluated: evaluated.length, hit, byPillar, bestPillar: bp, bestFormat: bf, lessons, proposal, changed };
}
