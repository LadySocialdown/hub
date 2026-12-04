"use client";

import { toPng } from "html-to-image";
import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, QUALITY_HIGH, canEncodeVideo } from "mediabunny";
import type { ReelAnim } from "@/types/studio";

/**
 * Création de la vidéo du reel dans le navigateur (aucun envoi, aucun coût) :
 * chaque scène est capturée en deux calques (fond, textes), puis animée image
 * par image dans un canvas 1080 × 1920 et encodée en MP4 (H.264), le format d'Instagram.
 */
export type SceneLayers = {
  bg: HTMLElement;
  text: HTMLElement;
  /** Scènes « mot à mot » : un calque par nombre de mots visibles (le dernier montre tout). */
  words: HTMLElement[];
  duration: number;
  anim: ReelAnim;
  /** Lent zoom sur une photo de fond (effet « Ken Burns »). */
  kenBurns: boolean;
};

const W = 1080;
const H = 1920;
const FPS = 30;
const WORD_STEP = 0.22;
const ENTER = 0.6;

async function capture(node: HTMLElement) {
  const url = await toPng(node, { pixelRatio: W / node.offsetWidth, cacheBust: true });
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

export async function canMakeVideo() {
  try {
    return typeof VideoEncoder !== "undefined" && (await canEncodeVideo("avc", { width: W, height: H }));
  } catch {
    return false;
  }
}

export async function renderReel(scenes: SceneLayers[], onProgress: (p: number) => void): Promise<Blob> {
  if (!(await canMakeVideo())) {
    throw new Error("Ton navigateur ne peut pas créer la vidéo. Ouvre le studio dans Chrome, Edge ou Safari à jour.");
  }
  await document.fonts?.ready;

  // 1. Capture des calques (environ 30 % du temps).
  const layers: { bg: HTMLImageElement; text: HTMLImageElement; words: HTMLImageElement[] }[] = [];
  const totalCaptures = scenes.reduce((a, s) => a + 2 + s.words.length, 0);
  let done = 0;
  const step = () => onProgress((++done / totalCaptures) * 0.3);
  for (const s of scenes) {
    const bg = await capture(s.bg); step();
    const text = await capture(s.text); step();
    const words: HTMLImageElement[] = [];
    for (const w of s.words) { words.push(await capture(w)); step(); }
    layers.push({ bg, text, words });
  }

  // 2. Animation et encodage.
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("La vidéo n'a pas pu être préparée.");
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const source = new CanvasSource(canvas, { codec: "avc", bitrate: QUALITY_HIGH });
  output.addVideoTrack(source, { frameRate: FPS });
  await output.start();

  const totalFrames = scenes.reduce((a, s) => a + Math.round(s.duration * FPS), 0);
  let frame = 0;
  let t0 = 0;
  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    const L = layers[i];
    const count = Math.round(s.duration * FPS);
    for (let f = 0; f < count; f++) {
      const t = f / FPS;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);
      // Fond (avec un lent zoom si c'est une photo).
      const z = s.kenBurns ? 1 + 0.05 * (t / s.duration) : 1;
      ctx.drawImage(L.bg, (W - W * z) / 2, (H - H * z) / 2, W * z, H * z);
      // Textes animés.
      if (s.anim === "mot" && L.words.length) {
        const k = Math.min(L.words.length, Math.floor(t / WORD_STEP) + 1);
        ctx.drawImage(L.words[k - 1], 0, 0, W, H);
      } else {
        const p = ease(t / ENTER);
        ctx.globalAlpha = p;
        if (s.anim === "glisse") ctx.setTransform(1, 0, 0, 1, 0, (1 - p) * 96);
        if (s.anim === "zoom") {
          const sc = 0.85 + 0.15 * p;
          ctx.setTransform(sc, 0, 0, sc, (W - W * sc) / 2, (H - H * sc) / 2);
        }
        ctx.drawImage(L.text, 0, 0, W, H);
      }
      await source.add(t0 + t, 1 / FPS);
      onProgress(0.3 + (++frame / totalFrames) * 0.7);
    }
    t0 += count / FPS;
  }
  await output.finalize();
  const buffer = output.target.buffer;
  if (!buffer) throw new Error("La vidéo n'a pas pu être finalisée.");
  return new Blob([buffer], { type: "video/mp4" });
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
