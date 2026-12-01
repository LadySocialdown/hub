import { Fragment, type ReactNode } from "react";

// Mise en forme légère dans les textes du visuel : **gras**, *italique* et ***les deux***.
// Chaque repère ouvre ou ferme son style : jamais d'étoile affichée, même mal refermée.
export function rich(text: string, baseItalic = false): ReactNode {
  if (!text || !text.includes("*")) return text;
  let bold = false;
  let italic = false;
  const out: ReactNode[] = [];
  text.split(/(\*\*|\*)/).forEach((part, i) => {
    if (part === "**") bold = !bold;
    else if (part === "*") italic = !italic;
    else if (part) {
      if (!bold && !italic) out.push(<Fragment key={i}>{part}</Fragment>);
      else
        out.push(
          // Dans un titre déjà en italique, l'italique ressort en romain.
          <span key={i} style={{ fontWeight: bold ? 700 : undefined, fontStyle: italic ? (baseItalic ? "normal" : "italic") : undefined }}>{part}</span>,
        );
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
