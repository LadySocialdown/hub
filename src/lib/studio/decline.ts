import type { StudioFormat, StudioPublication } from "@/types/studio";

/** Une déclinaison possible d'un contenu déjà créé : un autre format, posé quelques jours plus tard. */
export type DeclineOption = {
  key: string;
  format: StudioFormat;
  label: string;
  hint: string;
  /** Jours après le contenu d'origine. */
  offset: number;
  title: (src: string) => string;
  visual: string;
  frames: number;
};

const CARROUSEL: DeclineOption = {
  key: "carrousel", format: "carrousel", label: "Un carrousel", hint: "Ton contenu repris slide par slide, à enregistrer", offset: 3,
  title: (t) => t, visual: "Carrousel qui reprend le contenu d'origine en étapes claires, une idée par slide, à enregistrer.", frames: 1,
};
const REEL: DeclineOption = {
  key: "reel", format: "reel", label: "Un reel animé", hint: "Les idées clés en texte animé, sans tournage", offset: 2,
  title: (t) => t, visual: "Reel en texte animé qui reprend les idées clés du contenu d'origine, rythmé, accroche forte dans les 2 premières secondes.", frames: 1,
};
const STORY_COULISSES: DeclineOption = {
  key: "story-coulisses", format: "story", label: "Une story coulisses", hint: "Les coulisses de ce contenu, pour créer du lien", offset: 1,
  title: (t) => `Coulisses : ${t}`, visual: "Story des coulisses : comment ce contenu a été préparé ou tourné, ton personnel et spontané. Un seul visuel.", frames: 1,
};
const STORY_ANNONCE: DeclineOption = {
  key: "story-annonce", format: "story", label: "Une story qui annonce", hint: "Pour envoyer ta communauté vers ce contenu", offset: 0,
  title: (t) => `Nouveau post : ${t}`, visual: "Story qui annonce le nouveau post et donne envie d'aller le voir, avec une phrase teaser. Un seul visuel.", frames: 1,
};
const STORY_SONDAGE: DeclineOption = {
  key: "story-sondage", format: "story", label: "Une story sondage", hint: "Une question à 2 réponses pour faire réagir", offset: 4,
  title: (t) => `Ton avis : ${t}`, visual: "Story interactive : une question liée au contenu, avec un sondage à 2 réponses courtes (sticker sondage). Un seul visuel.", frames: 1,
};

export function declineOptions(format: StudioFormat): DeclineOption[] {
  if (format === "reel") return [CARROUSEL, STORY_COULISSES, STORY_SONDAGE];
  if (format === "carrousel") return [REEL, STORY_ANNONCE, STORY_SONDAGE];
  return [CARROUSEL, REEL];
}

/** Texte du contenu d'origine, pour que le studio le reprenne. */
export function sourceText(pub: StudioPublication): string {
  const c = pub.content ?? {};
  const clean = (s?: string | null) => (s ?? "").replace(/\*+/g, "").replace(/\s+/g, " ").trim();
  const lines: string[] = [`Format d'origine : ${pub.format}. Titre : ${clean(pub.title)}.`];
  if (pub.hook) lines.push(`Accroche : ${clean(pub.hook)}`);
  (c.slides ?? []).forEach((s, k) => lines.push(`Slide ${k + 1} : ${clean(s.title)}${s.body ? ` / ${clean(s.body)}` : ""}`));
  (c.scenes ?? []).forEach((s, k) => lines.push(`Scène ${k + 1} : ${clean(s.title)}${s.sub ? ` / ${clean(s.sub)}` : ""}`));
  (c.frames ?? []).forEach((s, k) => lines.push(`Visuel ${k + 1} : ${clean(s.title)}${s.sub ? ` / ${clean(s.sub)}` : ""}`));
  (c.plan?.parts ?? []).forEach((p, k) => p.say && lines.push(`Ce qu'elle dit (partie ${k + 1}) : ${clean(p.say)}`));
  (c.scenes ?? []).forEach((s) => s.captions?.length && lines.push(`Paroles de la vidéo : ${s.captions.map((cue) => cue.words.map((w) => w.w).join(" ")).join(" ")}`));
  if (pub.caption) lines.push(`Légende : ${clean(pub.caption).slice(0, 800)}`);
  if (pub.cta) lines.push(`Appel à l'action : ${clean(pub.cta)}`);
  return lines.join("\n").slice(0, 6000);
}

export function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
