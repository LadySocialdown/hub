"use client";

import { useEffect } from "react";
import { BODY_FONTS, TITLE_FONTS, googleFontsHref } from "@/lib/studio/constants";

/**
 * Charge les polices de l'élève, uniquement pour ses aperçus et ses contenus :
 * les polices Google de la liste et ses polices importées.
 */
export function FontLoader({ custom = [] }: { custom?: { name: string; url: string }[] }) {
  useEffect(() => {
    const id = "studio-google-fonts";
    if (!document.getElementById(id)) {
      const link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      link.crossOrigin = "anonymous";
      link.href = googleFontsHref([...TITLE_FONTS, ...BODY_FONTS]);
      document.head.appendChild(link);
      // Police des sous-titres « Éditorial » et « Citation » (un seul poids, chargée à part).
      const serif = document.createElement("link");
      serif.rel = "stylesheet";
      serif.crossOrigin = "anonymous";
      serif.href = "https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&display=swap";
      document.head.appendChild(serif);
    }
  }, []);

  useEffect(() => {
    const id = "studio-custom-fonts";
    let el = document.getElementById(id) as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement("style");
      el.id = id;
      document.head.appendChild(el);
    }
    el.textContent = custom
      .map((f) => `@font-face{font-family:'${f.name.replace(/'/g, "")}';src:url('${f.url}');font-display:swap}`)
      .join("\n");
  }, [custom]);

  return null;
}
