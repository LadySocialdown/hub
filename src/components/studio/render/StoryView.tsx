"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { PhotoFill, photoStyleOf, shapeRadius, shapeRatio } from "./Photo";
import { hasBold, plain, rich, wordCount } from "./RichText";
import { Movable, elScale, type EditHandlers } from "./Movable";
import { bodyFont, darkest, photoGradient, readable, storyTones, titleCss, type Look } from "@/lib/studio/look";
import type { PhotoStyle, ReelAnim, ReelClip, StoryFrame, StudioStyleId } from "@/types/studio";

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
  kind = "story",
  layer = "all",
  play,
  words,
  videoUrl,
  videoPlay,
  overlay,
}: {
  frame: StoryFrame;
  index: number;
  total: number;
  style: StudioStyleId;
  look: Look;
  variant?: "editor" | "export";
  edit?: EditHandlers;
  /** Reel : pas d'habillage de story, repères de l'interface des reels dans l'éditeur. */
  kind?: "story" | "reel";
  /** Export d'un reel en calques : le fond seul, ou les textes seuls sur fond transparent. */
  layer?: "all" | "bg" | "text";
  /** Aperçu animé d'une scène de reel (la clé relance l'animation). */
  play?: { anim: ReelAnim; key: number };
  /** Export « mot à mot » : nombre de mots du texte principal visibles. */
  words?: number;
  /** Scène vidéo d'un reel : adresse locale du fichier, et lecture en cours. */
  videoUrl?: string | null;
  videoPlay?: boolean;
  /** Calque posé par-dessus la scène (sous-titres d'une vidéo). */
  overlay?: ReactNode;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const els = frame.elements;
  const tc = storyTones(style, frame.tone, look, frame);
  const ps = photoStyleOf(frame.photo_style, "plein");
  // Photo posée dans la story (forme choisie) ou en fond (plein cadre).
  const placed = frame.bg === "photo" && !!frame.photo_url && ps.shape !== "plein";
  const isVideo = frame.bg === "video";
  const isPhotoBg = (frame.bg === "photo" && !placed) || frame.bg === "gen" || isVideo;
  const hasImg = frame.bg === "photo" && !!frame.photo_url && !placed;
  const exp = variant === "export";
  const textOnly = layer === "text";
  const hideText: CSSProperties = layer === "bg" ? { visibility: "hidden" } : {};
  const n = wordCount(frame.title);
  const mot = play?.anim === "mot";
  const reveal = mot ? { stagger: 0.22 } : words != null ? { visible: words } : undefined;
  const subHidden = words != null && words < n;
  const textAnim: CSSProperties = play && !mot ? { animation: `reel-${play.anim} .6s cubic-bezier(.2,.7,.2,1) both` } : {};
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
    background: textOnly ? "transparent" : isPhotoBg ? photoGradient(look) : tc[0],
    color: isPhotoBg ? readable(darkest(look), frame.text_color || look.colors.fond, look) : tc[1],
    fontFamily: bodyFont(look),
  };

  return (
    <div ref={boxRef} style={box} onPointerDown={edit ? () => edit.onSelect(null) : undefined}>
      {play && <style>{REEL_KEYFRAMES}</style>}
      {isVideo && !textOnly && (
        <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: "#2B2422" }}>
          {videoUrl ? (
            <ClipVideo url={videoUrl} clip={(frame as StoryFrame & { video?: ReelClip | null }).video} play={!!videoPlay} ps={ps} />
          ) : (
            !exp && <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, textAlign: "center", color: "#fff", fontSize: 12, opacity: 0.8 }}>Vidéo à réimporter sur cet appareil</span>
          )}
          {ps.veil !== 0 && <span aria-hidden="true" style={{ position: "absolute", inset: 0, background: ps.veil < 0 ? `rgba(0,0,0,${-ps.veil / 100})` : `rgba(255,255,255,${ps.veil / 100})` }} />}
        </div>
      )}
      {hasImg && !textOnly && (
        <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
          <PhotoFill url={frame.photo_url!} alt="Fond de la story" ps={ps} />
        </div>
      )}
      {isPhotoBg && !isVideo && !hasImg && !exp && (
        <span style={{ position: "absolute", left: 16, right: 16, bottom: exp ? 16 : 56, textAlign: "center", fontSize: 10, lineHeight: 1.35, opacity: 0.6 }}>
          {frame.bg === "gen" ? "Visuel généré : " + (frame.photo_label || frame.title) : "Ta photo : " + (frame.photo_label || "à ajouter")}
        </span>
      )}
      {!exp && kind === "reel" && <ReelChrome handle={look.handle} />}
      {!exp && kind === "story" && (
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
      <div key={play?.key} style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: "auto", marginBottom: "auto", padding: "0 18px" }}>
        {placed && (() => {
          const ph = els?.photo;
          const free = ph?.x != null && ph?.y != null;
          const scale = ph?.scale ?? 1;
          const ratio = shapeRatio(ps.shape) ?? 0.8;
          return (
            <Movable k="photo" el={ph} edit={edit} box={boxRef} minScale={0.2} maxScale={100 / (ph?.w ?? 70)} hidden={textOnly}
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
            <span style={{ ...hideText, ...textAnim, ...titleCss(style, look, (style === "magazine" ? 24 : 30) * elScale(els, "title")), ...(hasBold(frame.title) ? { fontWeight: 400 } : {}), display: "block", textAlign: els?.title?.align ?? "center", textShadow: shadow, whiteSpace: "pre-line" }}>{rich(frame.title, titleCss(style, look, 10).fontStyle === "italic", reveal)}</span>
          </Movable>
        )}
        {!!frame.sub && (
          <Movable k="sub" el={els?.sub} edit={edit} box={boxRef}>
            <span style={{ ...hideText, ...textAnim, ...(subHidden ? { visibility: "hidden" } : {}), ...(mot ? { animation: `reel-fondu .5s ease ${n * 0.22}s both` } : {}), display: "block", fontSize: 14 * elScale(els, "sub"), textAlign: els?.sub?.align ?? "center", opacity: 0.9, textShadow: isPhotoBg ? "0 1px 6px rgba(0,0,0,0.35)" : undefined }}>{rich(frame.sub)}</span>
          </Movable>
        )}
      </div>
      {overlay}
      {!exp && kind === "story" && (
        <div aria-hidden="true" style={{ position: "absolute", left: 12, right: 12, bottom: 12, display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{ flex: 1, height: 34, borderRadius: 999, border: "1px solid rgba(255,255,255,0.7)", color: "rgba(255,255,255,0.9)", fontSize: 11, display: "flex", alignItems: "center", padding: "0 12px" }}>Envoyer un message</span>
        </div>
      )}
    </div>
  );
}

/** Vidéo d'une scène : arrêtée sur sa première image, ou lue en boucle sur son découpage. */
function ClipVideo({ url, clip, play, ps }: { url: string; clip?: ReelClip | null; play: boolean; ps: PhotoStyle }) {
  const ref = useRef<HTMLVideoElement>(null);
  const start = clip?.start ?? 0;
  const end = clip?.end ?? 0;
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.currentTime = start;
    if (play) {
      v.muted = !!clip?.muted;
      v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
    } else v.pause();
    const onTime = () => { if (end && v.currentTime >= end) v.currentTime = start; };
    v.addEventListener("timeupdate", onTime);
    return () => v.removeEventListener("timeupdate", onTime);
  }, [url, start, end, play, clip?.muted]);
  const pos = `${ps.fx}% ${ps.fy}%`;
  return (
    <video ref={ref} src={url} muted playsInline preload="auto"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: pos, transform: ps.zoom > 1 ? `scale(${ps.zoom})` : undefined, transformOrigin: pos }} />
  );
}

const REEL_KEYFRAMES = `
@keyframes reel-fondu{from{opacity:0}to{opacity:1}}
@keyframes reel-glisse{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}
@keyframes reel-zoom{from{opacity:0;transform:scale(.85)}to{opacity:1;transform:none}}
@keyframes reelWord{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}`;

/** Repères de l'interface des reels (icônes à droite, légende en bas) : le texte doit rester hors de ces zones. */
function ReelChrome({ handle }: { handle?: string | null }) {
  const dot = { width: 22, height: 22, borderRadius: 999, background: "rgba(255,255,255,0.75)" };
  return (
    <>
      <div aria-hidden="true" style={{ position: "absolute", right: 10, bottom: 70, display: "flex", flexDirection: "column", gap: 14, zIndex: 3, opacity: 0.8 }}>
        <span style={dot} /><span style={dot} /><span style={dot} /><span style={dot} />
      </div>
      <div aria-hidden="true" style={{ position: "absolute", left: 12, right: 50, bottom: 16, display: "flex", flexDirection: "column", gap: 4, zIndex: 3, color: "#fff", fontSize: 11, textShadow: "0 1px 4px rgba(0,0,0,0.45)" }}>
        <span style={{ fontWeight: 700 }}>{handle || "ton.compte"}</span>
        <span style={{ opacity: 0.85 }}>Ta légende… · Musique à ajouter dans Instagram</span>
      </div>
    </>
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
