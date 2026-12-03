"use client";

import { useRef, type CSSProperties } from "react";
import { PhotoFill, photoStyleOf, shapeRadius, shapeRatio } from "./Photo";
import { hasBold, plain, rich } from "./RichText";
import { Movable, elScale, type EditHandlers } from "./Movable";
import { bodyFont, darkest, photoGradient, readable, storyTones, titleCss, type Look } from "@/lib/studio/look";
import type { StoryFrame, StudioStyleId } from "@/types/studio";

/**
 * Un visuel de story à la charte. Largeur de référence : 270 px
 * (export en 1080 × 1920 avec un facteur 4, sans l'habillage Instagram).
 */
export function StoryView({
  frame,
  index,
  total,
  style,
  look,
  variant = "editor",
  edit,
}: {
  frame: StoryFrame;
  index: number;
  total: number;
  style: StudioStyleId;
  look: Look;
  variant?: "editor" | "export";
  edit?: EditHandlers;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const els = frame.elements;
  const tc = storyTones(style, frame.tone, look, frame);
  const ps = photoStyleOf(frame.photo_style, "plein");
  // Photo posée dans la story (forme choisie) ou en fond (plein cadre).
  const placed = frame.bg === "photo" && !!frame.photo_url && ps.shape !== "plein";
  const isPhotoBg = (frame.bg === "photo" && !placed) || frame.bg === "gen";
  const hasImg = frame.bg === "photo" && !!frame.photo_url && !placed;
  const exp = variant === "export";
  const shadow = isPhotoBg ? "0 2px 10px rgba(0,0,0,0.35)" : undefined;

  const box: CSSProperties = {
    position: "relative",
    width: exp ? 270 : "100%",
    maxWidth: 270,
    aspectRatio: "9 / 16",
    borderRadius: exp ? 0 : 18,
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
    boxShadow: exp ? "none" : "0 10px 30px rgba(47,74,58,0.2)",
    background: isPhotoBg ? photoGradient(look) : tc[0],
    color: isPhotoBg ? readable(darkest(look), frame.text_color || look.colors.fond, look) : tc[1],
    fontFamily: bodyFont(look),
  };

  return (
    <div ref={boxRef} style={box} onPointerDown={edit ? () => edit.onSelect(null) : undefined}>
      {hasImg && (
        <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
          <PhotoFill url={frame.photo_url!} alt="Fond de la story" ps={ps} />
        </div>
      )}
      {isPhotoBg && !hasImg && !exp && (
        <span style={{ position: "absolute", left: 16, right: 16, bottom: exp ? 16 : 56, textAlign: "center", fontSize: 10, lineHeight: 1.35, opacity: 0.6 }}>
          {frame.bg === "gen" ? "Visuel généré : " + (frame.photo_label || frame.title) : "Ta photo : " + (frame.photo_label || "à ajouter")}
        </span>
      )}
      {!exp && (
        <>
          <div aria-hidden="true" style={{ position: "absolute", top: 10, left: 10, right: 10, display: "flex", gap: 3 }}>
            {Array.from({ length: total }, (_, k) => (
              <span key={k} style={{ flex: 1, height: 2, borderRadius: 999, background: k <= index ? "#FFFFFF" : "rgba(255,255,255,0.4)" }} />
            ))}
          </div>
          <div style={{ position: "absolute", top: 22, left: 12, display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: "#FFFFFF", textShadow: "0 1px 4px rgba(0,0,0,0.35)" }}>
            <span aria-hidden="true" style={{ width: 24, height: 24, borderRadius: 999, background: look.colors.principale, border: `2px solid ${look.colors.accent}` }} />
            {look.handle || "ton.compte"}
          </div>
        </>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: "auto", marginBottom: "auto", padding: "0 18px" }}>
        {placed && (() => {
          const ph = els?.photo;
          const free = ph?.x != null && ph?.y != null;
          const scale = ph?.scale ?? 1;
          const ratio = shapeRatio(ps.shape) ?? 0.8;
          return (
            <Movable k="photo" el={ph} edit={edit} box={boxRef} minScale={0.2} maxScale={100 / (ph?.w ?? 70)}
              flowStyle={{ display: "flex", justifyContent: ph?.align === "left" ? "flex-start" : ph?.align === "right" ? "flex-end" : "center" }}
              freeStyle={{ width: `${Math.min(100, (ph?.w ?? 70) * scale)}%`, zIndex: 1 }}>
              <div data-frame style={{ position: "relative", overflow: "hidden", borderRadius: shapeRadius(ps.shape, 14), aspectRatio: free ? 1 / (ph?.ratio ?? 1 / ratio) : ratio, width: free ? "100%" : `${Math.min(100, 78 * scale)}%` }}>
                <PhotoFill url={frame.photo_url!} alt={frame.photo_label || "Photo de la story"} ps={ps} />
              </div>
            </Movable>
          );
        })()}
        {!!frame.title && (
          <Movable k="title" el={els?.title} edit={edit} box={boxRef}>
            <span style={{ ...titleCss(style, look, (style === "magazine" ? 24 : 30) * elScale(els, "title")), ...(hasBold(frame.title) ? { fontWeight: 400 } : {}), display: "block", textAlign: els?.title?.align ?? "center", textShadow: shadow, whiteSpace: "pre-line" }}>{rich(frame.title, titleCss(style, look, 10).fontStyle === "italic")}</span>
          </Movable>
        )}
        {!!frame.sub && (
          <Movable k="sub" el={els?.sub} edit={edit} box={boxRef}>
            <span style={{ display: "block", fontSize: 14 * elScale(els, "sub"), textAlign: els?.sub?.align ?? "center", opacity: 0.9, textShadow: isPhotoBg ? "0 1px 6px rgba(0,0,0,0.35)" : undefined }}>{rich(frame.sub)}</span>
          </Movable>
        )}
      </div>
      {!exp && (
        <div aria-hidden="true" style={{ position: "absolute", left: 12, right: 12, bottom: 12, display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{ flex: 1, height: 34, borderRadius: 999, border: "1px solid rgba(255,255,255,0.7)", color: "rgba(255,255,255,0.9)", fontSize: 11, display: "flex", alignItems: "center", padding: "0 12px" }}>Envoyer un message</span>
        </div>
      )}
    </div>
  );
}

/** Vignette de la bande « Ta séquence de stories » (64 px). */
export function StoryThumb({ frame, n, style, look, on, onClick, stickerName }: { frame: StoryFrame; n: number; style: StudioStyleId; look: Look; on: boolean; onClick: () => void; stickerName: string }) {
  const photo = frame.bg === "photo" || frame.bg === "gen";
  const c = photo ? [darkest(look), readable(darkest(look), look.colors.fond, look)] : storyTones(style, frame.tone, look, frame);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={`Visuel ${n}`}
      style={{
        flex: "none", width: 64, aspectRatio: "9 / 16", boxSizing: "border-box", padding: 6, display: "flex", flexDirection: "column", gap: 3,
        textAlign: "left", overflow: "hidden", borderRadius: 8, background: c[0], color: c[1], fontFamily: bodyFont(look),
        border: on ? `3px solid ${look.colors.fond}` : "3px solid transparent", boxShadow: on ? "0 0 0 2px var(--mocha)" : undefined,
      }}
    >
      <span style={titleCss(style, look, 9)}>{plain(frame.title)}</span>
      {!!stickerName && <span style={{ fontSize: 9, fontWeight: 700, opacity: 0.85 }}>{stickerName}</span>}
      <span style={{ marginTop: "auto", alignSelf: "flex-end", fontSize: 9, fontWeight: 700, opacity: 0.75 }}>{n}</span>
    </button>
  );
}
