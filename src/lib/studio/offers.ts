/** Prix du studio, en centimes. C'est le seul endroit à modifier pour changer un tarif. */
export const SUBSCRIPTION_CENTS = 3990;

export const PACKS = [
  { n: 5, cents: 1290, tag: "Pour dépanner", desc: "Quelques contenus de plus pour un temps fort." },
  { n: 10, cents: 2290, tag: "Pour accélérer", desc: "Pour les mois chargés ou un lancement." },
  { n: 20, cents: 3990, tag: "Pack Anticipation", desc: "Prépare deux mois de contenu d'avance." },
] as const;

export function euros(cents: number) {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(cents / 100);
}

/** « 1er janvier », « 22 janvier » (heure de Paris). */
export function dayMonth(iso: string) {
  const s = new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" });
  return s.replace(/^1 /, "1er ");
}
