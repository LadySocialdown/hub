import "server-only";
import { kpiFor } from "@/lib/studio/constants";
import { askJson } from "@/lib/studio/generate";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { CahierCampaign, CahierCharte, CahierStrategy, CampaignItem } from "@/types/cahier";
import type { StudioSettings } from "@/types/studio";
import { PHASES, addDays } from "./campaign";
import { writeIdeas } from "./ideas";
import { isoDate, parcoursOf } from "./plan";
import { brandContext } from "./prompt";

const SYSTEM = `Tu es une stratège en lancement d'offres sur Instagram pour entrepreneures. Tu écris en français, concret et spécifique à l'offre, sans jargon.
Tu réponds UNIQUEMENT par un objet JSON valide, sans texte autour.`;

/** Réécrit les titres génériques de la séquence pour l'offre de l'élève. Garde la structure si l'IA échoue. */
export async function titleSequence(items: CampaignItem[], offer: string, settings: StudioSettings, strategy: CahierStrategy | null, charte: CahierCharte | null) {
  try {
    const out = await askJson<{ titles?: unknown[] }>(SYSTEM, `${brandContext(settings, strategy, charte)}

OFFRE LANCÉE : ${offer}

Voici la séquence de lancement. Pour chaque contenu, écris une idée précise pour cette offre (70 caractères max), dans le même ordre :
${items.map((it, i) => `${i + 1}. ${PHASES.find((p) => p.key === it.phase)?.name}, ${it.format}, objectif « ${it.objective} » : ${it.title}`).join("\n")}

{"titles": ["...", "..."]}`, 300 + items.length * 60);
    return items.map((it, i) => {
      const t = out.titles?.[i];
      return typeof t === "string" && t.trim() ? { ...it, title: t.trim().slice(0, 140) } : it;
    });
  } catch {
    return items;
  }
}

/**
 * Envoie la campagne dans le calendrier : ses contenus pas encore créés sont
 * remplacés, et chacun prend la place d'une idée libre du même jour et du même format.
 */
export async function syncCampaign(userId: string, c: CahierCampaign, settings: StudioSettings, strategy: CahierStrategy | null, charte: CahierCharte | null) {
  const supabase = createServerSupabaseClient();
  const today = isoDate(new Date());
  await supabase.from("studio_publications").delete().eq("user_id", userId).eq("campaign_id", c.id).eq("status", "a_creer");
  const { data: kept } = await supabase.from("studio_publications").select("scheduled_date, format").eq("user_id", userId).eq("campaign_id", c.id);
  const keptKeys = new Set((kept ?? []).map((k) => k.scheduled_date + k.format));
  const items = c.items.filter((it) => !it.removed).map((it) => ({ ...it, date: addDays(c.open_date, it.offset) }))
    .filter((it) => it.date >= today && !keptKeys.has(it.date + it.format));
  if (!items.length) return 0;

  for (const it of items) {
    await supabase.from("studio_publications").delete().eq("user_id", userId).eq("source", "cahier").eq("status", "a_creer")
      .is("campaign_id", null).is("series_id", null).eq("scheduled_date", it.date).eq("format", it.format);
  }
  const pillar = settings.pillars[settings.pillars.length - 1]?.name ?? "";
  const slots = items.map((it) => ({
    date: it.date, time: settings.preferred_time, format: it.format, pillar, objective: it.objective, parcours: parcoursOf(it.objective),
    source: "campagne" as const, campaign_title: it.title, campaign_id: c.id, problem: "", key_message: "",
  }));
  let ideas: { hook: string; cta: string; visual_idea: string }[] = slots.map(() => ({ hook: "", cta: "", visual_idea: "" }));
  try {
    ideas = await writeIdeas({ slots, settings, strategy, charte, series: [] });
  } catch {
    // Les titres suffisent : l'élève peut demander une idée complète depuis la fiche.
  }
  const rows = slots.map((s, i) => ({
    user_id: userId, scheduled_date: s.date, scheduled_time: s.time, format: s.format,
    platforms: settings.networks.length ? settings.networks : ["Instagram"], pillar, objective: s.objective, planned_objective: s.objective,
    kpi: kpiFor(s.format, s.objective), title: s.campaign_title, hook: ideas[i].hook, cta: ideas[i].cta, visual_idea: ideas[i].visual_idea,
    style: settings.default_style, source: "cahier" as const, status: "a_creer" as const, campaign_id: c.id, parcours: s.parcours,
  }));
  const { error } = await supabase.from("studio_publications").insert(rows);
  if (error) throw new Error(error.message);
  await supabase.from("cahier_campaigns").update({ added_at: new Date().toISOString() }).eq("id", c.id).eq("user_id", userId);
  return rows.length;
}
