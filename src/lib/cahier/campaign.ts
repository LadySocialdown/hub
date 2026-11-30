// Structure d'une campagne de lancement : teasing, ouverture, preuves,
// relances, fermeture. Pur et testable (les titres sont réécrits par l'IA).
import type { CampaignItem } from "@/types/cahier";

export const PHASES: { key: CampaignItem["phase"]; name: string; role: string; color: string }[] = [
  { key: "teasing", name: "Teasing", role: "Faire naître l'envie sans rien vendre encore.", color: "#C9A99A" },
  { key: "ouverture", name: "Ouverture", role: "Annoncer clairement l'offre, son prix et comment commander.", color: "#5A3E36" },
  { key: "preuves", name: "Preuves", role: "Rassurer avec des avis, des réalisations et tes réponses.", color: "#8A604F" },
  { key: "relances", name: "Relances", role: "Rappeler la date de fin, lever les dernières objections.", color: "#A47864" },
  { key: "fermeture", name: "Fermeture", role: "Dernier appel, puis merci.", color: "#3E2A24" },
];

export const TEASING_WEEKS = [1, 2, 3];
export const OPEN_DAYS = [3, 5, 7, 10, 14];

const A = "Faire passer à l'action";

export function campaignStructure(teasingWeeks: number, openDays: number): CampaignItem[] {
  const od = openDays;
  const items: CampaignItem[] = [];
  for (let w = teasingWeeks; w >= 1; w--) {
    items.push({ phase: "teasing", offset: -7 * w, format: "story", title: w === teasingWeeks ? "Sondage pour faire réagir ton audience sur le sujet" : "Un indice sur ce qui se prépare", objective: "Créer du lien" });
    items.push({ phase: "teasing", offset: -7 * w + 3, format: w === 1 ? "reel" : "carrousel", title: w === 1 ? "Les coulisses de ce que tu prépares" : "Le problème que ton offre va résoudre", objective: w === 1 ? "Faire découvrir" : "Apporter de la valeur" });
  }
  items.push(
    { phase: "ouverture", offset: 0, format: "reel", title: "C'est ouvert : présentation de l'offre", objective: A },
    { phase: "ouverture", offset: 0, format: "story", title: "Lien pour commander et date de fin", objective: A },
    { phase: "ouverture", offset: 1, format: "carrousel", title: "Tout ce que contient l'offre", objective: A },
    { phase: "preuves", offset: 2, format: "carrousel", title: "Ce qu'en disent tes clientes", objective: "Rassurer" },
    { phase: "preuves", offset: Math.min(3, od - 2), format: "story", title: "Tes réponses aux questions reçues", objective: "Rassurer" },
    { phase: "relances", offset: od - 2, format: "carrousel", title: "L'objection principale, et ta réponse", objective: "Rassurer" },
    { phase: "relances", offset: od - 2, format: "story", title: "Plus que 48 heures", objective: A },
    { phase: "fermeture", offset: od - 1, format: "story", title: "Dernières heures pour en profiter", objective: A },
    { phase: "fermeture", offset: od, format: "reel", title: "Merci : les premiers retours en images", objective: "Créer du lien" },
  );
  return items;
}

export function addDays(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d + n);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
