// Types du Studio de création.

export type StudioFormat = "carrousel" | "story" | "reel";
export type StudioStatus = "a_creer" | "a_relire" | "cree" | "programme" | "publie";
export type StudioSource = "spontane" | "cahier" | "declinaison";
export type StudioStyleId = "doux" | "edito" | "magazine" | "minimal" | "ref";
export type SlideLayout = "cover" | "photo" | "text" | "list" | "quote" | "cta";
export type SlideTone = "dark" | "light" | "pink";
export type StickerKind = "none" | "poll" | "question" | "quiz" | "countdown" | "link";
export type FrameBg = "photo" | "color" | "gen" | "video";

/** Réglages d'un élément de texte posé sur le visuel : position (en % du visuel), couleur, taille. */
export type ElementStyle = {
  x?: number | null;
  y?: number | null;
  color?: string | null;
  scale?: number;
  align?: TextAlign | null;
  /** Photo posée librement : largeur de base (en % de la slide) et rapport hauteur / largeur. */
  w?: number;
  ratio?: number;
};

/** Forme et cadrage d'une photo. fx / fy : point visible (en %), zoom ≥ 1, voile : -60 (assombrir) à 60 (éclaircir). */
export type PhotoShape = "arrondi" | "droit" | "carre" | "rond" | "arche" | "plein";
export type PhotoStyle = { shape: PhotoShape; fx: number; fy: number; zoom: number; veil: number };
export const DEFAULT_PHOTO: PhotoStyle = { shape: "arrondi", fx: 50, fy: 50, zoom: 1, veil: 0 };
export type TextAlign = "left" | "center" | "right";
export type ElementKey = "kicker" | "title" | "body" | "cta" | "sub" | "sticker" | "photo";
export type Elements = Partial<Record<ElementKey, ElementStyle>>;

/** Semaine type : formats publiés chaque jour (clé = jour, 0 = dimanche) et heure de chaque format. */
export type WeekTemplate = { days: Record<string, StudioFormat[]>; times: Record<StudioFormat, string> };

export type StudioColors = {
  principale: string;
  accent: string;
  fond: string;
  detail: string;
}

export type StudioPillar = {
  name: string;
  description: string;
  color: string;
}

export type ReferenceStyle = {
  traits: string[];
  background: string;
  text: string;
  accent: string;
  titleItalic: boolean;
  titleUppercase: boolean;
  radius: number;
  rule: boolean;
}

export type StudioSettings = {
  user_id: string;
  /** Ajoutés en mémoire par withBrand (pas des colonnes). */
  brand_context?: string;
  tutoiement?: boolean;
  activity: string;
  audience: string;
  handle: string;
  tone: string;
  logo_url: string | null;
  show_logo_on_cover: boolean;
  colors: StudioColors;
  font_title: string;
  font_body: string;
  custom_fonts: { name: string; url: string }[];
  default_style: StudioStyleId;
  reference_style: ReferenceStyle | null;
  pillars: StudioPillar[];
  networks: string[];
  posts_per_week: number;
  week_template?: WeekTemplate | null;
  preferred_time: string;
  updated_at: string;
  created_at: string;
}

export type Slide = {
  layout: SlideLayout;
  kicker: string;
  title: string;
  body: string;
  tone: SlideTone;
  photo_url?: string | null;
  photo_label?: string;
  generated?: boolean;
  photo_style?: PhotoStyle;
  /** Couleurs choisies par l'élève pour cette slide (sinon celles du style). */
  bg_color?: string | null;
  text_color?: string | null;
  elements?: Elements;
}

export type StoryFrame = {
  title: string;
  sub: string;
  sticker: StickerKind;
  sticker_text: string;
  opt_a: string;
  opt_b: string;
  bg: FrameBg;
  photo_url?: string | null;
  photo_label?: string;
  photo_style?: PhotoStyle;
  tone: SlideTone;
  bg_color?: string | null;
  text_color?: string | null;
  elements?: Elements;
}

/** Bas des slides d'un carrousel : pseudo et numéro, flèche « swipe » ou rien. */
export type SlideFooter = { handle: boolean; mark: "numero" | "fleche" | "aucun" };
export const DEFAULT_FOOTER: SlideFooter = { handle: true, mark: "numero" };

/** Reel animé (sans tournage) : une suite de scènes en 9:16, chacune avec sa durée et son animation. */
export type ReelAnim = "fondu" | "glisse" | "zoom" | "mot";
/** Vidéo d'une scène : le fichier reste sur l'appareil de l'élève (id dans le stockage du navigateur), on garde le découpage. */
export type ReelClip = { id: string; name: string; start: number; end: number; length: number; muted?: boolean };
export type ReelScene = StoryFrame & { duration: number; anim: ReelAnim; video?: ReelClip | null; captions?: SubCue[] | null };

/** Sous-titres automatiques des scènes vidéo d'un reel. */
export type SubStyle = "contour" | "bandeau" | "marque" | "surligneur" | "editorial" | "citation";
/** Un mot prononcé, avec son début et sa fin dans la vidéo (en secondes). */
export type SubWord = { w: string; s: number; e: number };
/** Un sous-titre : quelques mots, le mot mis en avant, et sa place s'il a été déplacé (en % de l'écran). */
export type SubCue = { id: string; words: SubWord[]; key: number; x?: number | null; y?: number | null };
export type SubSettings = { style: SubStyle; color?: string | null; size: number; pos: "haut" | "milieu" | "bas"; quotes: boolean };
export const DEFAULT_SUBS: SubSettings = { style: "contour", color: null, size: 1, pos: "bas", quotes: true };

/**
 * Contenu préparé dans le cahier de bord, avant la création dans le studio :
 * une partie par slide (carrousel), par scène (reel) ou par visuel (story).
 * Reel : title = texte à l'écran, say = ce que l'élève dit, text = ce qu'on voit.
 */
export type PlanPart = { title: string; text: string; say?: string };
export type ContentPlan = { parts: PlanPart[] };

export type PublicationContent = {
  plan?: ContentPlan | null;
  /** Déclinaison : le contenu d'origine (texte), que le studio reprend dans un autre format. */
  derived_text?: string | null;
  slides?: Slide[];
  frames?: StoryFrame[];
  scenes?: ReelScene[];
  footer?: SlideFooter;
  subtitles?: SubSettings | null;
}

export type StudioPublication = {
  id: string;
  user_id: string;
  scheduled_date: string;
  scheduled_time: string;
  format: StudioFormat;
  platforms: string[];
  pillar: string;
  objective: string;
  planned_objective: string;
  kpi: string;
  title: string;
  hook: string;
  cta: string;
  visual_idea: string;
  caption: string;
  hashtags: string;
  alt_text: string;
  style: StudioStyleId;
  content: PublicationContent;
  status: StudioStatus;
  source: StudioSource;
  derived_from: string | null;
  rewrites_used: number;
  export_urls: string[];
  series_id?: string | null;
  campaign_id?: string | null;
  parcours?: "decouverte" | "confiance" | "vente" | null;
  problem?: string;
  key_message?: string;
  stats?: import("./cahier").ContentStats | null;
  stats_source?: "capture" | "manuel" | "instagram" | null;
  objective_reached?: boolean | null;
  created_at: string;
  updated_at: string;
}

export type CreditLedgerRow = {
  id: string;
  user_id: string;
  delta: number;
  bucket: "mensuel" | "pack";
  reason: string;
  publication_id: string | null;
  period: string | null;
  lot_id: string | null;
  expires_at: string | null;
  created_at: string;
  /** Paiement Stripe d'un pack (migration 016). */
  stripe_session_id?: string | null;
}

/** Client et abonnement Stripe d'une élève (migration 016). */
export type StudioBilling = {
  user_id: string;
  stripe_customer_id: string;
  stripe_sub_id: string | null;
  status: string | null;
  period_start: string | null;
  period_end: string | null;
  cancel_at_period_end: boolean;
  price_cents: number | null;
  updated_at: string;
};

export type CreditBalance = {
  monthly: number;
  monthlyIncluded: number;
  monthlyUsed: number;
  pack: number;
  packExpiries: { remaining: number; expires_at: string }[];
  total: number;
  /** Date du prochain versement de crédits, ou null s'il n'y en a pas de prévu. */
  renewsAt: string | null;
  /** Les crédits du mois sont inclus (abonnement, bêta, ou vente pas encore ouverte). */
  entitled: boolean;
  /** Élève en essai : crédits offerts une fois, pas encore d'abonnement. */
  trial: boolean;
  /** Les écrans d'abonnement sont visibles. */
  billing: boolean;
  /** Compte de la fondatrice : création sans limite, aucun crédit débité. */
  unlimited?: boolean;
  /** Compte de la fondatrice, même en « vue élève » (pour afficher le bouton de bascule). */
  founder?: boolean;
}
