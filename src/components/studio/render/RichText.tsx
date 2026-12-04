import { Fragment, type CSSProperties, type ReactNode } from "react";

// Mise en forme légère dans les textes du visuel : **gras**, *italique* et ***les deux***.
// Chaque repère ouvre ou ferme son style : jamais d'étoile affichée, même mal refermée.
export type WordReveal = {
  /** Nombre de mots visibles (export image par image). */
  visible?: number;
  /** Délai entre deux mots, en secondes (aperçu animé). */
  stagger?: number;
};

export function rich(text: string, baseItalic = false, words?: WordReveal): ReactNode {
  if (!text || (!text.includes("*") && !words)) return text;
  let w = 0;
  // Révélation mot à mot : chaque mot devient un élément qu'on montre ou anime.
  const split = (chunk: string, key: number, style?: CSSProperties): ReactNode[] =>
    chunk.split(/(\s+)/).map((part, j) => {
      if (!part || /^\s+$/.test(part)) return <Fragment key={`${key}-${j}`}>{part}</Fragment>;
      const n = w++;
      const hidden = words?.visible != null && n >= words.visible;
      const anim = words?.stagger != null ? { animation: `reelWord .35s ease ${n * words.stagger}s both`, display: "inline-block" } : {};
      return <span key={`${key}-${j}`} style={{ ...style, visibility: hidden ? "hidden" : undefined, ...anim }}>{part}</span>;
    });
  let bold = false;
  let italic = false;
  const out: ReactNode[] = [];
  text.split(/(\*\*|\*)/).forEach((part, i) => {
    if (part === "**") bold = !bold;
    else if (part === "*") italic = !italic;
    else if (part) {
      // Dans un titre déjà en italique, l'italique ressort en romain.
      const style: CSSProperties | undefined = bold || italic ? { fontWeight: bold ? 700 : undefined, fontStyle: italic ? (baseItalic ? "normal" : "italic") : undefined } : undefined;
      if (words) out.push(...split(part, i, style));
      else if (!style) out.push(<Fragment key={i}>{part}</Fragment>);
      else out.push(<span key={i} style={style}>{part}</span>);
    }
  });
  return out;
}

/** Un titre déjà épais n'a pas de gras visible : s'il contient des mots en gras, le reste passe en normal. */
export const hasBold = (text: string) => (text || "").includes("**");

/** Texte sans les repères de mise en forme (vignettes, textes alternatifs). */
export function plain(text: string) {
  return (text || "").replace(/\*/g, "");
}

/** Nombre de mots d'un texte (sans les repères de mise en forme). */
export const wordCount = (text: string) => plain(text).split(/\s+/).filter(Boolean).length;
