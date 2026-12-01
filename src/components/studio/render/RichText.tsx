import { Fragment, type ReactNode } from "react";

// Mise en forme légère dans les textes du visuel : **gras** et *italique*.
const TOKEN = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;

export function rich(text: string, baseItalic = false): ReactNode {
  if (!text || !text.includes("*")) return text;
  return text.split(TOKEN).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={i} style={{ fontWeight: 700 }}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      // Dans un titre déjà en italique, l'italique ressort en romain.
      return <em key={i} style={{ fontStyle: baseItalic ? "normal" : "italic" }}>{part.slice(1, -1)}</em>;
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

/** Un titre déjà épais n'a pas de gras visible : s'il contient des mots en gras, le reste passe en normal. */
export const hasBold = (text: string) => /\*\*[^*\n]+\*\*/.test(text || "");

/** Texte sans les repères de mise en forme (vignettes, textes alternatifs). */
export function plain(text: string) {
  return (text || "").replace(/\*\*([^*\n]+)\*\*/g, "$1").replace(/\*([^*\n]+)\*/g, "$1");
}
