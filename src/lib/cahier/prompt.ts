import "server-only";
import type { CahierCharte, CahierStrategy } from "@/types/cahier";
import type { StudioSettings } from "@/types/studio";

/** Contexte commun (activité, cliente idéale, charte) pour toutes les demandes à l'IA. */
export function brandContext(settings: StudioSettings, strategy: CahierStrategy | null, charte: CahierCharte | null) {
  const p = strategy?.persona;
  const lines = [
    `ACTIVITÉ : ${settings.activity || "non précisée"}`,
    `CIBLE : ${settings.audience || "non précisée"}`,
    `PILIERS : ${settings.pillars.map((x) => `${x.name}${x.description ? ` (${x.description})` : ""}`).join(", ")}`,
  ];
  if (p?.nom || p?.portrait) lines.push(`CLIENTE IDÉALE : ${[p.nom, p.portrait].filter(Boolean).join(", ")}`);
  if (p?.envies.length) lines.push(`SES ENVIES : ${p.envies.join(" ; ")}`);
  if (p?.mots.length) lines.push(`SES MOTS À ELLE (à reprendre dans les accroches) : ${p.mots.join(" ; ")}`);
  if (strategy?.promesse) lines.push(`PROMESSE : ${strategy.promesse}`);
  if (strategy?.preuves.length) lines.push(`PREUVES : ${strategy.preuves.join(" ; ")}`);
  if (charte) {
    lines.push(`TON : ${charte.tutoiement ? "tutoiement" : "vouvoiement"}, ${["très chaleureux", "chaleureux", "équilibré", "expert", "très expert"][charte.chaleur]}, ${["très léger", "léger", "équilibré", "sérieux", "très sérieux"][charte.legerete]}${settings.tone ? `. ${settings.tone}` : ""}`);
    if (charte.mots_oui.length) lines.push(`MOTS À UTILISER : ${charte.mots_oui.join(", ")}`);
    if (charte.mots_non.length) lines.push(`MOTS INTERDITS : ${charte.mots_non.join(", ")}`);
  } else if (settings.tone) {
    lines.push(`TON : ${settings.tone}`);
  }
  return lines.join("\n");
}
