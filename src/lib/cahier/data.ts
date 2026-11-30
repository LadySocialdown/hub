import "server-only";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { CahierCampaign, CahierCharte, CahierIdea, CahierMonth, CahierSeries, CahierStrategy } from "@/types/cahier";

export function defaultStrategy(userId: string): CahierStrategy {
  return {
    user_id: userId,
    persona: { nom: "", portrait: "", problemes: [], envies: [], objections: [], mots: [] },
    promesse: "",
    messages: [],
    preuves: [],
    updated_at: new Date().toISOString(),
  };
}

export const DEFAULT_CTAS: Record<string, string[]> = {
  "Faire découvrir": ["Partage-le à quelqu'un que ça peut aider", "Abonne-toi pour la suite"],
  "Apporter de la valeur": ["Enregistre ce post pour plus tard", "Garde-le, il te servira"],
  "Créer du lien": ["Dis-moi ce que tu en penses en commentaire", "Réponds en un emoji"],
  Rassurer: ["Pose-moi ta question en message", "Lis les avis dans mes stories à la une"],
  "Faire passer à l'action": ["Réserve via le lien en bio", "Écris-moi en message pour en savoir plus"],
};

export function defaultCharte(userId: string): CahierCharte {
  return {
    user_id: userId,
    tutoiement: true,
    emojis: 1,
    chaleur: 1,
    legerete: 2,
    mots_oui: [],
    mots_non: [],
    emojis_maison: [],
    signature: "",
    ctas: DEFAULT_CTAS,
    hashtags: {},
    updated_at: new Date().toISOString(),
  };
}

export async function getStrategy(userId: string): Promise<CahierStrategy | null> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase.from("cahier_strategy").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as CahierStrategy | null) ?? null;
}

export async function getCharte(userId: string): Promise<CahierCharte | null> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase.from("cahier_charte").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as CahierCharte | null) ?? null;
}

/** Nettoie une liste de textes reçue du navigateur. */
export function cleanList(v: unknown, max = 20, len = 160): string[] {
  return Array.isArray(v) ? v.filter((x) => typeof x === "string").map((x) => x.trim().slice(0, len)).filter(Boolean).slice(0, max) : [];
}

export function defaultMonth(userId: string, month: string, postsPerWeek: number): CahierMonth {
  const ppw = ([3, 5, 7] as const).reduce((a, b) => (Math.abs(b - postsPerWeek) < Math.abs(a - postsPerWeek) ? b : a), 5 as 3 | 5 | 7);
  return { user_id: userId, month, objective: "visibilite", posts_per_week: ppw, temps_forts: [], generated_at: null, updated_at: new Date().toISOString() };
}

export async function getMonth(userId: string, month: string): Promise<CahierMonth | null> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase.from("cahier_months").select("*").eq("user_id", userId).eq("month", month).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as CahierMonth | null) ?? null;
}

export async function listIdeas(userId: string): Promise<CahierIdea[]> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase.from("cahier_ideas").select("*").eq("user_id", userId).order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as CahierIdea[];
}

export async function listSeries(userId: string): Promise<CahierSeries[]> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase.from("cahier_series").select("*").eq("user_id", userId).order("created_at");
  if (error) throw new Error(error.message);
  return (data ?? []) as CahierSeries[];
}

export async function listCampaigns(userId: string): Promise<CahierCampaign[]> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase.from("cahier_campaigns").select("*").eq("user_id", userId).order("open_date");
  if (error) throw new Error(error.message);
  return (data ?? []) as CahierCampaign[];
}
