import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { KPIS, MAX_FRAMES, MAX_SCENES, MAX_SLIDES, MIN_SLIDES } from "@/lib/studio/constants";
import type {
  Elements,
  ReferenceStyle,
  PhotoShape,
  PhotoStyle,
  ReelClip, SubCue, SubSettings, SubStyle, ContentPlan, PlanPart,
  ReelScene,
  Slide,
  SlideFooter,
  SlideLayout,
  SlideTone,
  StickerKind,
  StoryFrame,
  StudioPublication,
  StudioSettings,
} from "@/types/studio";

/** Modèle utilisé pour tous les textes du studio. */
export const STUDIO_MODEL = "claude-sonnet-4-6";

export class GenerationError extends Error {}

const LAYOUT_IDS: SlideLayout[] = ["cover", "photo", "text", "list", "quote", "cta"];
const TONES: SlideTone[] = ["dark", "light", "pink"];
const STICKERS: StickerKind[] = ["none", "poll", "question", "quiz", "countdown", "link"];

function client() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new GenerationError("La génération n'est pas configurée (ANTHROPIC_API_KEY manquante).");
  return new Anthropic({ apiKey });
}

function system(settings: StudioSettings) {
  const context = settings.brand_context ?? `SON ACTIVITÉ : ${settings.activity || "non précisée"}
SA CIBLE : ${settings.audience || "non précisée"}
SON TON : ${settings.tone || "chaleureux et direct"}
SES PILIERS : ${settings.pillars.map((p) => `${p.name} (${p.description})`).join(" ; ")}`;
  return `Tu écris les contenus Instagram d'une entrepreneure, à sa place, pour son audience.

${context}

RÈGLES :
- Toujours en français, en ${settings.tutoiement === false ? "vouvoyant" : "tutoyant"} son audience, dans son ton.
- N'emploie jamais ses mots interdits.
- Phrases courtes, concrètes, sans jargon marketing ni promesses exagérées.
- Pas de tirets pour faire des listes dans la légende : de la prose fluide, quelques emojis au plus.
- L'accroche et l'appel à l'action servent l'objectif du contenu.
- Tu réponds UNIQUEMENT par un objet JSON valide, sans texte autour ni bloc de code.`;
}

function brief(pub: StudioPublication) {
  return `BRIEF DU CONTENU
Titre : ${pub.title}
Pilier : ${pub.pillar}
Objectif : ${pub.objective} (indicateur à suivre : ${KPIS[pub.objective] ?? ""})
Accroche souhaitée : ${pub.hook || "à proposer"}
Appel à l'action : ${pub.cta || "à proposer, adapté à l'objectif"}
Idée de visuel : ${pub.visual_idea || "libre"}${pub.problem ? `\nProblème de sa cliente traité : ${pub.problem}` : ""}${pub.key_message ? `\nMessage clé à faire passer : ${pub.key_message}` : ""}${planText(pub)}${derivedText(pub)}`;
}

/** Déclinaison : le contenu d'origine à reprendre dans ce nouveau format. */
function derivedText(pub: StudioPublication) {
  const t = pub.content?.derived_text?.trim();
  if (!t) return "";
  return `

CONTENU D'ORIGINE À DÉCLINER (reprends les mêmes idées, le même message et ses meilleures formulations, en les adaptant au format demandé ; n'invente pas de nouveau sujet) :
${t}`;
}

const PART_NAME = { carrousel: "Slide", reel: "Scène", story: "Visuel" } as const;

/** Contenu préparé par l'élève dans son cahier de bord : le studio le suit fidèlement. */
function planText(pub: StudioPublication) {
  const parts = pub.content?.plan?.parts ?? [];
  if (!parts.length) return "";
  const name = PART_NAME[pub.format] ?? "Partie";
  const lines = parts.map((p, k) => pub.format === "reel"
    ? `${name} ${k + 1} : texte à l'écran « ${p.title} »${p.say ? ` ; elle dit : « ${p.say} »` : ""}${p.text ? ` ; on voit : ${p.text}` : ""}`
    : `${name} ${k + 1} : titre « ${p.title} »${p.text ? ` ; texte : « ${p.text} »` : ""}`);
  return `

CONTENU VALIDÉ PAR L'ÉLÈVE (suis-le fidèlement : même nombre de ${name.toLowerCase()}s dans le même ordre, mêmes idées et mêmes formulations ; adapte seulement la longueur au format si c'est nécessaire) :
${lines.join("\n")}`;
}

/** Contenu préparé avant la création (gratuit) : slides, script du reel ou visuels de la story. */
export async function generatePlan(pub: StudioPublication, settings: StudioSettings): Promise<ContentPlan> {
  const bare = { ...pub, content: { ...pub.content, plan: null } };
  const ask = {
    carrousel: `Écris le contenu d'un carrousel Instagram de 5 à 7 slides, une idée par slide.
- Slide 1 : l'accroche (titre court qui arrête le scroll, texte vide ou une phrase).
- Slides suivantes : un titre (10 mots max) et un texte de 1 à 3 phrases courtes.
- Dernière slide : l'appel à l'action.
JSON : {"parts": [{"title": "...", "text": "..."}]}`,
    reel: `Écris le script d'un Reel Instagram de 20 à 45 secondes, en 4 à 7 scènes.
Pour chaque scène : le texte affiché à l'écran (8 mots max), ce qu'elle dit face caméra (1 ou 2 phrases naturelles, à l'oral), et ce qu'on voit (le plan à filmer, en quelques mots).
- Scène 1 : l'accroche, dite dans les 2 premières secondes.
- Dernière scène : l'appel à l'action.
JSON : {"parts": [{"title": "texte à l'écran", "say": "ce qu'elle dit", "text": "ce qu'on voit"}]}`,
    story: `Écris le contenu d'une story Instagram en 3 à 5 visuels qui se suivent.
Pour chaque visuel : un texte principal (8 mots max) et un petit texte (10 mots max, peut être vide). Termine par une interaction ou l'appel à l'action.
JSON : {"parts": [{"title": "...", "text": "..."}]}`,
  }[pub.format];
  const out = await askJson<{ parts?: unknown }>(system(settings), `${brief(bare)}\n\n${ask}`, 2000);
  const plan = cleanPlan(out);
  if (!plan) throw new GenerationError("Le contenu n'a pas pu être écrit. Réessaie dans un instant.");
  return plan;
}

export function cleanPlan(raw: unknown): ContentPlan | null {
  const r = (raw ?? {}) as { parts?: unknown };
  if (!Array.isArray(r.parts)) return null;
  const parts = r.parts.slice(0, 12).map((p) => {
    const o = (p ?? {}) as Record<string, unknown>;
    const part: PlanPart = { title: str(o.title, 200), text: str(o.text, 600) };
    const say = str(o.say, 600);
    if (say) part.say = say;
    return part;
  }).filter((p) => p.title || p.text || p.say);
  return parts.length ? { parts } : null;
}

export async function askJson<T>(sys: string, content: Anthropic.MessageParam["content"], maxTokens = 2500): Promise<T> {
  const c = client();
  let lastError: unknown;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await c.messages.create({ model: STUDIO_MODEL, max_tokens: maxTokens, system: sys, messages: [{ role: "user", content }] });
      const block = res.content.find((b) => b.type === "text");
      if (!block || block.type !== "text") throw new Error("Réponse vide");
      const raw = block.text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
      const start = raw.indexOf("{");
      const end = raw.lastIndexOf("}");
      return JSON.parse(raw.slice(start, end + 1)) as T;
    } catch (e) {
      lastError = e;
    }
  }
  console.error("[studio] génération impossible", lastError);
  throw new GenerationError("La création n'a pas abouti. Réessaie dans un instant : aucun crédit n'a été utilisé.");
}

const hexOrNull = (v: unknown) => (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : null);
const EL_KEYS = ["kicker", "title", "body", "cta", "sub", "sticker", "photo"] as const;
function cleanElements(v: unknown): Elements | undefined {
  if (!v || typeof v !== "object") return undefined;
  const out: Elements = {};
  for (const k of EL_KEYS) {
    const e = (v as Record<string, Record<string, unknown>>)[k];
    if (!e || typeof e !== "object") continue;
    const num = (n: unknown) => (typeof n === "number" && n >= 0 && n <= 100 ? n : null);
    const scale = typeof e.scale === "number" ? Math.min(2.5, Math.max(0.5, e.scale)) : 1;
    const align = e.align === "left" || e.align === "center" || e.align === "right" ? e.align : null;
    const w = typeof e.w === "number" && e.w > 5 && e.w <= 100 ? e.w : undefined;
    const ratio = typeof e.ratio === "number" && e.ratio > 0.2 && e.ratio < 5 ? e.ratio : undefined;
    out[k] = { x: num(e.x), y: num(e.y), color: hexOrNull(e.color), scale, align, ...(w ? { w } : {}), ...(ratio ? { ratio } : {}) };
  }
  return out;
}
const SHAPES: PhotoShape[] = ["arrondi", "droit", "carre", "rond", "arche", "plein"];
export function cleanPhoto(v: unknown): PhotoStyle | undefined {
  if (!v || typeof v !== "object") return undefined;
  const p = v as Record<string, unknown>;
  const n = (x: unknown, lo: number, hi: number, d: number) => (typeof x === "number" && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);
  return {
    shape: SHAPES.includes(p.shape as PhotoShape) ? (p.shape as PhotoShape) : "arrondi",
    fx: n(p.fx, 0, 100, 50), fy: n(p.fy, 0, 100, 50), zoom: n(p.zoom, 1, 3, 1), veil: n(p.veil, -60, 60, 0),
  };
}

export function cleanFooter(v: unknown): SlideFooter {
  const f = (v ?? {}) as Record<string, unknown>;
  return { handle: f.handle !== false, mark: f.mark === "fleche" || f.mark === "aucun" ? f.mark : "numero" };
}
const str = (v: unknown, max = 400) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function cleanSlide(raw: Record<string, unknown>, keep?: Partial<Slide>): Slide {
  const layout = LAYOUT_IDS.includes(raw.layout as SlideLayout) ? (raw.layout as SlideLayout) : keep?.layout ?? "text";
  return {
    layout,
    kicker: str(raw.kicker, 40),
    title: str(raw.title, 140) || keep?.title || "",
    body: str(raw.body, 400),
    tone: TONES.includes(raw.tone as SlideTone) ? (raw.tone as SlideTone) : keep?.tone ?? "light",
    photo_url: keep?.photo_url ?? null,
    photo_label: keep?.photo_label ?? str(raw.photo_label, 120),
    generated: keep?.generated ?? false,
    photo_style: cleanPhoto(keep?.photo_style),
    bg_color: hexOrNull(keep?.bg_color),
    text_color: hexOrNull(keep?.text_color),
    elements: cleanElements(keep?.elements),
  };
}

export function cleanFrame(raw: Record<string, unknown>, keep?: Partial<StoryFrame>): StoryFrame {
  const sticker = STICKERS.includes(raw.sticker as StickerKind) ? (raw.sticker as StickerKind) : keep?.sticker ?? "none";
  const bg = raw.bg === "photo" ? "photo" : keep?.bg ?? "color";
  return {
    title: str(raw.title, 120),
    sub: str(raw.sub, 120),
    sticker,
    sticker_text: str(raw.sticker_text, 80),
    opt_a: str(raw.opt_a, 40),
    opt_b: str(raw.opt_b, 40),
    bg,
    photo_url: keep?.photo_url ?? null,
    photo_label: keep?.photo_label ?? str(raw.photo_label, 120),
    photo_style: cleanPhoto(keep?.photo_style),
    tone: TONES.includes(raw.tone as SlideTone) ? (raw.tone as SlideTone) : keep?.tone ?? "dark",
    bg_color: hexOrNull(keep?.bg_color),
    text_color: hexOrNull(keep?.text_color),
    elements: cleanElements(keep?.elements),
  };
}

const SLIDE_SCHEMA = `{"layout": "cover|photo|text|list|quote|cta", "kicker": "surtitre court (2 à 4 mots)", "title": "titre (12 mots max)", "body": "texte court (25 mots max). Pour layout list : 3 à 5 éléments séparés par \\n. Pour quote : le nom de la cliente", "tone": "dark|light|pink", "photo_label": "description de la photo idéale si layout cover ou photo, sinon vide"}`;

export async function generateCarousel(pub: StudioPublication, settings: StudioSettings) {
  const out = await askJson<{ slides: Record<string, unknown>[]; caption: string; hashtags: string; alt_text: string }>(
    system(settings),
    `${brief(pub)}

Crée un carrousel Instagram de 5 à 7 slides.
- Slide 1 : layout "cover", tone "dark", le titre est l'accroche.
- Dernière slide : layout "cta", tone "dark", le titre est l'appel à l'action.
- Entre les deux : alterne "photo", "text", "list" (et "quote" seulement si un avis client a du sens), tones "light" ou "pink".
- Une idée par slide.

Réponds avec ce JSON :
{"slides": [${SLIDE_SCHEMA}], "caption": "légende Instagram (les 125 premiers caractères donnent envie, 600 caractères max, termine par l'appel à l'action)", "hashtags": "5 hashtags séparés par des espaces", "alt_text": "texte alternatif décrivant le carrousel (150 caractères max)"}`,
  );
  const slides = (Array.isArray(out.slides) ? out.slides : []).slice(0, MAX_SLIDES).map((s) => cleanSlide(s));
  if (slides.length < MIN_SLIDES) throw new GenerationError("La création n'a pas abouti. Réessaie dans un instant : aucun crédit n'a été utilisé.");
  return { slides, caption: str(out.caption, 2200), hashtags: str(out.hashtags, 300), alt_text: str(out.alt_text, 300) };
}

const FRAME_SCHEMA = `{"title": "texte principal (8 mots max)", "sub": "petit texte (10 mots max, peut être vide)", "sticker": "none|poll|question|quiz|countdown|link", "sticker_text": "question du sondage ou du quiz, texte de la boîte à questions, nom de l'événement ou texte du lien (vide pour none)", "opt_a": "réponse 1 (sondage ou quiz)", "opt_b": "réponse 2 (sondage ou quiz)", "bg": "photo|color", "photo_label": "description de la photo idéale si bg photo", "tone": "dark|light|pink"}`;

export async function generateStory(pub: StudioPublication, settings: StudioSettings, count = 3) {
  const out = await askJson<{ frames: Record<string, unknown>[] }>(
    system(settings),
    `${brief(pub)}

Crée une séquence de ${count} visuels de story Instagram qui se suivent.
- Le premier visuel accroche (bg "photo" de préférence).
- Au moins un visuel recommande un sticker Instagram adapté à l'objectif (sondage ou question pour créer du lien, quiz pour apporter de la valeur, compte à rebours ou lien pour faire passer à l'action). Le sticker sera ajouté dans Instagram au moment de publier : laisse-lui de la place, n'écris pas son contenu dans title ou sub.
- Alterne les tones.

Réponds avec ce JSON : {"frames": [${FRAME_SCHEMA}]}`,
  );
  const frames = (Array.isArray(out.frames) ? out.frames : []).slice(0, Math.min(count, MAX_FRAMES)).map((f) => cleanFrame(f));
  if (!frames.length) throw new GenerationError("La création n'a pas abouti. Réessaie dans un instant : aucun crédit n'a été utilisé.");
  return { frames };
}

const SCENE_SCHEMA = `{"title": "texte à l'écran (7 mots max)", "sub": "petit texte (8 mots max, peut être vide)", "duration": 2.5, "anim": "fondu|glisse|zoom|mot", "bg": "photo|color", "photo_label": "description de la photo idéale si bg photo", "tone": "dark|light|pink"}`;

export function cleanScene(raw: Record<string, unknown>, keep?: Partial<ReelScene>): ReelScene {
  const frame = cleanFrame({ ...raw, sticker: "none" }, keep);
  const d = typeof raw.duration === "number" ? raw.duration : keep?.duration ?? 2.5;
  const anims = ["fondu", "glisse", "zoom", "mot"];
  const anim = anims.includes(String(raw.anim)) ? (raw.anim as ReelScene["anim"]) : keep?.anim ?? "fondu";
  const v = (keep?.video ?? null) as ReelClip | null;
  const num = (x: unknown, lo: number, hi: number) => (typeof x === "number" && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : lo);
  const video = v && typeof v.id === "string" && v.id
    ? { id: v.id.slice(0, 64), name: String(v.name ?? "").slice(0, 120), length: num(v.length, 0, 600), start: num(v.start, 0, 600), end: num(v.end, 0, 600), muted: !!v.muted }
    : null;
  if (video && video.end <= video.start) video.end = Math.min(video.length, video.start + 3);
  // Une scène vidéo dure le temps du découpage (jusqu'à 60 secondes).
  const duration = video ? Math.min(60, Math.max(0.5, Math.round((video.end - video.start) * 10) / 10)) : Math.min(8, Math.max(1, Math.round(d * 2) / 2));
  return { ...frame, sticker: "none", duration, anim, video, bg: video ? "video" : frame.bg === "video" ? "color" : frame.bg, captions: video ? cleanCues(keep?.captions) : null };
}

/** Sous-titres d'une scène vidéo, tels que l'élève les a corrigés. */
export function cleanCues(raw: unknown): SubCue[] | null {
  if (!Array.isArray(raw)) return null;
  const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? Math.min(600, Math.max(0, x)) : 0);
  const pct = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? Math.min(100, Math.max(0, x)) : null);
  const cues = raw.slice(0, 400).map((c, i): SubCue | null => {
    const r = (c ?? {}) as Record<string, unknown>;
    const words = (Array.isArray(r.words) ? r.words : []).slice(0, 12).map((w) => {
      const o = (w ?? {}) as Record<string, unknown>;
      return { w: String(o.w ?? "").slice(0, 40), s: num(o.s), e: num(o.e) };
    }).filter((w) => w.w.trim());
    if (!words.length) return null;
    const key = typeof r.key === "number" ? Math.min(words.length - 1, Math.max(0, Math.round(r.key))) : 0;
    return { id: String(r.id ?? `c${i}`).slice(0, 40), words, key, x: pct(r.x), y: pct(r.y) };
  }).filter((c): c is SubCue => !!c);
  return cues.length ? cues : null;
}

const SUB_STYLES: SubStyle[] = ["contour", "bandeau", "marque", "surligneur", "editorial", "citation"];

export function cleanSubs(raw: unknown): SubSettings | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!SUB_STYLES.includes(r.style as SubStyle)) return null;
  const size = typeof r.size === "number" && Number.isFinite(r.size) ? Math.min(1.6, Math.max(0.6, r.size)) : 1;
  const color = typeof r.color === "string" && /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : null;
  const pos = (["haut", "milieu", "bas"] as const).includes(r.pos as "haut") ? (r.pos as SubSettings["pos"]) : "bas";
  return { style: r.style as SubStyle, size, color, pos, quotes: r.quotes !== false };
}

export async function generateReel(pub: StudioPublication, settings: StudioSettings) {
  const out = await askJson<{ scenes: Record<string, unknown>[]; caption?: string; hashtags?: string }>(
    system(settings),
    `${brief(pub)}

Crée un Reel Instagram en texte animé, sans tournage : 4 à 6 scènes verticales qui s'enchaînent, 10 à 20 secondes au total.
- Scène 1 : l'accroche, très courte et percutante (1,5 à 2 secondes), animation "zoom" ou "mot".
- Scènes suivantes : une idée par scène, 2 à 3,5 secondes chacune (plus le texte est long, plus la scène dure).
- Dernière scène : l'appel à l'action, 2,5 à 3 secondes.
- Varie les animations ("fondu", "glisse", "zoom", "mot" pour révéler le texte mot à mot) et alterne les tones. Utilise bg "photo" pour une ou deux scènes au plus.
- La musique sera ajoutée dans Instagram : n'en parle pas dans les textes.
Écris aussi la légende du Reel (accroche, 3 à 5 phrases courtes, appel à l'action) et 5 hashtags.

Réponds avec ce JSON : {"scenes": [${SCENE_SCHEMA}], "caption": "...", "hashtags": "#... #..."}`,
    1800,
  );
  const scenes = (Array.isArray(out.scenes) ? out.scenes : []).slice(0, MAX_SCENES).map((x) => cleanScene(x));
  if (!scenes.length) throw new GenerationError("La création n'a pas abouti. Réessaie dans un instant : aucun crédit n'a été utilisé.");
  return { scenes, caption: str(out.caption, 2200), hashtags: str(out.hashtags, 300) };
}

export async function rewriteSlide(pub: StudioPublication, settings: StudioSettings, slides: Slide[], index: number) {
  const cur = slides[index];
  const out = await askJson<Record<string, unknown>>(
    system(settings),
    `${brief(pub)}

Voici le carrousel actuel : ${JSON.stringify(slides.map((s) => ({ layout: s.layout, kicker: s.kicker, title: s.title, body: s.body })))}

Réécris uniquement la slide ${index + 1} (layout "${cur.layout}") avec un angle différent et plus percutant, en gardant le même layout et le même rôle dans le carrousel.
Réponds avec ce JSON : ${SLIDE_SCHEMA}`,
    800,
  );
  return cleanSlide({ ...out, layout: cur.layout, tone: cur.tone }, cur);
}

export async function rewriteFrame(pub: StudioPublication, settings: StudioSettings, frames: StoryFrame[], index: number) {
  const cur = frames[index];
  const out = await askJson<Record<string, unknown>>(
    system(settings),
    `${brief(pub)}

Voici la séquence actuelle : ${JSON.stringify(frames.map((f) => ({ title: f.title, sub: f.sub, sticker: f.sticker })))}

Réécris uniquement le visuel ${index + 1}, avec un angle différent, en gardant le même élément interactif ("${cur.sticker}").
Réponds avec ce JSON : ${FRAME_SCHEMA}`,
    800,
  );
  return cleanFrame({ ...out, sticker: cur.sticker, tone: cur.tone, bg: cur.bg }, cur);
}

export async function adaptToObjective(pub: StudioPublication, settings: StudioSettings, objective: string) {
  const out = await askJson<{ hook: string; cta: string }>(
    system(settings),
    `${brief(pub)}

L'objectif de ce contenu devient : « ${objective} » (indicateur : ${KPIS[objective] ?? ""}).
Propose une nouvelle accroche (12 mots max) et un nouvel appel à l'action (10 mots max) adaptés à ce nouvel objectif, sur le même sujet.
Réponds avec ce JSON : {"hook": "...", "cta": "..."}`,
    500,
  );
  return { hook: str(out.hook, 140), cta: str(out.cta, 140) };
}

export async function analyzeReference(settings: StudioSettings, images: { data: string; media_type: string }[]) {
  const out = await askJson<{ traits: string[]; light_background: string; text: string; accent: string; title_italic: boolean; title_uppercase: boolean; radius: number; rule: boolean }>(
    `Tu es directrice artistique. Tu analyses le STYLE visuel de captures d'un carrousel Instagram, jamais son contenu.
Tu réponds UNIQUEMENT par un objet JSON valide, sans texte autour.`,
    [
      ...images.map((img) => ({
        type: "image" as const,
        source: { type: "base64" as const, media_type: img.media_type as "image/png" | "image/jpeg" | "image/webp" | "image/gif", data: img.data },
      })),
      {
        type: "text" as const,
        text: `Décris le style de ce carrousel pour le reproduire avec une autre charte.
Réponds avec ce JSON :
{"traits": ["4 à 5 traits visuels courts en français, 2 à 5 mots chacun, ex. « Fond rosé uni », « Numéros en italique », « Une idée par slide », « Filet fin en bas de slide »"],
 "light_background": "couleur hex du fond clair dominant",
 "text": "couleur hex du texte principal",
 "accent": "couleur hex d'accent",
 "title_italic": true|false,
 "title_uppercase": true|false,
 "radius": "arrondi des coins en px, entre 0 et 16",
 "rule": "true s'il y a des filets fins"}
Ne reprends aucun texte des captures.`,
      },
    ],
    700,
  );
  const hex = (v: unknown, d: string) => (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : d);
  const style: ReferenceStyle = {
    traits: (Array.isArray(out.traits) ? out.traits : []).map((t) => str(t, 40)).filter(Boolean).slice(0, 5),
    background: hex(out.light_background, "#F3E7DF"),
    text: hex(out.text, "#3E2A24"),
    accent: hex(out.accent, settings.colors.detail),
    titleItalic: !!out.title_italic,
    titleUppercase: !!out.title_uppercase,
    radius: Math.min(16, Math.max(0, Number(out.radius) || 2)),
    rule: out.rule !== false,
  };
  return style;
}

/** Style « Essayer avec un exemple » de la maquette, sans appel à l'IA. */
export const DEMO_REFERENCE: ReferenceStyle = {
  traits: ["Fond rosé uni", "Numéros en italique", "Une idée par slide", "Filet fin en bas de slide", "Coins presque droits"],
  background: "#F3E7DF",
  text: "#3E2A24",
  accent: "#8E4E45",
  titleItalic: false,
  titleUppercase: false,
  radius: 2,
  rule: true,
};
