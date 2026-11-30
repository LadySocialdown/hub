import "server-only";
import { FORMAT_LABEL } from "@/lib/studio/constants";
import { askJson } from "@/lib/studio/generate";
import type { CahierCharte, CahierSeries, CahierStrategy } from "@/types/cahier";
import type { StudioSettings } from "@/types/studio";
import type { PlanSlot } from "./plan";
import { brandContext } from "./prompt";

export type Idea = { title: string; hook: string; cta: string; visual_idea: string };
export type SlotWithAngle = PlanSlot & { problem: string; key_message: string };

const SYSTEM = `Tu es une stratège en contenu Instagram pour entrepreneures. Tu écris en français, concret, spécifique à l'activité, jamais générique ni « marketing ».
Chaque idée est différente des autres : sujets, angles et accroches variés.
Tu respectes la charte (tutoiement ou vouvoiement, mots à utiliser) et tu n'emploies jamais les mots interdits.
Tu réponds UNIQUEMENT par un objet JSON valide, sans texte autour.`;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * Répartit les problèmes et objections de la cliente puis les messages clés sur
 * les créneaux (à tour de rôle), pour que tout soit traité au moins une fois.
 */
export function assignAngles(slots: PlanSlot[], strategy: CahierStrategy | null): SlotWithAngle[] {
  const points = [...(strategy?.persona.problemes ?? []), ...(strategy?.persona.objections ?? [])].filter(Boolean);
  const messages = (strategy?.messages ?? []).filter(Boolean);
  let pi = 0;
  let mi = 0;
  return slots.map((s) => {
    // Les contenus « lien » (coulisses, échanges) n'ont pas forcément de problème à traiter.
    const problem = points.length && s.objective !== "Créer du lien" ? points[pi++ % points.length] : "";
    const key_message = messages.length ? messages[mi++ % messages.length] : "";
    return { ...s, problem, key_message };
  });
}

function describe(s: SlotWithAngle, i: number, series: CahierSeries[]) {
  const serie = s.series_id ? series.find((x) => x.id === s.series_id) : null;
  const parts = [
    `${i + 1}. ${s.date}, ${FORMAT_LABEL[s.format]}, pilier « ${s.pillar} », objectif « ${s.objective} »`,
    s.problem && `répond à : « ${s.problem} »`,
    s.key_message && `fait passer le message : « ${s.key_message} »`,
    s.temps_fort && `semaine du temps fort « ${s.temps_fort} »`,
    serie && `épisode de la série « ${serie.name} »${serie.description ? ` (${serie.description})` : ""}${serie.ideas.length ? `, pistes : ${serie.ideas.slice(0, 5).join(" ; ")}` : ""}`,
    s.campaign_title && `contenu de campagne : « ${s.campaign_title} »`,
  ];
  return parts.filter(Boolean).join(", ");
}

async function chunk(ctx: string, slots: SlotWithAngle[], offset: number, series: CahierSeries[], avoid: string[], ctas: string) {
  const out = await askJson<{ ideas?: Record<string, unknown>[] }>(SYSTEM, `${ctx}
${ctas}

Écris une idée de publication pour chacun de ces créneaux :
${slots.map((s, i) => describe(s, offset + i, series)).join("\n")}
${avoid.length ? `\nSujets déjà prévus, à ne pas répéter : ${avoid.slice(0, 40).join(" ; ")}` : ""}

Pour chaque créneau, dans le même ordre :
- "title" : le sujet en une phrase courte (70 caractères max)
- "hook" : l'accroche, la première phrase qui arrête le scroll (100 caractères max)
- "cta" : l'appel à l'action adapté à l'objectif (10 mots max), en reprenant ceux de l'élève quand ils conviennent
- "visual_idea" : ce qu'on voit (photo, vidéo ou slides), concret et faisable avec un téléphone (140 caractères max)

{"ideas": [{"title": "...", "hook": "...", "cta": "...", "visual_idea": "..."}]}`, 300 + slots.length * 260);
  return slots.map((_, i) => {
    const r = out.ideas?.[i] ?? {};
    return { title: str(r.title, 140) || "Idée à préciser", hook: str(r.hook, 140), cta: str(r.cta, 140), visual_idea: str(r.visual_idea, 300) };
  });
}

/** Écrit les idées du mois par paquets en parallèle (plus rapide qu'un seul appel). */
export async function writeIdeas(opts: {
  slots: SlotWithAngle[];
  settings: StudioSettings;
  strategy: CahierStrategy | null;
  charte: CahierCharte | null;
  series: CahierSeries[];
  avoid?: string[];
}): Promise<Idea[]> {
  const ctx = brandContext(opts.settings, opts.strategy, opts.charte);
  const ctas = opts.charte ? `APPELS À L'ACTION DE L'ÉLÈVE : ${JSON.stringify(opts.charte.ctas)}` : "";
  const size = 6;
  const parts: Promise<Idea[]>[] = [];
  for (let i = 0; i < opts.slots.length; i += size) {
    parts.push(chunk(ctx, opts.slots.slice(i, i + size), i, opts.series, opts.avoid ?? [], ctas));
  }
  return (await Promise.all(parts)).flat();
}
