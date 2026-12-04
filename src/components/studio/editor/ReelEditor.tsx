"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Music, Pause, Play, RotateCcw } from "lucide-react";
import { MAX_SCENES, REEL_ANIMS, STYLES } from "@/lib/studio/constants";
import { styleSwatch, titleCss, type Look } from "@/lib/studio/look";
import { STRIP_BG, STRIP_FG } from "@/lib/studio/theme";
import type { ElementKey, ElementStyle, ReelScene, StudioStyleId } from "@/types/studio";
import { CreditsDialog } from "../CreditsDialog";
import { FontLoader } from "../FontLoader";
import { wordCount } from "../render/RichText";
import { StoryThumb, StoryView } from "../render/StoryView";
import { Scaled } from "../render/Scaled";
import { card, field, muted, textarea, uploadFile } from "../ui";
import type { CarouselEditorProps } from "./CarouselEditor";
import {
  EditorTitle, KpiChip, MobileEditorTitle, ObjectiveAlert, ObjectiveSelect, PillarChip, SaveState,
  dayLabel, useAutosave, useGenerate, useIsMobile,
} from "./common";
import { ColorRow } from "./ColorRow";
import { ElementToolbar } from "./ElementToolbar";
import { PhotoControls } from "./PhotoControls";
import { RichField } from "./RichField";
import { canMakeVideo, downloadBlob, renderReel, type SceneLayers } from "./exportReel";
import { slugify } from "./exportImages";

const panel = `${card} flex flex-col p-5`;
const h2 = "m-0 font-serif text-[26px] font-semibold text-[var(--cacao)]";
const lbl = "text-[13px] font-bold text-[var(--noir)]";
const stripBtn = "min-h-8 rounded-full border bg-transparent px-2.5 text-xs disabled:opacity-40";
const fmtS = (s: number) => `${String(s).replace(".", ",")} s`;

const NEW_SCENE: ReelScene = {
  title: "Ton texte ici", sub: "", sticker: "none", sticker_text: "", opt_a: "", opt_b: "", bg: "color",
  photo_url: null, photo_label: "", tone: "light", duration: 2.5, anim: "fondu",
};

export function ReelEditor({ pub, settings, objectiveCounts, remainingPlanned, imageGeneration }: CarouselEditorProps) {
  const router = useRouter();
  const isMobile = useIsMobile();
  const [scenes, setScenes] = useState<ReelScene[]>(pub.content.scenes ?? []);
  const [sel, setSel] = useState(0);
  const [style, setStyle] = useState<StudioStyleId>(pub.style === "ref" ? "doux" : pub.style);
  const [objective, setObjective] = useState(pub.objective);
  const [status, setStatus] = useState(pub.status);
  const [caption, setCaption] = useState(pub.caption);
  const [hashtags, setHashtags] = useState(pub.hashtags);
  const [adapting, setAdapting] = useState(false);
  const [adapted, setAdapted] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [mtab, setMtab] = useState(0);
  const [selEl, setSelEl] = useState<ElementKey | null>(null);
  const [videoOk, setVideoOk] = useState(true);
  // Aperçu animé : scène en cours de lecture (null = édition), et clé pour relancer l'animation.
  const [playing, setPlaying] = useState<{ index: number; key: number; all: boolean } | null>(null);
  const gen = useGenerate();
  const layerRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const look: Look = settings;
  const created = status !== "a_creer";
  const saveState = useAutosave(pub.id, { content: { scenes }, style, objective, caption, hashtags }, created);
  const n = scenes.length;
  const i = Math.min(sel, Math.max(0, n - 1));
  const f = scenes[i];
  const total = scenes.reduce((a, s) => a + s.duration, 0);
  const done = status === "cree" || status === "programme" || status === "publie";

  useEffect(() => {
    canMakeVideo().then(setVideoOk);
  }, []);

  // Enchaîne les scènes pendant la lecture.
  useEffect(() => {
    if (!playing) return;
    const s = scenes[playing.index];
    if (!s) return;
    const t = setTimeout(() => {
      if (playing.all && playing.index < scenes.length - 1) setPlaying({ index: playing.index + 1, key: playing.key + 1, all: true });
      else setPlaying(null);
    }, s.duration * 1000 + (playing.all ? 0 : 400));
    return () => clearTimeout(t);
  }, [playing, scenes]);

  const upd = (patch: Partial<ReelScene>) => setScenes((a) => a.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const setAll = (a: ReelScene[], s: number) => { setScenes(a); setSel(s); setSelEl(null); setPlaying(null); };
  const updEl = (k: ElementKey, patch: Partial<ElementStyle>) =>
    setScenes((a) => a.map((x, j) => (j === i ? { ...x, elements: { ...x.elements, [k]: { ...x.elements?.[k], ...patch } } } : x)));
  const editHandlers = {
    selected: selEl, onSelect: setSelEl, onMove: (k: ElementKey, pos: { x: number; y: number }) => updEl(k, pos),
    onScale: (k: ElementKey, scale: number) => updEl(k, { scale }),
    onFreeze: (positions: Partial<Record<ElementKey, { x: number; y: number; w?: number; ratio?: number }>>) =>
      setScenes((a) => a.map((x, j) => {
        if (j !== i) return x;
        const els = { ...x.elements };
        for (const [k, p] of Object.entries(positions) as [ElementKey, { x: number; y: number }][]) {
          if (els[k]?.x == null) els[k] = { ...els[k], ...p };
        }
        return { ...x, elements: els };
      })),
  };

  async function create() {
    const r = await gen.run(pub.id, 1);
    if (r === "credits") setCreditsOpen(true);
    if (r === "ok") router.refresh();
  }

  async function adapt() {
    setAdapting(true);
    setError(null);
    try {
      const res = await fetch("/api/studio/adapt", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: pub.id, objective }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setScenes((a) => a.map((x, k) => (k === 0 && json.hook ? { ...x, title: json.hook } : k === a.length - 1 && k > 0 && json.cta ? { ...x, title: json.cta } : x)));
      setAdapted(true);
    } catch (e) {
      setError((e as Error).message || "L'adaptation n'a pas abouti.");
    } finally {
      setAdapting(false);
    }
  }

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const { url } = await uploadFile(file, "photo");
      upd({ bg: "photo", photo_url: url, photo_label: file.name });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      e.target.value = "";
    }
  }

  async function makeVideo() {
    if (progress != null) return;
    setPlaying(null);
    setSelEl(null);
    setError(null);
    setProgress(0);
    try {
      const layers: SceneLayers[] = scenes.map((s, k) => ({
        bg: layerRefs.current[`${k}-bg`]!,
        text: layerRefs.current[`${k}-text`]!,
        words: s.anim === "mot" ? Array.from({ length: wordCount(s.title) }, (_, w) => layerRefs.current[`${k}-w${w + 1}`]!).filter(Boolean) : [],
        duration: s.duration,
        anim: s.anim,
        kenBurns: s.bg === "photo" && !!s.photo_url && (s.photo_style?.shape ?? "plein") === "plein",
      }));
      const blob = await renderReel(layers, setProgress);
      const res = await fetch(`/api/studio/publications/${pub.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: { scenes }, style, objective, caption, hashtags, status: "cree" }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      downloadBlob(blob, `${slugify(pub.title)}.mp4`);
      setStatus("cree");
    } catch (e) {
      setError((e as Error).message || "La vidéo n'a pas pu être créée. Réessaie.");
    } finally {
      setProgress(null);
    }
  }

  const objChanged = objective !== pub.planned_objective;
  const chips = (
    <>
      <div className="mt-1 flex flex-wrap gap-1.5">
        <PillarChip pub={pub} settings={settings} />
        <ObjectiveSelect id="rl-obj" value={objective} onChange={(v) => { setObjective(v); setAdapted(false); }} />
        <KpiChip format="reel" objective={objective} />
      </div>
      {objChanged && (
        <ObjectiveAlert pub={pub} objective={objective} count={objectiveCounts[objective] ?? 0}
          onReset={() => { setObjective(pub.planned_objective); setAdapted(false); }} onAdapt={adapt} adapting={adapting} adapted={adapted || !created} />
      )}
    </>
  );
  const dialog = creditsOpen && <CreditsDialog title={pub.title} remainingPlanned={remainingPlanned} onClose={() => setCreditsOpen(false)} />;

  if (!created || !f) {
    return (
      <div className="mx-auto flex max-w-7xl flex-col gap-[22px] px-4 pb-16 pt-8 sm:px-8">
        <FontLoader custom={settings.custom_fonts} />
        <EditorTitle kind="Créer ton reel" pub={pub}>{chips}</EditorTitle>
        <div className={`${card} flex max-w-[620px] flex-col items-start gap-3 p-6`}>
          <h2 className={h2}>Ce reel n&apos;est pas encore créé</h2>
          <p className={`m-0 text-[15px] ${muted}`}>
            Le studio écrit un reel en texte animé à partir de ce brief, à ta charte : une accroche qui arrête le scroll, une idée par scène, un appel à l&apos;action. Pas besoin de te filmer.
          </p>
          {gen.error && <p role="alert" className="m-0 text-sm text-[var(--cacao)]">{gen.error}</p>}
          <button type="button" onClick={create} disabled={gen.busy} className="min-h-[52px] rounded-full border-none bg-[var(--cacao)] px-6 text-[15px] font-bold text-[var(--ivoire)] disabled:opacity-60">
            {gen.busy ? "Création en cours…" : "Créer mon reel (1 crédit)"}
          </button>
          <span className={`text-[13px] ${muted}`}>Tu pourras tout modifier : textes, durées, animations, photos et couleurs.</span>
        </div>
        {dialog}
      </div>
    );
  }

  const shown = playing ? scenes[playing.index] : f;
  const shownIndex = playing ? playing.index : i;
  const view = (
    <StoryView frame={shown} index={shownIndex} total={n} style={style} look={look} kind="reel"
      edit={playing ? undefined : editHandlers} play={playing ? { anim: shown.anim, key: playing.key } : undefined} />
  );

  const playBar = (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {playing?.all ? (
        <button type="button" onClick={() => setPlaying(null)} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--cacao)] px-4 text-[13px] font-bold text-[var(--ivoire)]">
          <Pause size={14} aria-hidden="true" /> Arrêter
        </button>
      ) : (
        <button type="button" onClick={() => { setSelEl(null); setPlaying({ index: 0, key: Date.now(), all: true }); }} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--cacao)] px-4 text-[13px] font-bold text-[var(--ivoire)]">
          <Play size={14} aria-hidden="true" /> Lire le reel ({fmtS(total)})
        </button>
      )}
      <button type="button" onClick={() => { setSelEl(null); setPlaying({ index: i, key: Date.now(), all: false }); }} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--mocha)]/40 px-3.5 text-[13px] text-[var(--cacao)]">
        <RotateCcw size={14} aria-hidden="true" /> Revoir la scène
      </button>
    </div>
  );

  const toolbar = !playing && (
    <ElementToolbar selected={selEl} el={selEl ? f.elements?.[selEl] : undefined} look={look} mainTitle="Texte principal" defaultAlign="center"
      onChange={(patch) => selEl && updEl(selEl, patch)} onClose={() => setSelEl(null)} />
  );

  const preview = (
    <div className="flex min-w-0 flex-[0_1_300px] flex-col items-center gap-2.5">
      {view}
      <span className="text-[13px]">{playing ? `Lecture : scène ${playing.index + 1} / ${n}` : `Scène ${i + 1} / ${n}`}</span>
      {playBar}
      {toolbar}
    </div>
  );

  const texts = (
    <div className={`${card} flex min-w-0 flex-[1_1_280px] flex-col gap-3 px-5 py-[18px]`}>
      <h2 className={h2}>Scène {i + 1}</h2>
      <RichField id="rl-title" label="Texte à l'écran" rows={2} value={f.title} onChange={(v) => upd({ title: v })} className={`${textarea} resize-y text-sm`}
        align={f.elements?.title?.align ?? "center"} onAlign={(a) => updEl("title", { align: a })} />
      <RichField id="rl-sub" label="Petit texte" value={f.sub} onChange={(v) => upd({ sub: v })} className={`${field} text-sm`}
        align={f.elements?.sub?.align ?? "center"} onAlign={(a) => updEl("sub", { align: a })} />
      <div className="flex flex-col gap-1.5">
        <span className={lbl}>Animation du texte</span>
        <div role="group" aria-label="Animation du texte" className="flex flex-wrap gap-1.5">
          {REEL_ANIMS.map((a) => (
            <button key={a.id} type="button" aria-pressed={f.anim === a.id} onClick={() => { upd({ anim: a.id }); setSelEl(null); setPlaying({ index: i, key: Date.now(), all: false }); }}
              className={`min-h-10 rounded-full px-3.5 text-[13px] font-bold ${f.anim === a.id ? "bg-[var(--cacao)] text-[var(--ivoire)]" : "border border-[var(--mocha)]/40 text-[var(--cacao)]"}`}>
              {a.name}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <label htmlFor="rl-dur" className={`${lbl} w-14`}>Durée</label>
          <input id="rl-dur" type="range" min={1} max={8} step={0.5} value={f.duration} onChange={(e) => upd({ duration: Number(e.target.value) })} className="min-h-8 flex-1 accent-[var(--cacao)]" />
          <span className="w-12 text-right text-xs font-bold">{fmtS(f.duration)}</span>
        </div>
        <span className={`text-xs ${muted}`}>Compte environ 1 seconde pour 3 mots. L&apos;accroche doit tenir en 2 secondes.</span>
      </div>
      <p className={`m-0 mt-auto text-xs ${muted}`}>Sélectionne des mots puis clique sur <b>G</b> (gras) ou <i>I</i> (italique).</p>
    </div>
  );

  const strip = (
    <div className="flex flex-col gap-2.5 rounded-[18px] px-4 py-3.5" style={{ background: STRIP_BG, color: STRIP_FG }}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold">Tes scènes · {fmtS(total)} au total</span>
        <div className="flex gap-1.5">
          <button type="button" disabled={i === 0} onClick={() => { const a = scenes.slice(); [a[i - 1], a[i]] = [a[i], a[i - 1]]; setAll(a, i - 1); }} className={stripBtn} style={{ borderColor: "rgba(241,230,222,0.4)", color: STRIP_FG }} aria-label="Déplacer la scène vers la gauche">← Déplacer</button>
          <button type="button" disabled={i >= n - 1} onClick={() => { const a = scenes.slice(); [a[i + 1], a[i]] = [a[i], a[i + 1]]; setAll(a, i + 1); }} className={stripBtn} style={{ borderColor: "rgba(241,230,222,0.4)", color: STRIP_FG }} aria-label="Déplacer la scène vers la droite">Déplacer →</button>
          <button type="button" disabled={n <= 1} onClick={() => setAll(scenes.filter((_, k) => k !== i), Math.max(0, i - 1))} className={stripBtn} style={{ borderColor: "rgba(241,230,222,0.4)", color: STRIP_FG }}>Supprimer</button>
        </div>
      </div>
      <div className="flex gap-2.5 overflow-x-auto pb-1">
        {scenes.map((x, k) => (
          <StoryThumb key={k} frame={x} n={k + 1} style={style} look={look} on={k === i} onClick={() => { setSel(k); setSelEl(null); setPlaying(null); }} stickerName={fmtS(x.duration)} />
        ))}
        <button type="button" disabled={n >= MAX_SCENES}
          onClick={() => { const a = scenes.slice(); a.splice(i + 1, 0, { ...NEW_SCENE }); setAll(a, i + 1); }}
          className="aspect-[9/16] w-16 flex-none rounded-[10px] bg-transparent text-xs disabled:opacity-40"
          style={{ border: "1.5px dashed rgba(241,230,222,0.5)", color: STRIP_FG }}>
          + Scène
        </button>
      </div>
      <span className="text-[11px] opacity-80">Un reel entre 7 et 20 secondes est idéal. Ajouter des scènes n&apos;utilise pas de crédit.</span>
    </div>
  );

  const stylePanel = (
    <div className={`${panel} gap-3`}>
      <div className="flex flex-col gap-0.5">
        <h2 className={h2}>1. Style du reel</h2>
        <span className={`text-[13px] ${muted}`}>Le même que tes carrousels et tes stories, pour un compte cohérent.</span>
      </div>
      <div role="group" aria-label="Styles de reel" className="grid grid-cols-2 gap-2">
        {STYLES.map((st) => {
          const on = st.id === style;
          const sw = styleSwatch(st.id, look);
          return (
            <button key={st.id} type="button" aria-pressed={on} onClick={() => setStyle(st.id)}
              className={`flex items-center gap-2.5 rounded-xl bg-[var(--ivoire)] p-2 text-left text-[var(--cacao)] ${on ? "border-2 border-[var(--cacao)]" : "border border-[var(--mocha-light)]"}`}>
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-lg border border-[var(--mocha-light)]" style={{ ...titleCss(st.id, look, st.titleUppercase ? 18 : 22), background: sw.bg, color: sw.fg }}>{st.sample}</span>
              <span className="text-[13px] font-bold">{st.storyName}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const bgPanel = (
    <div className={`${panel} gap-2.5`}>
      <h2 className={h2}>2. Fond de la scène {i + 1}</h2>
      <label htmlFor="rl-photo" className="flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-[var(--cacao)] text-sm font-bold text-[var(--ivoire)]">Ajouter ma photo</label>
      <input id="rl-photo" type="file" accept="image/*" onChange={onPhoto} className="text-xs" />
      <div className="flex gap-2">
        <button type="button" onClick={() => upd({ bg: "color", photo_url: null, bg_color: null, tone: f.tone === "dark" ? "pink" : f.tone === "pink" ? "light" : "dark" })}
          className="min-h-11 flex-1 rounded-full border border-[var(--cacao)] bg-transparent text-[13px] text-[var(--cacao)]">Couleur de ma charte</button>
        <button type="button" disabled={!imageGeneration} aria-label={imageGeneration ? undefined : "Générer un visuel : bientôt disponible"}
          className="min-h-11 flex-1 rounded-full border border-[var(--mocha)]/40 bg-transparent text-[13px] text-[var(--cacao)] disabled:cursor-not-allowed disabled:opacity-50">
          {imageGeneration ? "Générer un visuel" : "Bientôt disponible"}
        </button>
      </div>
      {f.bg === "photo" && !!f.photo_url && (
        <PhotoControls url={f.photo_url} value={f.photo_style} onChange={(ps) => upd({ photo_style: ps })} frameRatio={9 / 16} fallbackShape="plein"
          fullLabel="La photo remplit toute la scène, avec un lent zoom dans la vidéo. Choisis une autre forme pour la poser dans la scène, la déplacer et changer sa taille." />
      )}
      <div className="mt-2 flex flex-col gap-3 border-t border-[var(--mocha-light)] pt-3">
        <ColorRow id="r-bg" label="Couleur de fond" value={f.bg_color} onChange={(v) => upd({ bg_color: v, bg: "color", photo_url: v ? null : f.photo_url })} look={look} />
        <ColorRow id="r-fg" label="Couleur du texte" value={f.text_color} onChange={(v) => upd({ text_color: v })} look={look} />
      </div>
    </div>
  );

  const captionPanel = (
    <div className={`${panel} gap-2.5`}>
      <h2 className={h2}>3. Légende</h2>
      <label htmlFor="rl-caption" className={lbl}>Légende du reel</label>
      <textarea id="rl-caption" rows={6} value={caption} onChange={(e) => setCaption(e.target.value)} className={`${textarea} resize-y text-sm`} />
      <label htmlFor="rl-tags" className={lbl}>Hashtags</label>
      <input id="rl-tags" type="text" value={hashtags} onChange={(e) => setHashtags(e.target.value)} className={`${field} text-sm`} />
    </div>
  );

  const musicNote = (
    <div role="note" className="flex items-start gap-2 rounded-xl border border-[var(--mocha-light)] bg-white px-3 py-2 text-xs text-[var(--noir)]">
      <Music size={15} className="mt-px flex-none text-[var(--mocha)]" aria-hidden="true" />
      <span><strong>Pense à la musique :</strong> la vidéo sort sans son. Ajoute un son tendance dans Instagram au moment de publier, pour profiter de sa portée (et rester dans les règles des droits d&apos;auteur).</span>
    </div>
  );

  const validateBlock = (
    <div className="flex flex-col gap-2.5">
      {done && (
        <span role="status" className="rounded-[14px] bg-[var(--sable)] px-4 py-3 text-center text-sm font-bold">
          Reel validé : ta vidéo est téléchargée, prête à publier {dayLabel(pub.scheduled_date).toLowerCase()}
        </span>
      )}
      {!videoOk && <p role="alert" className="m-0 text-center text-sm text-[var(--cacao)]">Ce navigateur ne sait pas créer de vidéo. Ouvre le studio dans Chrome, Edge ou Safari à jour.</p>}
      {error && <p role="alert" className="m-0 text-center text-sm text-[var(--cacao)]">{error}</p>}
      <button type="button" onClick={makeVideo} disabled={progress != null || !videoOk}
        className="min-h-[52px] rounded-full border-none bg-[var(--cacao)] text-[15px] font-bold text-[var(--ivoire)] disabled:opacity-60">
        {progress != null ? `Création de la vidéo… ${Math.round(progress * 100)} %` : done ? "Recréer la vidéo et télécharger" : "Créer la vidéo et télécharger"}
      </button>
      {progress != null && (
        <div role="progressbar" aria-label="Création de la vidéo" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-[var(--sable)]">
          <div className="h-full rounded-full bg-[var(--cacao)]" style={{ width: `${progress * 100}%` }} />
        </div>
      )}
      <span className={`text-center text-xs ${muted}`}>La vidéo (MP4, 1080 × 1920) se crée dans ton navigateur : garde cet onglet ouvert pendant la création.</span>
      {musicNote}
      <SaveState state={saveState} />
    </div>
  );

  // Calques d'export, hors écran : fond seul, textes seuls, et un calque par mot pour « mot à mot ».
  const shared = (
    <>
      <FontLoader custom={settings.custom_fonts} />
      <div aria-hidden="true" style={{ position: "fixed", left: -10000, top: 0, pointerEvents: "none" }}>
        {scenes.map((x, k) => (
          <div key={k}>
            <div ref={(el) => { layerRefs.current[`${k}-bg`] = el; }} style={{ width: 270 }}>
              <StoryView frame={x} index={k} total={n} style={style} look={look} kind="reel" variant="export" layer="bg" />
            </div>
            <div ref={(el) => { layerRefs.current[`${k}-text`] = el; }} style={{ width: 270 }}>
              <StoryView frame={x} index={k} total={n} style={style} look={look} kind="reel" variant="export" layer="text" />
            </div>
            {x.anim === "mot" && Array.from({ length: wordCount(x.title) }, (_, w) => (
              <div key={w} ref={(el) => { layerRefs.current[`${k}-w${w + 1}`] = el; }} style={{ width: 270 }}>
                <StoryView frame={x} index={k} total={n} style={style} look={look} kind="reel" variant="export" layer="text" words={w + 1} />
              </div>
            ))}
          </div>
        ))}
      </div>
      {dialog}
    </>
  );

  if (isMobile) {
    const tabs = ["Scène", "1. Style", "2. Fond", "3. Légende"];
    return (
      <div className="flex flex-col gap-3 px-4 pb-44 pt-4">
        {shared}
        <MobileEditorTitle kind="Reel" pub={pub}>{chips}</MobileEditorTitle>
        <div className="flex flex-col items-center gap-1.5">
          <Scaled base={270} width={200} ratio={16 / 9}>{view}</Scaled>
          {playBar}
          {toolbar}
        </div>
        {strip}
        <div role="tablist" aria-label="Réglages" className="flex gap-1.5 overflow-x-auto pb-1">
          {tabs.map((t, k) => (
            <button key={t} type="button" role="tab" aria-selected={k === mtab} onClick={() => setMtab(k)}
              className={`min-h-11 flex-none rounded-full px-3.5 text-[13px] font-bold ${k === mtab ? "bg-[var(--cacao)] text-[var(--ivoire)]" : "border border-[var(--mocha)]/40 text-[var(--cacao)]"}`}>
              {t}
            </button>
          ))}
        </div>
        <div role="tabpanel">{[texts, stylePanel, bgPanel, captionPanel][mtab]}</div>
        <div className="fixed inset-x-0 bottom-14 z-40 max-h-[45vh] overflow-y-auto border-t border-[var(--mocha-light)] bg-[var(--ivoire)] px-4 py-2.5">{validateBlock}</div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-[22px] px-8 pb-16 pt-8">
      {shared}
      <EditorTitle kind="Créer ton reel" pub={pub}>{chips}</EditorTitle>
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[2_1_660px] flex-col gap-[18px]">
          <div className="flex flex-wrap items-stretch gap-5">
            {preview}
            {texts}
          </div>
          {strip}
          {captionPanel}
        </div>
        <aside aria-label="Réglages du reel" className="flex min-w-0 flex-[1_1_360px] flex-col gap-4">
          {stylePanel}
          {bgPanel}
          {validateBlock}
        </aside>
      </div>
    </div>
  );
}
