import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { askJson } from "@/lib/studio/generate";
import type { SubCue, SubWord } from "@/types/studio";

export const maxDuration = 60;

const MAX_BYTES = 4_000_000;

/**
 * Sous-titres automatiques d'une scène vidéo de reel : l'extrait sonore (WAV léger, 60 s au plus)
 * est transcrit mot par mot, puis découpé en sous-titres courts avec un mot mis en avant.
 */
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const key = process.env.OPENAI_API_KEY;
  if (!key) return NextResponse.json({ error: "Les sous-titres automatiques ne sont pas encore activés sur la plateforme." }, { status: 503 });

  const form = await req.formData();
  const audio = form.get("audio");
  const offset = Number(form.get("offset") ?? 0) || 0;
  if (!(audio instanceof Blob) || audio.size < 100) return NextResponse.json({ error: "Aucun son à transcrire dans cette vidéo." }, { status: 400 });
  if (audio.size > MAX_BYTES) return NextResponse.json({ error: "Cet extrait est trop long pour les sous-titres : 60 secondes au plus." }, { status: 413 });

  const body = new FormData();
  body.append("file", audio, "extrait.wav");
  body.append("model", "whisper-1");
  body.append("language", "fr");
  body.append("response_format", "verbose_json");
  body.append("timestamp_granularities[]", "word");
  const res = await fetch("https://api.openai.com/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body });
  if (!res.ok) {
    console.error("transcription", res.status, await res.text().catch(() => ""));
    return NextResponse.json({ error: "La transcription n'a pas abouti. Réessaie dans un instant." }, { status: 502 });
  }
  const json = (await res.json()) as { text?: string; words?: { word: string; start: number; end: number }[] };
  const words: SubWord[] = (json.words ?? [])
    .map((w) => ({ w: w.word.trim(), s: round(w.start + offset), e: round(w.end + offset) }))
    .filter((w) => w.w);
  if (!words.length) return NextResponse.json({ cues: [] });

  return NextResponse.json({ cues: await group(words, json.text ?? "") });
}

const round = (x: number) => Math.round(x * 100) / 100;

/** Découpe en sous-titres de 2 à 5 mots, avec le mot fort de chacun (par l'IA, sinon par une règle simple). */
async function group(words: SubWord[], text: string): Promise<SubCue[]> {
  try {
    const out = await askJson<{ cues?: { from: number; to: number; key: number; words?: string[] }[] }>(
      "Tu prépares des sous-titres de reels Instagram en français. Réponds uniquement en JSON.",
      `Texte prononcé (avec ponctuation) : ${text}

Mots, numérotés dans l'ordre : ${words.map((w, i) => `${i}:${w.w}`).join(" ")}

Découpe ces mots en sous-titres courts et lisibles : 2 à 5 mots chacun, en coupant aux pauses naturelles de la phrase, jamais au milieu d'un groupe de mots qui va ensemble. Tous les mots, dans l'ordre, sans en sauter.
Pour chaque sous-titre, choisis le mot fort (celui qui porte le sens ou l'émotion, jamais un petit mot comme "le", "de", "et").
Tu peux corriger l'orthographe et ajouter la ponctuation des mots (une virgule, un point d'interrogation), sans changer leur nombre.
Format : {"cues":[{"from":0,"to":3,"key":2,"words":["Mais","comment","je","fais"]}]} (from et to : numéros du premier et du dernier mot inclus ; key : numéro du mot fort ; words : les mots corrigés).`,
      4000,
    );
    const cues: SubCue[] = [];
    let next = 0;
    for (const c of out.cues ?? []) {
      if (c.from !== next || c.to < c.from || c.to >= words.length) throw new Error("découpage incomplet");
      const slice = words.slice(c.from, c.to + 1).map((w, k) => {
        const fixed = c.words?.[k];
        return typeof fixed === "string" && fixed.trim() ? { ...w, w: fixed.trim().slice(0, 40) } : w;
      });
      cues.push({ id: `c${cues.length}`, words: slice, key: Math.min(slice.length - 1, Math.max(0, c.key - c.from)) });
      next = c.to + 1;
    }
    if (next !== words.length) throw new Error("découpage incomplet");
    return cues;
  } catch {
    return simpleGroup(words);
  }
}

const SMALL = new Set("le la les un une des de du d l et ou à au aux en je tu il elle on nous vous ils elles ce ça ma ta sa mes tes ses mon ton son que qui ne pas se te me y".split(" "));

function simpleGroup(words: SubWord[]): SubCue[] {
  const cues: SubCue[] = [];
  let cur: SubWord[] = [];
  const flush = () => {
    if (!cur.length) return;
    let key = 0;
    cur.forEach((w, k) => {
      const clean = w.w.toLowerCase().replace(/[^a-zà-ÿ]/g, "");
      const best = cur[key].w.replace(/[^a-zà-ÿ]/gi, "");
      if (!SMALL.has(clean) && clean.length > best.length) key = k;
    });
    cues.push({ id: `c${cues.length}`, words: cur, key });
    cur = [];
  };
  words.forEach((w, i) => {
    const gap = i > 0 ? w.s - words[i - 1].e : 0;
    if (cur.length && (cur.length >= 4 || gap > 0.45)) flush();
    cur.push(w);
    if (/[.?!,]$/.test(w.w) && cur.length >= 2) flush();
  });
  flush();
  return cues;
}
