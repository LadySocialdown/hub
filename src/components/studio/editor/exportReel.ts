"use client";

import { toPng } from "html-to-image";
import {
  ALL_FORMATS, AudioBufferSink, AudioBufferSource, BlobSource, BufferTarget, CanvasSink, CanvasSource, Input, Mp4OutputFormat, Output,
  QUALITY_HIGH, QUALITY_MEDIUM, canEncodeAudio, canEncodeVideo,
} from "mediabunny";
import type { PhotoStyle, ReelAnim } from "@/types/studio";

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
  /** Scène vidéo : le fichier, son découpage, son cadrage et son son. */
  video?: { file: Blob; start: number; end: number; muted: boolean; ps: PhotoStyle } | null;
  /** Sous-titres (temps dans la scène, centre en %), avec leurs étapes d'animation (surligneur qui se trace). */
  subs?: { start: number; end: number; x: number; y: number; frames: HTMLElement[]; step: number }[];
};

export type ReelResult = { blob: Blob; sound: "ok" | "none" | "unsupported" };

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

export async function renderReel(scenes: SceneLayers[], onProgress: (p: number) => void): Promise<ReelResult> {
  if (!(await canMakeVideo())) {
    throw new Error("Ton navigateur ne peut pas créer la vidéo. Ouvre le studio dans Chrome, Edge ou Safari à jour.");
  }
  await document.fonts?.ready;

  // 1. Capture des calques (environ 30 % du temps).
  const layers: { bg: HTMLImageElement; text: HTMLImageElement; words: HTMLImageElement[]; subs: HTMLImageElement[][] }[] = [];
  const totalCaptures = scenes.reduce((a, s) => a + 2 + s.words.length + (s.subs ?? []).reduce((b, c) => b + c.frames.length, 0), 0);
  let done = 0;
  const step = () => onProgress((++done / totalCaptures) * 0.3);
  for (const s of scenes) {
    const bg = s.video ? new Image() : await capture(s.bg); step();
    const text = await capture(s.text); step();
    const words: HTMLImageElement[] = [];
    for (const w of s.words) { words.push(await capture(w)); step(); }
    const subs: HTMLImageElement[][] = [];
    for (const c of s.subs ?? []) {
      const imgs: HTMLImageElement[] = [];
      for (const el of c.frames) { imgs.push(await capture(el)); step(); }
      subs.push(imgs);
    }
    layers.push({ bg, text, words, subs });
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
  // Son d'origine des vidéos (AAC, le format d'Instagram), s'il y en a et si le navigateur sait l'encoder.
  const wantsSound = scenes.some((s) => s.video && !s.video.muted);
  let soundOk = false;
  if (wantsSound) {
    soundOk = await canEncodeAudio("aac").catch(() => false);
    if (!soundOk) {
      // Certains navigateurs (Chrome sous Windows ou Linux, Firefox) n'ont pas d'encodeur AAC : on charge le nôtre.
      try {
        const { registerAacEncoder } = await import("@mediabunny/aac-encoder");
        registerAacEncoder();
        soundOk = await canEncodeAudio("aac");
      } catch {
        soundOk = false;
      }
    }
  }
  const audio = soundOk ? new AudioBufferSource({ codec: "aac", bitrate: QUALITY_MEDIUM }) : null;
  if (audio) output.addAudioTrack(audio);
  await output.start();
  const inputs: (Input | null)[] = scenes.map((s) => (s.video ? new Input({ source: new BlobSource(s.video.file), formats: ALL_FORMATS }) : null));

  const totalFrames = scenes.reduce((a, s) => a + Math.round(s.duration * FPS), 0);
  let frame = 0;
  let t0 = 0;
  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    const L = layers[i];
    const count = Math.round(s.duration * FPS);
    // Images de la vidéo, une par image de sortie.
    let frames: AsyncGenerator<{ canvas: HTMLCanvasElement | OffscreenCanvas } | null> | null = null;
    if (s.video && inputs[i]) {
      const track = await inputs[i]!.getPrimaryVideoTrack();
      if (!track || !(await track.canDecode())) throw new Error("Une de tes vidéos ne peut pas être lue par ce navigateur. Essaie avec Chrome ou Safari, ou une vidéo filmée en mode « Le plus compatible ».");
      const sink = new CanvasSink(track, { poolSize: 2 });
      const v = s.video;
      frames = sink.canvasesAtTimestamps(Array.from({ length: count }, (_, f) => v.start + f / FPS));
    }
    for (let f = 0; f < count; f++) {
      const t = f / FPS;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);
      if (frames && s.video) {
        const next = await frames.next();
        const c = next.value?.canvas;
        if (c) drawCover(ctx, c, c.width, c.height, s.video.ps);
        if (s.video.ps.veil) {
          ctx.fillStyle = s.video.ps.veil < 0 ? `rgba(0,0,0,${-s.video.ps.veil / 100})` : `rgba(255,255,255,${s.video.ps.veil / 100})`;
          ctx.fillRect(0, 0, W, H);
        }
      } else {
        // Fond (avec un lent zoom si c'est une photo).
        const z = s.kenBurns ? 1 + 0.05 * (t / s.duration) : 1;
        ctx.drawImage(L.bg, (W - W * z) / 2, (H - H * z) / 2, W * z, H * z);
      }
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
      // Sous-titre du moment : il apparaît en grandissant légèrement.
      const sub = s.subs?.findIndex((c) => t >= c.start && t < c.end) ?? -1;
      if (sub >= 0) {
        const c = s.subs![sub];
        const imgs = L.subs[sub];
        const dt = t - c.start;
        const p = ease(dt / 0.18);
        const sc = 0.9 + 0.1 * p;
        const ax = (c.x / 100) * W;
        const ay = (c.y / 100) * H;
        ctx.globalAlpha = p;
        ctx.setTransform(sc, 0, 0, sc, ax * (1 - sc), ay * (1 - sc));
        ctx.drawImage(imgs[Math.min(imgs.length - 1, Math.floor(dt / c.step))], 0, 0, W, H);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
      }
      await source.add(t0 + t, 1 / FPS);
      onProgress(0.3 + (++frame / totalFrames) * 0.7);
    }
    if (frames) await frames.return(undefined);
    t0 += count / FPS;
  }

  if (audio) {
    const mix = new OfflineAudioContext(2, Math.max(1, Math.ceil(t0 * 48000)), 48000);
    let at = 0;
    for (let i = 0; i < scenes.length; i++) {
      const s = scenes[i];
      const dur = Math.round(s.duration * FPS) / FPS;
      const track = s.video && !s.video.muted ? await inputs[i]!.getPrimaryAudioTrack() : null;
      if (track && (await track.canDecode())) {
        const v = s.video!;
        for await (const w of new AudioBufferSink(track).buffers(v.start, v.end)) {
          const src = mix.createBufferSource();
          src.buffer = w.buffer;
          src.connect(mix.destination);
          const when = at + (w.timestamp - v.start);
          if (when < at) src.start(at, at - when);
          else src.start(when);
          src.stop(at + dur);
        }
      }
      at += dur;
    }
    await audio.add(await mix.startRendering());
  }
  await output.finalize();
  inputs.forEach((x) => x?.dispose?.());
  const buffer = output.target.buffer;
  if (!buffer) throw new Error("La vidéo n'a pas pu être finalisée.");
  return { blob: new Blob([buffer], { type: "video/mp4" }), sound: audio ? "ok" : wantsSound ? "unsupported" : "none" };
}

/** Dessine une image de vidéo en remplissant le cadre, avec le cadrage choisi (point visible et zoom). */
function drawCover(ctx: CanvasRenderingContext2D, src: CanvasImageSource, w: number, h: number, ps: PhotoStyle) {
  const scale = Math.max(W / w, H / h) * Math.max(1, ps.zoom);
  const dw = w * scale;
  const dh = h * scale;
  ctx.drawImage(src, (W - dw) * (ps.fx / 100), (H - dh) * (ps.fy / 100), dw, dh);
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
