"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, type CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import { Movable, elScale, type EditHandlers } from "./Movable";
import { PhotoFill, photoStyleOf, shapeRadius, shapeRatio } from "./Photo";
import { hasBold, plain, rich } from "./RichText";
import { LAYOUTS } from "@/lib/studio/constants";
import { INSTA } from "@/lib/studio/theme";
import { bodyFont, slideTones, styleRule, titleCss, type Look } from "@/lib/studio/look";
import { DEFAULT_FOOTER, type Slide, type SlideFooter, type StudioStyleId } from "@/types/studio";

export type SlideVariant = "editor" | "insta" | "export";

/**
 * Une slide de carrousel, à la charte de l'élève. Largeur de référence : 360 px
 * (export en 1080 × 1350 avec un facteur 3).
 */
export function SlideView({
  slide,
  index,
  total,
  style,
  look,
  variant = "editor",
  ctaLabel = "Enregistre ce post",
  edit,
  footer = DEFAULT_FOOTER,
}: {
  slide: Slide;
  index: number;
  total: number;
  style: StudioStyleId;
  look: Look;
  variant?: SlideVariant;
  ctaLabel?: string;
  edit?: EditHandlers;
  footer?: SlideFooter;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const els = slide.elements;
  const rule = styleRule(style, look);
  const t = slideTones(style, slide.tone, look, slide);
  const lay = slide.layout;
  const big = lay === "cover" || lay === "cta" || lay === "text" || lay === "quote";
  const titleSize = lay === "cover" ? (rule.up ? 30 : 38) : big ? (rule.up ? 26 : 34) : rule.up ? 20 : 28;
  const hasImg = !!slide.photo_url;
  const ps = photoStyleOf(slide.photo_style);
  // Plein cadre : la photo passe en fond, quelle que soit la mise en page.
  const full = hasImg && ps.shape === "plein";
  const showPhoto = !full && (lay === "cover" || lay === "photo") && (hasImg || !!slide.photo_label);
  const items = (slide.body || "").split("\n").filter((x) => x.trim());
  const showLogo = variant !== "insta" && index === 0 && lay === "cover" && !!look.logo_url && look.show_logo_on_cover;

  const box: CSSProperties = {
    position: "relative",
    width: variant === "export" ? 360 : "100%",
    maxWidth: variant === "insta" ? "none" : 360,
    aspectRatio: "4 / 5",
    boxSizing: "border-box",
    padding: "28px 26px 40px",
    display: "flex",
    flexDirection: "column",
    gap: 12,
    overflow: "hidden",
    borderRadius: variant === "insta" || variant === "export" ? 0 : rule.radius,
    boxShadow: variant === "editor" ? "0 10px 30px rgba(47,74,58,0.18)" : "none",
    background: t[0],
    color: full && !slide.text_color && ps.veil <= 0 ? "#FFFFFF" : t[1],
    textShadow: full && ps.veil <= 0 ? "0 1px 8px rgba(0,0,0,0.35)" : undefined,
    fontFamily: bodyFont(look),
    justifyContent: lay === "cta" || lay === "quote" || lay === "text" ? "center" : undefined,
    borderTop: style === "edito" ? `1px solid ${t[2]}` : undefined,
  };

  return (
    <div ref={boxRef} style={box} onPointerDown={edit ? () => edit.onSelect(null) : undefined}>
      {full && (
        <div aria-hidden={false} style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
          <PhotoFill url={slide.photo_url!} alt={slide.photo_label || "Photo de la slide"} ps={ps} />
        </div>
      )}
      {showLogo && (
        <img src={look.logo_url!} alt="" crossOrigin="anonymous" style={{ width: 44, height: 44, objectFit: "contain", borderRadius: 8, background: "rgba(255,255,255,0.85)" }} />
      )}
      {!!slide.kicker && (
        <Movable k="kicker" el={els?.kicker} edit={edit} box={boxRef} flowStyle={{ color: t[2] }}>
          <span style={{ display: "block", fontSize: 11 * elScale(els, "kicker"), fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase" }}>{rich(slide.kicker)}</span>
        </Movable>
      )}
      {lay === "quote" && (
        <span aria-hidden="true" style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 72, lineHeight: 0.6, color: t[2] }}>“</span>
      )}
      <Movable k="title" el={els?.title} edit={edit} box={boxRef}>
        <span style={{ ...titleCss(style, look, titleSize * elScale(els, "title")), ...(hasBold(slide.title) ? { fontWeight: 400 } : {}), display: "block", whiteSpace: "pre-line" }}>{rich(slide.title, titleCss(style, look, 10).fontStyle === "italic")}</span>
      </Movable>
      {showPhoto && (() => {
        const ph = els?.photo;
        const photoFree = ph?.x != null && ph?.y != null;
        const scale = ph?.scale ?? 1;
        const ratio = shapeRatio(ps.shape);
        const frame: CSSProperties = {
          position: "relative",
          overflow: "hidden",
          borderRadius: shapeRadius(ps.shape, rule.radius - 4),
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          padding: hasImg ? 0 : 12,
          fontSize: 13,
          border: hasImg || variant === "export" ? "none" : `1px dashed ${t[2]}`,
          background: t[0] === look.colors.principale ? "rgba(251,247,240,0.08)" : "rgba(47,74,58,0.06)",
          boxSizing: "border-box",
          ...(photoFree
            ? { width: "100%", aspectRatio: ratio ?? 1 / (ph?.ratio ?? 0.75) }
            : ratio
              ? { height: `${Math.round(scale * 100)}%`, aspectRatio: ratio, maxWidth: "100%" }
              : { width: `${Math.round(scale * 100)}%`, height: `${Math.round(scale * 100)}%` }),
        };
        const justify = ph?.align === "left" ? "flex-start" : ph?.align === "right" ? "flex-end" : "center";
        return (
          <Movable k="photo" el={ph} edit={edit} box={boxRef} minScale={0.2} maxScale={100 / (ph?.w ?? 80)}
            flowStyle={{ flex: 1, minHeight: 110, display: "flex", alignItems: "center", justifyContent: justify }}
            freeStyle={{ width: `${Math.min(100, (ph?.w ?? 80) * scale)}%`, zIndex: 1 }}>
            <div data-frame style={frame}>
              {hasImg ? (
                <PhotoFill url={slide.photo_url!} alt={slide.photo_label || "Photo de la slide"} ps={ps} />
              ) : (
                variant !== "export" && <span>{slide.generated ? "Visuel généré : " : "Ta photo : "}{slide.photo_label}</span>
              )}
            </div>
          </Movable>
        );
      })()}
      {(lay === "list" || !!slide.body) && (
        <Movable k="body" el={els?.body} edit={edit} box={boxRef}>
      {lay === "list" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {items.map((text, k) => (
            <span key={k} style={{ display: "flex", gap: 10, alignItems: "center", justifyContent: els?.body?.align === "center" ? "center" : els?.body?.align === "right" ? "flex-end" : undefined, fontSize: 16 * elScale(els, "body"), fontWeight: 500 }}>
              <span style={{ flex: "none", width: 26, height: 26, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, background: t[1], color: t[0] }}>{k + 1}</span>
              <span>{rich(text)}</span>
            </span>
          ))}
        </div>
      )}
      {lay !== "list" && !!slide.body && (
        <span style={{ display: "block", fontSize: 15 * elScale(els, "body"), lineHeight: 1.45, opacity: 0.92, whiteSpace: "pre-line" }}>{rich(slide.body)}</span>
      )}
        </Movable>
      )}
      {lay === "cta" && (
        <Movable k="cta" el={els?.cta} edit={edit} box={boxRef} flowStyle={{ alignSelf: "flex-start" }}>
          <span style={{ display: "inline-block", padding: "10px 18px", borderRadius: 999, fontSize: 14 * elScale(els, "cta"), fontWeight: 700, background: els?.cta?.color ?? t[1], color: t[0] }}>{rich(ctaLabel)}</span>
        </Movable>
      )}
      <SlideFoot footer={footer} handle={variant === "insta" ? "" : look.handle} index={index} total={total} />
    </div>
  );
}

/** Bas de slide : pseudo, numéro ou flèche qui invite à faire défiler (rien sur la dernière slide). */
function SlideFoot({ footer, handle, index, total }: { footer: SlideFooter; handle?: string | null; index: number; total: number }) {
  const name = footer.handle && handle ? "@" + handle.replace(/^@/, "") : "";
  const last = index >= total - 1;
  const mark = footer.mark === "numero" ? `${index + 1} / ${total}` : null;
  const arrow = footer.mark === "fleche" && !last;
  if (!name && !mark && !arrow) return null;
  return (
    <span style={{ position: "absolute", left: 26, right: 26, bottom: 14, display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8, fontSize: 11, letterSpacing: "0.06em", opacity: 0.75 }}>
      {name && <span>{name}</span>}
      {name && mark && <span aria-hidden="true">·</span>}
      {mark && <span>{mark}</span>}
      {arrow && <ArrowRight size={22} strokeWidth={1.6} aria-label="Fais défiler" />}
    </span>
  );
}

/** Vignette de la bande « Toutes tes slides » (88 px). */
export function SlideThumb({ slide, n, style, look, on, onClick }: { slide: Slide; n: number; style: StudioStyleId; look: Look; on: boolean; onClick: () => void }) {
  const rule = styleRule(style, look);
  const tt = slideTones(style, slide.tone, look, slide);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={`Slide ${n}`}
      style={{
        flex: "none", width: 88, aspectRatio: "4 / 5", boxSizing: "border-box", padding: 7, display: "flex", flexDirection: "column", gap: 3,
        textAlign: "left", overflow: "hidden", borderRadius: Math.min(rule.radius, 10), background: tt[0], color: tt[1],
        border: on ? `3px solid ${look.colors.fond}` : "3px solid transparent", boxShadow: on ? "0 0 0 2px var(--mocha)" : undefined,
        fontFamily: bodyFont(look),
      }}
    >
      <span style={{ fontSize: 7, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: tt[2] }}>{plain(slide.kicker)}</span>
      <span style={titleCss(style, look, rule.up ? 9 : 11)}>{plain(slide.title)}</span>
      <span style={{ marginTop: "auto", alignSelf: "flex-end", fontSize: 9, fontWeight: 700, opacity: 0.75 }}>{n}</span>
    </button>
  );
}

/** Cadre « Vue Instagram » autour de la slide. */
export function InstaPost({ children, look, dots, sel, caption }: { children: React.ReactNode; look: Look; dots: number; sel: number; caption: string }) {
  const first = caption.split("\n")[0].slice(0, 90);
  return (
    <div className="w-full max-w-[340px] overflow-hidden rounded-[28px] border border-[var(--mocha-light)] bg-white" style={{ boxShadow: "0 10px 30px rgba(90,62,54,0.12)" }}>
      <div className="flex items-center gap-2 px-3 py-2.5">
        <span aria-hidden="true" className="h-7 w-7 rounded-full" style={{ background: look.colors.principale, border: `2px solid ${look.colors.accent}` }} />
        <span className="text-[13px] font-bold" style={{ color: INSTA.text }}>{look.handle || "ton.compte"}</span>
      </div>
      <div className="relative">{children}</div>
      <div className="flex justify-center gap-1 py-2" aria-hidden="true">
        {Array.from({ length: dots }, (_, k) => (
          <span key={k} className="h-1.5 w-1.5 rounded-full" style={{ background: k === sel ? INSTA.blue : INSTA.dotOff }} />
        ))}
      </div>
      <div className="px-3 pb-3.5 text-[13px] leading-[1.4]" style={{ color: INSTA.text }}>
        <strong>{look.handle || "ton.compte"}</strong> {first}… plus
      </div>
    </div>
  );
}

export const LAYOUT_NAME = Object.fromEntries(LAYOUTS.map((l) => [l.id, l.name])) as Record<string, string>;
