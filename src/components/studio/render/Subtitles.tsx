"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { bodyFont, readable, type Look } from "@/lib/studio/look";
import { fontStack } from "@/lib/studio/constants";
import type { SubCue, SubSettings, SubStyle } from "@/types/studio";

/** Les 6 styles de sous-titres. Seuls « Ma marque » et « Éditorial empilé » se placent sous-titre par sous-titre. */
export const SUB_STYLES: { id: SubStyle; name: string; hint: string; movable: boolean }[] = [
  { id: "contour", name: "Contour", hint: "Gros, blanc, contour noir", movable: false },
  { id: "bandeau", name: "Bandeau", hint: "Texte sur un fond plein", movable: false },
  { id: "marque", name: "Ma marque", hint: "Tes polices et tes couleurs", movable: true },
  { id: "surligneur", name: "Surligneur", hint: "Un trait de feutre sous le mot fort", movable: false },
  { id: "editorial", name: "Éditorial empilé", hint: "Mot fort en grand, lignes empilées", movable: true },
  { id: "citation", name: "Citation mixte", hint: "Police ronde et mot fort en italique", movable: false },
];

const SERIF = "'Instrument Serif', 'Playfair Display', Georgia, serif";
const ROUND = "Poppins, 'DM Sans', Arial, sans-serif";
const OUTLINE = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1.4], [0, 1.4], [-1.4, 0], [1.4, 0]].map(([x, y]) => `${x}px ${y}px 0 #000`).join(",") + ",0 2px 6px rgba(0,0,0,.4)";
const SOFT = "0 1px 8px rgba(0,0,0,.35)";
/** Durée de « tracé » du surligneur, en secondes, et nombre d'étapes à l'export. */
export const HIGHLIGHT_STEPS = [0, 0.5, 1];
export const HIGHLIGHT_STEP_TIME = 0.1;

export const isMovable = (s: SubStyle) => SUB_STYLES.find((x) => x.id === s)?.movable ?? false;
export const cueStart = (c: SubCue) => c.words[0].s;
/** Un sous-titre reste affiché jusqu'au suivant (s'il arrive vite), sinon un court instant après le dernier mot. */
export function cueEnd(cues: SubCue[], k: number) {
  const last = cues[k].words[cues[k].words.length - 1].e;
  const next = cues[k + 1];
  return next && cueStart(next) - last < 1 ? cueStart(next) : last + 0.5;
}
export function activeCue(cues: SubCue[], t: number) {
  for (let k = 0; k < cues.length; k++) if (t >= cueStart(cues[k]) - 0.05 && t < cueEnd(cues, k)) return k;
  return -1;
}

/** Place d'un sous-titre (centre, en % de l'écran) : la sienne s'il a été déplacé, sinon celle du style. */
export function cuePos(cue: SubCue, k: number, subs: SubSettings): { x: number; y: number } {
  if (isMovable(subs.style) && cue.x != null && cue.y != null) return { x: cue.x, y: cue.y };
  if (subs.style === "editorial") return k % 2 === 0 ? { x: 34, y: 20 } : { x: 64, y: 70 };
  return { x: 50, y: subs.pos === "haut" ? 22 : subs.pos === "milieu" ? 50 : 68 };
}

/** Un sous-titre, dessiné à l'échelle d'un écran de 270 px de large (export × 4). */
export function SubtitleCue({ cue, k, subs, look, reveal = 1, onDrag, onPick, active, center }: {
  cue: SubCue; k: number; subs: SubSettings; look: Look; reveal?: number;
  onDrag?: (x: number, y: number) => void; active?: boolean;
  /** Clic (sans déplacement) sur le sous-titre. */
  onPick?: () => void;
  /** Aperçu d'un style : sous-titre centré. */
  center?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { x, y } = center ? { x: 50, y: 50 } : cuePos(cue, k, subs);
  const z = subs.size;
  const words = cue.words.map((w) => w.w);
  const key = words[cue.key] ?? "";
  const before = words.slice(0, cue.key).join(" ");
  const after = words.slice(cue.key + 1).join(" ");
  const accent = subs.color || look.colors.accent;

  const wrap: CSSProperties = {
    position: "absolute", left: `${x}%`, top: `${y}%`, transform: "translate(-50%, -50%)",
    width: "max-content", maxWidth: subs.style === "editorial" ? "72%" : "86%", textAlign: "center",
    pointerEvents: onDrag || onPick ? "auto" : "none", cursor: onDrag ? "grab" : onPick ? "pointer" : undefined, touchAction: onDrag ? "none" : undefined,
    outline: onDrag && active ? "1.5px dashed rgba(255,255,255,.85)" : undefined, outlineOffset: 4, borderRadius: 4,
  };

  let body: ReactNode;
  switch (subs.style) {
    case "contour":
      body = <span style={{ fontFamily: ROUND, fontWeight: 700, fontSize: 18 * z, lineHeight: 1.15, textTransform: "uppercase", color: subs.color || "#FFFFFF", textShadow: OUTLINE }}>{words.join(" ")}</span>;
      break;
    case "bandeau": {
      const bg = subs.color || "#FFFFFF";
      body = (
        <span style={{ fontFamily: ROUND, fontWeight: 600, fontSize: 13 * z, lineHeight: 1.8, background: bg, color: readable(bg, "#2B2422", look, 4.5), padding: "3px 8px", borderRadius: 6, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}>
          {words.join(" ")}
        </span>
      );
      break;
    }
    case "marque":
      body = (
        <span style={{ fontFamily: bodyFont(look), fontWeight: 700, fontSize: 16 * z, lineHeight: 1.35, color: "#FFFFFF", textShadow: SOFT }}>
          {before && `${before} `}
          <span style={{ fontFamily: fontStack(look.font_title), fontStyle: "italic", fontWeight: 500, background: accent, color: readable(accent, look.colors.principale, look, 3), padding: "0 5px", borderRadius: 4, textShadow: "none", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}>{key}</span>
          {after && ` ${after}`}
        </span>
      );
      break;
    case "surligneur":
      body = (
        <span style={{ fontFamily: ROUND, fontWeight: 700, fontSize: 17 * z, lineHeight: 1.35, color: "#FFFFFF", textShadow: SOFT }}>
          {before && `${before} `}
          <span style={{ backgroundImage: `linear-gradient(transparent 52%, ${accent} 52%, ${accent} 92%, transparent 92%)`, backgroundRepeat: "no-repeat", backgroundSize: `${Math.round(reveal * 100)}% 100%`, padding: "0 2px", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}>{key}</span>
          {after && ` ${after}`}
        </span>
      );
      break;
    case "editorial":
      body = (
        <span style={{ display: "flex", flexDirection: "column", alignItems: "center", fontFamily: SERIF, fontWeight: 400, lineHeight: 0.88, color: subs.color || "#FFFFFF", textShadow: SOFT }}>
          {before && <span style={{ fontSize: 26 * z }}>{before}</span>}
          <span style={{ fontSize: 42 * z }}>{key}</span>
          {after && <span style={{ fontSize: 26 * z }}>{after}</span>}
        </span>
      );
      break;
    case "citation": {
      const q = subs.quotes ? "\"" : "";
      body = (
        <span style={{ fontFamily: ROUND, fontWeight: 600, fontSize: 15 * z, lineHeight: 1.2, textTransform: "lowercase", color: subs.color || "#F4F1A6", textShadow: SOFT }}>
          {q}{before && `${before} `}
          <span style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 400, fontSize: "1.35em", textTransform: "none" }}>{key}</span>
          {after && ` ${after}`}{q}
        </span>
      );
      break;
    }
  }

  function down(e: React.PointerEvent) {
    if (!onDrag) {
      if (onPick) { e.stopPropagation(); onPick(); }
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const box = ref.current?.parentElement?.getBoundingClientRect();
    if (!box) return;
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const start = { px: e.clientX, py: e.clientY, x, y };
    let moved = false;
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - start.px, ev.clientY - start.py) < 4) return;
      moved = true;
      const nx = Math.min(95, Math.max(5, start.x + ((ev.clientX - start.px) / box.width) * 100));
      const ny = Math.min(95, Math.max(5, start.y + ((ev.clientY - start.py) / box.height) * 100));
      onDrag!(Math.round(nx * 10) / 10, Math.round(ny * 10) / 10);
    };
    const up = () => { if (!moved) onPick?.(); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  }

  return (
    <div ref={ref} style={wrap} onPointerDown={onDrag || onPick ? down : undefined}
      role={onPick ? "button" : undefined} tabIndex={onPick ? 0 : undefined}
      onKeyDown={onPick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(); } } : undefined}
      aria-label={onDrag ? "Sous-titre : fais-le glisser pour le placer, ou clique pour le corriger" : onPick ? "Corriger ce sous-titre" : undefined}>
      {body}
    </div>
  );
}

/**
 * Sous-titres dans l'aperçu d'une scène vidéo : suivent la lecture de la vidéo,
 * ou montrent le sous-titre choisi (déplaçable pour les styles qui le permettent).
 */
export function SubtitleLayer({ cues, subs, look, playing, focus, onMove, onPick }: {
  cues: SubCue[]; subs: SubSettings; look: Look; playing: boolean; focus: number;
  onMove?: (k: number, x: number, y: number) => void;
  onPick?: (k: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState<{ k: number; reveal: number }>({ k: -1, reveal: 1 });
  const video = () => ref.current?.parentElement?.querySelector("video") ?? null;

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      const v = video();
      if (v) {
        const k = activeCue(cues, v.currentTime);
        const reveal = k >= 0 ? Math.min(1, (v.currentTime - cueStart(cues[k])) / (HIGHLIGHT_STEP_TIME * 2)) : 1;
        setLive((o) => (o.k === k && (o.reveal === reveal || o.reveal === 1) ? o : { k, reveal }));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, cues]);

  // À l'arrêt, la vidéo se cale sur le sous-titre choisi.
  const focusStart = cues[focus] ? cueStart(cues[focus]) : null;
  useEffect(() => {
    if (playing || focusStart == null) return;
    const v = video();
    if (v) v.currentTime = focusStart + 0.05;
  }, [playing, focusStart]);

  const k = playing ? live.k : Math.min(focus, cues.length - 1);
  const cue = k >= 0 ? cues[k] : null;
  const drag = !playing && onMove && isMovable(subs.style) ? (x: number, y: number) => onMove(k, x, y) : undefined;
  return (
    <div ref={ref} style={{ position: "absolute", inset: 0, zIndex: 2, pointerEvents: "none" }}>
      {cue && <SubtitleCue key={cue.id} cue={cue} k={k} subs={subs} look={look} reveal={playing ? live.reveal : 1} onDrag={drag} onPick={!playing && onPick ? () => onPick(k) : undefined} active />}
    </div>
  );
}

/** Calque d'export d'un sous-titre : écran transparent de 270 × 480 px. */
export function SubtitleExportFrame({ cue, k, subs, look, reveal, innerRef }: {
  cue: SubCue; k: number; subs: SubSettings; look: Look; reveal: number; innerRef: (el: HTMLDivElement | null) => void;
}) {
  return (
    <div ref={innerRef} style={{ position: "relative", width: 270, height: 480, overflow: "hidden", background: "transparent" }}>
      <SubtitleCue cue={cue} k={k} subs={subs} look={look} reveal={reveal} />
    </div>
  );
}
