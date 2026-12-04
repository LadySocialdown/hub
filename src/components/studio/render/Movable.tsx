"use client";

import { useRef, type CSSProperties, type ReactNode, type RefObject } from "react";
import type { ElementKey, ElementStyle, Elements } from "@/types/studio";

export type EditHandlers = {
  selected: ElementKey | null;
  onSelect: (k: ElementKey | null) => void;
  onMove: (k: ElementKey, pos: { x: number; y: number }) => void;
  /** Fige la position actuelle de tous les textes, pour qu'aucun ne bouge quand on en déplace un. */
  onFreeze: (positions: Partial<Record<ElementKey, FrozenPos>>) => void;
  /** Change la taille d'un élément (poignées aux coins de l'élément sélectionné). */
  onScale?: (k: ElementKey, scale: number) => void;
};

export type FrozenPos = { x: number; y: number; w?: number; ratio?: number };

// Coins : [en haut, à gauche, sens d'agrandissement horizontal, curseur].
const CORNERS = [[true, true, -1, "nwse-resize"], [true, false, 1, "nesw-resize"], [false, true, -1, "nesw-resize"], [false, false, 1, "nwse-resize"]] as const;

const clamp = (v: number) => Math.min(95, Math.max(5, Math.round(v * 10) / 10));

export function elScale(els: Elements | undefined, k: ElementKey) {
  return els?.[k]?.scale ?? 1;
}

/**
 * Élément de texte du visuel. À sa place dans la mise en page tant qu'il n'a pas
 * été déplacé ; une fois glissé, il est posé librement (position en %).
 * En édition : un clic le sélectionne, un glisser le déplace.
 */
export function Movable({
  k, el, edit, box, flowStyle, freeStyle, minScale = 0.5, maxScale = 2.5, hidden, children,
}: {
  k: ElementKey;
  el: ElementStyle | undefined;
  edit?: EditHandlers;
  box: RefObject<HTMLDivElement | null>;
  flowStyle?: CSSProperties;
  /** Remplace la largeur par défaut (86 %) une fois l'élément posé librement (la photo garde sa taille). */
  freeStyle?: CSSProperties;
  minScale?: number;
  maxScale?: number;
  /** Garde la place de l'élément sans l'afficher (export en calques). */
  hidden?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number; cx: number; cy: number; moved: boolean } | null>(null);
  const free = el?.x != null && el?.y != null;
  const sel = !!edit && edit.selected === k;

  const style: CSSProperties = free
    ? { position: "absolute", left: `${el!.x}%`, top: `${el!.y}%`, transform: "translate(-50%, -50%)", width: "86%", zIndex: 2, ...freeStyle }
    : { position: "relative", ...flowStyle };
  if (el?.color) style.color = el.color;
  if (el?.align) {
    style.textAlign = el.align;
    // Un bouton (largeur ajustée au texte) se déplace lui-même vers la gauche, le centre ou la droite.
    if (!free && flowStyle?.alignSelf) style.alignSelf = el.align === "left" ? "flex-start" : el.align === "center" ? "center" : "flex-end";
  }
  if (edit) {
    style.cursor = "move";
    style.touchAction = "none";
    style.userSelect = "none";
    style.WebkitUserSelect = "none";
    style.borderRadius = 6;
    style.outline = sel ? "2px dashed rgba(255,255,255,0.95)" : "1px dashed transparent";
    style.boxShadow = sel ? "0 0 0 3px rgba(26,20,16,0.45)" : undefined;
  }

  function down(e: React.PointerEvent) {
    if (!edit || !box.current || !ref.current) return;
    e.stopPropagation();
    e.preventDefault();
    edit.onSelect(k);
    const r = box.current.getBoundingClientRect();
    const me = (ref.current.querySelector<HTMLElement>("[data-frame]") ?? ref.current).getBoundingClientRect();
    if (!free) {
      const positions: Partial<Record<ElementKey, FrozenPos>> = {};
      box.current.querySelectorAll<HTMLElement>("[data-el]").forEach((node) => {
        // Une photo se mesure sur son cadre (le conteneur occupe tout l'espace libre).
        const frame = node.querySelector<HTMLElement>("[data-frame]");
        const b = (frame ?? node).getBoundingClientRect();
        const key = node.dataset.el as ElementKey;
        positions[key] = {
          x: clamp(((b.left + b.width / 2 - r.left) / r.width) * 100),
          y: clamp(((b.top + b.height / 2 - r.top) / r.height) * 100),
          ...(frame ? { w: ((b.width / r.width) * 100) / (node.dataset.scale ? Number(node.dataset.scale) : 1), ratio: b.height / b.width } : {}),
        };
      });
      edit.onFreeze(positions);
    }
    drag.current = {
      px: e.clientX, py: e.clientY,
      cx: ((me.left + me.width / 2 - r.left) / r.width) * 100,
      cy: ((me.top + me.height / 2 - r.top) / r.height) * 100,
      moved: false,
    };
    ref.current.setPointerCapture(e.pointerId);
  }
  function move(e: React.PointerEvent) {
    const d = drag.current;
    if (!edit || !d || !box.current) return;
    const dx = e.clientX - d.px;
    const dy = e.clientY - d.py;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    d.moved = true;
    const r = box.current.getBoundingClientRect();
    edit.onMove(k, { x: clamp(d.cx + (dx / r.width) * 100), y: clamp(d.cy + (dy / r.height) * 100) });
  }
  function up() {
    drag.current = null;
  }

  // Poignées d'angle : on agrandit ou réduit en tirant (l'élément reste centré sur sa position).
  const resize = useRef<{ px: number; w0: number; s0: number; side: 1 | -1 } | null>(null);
  function handleDown(e: React.PointerEvent, side: 1 | -1) {
    if (!edit?.onScale || !box.current || !ref.current) return;
    e.stopPropagation();
    e.preventDefault();
    resize.current = { px: e.clientX, w0: ref.current.getBoundingClientRect().width, s0: el?.scale ?? 1, side };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function handleMove(e: React.PointerEvent) {
    const r = resize.current;
    if (!r || !edit?.onScale) return;
    e.stopPropagation();
    const w = Math.max(20, r.w0 + 2 * r.side * (e.clientX - r.px));
    const s = Math.min(maxScale, Math.max(minScale, r.s0 * (w / r.w0)));
    edit.onScale(k, Math.round(s * 100) / 100);
  }
  function handleUp(e: React.PointerEvent) {
    e.stopPropagation();
    resize.current = null;
  }
  const showHandles = sel && free && !!edit?.onScale;

  return (
    <div ref={ref} data-el={k} data-scale={el?.scale ?? 1} style={hidden ? { ...style, visibility: "hidden" } : style} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      role={edit ? "button" : undefined} aria-label={edit ? "Sélectionner et déplacer cet élément" : undefined} aria-pressed={edit ? sel : undefined}>
      {children}
      {showHandles &&
        CORNERS.map(([top, left, side, cursor], i) => (
          <span
            key={i}
            aria-hidden="true"
            onPointerDown={(e) => handleDown(e, side)}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            onPointerCancel={handleUp}
            style={{
              position: "absolute", width: 14, height: 14, borderRadius: 4, background: "#fff", border: "2px solid #5A3E36", zIndex: 5, cursor, touchAction: "none",
              top: top ? -7 : undefined, bottom: top ? undefined : -7, left: left ? -7 : undefined, right: left ? undefined : -7,
            }}
          />
        ))}
    </div>
  );
}
