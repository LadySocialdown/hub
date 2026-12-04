"use client";

import { useRef } from "react";
import { muted } from "../ui";
import { PhotoFill, photoStyleOf, shapeRadius, shapeRatio } from "../render/Photo";
import type { PhotoShape, PhotoStyle } from "@/types/studio";

const SHAPES: { id: PhotoShape; label: string }[] = [
  { id: "arrondi", label: "Arrondi" },
  { id: "droit", label: "Rectangle" },
  { id: "carre", label: "Carré" },
  { id: "rond", label: "Rond" },
  { id: "arche", label: "Arche" },
  { id: "plein", label: "Plein cadre" },
];

/**
 * Réglages d'une photo : forme (carrousel), recadrage en faisant glisser
 * la photo dans son cadre, zoom, et voile pour garder le texte lisible.
 */
export function PhotoControls({ url, value, onChange, shapes = true, frameRatio = 0.8, fallbackShape = "arrondi", fullLabel = "La photo devient le fond de la slide, le texte passe par-dessus.", video = false }: {
  /** Recadrage d'une vidéo (aperçu animé au lieu d'une image). */
  video?: boolean;
  url: string;
  value?: PhotoStyle;
  onChange: (ps: PhotoStyle) => void;
  /** Choix de la forme (pas pour un fond de story). */
  shapes?: boolean;
  /** Rapport largeur / hauteur du cadre de recadrage quand la forme n'en impose pas. */
  frameRatio?: number;
  fallbackShape?: PhotoShape;
  fullLabel?: string;
}) {
  const ps = photoStyleOf(value, fallbackShape);
  const drag = useRef<{ x: number; y: number; fx: number; fy: number; w: number; h: number } | null>(null);
  const set = (patch: Partial<PhotoStyle>) => onChange({ ...ps, ...patch });
  const ratio = shapes ? shapeRatio(ps.shape) ?? (ps.shape === "plein" ? frameRatio : 0.8) : frameRatio;
  const clamp = (v: number) => Math.min(100, Math.max(0, Math.round(v)));

  function down(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    drag.current = { x: e.clientX, y: e.clientY, fx: ps.fx, fy: ps.fy, w: r.width, h: r.height };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    // Glisser la photo vers la droite montre sa partie gauche.
    set({ fx: clamp(d.fx - ((e.clientX - d.x) / d.w) * 100 / ps.zoom), fy: clamp(d.fy - ((e.clientY - d.y) / d.h) * 100 / ps.zoom) });
  }
  function key(e: React.KeyboardEvent) {
    const step = e.shiftKey ? 10 : 3;
    const map: Record<string, Partial<PhotoStyle>> = {
      ArrowLeft: { fx: clamp(ps.fx + step) }, ArrowRight: { fx: clamp(ps.fx - step) },
      ArrowUp: { fy: clamp(ps.fy + step) }, ArrowDown: { fy: clamp(ps.fy - step) },
    };
    if (map[e.key]) { e.preventDefault(); set(map[e.key]); }
  }

  return (
    <div className="flex flex-col gap-3 rounded-[14px] bg-[var(--sable)] p-3.5">
      {shapes && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold">Forme de la photo</span>
          <div role="group" aria-label="Forme de la photo" className="grid grid-cols-3 gap-1.5">
            {SHAPES.map((s) => (
              <button key={s.id} type="button" aria-pressed={ps.shape === s.id} onClick={() => set({ shape: s.id })}
                className={`flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl text-xs font-bold ${ps.shape === s.id ? "border-2 border-[var(--cacao)] bg-[var(--ivoire)]" : "border border-[var(--mocha-light)] bg-[var(--ivoire)]"} text-[var(--cacao)]`}>
                <span aria-hidden="true" className="block bg-[var(--mocha)]"
                  style={{ width: s.id === "plein" ? 30 : shapeRatio(s.id) === 1 ? 24 : 22, height: s.id === "plein" ? 30 : shapeRatio(s.id) === 1 ? 24 : 28, borderRadius: s.id === "plein" || s.id === "droit" ? 2 : s.id === "arrondi" || s.id === "carre" ? 6 : shapeRadius(s.id, 6), opacity: s.id === "plein" ? 0.55 : 1 }} />
                {s.label}
              </button>
            ))}
          </div>
          {ps.shape === "plein" && <span className={`text-xs ${muted}`}>{fullLabel}</span>}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-bold">Recadrer</span>
        <div
          role="slider"
          tabIndex={0}
          aria-label="Cadrage de la photo : fais-la glisser, ou utilise les flèches du clavier"
          aria-valuenow={ps.fx}
          aria-valuetext={`Horizontal ${ps.fx} %, vertical ${ps.fy} %`}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={key}
          className="relative mx-auto w-[180px] cursor-grab touch-none select-none overflow-hidden bg-[var(--ivoire)] outline-offset-2 active:cursor-grabbing"
          style={{ aspectRatio: ratio, borderRadius: shapes ? shapeRadius(ps.shape === "plein" ? "droit" : ps.shape, 10) : 10 }}
        >
          {video ? (
            <video src={url} muted playsInline autoPlay loop className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              style={{ objectPosition: `${ps.fx}% ${ps.fy}%`, transform: ps.zoom > 1 ? `scale(${ps.zoom})` : undefined, transformOrigin: `${ps.fx}% ${ps.fy}%` }} />
          ) : (
            <PhotoFill url={url} alt="" ps={{ ...ps, veil: 0 }} />
          )}
        </div>
        <span className={`text-center text-xs ${muted}`}>Fais glisser {video ? "la vidéo" : "la photo"} pour choisir ce qui est visible.</span>
        <div className="flex items-center gap-2">
          <label htmlFor="ph-zoom" className="w-14 text-[13px] font-bold">Zoom</label>
          <input id="ph-zoom" type="range" min={1} max={3} step={0.05} value={ps.zoom} onChange={(e) => set({ zoom: Number(e.target.value) })} className="min-h-8 flex-1 accent-[var(--cacao)]" />
          <span className="w-10 text-right text-xs">{Math.round(ps.zoom * 100)} %</span>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <label htmlFor="ph-veil" className="w-14 text-[13px] font-bold">Voile</label>
          <input id="ph-veil" type="range" min={-60} max={60} step={5} value={ps.veil} onChange={(e) => set({ veil: Number(e.target.value) })} className="min-h-8 flex-1 accent-[var(--cacao)]" />
          <span className="w-[92px] text-right text-xs">{ps.veil === 0 ? "Aucun" : `${ps.veil < 0 ? "Assombri" : "Éclairci"} ${Math.abs(ps.veil)} %`}</span>
        </div>
        <span className={`flex justify-between text-xs ${muted}`}><span>Assombrir</span><span>Éclaircir</span></span>
      </div>
      <button type="button" onClick={() => onChange({ ...ps, fx: 50, fy: 50, zoom: 1, veil: 0 })} className="min-h-9 self-start rounded-full px-2 text-xs text-[var(--cacao)] underline">
        Réinitialiser le cadrage
      </button>
    </div>
  );
}
