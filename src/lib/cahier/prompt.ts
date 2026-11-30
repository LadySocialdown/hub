import "server-only";
import { getCharte, getStrategy } from "./data";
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

/**
 * Réglages du studio enrichis de la stratégie et de la charte : le studio écrit
 * alors avec les mots de la cliente, les appels à l'action et les mots-clés de l'élève.
 */
export async function withBrand(settings: StudioSettings, userId: string): Promise<StudioSettings> {
  const [strategy, charte] = await Promise.all([getStrategy(userId).catch(() => null), getCharte(userId).catch(() => null)]);
  if (!strategy && !charte) return settings;
  const lines = [brandContext(settings, strategy, charte)];
  if (charte) {
    lines.push(`EMOJIS : ${["aucun", "quelques-uns", "assez nombreux"][charte.emojis]}${charte.emojis_maison.length ? `, de préférence ${charte.emojis_maison.join(" ")}` : ""}`);
    const ctas = Object.entries(charte.ctas).filter(([, v]) => v.length);
    if (ctas.length) lines.push(`SES APPELS À L'ACTION (à reprendre ou adapter selon l'objectif) : ${ctas.map(([k, v]) => `${k} → ${v.join(" / ")}`).join(" ; ")}`);
    const kw = Object.entries(charte.hashtags).filter(([, v]) => v.length);
    if (kw.length) lines.push(`SES MOTS-CLÉS DE RECHERCHE PAR PILIER (à glisser naturellement dans la légende et une slide) : ${kw.map(([k, v]) => `${k} → ${v.join(", ")}`).join(" ; ")}`);
    if (charte.signature) lines.push(`SIGNATURE À AJOUTER À LA FIN DE LA LÉGENDE : ${charte.signature}`);
  }
  return { ...settings, brand_context: lines.join("\n"), tutoiement: charte?.tutoiement ?? true };
}
