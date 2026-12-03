/* eslint-disable @next/next/no-img-element -- images exportées en PNG : next/image ne convient pas */
import type { CSSProperties } from "react";
import { DEFAULT_PHOTO, type PhotoShape, type PhotoStyle } from "@/types/studio";

/** En story, une photo remplit le fond par défaut ; en carrousel, elle est arrondie dans la slide. */
export const photoStyleOf = (ps?: PhotoStyle, fallback: PhotoShape = DEFAULT_PHOTO.shape): PhotoStyle => ({ ...DEFAULT_PHOTO, shape: fallback, ...ps });

/** Rapport largeur / hauteur imposé par la forme (null : la photo remplit l'espace disponible). */
export function shapeRatio(shape: PhotoShape): number | null {
  return shape === "carre" || shape === "rond" ? 1 : shape === "arche" ? 0.8 : null;
}

export function shapeRadius(shape: PhotoShape, base: number): CSSProperties["borderRadius"] {
  if (shape === "rond") return "50%";
  if (shape === "arche") return "50% 50% 0 0 / 40% 40% 0 0";
  if (shape === "droit") return 0;
  return Math.max(10, base);
}

/** La photo recadrée (point visible + zoom) et son voile, qui remplissent leur cadre. */
export function PhotoFill({ url, alt, ps }: { url: string; alt: string; ps: PhotoStyle }) {
  const pos = `${ps.fx}% ${ps.fy}%`;
  return (
    <>
      <img src={url} alt={alt} crossOrigin="anonymous" draggable={false}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: pos, transform: ps.zoom > 1 ? `scale(${ps.zoom})` : undefined, transformOrigin: pos, pointerEvents: "none" }} />
      {ps.veil !== 0 && (
        <span aria-hidden="true" style={{ position: "absolute", inset: 0, background: ps.veil < 0 ? `rgba(0,0,0,${-ps.veil / 100})` : `rgba(255,255,255,${ps.veil / 100})`, pointerEvents: "none" }} />
      )}
    </>
  );
}
