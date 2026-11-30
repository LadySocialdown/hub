import "server-only";
import { OBJECTIVES } from "./plan";
import { OPEN_DAYS, TEASING_WEEKS } from "./campaign";
import type { CampaignItem } from "@/types/cahier";

const PHASE_KEYS = ["teasing", "ouverture", "preuves", "relances", "fermeture"];

export function cleanCampaignBase(b: Record<string, unknown>) {
  const offer = String(b.offer ?? "").trim().slice(0, 120);
  const open_date = /^\d{4}-\d{2}-\d{2}$/.test(String(b.open_date)) ? String(b.open_date) : "";
  const teasing_weeks = TEASING_WEEKS.includes(Number(b.teasing_weeks)) ? Number(b.teasing_weeks) : 2;
  const open_days = OPEN_DAYS.includes(Number(b.open_days)) ? Number(b.open_days) : 7;
  return { offer, open_date, teasing_weeks, open_days };
}

export function cleanItems(v: unknown): CampaignItem[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 40).flatMap((raw) => {
    const r = raw as Record<string, unknown>;
    if (!PHASE_KEYS.includes(String(r.phase))) return [];
    const format = r.format === "story" || r.format === "reel" ? r.format : "carrousel";
    const objective = (OBJECTIVES as readonly string[]).includes(String(r.objective)) ? String(r.objective) : OBJECTIVES[0];
    const offset = Math.max(-60, Math.min(60, Math.round(Number(r.offset) || 0)));
    return [{ phase: r.phase as CampaignItem["phase"], offset, format, title: String(r.title ?? "").slice(0, 140), objective, removed: !!r.removed }];
  });
}
