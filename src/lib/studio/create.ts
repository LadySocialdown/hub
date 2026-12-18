import "server-only";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { consumeCredits } from "@/lib/studio/credits";
import { generateCarousel, generateReel, generateStory } from "@/lib/studio/generate";
import type { StudioPublication, StudioSettings } from "@/types/studio";

/** Crédits nécessaires : carrousel ou reel 1, story 1 par visuel. */
export function creationCost(format: string, frames: number) {
  return format === "story" ? frames : 1;
}

/** Crée le contenu d'une publication « à créer », débite les crédits et la passe « à relire ». */
export async function createContent(userId: string, pub: StudioPublication, settings: StudioSettings, frameCount: number) {
  const supabase = createServerSupabaseClient();
  const keep = { plan: pub.content?.plan ?? null, derived_text: pub.content?.derived_text ?? null };
  const now = new Date().toISOString();
  if (pub.format === "carrousel") {
    const out = await generateCarousel(pub, settings);
    await consumeCredits(userId, 1, pub.id, "Carrousel");
    const { error } = await supabase.from("studio_publications").update({
      content: { slides: out.slides, ...keep }, caption: out.caption, hashtags: out.hashtags, alt_text: out.alt_text,
      hook: pub.hook || out.slides[0]?.title || "", cta: pub.cta || out.slides[out.slides.length - 1]?.title || "",
      status: "a_relire", updated_at: now,
    }).eq("id", pub.id);
    if (error) throw new Error(error.message);
  } else if (pub.format === "reel") {
    const out = await generateReel(pub, settings);
    await consumeCredits(userId, 1, pub.id, "Reel");
    const { error } = await supabase.from("studio_publications").update({
      content: { scenes: out.scenes, ...keep }, caption: out.caption, hashtags: out.hashtags,
      hook: pub.hook || out.scenes[0]?.title || "", status: "a_relire", updated_at: now,
    }).eq("id", pub.id);
    if (error) throw new Error(error.message);
  } else {
    const out = await generateStory(pub, settings, frameCount);
    await consumeCredits(userId, out.frames.length, pub.id, `Story (${out.frames.length} visuels)`);
    const { error } = await supabase.from("studio_publications").update({
      content: { frames: out.frames, ...keep }, status: "a_relire", updated_at: now,
    }).eq("id", pub.id);
    if (error) throw new Error(error.message);
  }
}
