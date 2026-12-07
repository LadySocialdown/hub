"use client";

import { ALL_FORMATS, AudioBufferSink, BlobSource, Input } from "mediabunny";
import type { SubCue, SubWord } from "@/types/studio";

const RATE = 16000;

/** Extrait sonore d'une vidéo (mono, 16 kHz, WAV) : léger, il suffit pour la transcription. */
export async function extractWav(file: Blob, start: number, end: number): Promise<Blob> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw new Error("Cette vidéo n'a pas de son : il n'y a rien à sous-titrer.");
    if (!(await track.canDecode())) throw new Error("Le son de cette vidéo ne peut pas être lu par ce navigateur. Essaie avec Chrome ou Safari.");
    const dur = Math.min(60, Math.max(0.5, end - start));
    const ctx = new OfflineAudioContext(1, Math.ceil(dur * RATE), RATE);
    for await (const w of new AudioBufferSink(track).buffers(start, start + dur)) {
      const src = ctx.createBufferSource();
      src.buffer = w.buffer;
      src.connect(ctx.destination);
      const when = w.timestamp - start;
      if (when < 0) src.start(0, -when);
      else src.start(when);
    }
    return wav(await ctx.startRendering());
  } finally {
    input.dispose?.();
  }
}

function wav(buf: AudioBuffer): Blob {
  const data = buf.getChannelData(0);
  const out = new DataView(new ArrayBuffer(44 + data.length * 2));
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); out.setUint32(4, 36 + data.length * 2, true); str(8, "WAVE"); str(12, "fmt ");
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, RATE, true); out.setUint32(28, RATE * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
  str(36, "data"); out.setUint32(40, data.length * 2, true);
  for (let i = 0; i < data.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i])) * 0x7fff, true);
  return new Blob([out], { type: "audio/wav" });
}

/** Sous-titres d'une scène vidéo (temps en secondes dans la vidéo d'origine). */
export async function transcribe(file: Blob, start: number, end: number): Promise<SubCue[]> {
  const audio = await extractWav(file, start, end);
  const form = new FormData();
  form.append("audio", audio, "extrait.wav");
  form.append("offset", String(start));
  const res = await fetch("/api/studio/transcribe", { method: "POST", body: form });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "La transcription n'a pas abouti. Réessaie.");
  const cues = (json.cues ?? []) as SubCue[];
  if (!cues.length) throw new Error("Aucune parole n'a été entendue dans cette vidéo.");
  return cues.map((c, k) => ({ ...c, id: `${Date.now().toString(36)}-${k}` }));
}

/** Texte corrigé par l'élève : on garde le rythme des mots (même nombre) ou on le répartit sur la durée du sous-titre. */
export function retime(cue: SubCue, text: string): SubCue {
  const parts = text.split(/\s+/).filter(Boolean);
  if (!parts.length) return cue;
  if (parts.length === cue.words.length) return { ...cue, words: cue.words.map((w, k) => ({ ...w, w: parts[k] })) };
  const s = cue.words[0].s;
  const e = cue.words[cue.words.length - 1].e;
  const step = (e - s) / parts.length;
  const words: SubWord[] = parts.map((w, k) => ({ w, s: s + k * step, e: s + (k + 1) * step }));
  return { ...cue, words, key: Math.min(cue.key, words.length - 1) };
}

/** Couleur douce tirée de la vidéo (pour le style « Citation mixte ») : la teinte la plus vive, éclaircie. */
export function paleTone(url: string, at: number): Promise<string> {
  return new Promise((resolve) => {
    const fallback = "#F4F1A6";
    const v = document.createElement("video");
    v.muted = true;
    v.preload = "auto";
    v.src = url;
    const done = (c: string) => { v.removeAttribute("src"); v.load(); resolve(c); };
    v.onerror = () => done(fallback);
    v.onloadeddata = () => { v.currentTime = at + 0.1; };
    v.onseeked = () => {
      try {
        const c = document.createElement("canvas");
        c.width = 24; c.height = 40;
        const g = c.getContext("2d")!;
        g.drawImage(v, 0, 0, 24, 40);
        const d = g.getImageData(0, 0, 24, 40).data;
        let best = [244, 241, 166];
        let score = -1;
        for (let i = 0; i < d.length; i += 4) {
          const [r, gg, b] = [d[i], d[i + 1], d[i + 2]];
          const max = Math.max(r, gg, b);
          const min = Math.min(r, gg, b);
          const sc = (max - min) * (max / 255);
          if (sc > score) { score = sc; best = [r, gg, b]; }
        }
        if (score < 25) return done(fallback);
        const mix = best.map((x) => Math.round(x + (255 - x) * 0.6));
        done("#" + mix.map((x) => x.toString(16).padStart(2, "0")).join("").toUpperCase());
      } catch {
        done(fallback);
      }
    };
  });
}
