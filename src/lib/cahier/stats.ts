// Indicateurs des statistiques et lecture de l'indicateur suivi selon l'objectif.
import type { ContentStats } from "@/types/cahier";

export const STAT_FIELDS: { key: keyof ContentStats; label: string; story?: string }[] = [
  { key: "reach", label: "Comptes touchés" },
  { key: "saves", label: "Enregistrements" },
  { key: "shares", label: "Partages" },
  { key: "comments", label: "Commentaires", story: "Réponses" },
  { key: "profile_visits", label: "Visites du profil" },
  { key: "messages", label: "Messages reçus" },
];

/** Chiffre qui mesure l'objectif d'une publication. */
export const OBJECTIVE_METRIC: Record<string, keyof ContentStats> = {
  "Faire découvrir": "reach",
  "Apporter de la valeur": "saves",
  "Créer du lien": "comments",
  Rassurer: "profile_visits",
  "Faire passer à l'action": "messages",
};

export function metricLabel(key: keyof ContentStats, format: string) {
  const f = STAT_FIELDS.find((x) => x.key === key);
  return (format === "story" && f?.story) || f?.label || "";
}

export function hasStats(s: ContentStats | null | undefined) {
  return !!s && Object.values(s).some((v) => typeof v === "number");
}
