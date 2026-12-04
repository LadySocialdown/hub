// Types du cahier de bord.
import type { StudioFormat } from "./studio";

export type MonthObjective = "visibilite" | "confiance" | "vente";
export type Parcours = "decouverte" | "confiance" | "vente";

export type TempsFort = { date: string; label: string };

export type CahierMonth = {
  user_id: string;
  month: string; // AAAA-MM
  objective: MonthObjective;
  posts_per_week: 3 | 5 | 7;
  temps_forts: TempsFort[];
  generated_at: string | null;
  review?: MonthReview;
  pillar_ratios?: Record<string, number> | null; // pilier → % (proposition de la revue appliquée)
  updated_at: string;
};

export type MonthReview = { best?: string; missed?: string; adjust?: string };

export type Persona = {
  nom: string;
  portrait: string;
  problemes: string[];
  envies: string[];
  objections: string[];
  mots: string[];
};

export type CahierStrategy = {
  user_id: string;
  persona: Persona;
  promesse: string;
  messages: string[];
  preuves: string[];
  updated_at: string;
};

export type CahierCharte = {
  user_id: string;
  tutoiement: boolean;
  emojis: 0 | 1 | 2;
  chaleur: number; // 0 chaleureuse … 4 experte
  legerete: number; // 0 légère … 4 sérieuse
  mots_oui: string[];
  mots_non: string[];
  emojis_maison: string[];
  signature: string;
  ctas: Record<string, string[]>; // objectif → appels à l'action
  hashtags: Record<string, string[]>; // pilier → mots-clés (la colonne garde son ancien nom)
  updated_at: string;
};

export type CampaignItem = {
  phase: "teasing" | "ouverture" | "preuves" | "relances" | "fermeture";
  offset: number; // jours par rapport à l'ouverture
  format: StudioFormat;
  title: string;
  objective: string;
  removed?: boolean;
};

export type CahierCampaign = {
  id: string;
  user_id: string;
  offer: string;
  open_date: string;
  teasing_weeks: number;
  open_days: number;
  items: CampaignItem[];
  added_at: string | null;
  created_at: string;
};

export type CahierSeries = {
  id: string;
  user_id: string;
  name: string;
  description: string;
  weekday: number; // 0 dimanche … 6 samedi
  format: StudioFormat;
  pillar: string;
  objective: string;
  active: boolean;
  ideas: string[];
  /** Rythme : chaque semaine, 2 fois par mois ou 1 fois par mois (colonnes absentes = chaque semaine). */
  frequency?: SeriesFrequency;
  /** Occurrences du jour dans le mois (1 à 4, -1 = la dernière) pour les rythmes mensuels. */
  month_weeks?: number[];
  created_at: string;
};

export type CahierIdea = {
  id: string;
  user_id: string;
  title: string;
  pillar: string;
  source: string;
  created_at: string;
};

export type ContentStats = {
  reach?: number | null;
  saves?: number | null;
  shares?: number | null;
  comments?: number | null;
  profile_visits?: number | null;
  messages?: number | null;
};

export type SeriesFrequency = "hebdo" | "bimensuel" | "mensuel";
