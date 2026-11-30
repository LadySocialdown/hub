import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getCharte, getStrategy } from "@/lib/cahier/data";
import { GenerationError, askJson } from "@/lib/studio/generate";
import { getSettings } from "@/lib/studio/settings";

export const maxDuration = 60;

const SYSTEM = `Tu es une stratège en contenu pour entrepreneures. Tu réponds toujours en français, de façon concrète et spécifique à l'activité décrite, sans jargon marketing.
Tu réponds UNIQUEMENT par un objet JSON valide, sans texte autour.`;

const strList = (v: unknown, n: number) =>
  Array.isArray(v) ? v.filter((x) => typeof x === "string").map((x) => x.trim().slice(0, 160)).filter(Boolean).slice(0, n) : [];

// Suggestions de l'IA pour la stratégie et la charte (jamais enregistrées sans l'élève).
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { kind, objective, tutoiement, series } = (await req.json()) as {
    kind: string; objective?: string; tutoiement?: boolean;
    series?: { name: string; description: string; format: string; pillar: string; ideas: string[] };
  };
  const [settings, strategy, charte] = await Promise.all([getSettings(userId), getStrategy(userId), getCharte(userId)]);
  if (!settings) return NextResponse.json({ error: "Enregistre d'abord tes réglages du studio." }, { status: 400 });

  const ctx = `ACTIVITÉ : ${settings.activity || "non précisée"}
CIBLE : ${settings.audience || "non précisée"}
TON : ${settings.tone || "non précisé"}
PILIERS : ${settings.pillars.map((p) => p.name).join(", ")}
CLIENTE IDÉALE ACTUELLE : ${JSON.stringify(strategy?.persona ?? {})}
PROMESSE : ${strategy?.promesse || "non précisée"}`;

  try {
    if (kind === "persona") {
      const out = await askJson<Record<string, unknown>>(SYSTEM, `${ctx}

Complète la cliente idéale. Propose des éléments NOUVEAUX (pas déjà présents), crédibles pour cette activité :
{"problemes": ["2 problèmes concrets"], "envies": ["2 envies"], "objections": ["2 objections d'achat"], "mots": ["2 phrases qu'elle pourrait dire, entre guillemets français « »"]}`, 700);
      return NextResponse.json({
        problemes: strList(out.problemes, 3), envies: strList(out.envies, 3), objections: strList(out.objections, 3), mots: strList(out.mots, 3),
      });
    }
    if (kind === "messages") {
      const out = await askJson<Record<string, unknown>>(SYSTEM, `${ctx}

Propose une promesse (une phrase) et 4 messages clés à répéter dans les contenus, chacun en une phrase courte.
{"promesse": "...", "messages": ["...", "...", "...", "..."]}`, 600);
      return NextResponse.json({ promesse: String(out.promesse ?? "").slice(0, 300), messages: strList(out.messages, 5) });
    }
    if (kind === "ctas" && objective) {
      const tu = tutoiement ?? charte?.tutoiement ?? true;
      const existing = charte?.ctas?.[objective] ?? [];
      const out = await askJson<Record<string, unknown>>(SYSTEM, `${ctx}

Propose 3 nouveaux appels à l'action Instagram pour l'objectif « ${objective} », en ${tu ? "tutoyant" : "vouvoyant"} l'audience, différents de : ${JSON.stringify(existing)}.
Chacun fait 10 mots maximum.
{"ctas": ["...", "...", "..."]}`, 400);
      return NextResponse.json({ ctas: strList(out.ctas, 3) });
    }
    if (kind === "episodes" && series) {
      const out = await askJson<Record<string, unknown>>(SYSTEM, `${ctx}

Propose 4 nouveaux épisodes pour la série récurrente « ${series.name} »${series.description ? ` (${series.description})` : ""}, format ${series.format}, pilier « ${series.pillar} ».
Chaque épisode : un sujet précis en une phrase courte (70 caractères max), différent de : ${JSON.stringify(series.ideas.slice(0, 20))}.
{"episodes": ["...", "...", "...", "..."]}`, 500);
      return NextResponse.json({ episodes: strList(out.episodes, 4) });
    }
    return NextResponse.json({ error: "Demande inconnue." }, { status: 400 });
  } catch (e) {
    const message = e instanceof GenerationError ? e.message : "La suggestion n'a pas abouti.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
