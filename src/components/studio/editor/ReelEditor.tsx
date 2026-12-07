"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Captions, Film, Music, Pause, Play, RotateCcw, X } from "lucide-react";
import { MAX_SCENES, REEL_ANIMS, STYLES } from "@/lib/studio/constants";
import { styleSwatch, titleCss, type Look } from "@/lib/studio/look";
import { STRIP_BG, STRIP_FG } from "@/lib/studio/theme";
import { DEFAULT_PHOTO, DEFAULT_SUBS, type ElementKey, type ElementStyle, type ReelScene, type StudioStyleId, type SubCue, type SubSettings, type SubStyle } from "@/types/studio";
import { CreditsDialog } from "../CreditsDialog";
import { FontLoader } from "../FontLoader";
import { wordCount } from "../render/RichText";
import { StoryThumb, StoryView } from "../render/StoryView";
import { HIGHLIGHT_STEPS, HIGHLIGHT_STEP_TIME, SUB_STYLES, SubtitleCue, SubtitleExportFrame, SubtitleLayer, cueEnd, cuePos, cueStart, isMovable } from "../render/Subtitles";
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
import { loadClip, saveClip, videoLength } from "./clipStore";
import { paleTone, retime, transcribe } from "./subtitles";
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
  // Vidéos des scènes, lues depuis le stockage de l'appareil.
  const [clips, setClips] = useState<Record<string, { blob: Blob; url: string }>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const layerRefs = useRef<Record<string, HTMLDivElement | null>>({});
  // Sous-titres : réglages du reel, sous-titre choisi dans la scène, transcription en cours.
  const [subs, setSubs] = useState<SubSettings | null>(pub.content.subtitles ?? null);
  const [focusCue, setFocusCue] = useState(0);
  const [subBusy, setSubBusy] = useState<number | null>(null);
  const [subError, setSubError] = useState<string | null>(null);
  const [customOpen, setCustomOpen] = useState(false);

  const look: Look = settings;
  const created = status !== "a_creer";
  const saveState = useAutosave(pub.id, { content: { scenes, subtitles: subs }, style, objective, caption, hashtags }, created);
  const n = scenes.length;
  const i = Math.min(sel, Math.max(0, n - 1));
  const f = scenes[i];
  const total = scenes.reduce((a, s) => a + s.duration, 0);
  const done = status === "cree" || status === "programme" || status === "publie";

  useEffect(() => {
    canMakeVideo().then(setVideoOk);
  }, []);

  const clipIds = scenes.map((x) => x.video?.id).filter(Boolean).join(",");
  useEffect(() => {
    let alive = true;
    (async () => {
      const add: Record<string, { blob: Blob; url: string }> = {};
      for (const id of clipIds.split(",").filter(Boolean)) {
        if (clips[id]) continue;
        const blob = await loadClip(id);
        if (blob) add[id] = { blob, url: URL.createObjectURL(blob) };
      }
      if (alive && Object.keys(add).length) setClips((c) => ({ ...c, ...add }));
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on ne recharge que les vidéos nouvelles
  }, [clipIds]);

  async function importClips(files: File[], replaceCurrent: boolean) {
    setError(null);
    const made: ReelScene[] = [];
    for (const file of files) {
      if (!file.type.startsWith("video/")) continue;
      try {
        const id = await saveClip(file);
        const url = URL.createObjectURL(file);
        const length = await videoLength(url);
        setClips((c) => ({ ...c, [id]: { blob: file, url } }));
        const end = Math.min(length, 15);
        made.push({ ...NEW_SCENE, title: "", sub: "", bg: "video", duration: Math.round(end * 10) / 10, anim: "fondu",
          photo_style: { ...DEFAULT_PHOTO, shape: "plein" }, video: { id, name: file.name, start: 0, end, length, muted: false } });
      } catch (err) {
        setError((err as Error).message || "Cette vidéo n'a pas pu être ajoutée.");
      }
    }
    if (!made.length) return;
    if (replaceCurrent) {
      const first = made[0];
      setScenes((a) => a.map((x, k) => (k === i ? { ...x, bg: "video", video: first.video, duration: first.duration, photo_style: first.photo_style, photo_url: null } : x)));
      if (made.length > 1) setScenes((a) => { const b = a.slice(); b.splice(i + 1, 0, ...made.slice(1)); return b.slice(0, MAX_SCENES); });
    } else {
      setScenes((a) => { const b = a.slice(); b.splice(i + 1, 0, ...made); return b.slice(0, MAX_SCENES); });
      setSel(i + 1);
    }
  }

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
  const setAll = (a: ReelScene[], s: number) => { setScenes(a); setSel(s); setSelEl(null); setPlaying(null); setFocusCue(0); };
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
      upd({ bg: "photo", video: null, photo_url: url, photo_label: file.name });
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
      const missing = scenes.findIndex((s) => s.video && !clips[s.video.id]);
      if (missing >= 0) throw new Error(`La vidéo de la scène ${missing + 1} n'est pas sur cet appareil : réimporte-la avant de créer la vidéo.`);
      const layers: SceneLayers[] = scenes.map((s, k) => ({
        bg: layerRefs.current[`${k}-bg`]!,
        text: layerRefs.current[`${k}-text`]!,
        words: s.anim === "mot" ? Array.from({ length: wordCount(s.title) }, (_, w) => layerRefs.current[`${k}-w${w + 1}`]!).filter(Boolean) : [],
        duration: s.duration,
        anim: s.anim,
        kenBurns: s.bg === "photo" && !!s.photo_url && (s.photo_style?.shape ?? "plein") === "plein",
        video: s.video ? { file: clips[s.video.id].blob, start: s.video.start, end: s.video.end, muted: !!s.video.muted, ps: { ...DEFAULT_PHOTO, shape: "plein", ...s.photo_style } } : null,
        subs: subs && s.video && s.captions?.length
          ? s.captions.map((c, ci) => {
              const p = cuePos(c, ci, subs);
              const frames = (subs.style === "surligneur" ? HIGHLIGHT_STEPS : [1]).map((_, st) => layerRefs.current[`${k}-s${ci}-${st}`]!);
              return { start: cueStart(c) - s.video!.start, end: Math.min(cueEnd(s.captions!, ci), s.video!.end) - s.video!.start, x: p.x, y: p.y, frames, step: HIGHLIGHT_STEP_TIME };
            }).filter((c) => c.end > 0 && c.start < s.duration && c.frames.every(Boolean))
          : undefined,
      }));
      const { blob, sound } = await renderReel(layers, setProgress);
      setNotice(sound === "unsupported" ? "Ta vidéo est créée sans le son de tes vidéos : ce navigateur ne sait pas l'encoder. Utilise Chrome ou Safari à jour pour le garder." : null);
      const res = await fetch(`/api/studio/publications/${pub.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: { scenes, subtitles: subs }, style, objective, caption, hashtags, status: "cree" }),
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

  async function makeSubs(all: boolean) {
    if (subBusy != null) return;
    setSubError(null);
    setPlaying(null);
    const targets = all ? scenes.map((_, k) => k).filter((k) => scenes[k].video) : [i];
    for (const k of targets) {
      const v = scenes[k].video;
      if (!v) continue;
      const clip = clips[v.id];
      if (!clip) { setSubError(`La vidéo de la scène ${k + 1} n'est pas sur cet appareil : réimporte-la d'abord.`); continue; }
      setSubBusy(k);
      try {
        const cues = await transcribe(clip.blob, v.start, v.end);
        setScenes((a) => a.map((x, j) => (j === k ? { ...x, captions: cues } : x)));
        if (k === i) setFocusCue(0);
      } catch (e) {
        setSubError((all ? `Scène ${k + 1} : ` : "") + ((e as Error).message || "Les sous-titres n'ont pas pu être créés."));
        if ((e as Error).message?.includes("pas encore activés")) break;
      }
    }
    setSubBusy(null);
    setSubs((o) => o ?? DEFAULT_SUBS);
  }

  function pickSubStyle(id: SubStyle) {
    setSubs((o) => ({ ...(o ?? DEFAULT_SUBS), style: id, color: null }));
    if (id === "citation") {
      const v = scenes.find((x) => x.video && clips[x.video.id])?.video;
      if (v) paleTone(clips[v.id].url, v.start).then((color) => setSubs((o) => (o && o.style === "citation" && !o.color ? { ...o, color } : o)));
    }
  }

  const updCues = (cues: SubCue[] | null) => upd({ captions: cues });
  // Clic sur un sous-titre de l'aperçu : on ouvre sa ligne pour le corriger.
  function pickCue(k: number) {
    setFocusCue(k);
    setCustomOpen(true);
    setMtab(3);
    const id = scenes[i]?.captions?.[k]?.id;
    setTimeout(() => {
      const row = id ? document.getElementById(`cue-${id}`) : null;
      row?.scrollIntoView({ behavior: "smooth", block: "center" });
      row?.querySelector("input")?.focus({ preventScroll: true });
    }, 80);
  }
  const moveCue = (k: number, x: number, y: number) => setScenes((a) => a.map((sc, j) => (j === i ? { ...sc, captions: sc.captions?.map((c, ci) => (ci === k ? { ...c, x, y } : c)) } : sc)));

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
      edit={playing ? undefined : editHandlers} play={playing ? { anim: shown.anim, key: playing.key } : undefined}
      videoUrl={shown.video ? clips[shown.video.id]?.url ?? null : null} videoPlay={!!playing}
      overlay={subs && shown.video && shown.captions?.length
        ? <SubtitleLayer cues={shown.captions} subs={subs} look={look} playing={!!playing} focus={playing ? 0 : focusCue} onMove={playing ? undefined : moveCue} onPick={playing ? undefined : pickCue} />
        : undefined} />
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
      {f.video ? (
        <div className="flex flex-col gap-1.5">
          <span className={lbl}>Découpage de la vidéo · {fmtS(f.duration)}</span>
          {(["start", "end"] as const).map((k) => { const vid = f.video!; return (
            <div key={k} className="flex items-center gap-2">
              <label htmlFor={`rl-${k}`} className="w-14 text-[13px]">{k === "start" ? "Début" : "Fin"}</label>
              <input id={`rl-${k}`} type="range" min={0} max={vid.length} step={0.1} value={vid[k]}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  const clip = { ...vid, [k]: v };
                  if (clip.end - clip.start < 0.5) return;
                  upd({ video: clip, duration: Math.round((clip.end - clip.start) * 10) / 10 });
                }}
                className="min-h-8 flex-1 accent-[var(--cacao)]" />
              <span className="w-12 text-right text-xs font-bold">{fmtS(Math.round(vid[k] * 10) / 10)}</span>
            </div>
          ); })}
          <label className="flex min-h-9 items-center gap-2 text-[13px]">
            <input type="checkbox" checked={!f.video.muted} onChange={(e) => upd({ video: { ...f.video!, muted: !e.target.checked } })} className="h-4 w-4 accent-[var(--cacao)]" />
            Garder le son de cette vidéo
          </label>
        </div>
      ) : (
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <label htmlFor="rl-dur" className={`${lbl} w-14`}>Durée</label>
          <input id="rl-dur" type="range" min={1} max={8} step={0.5} value={f.duration} onChange={(e) => upd({ duration: Number(e.target.value) })} className="min-h-8 flex-1 accent-[var(--cacao)]" />
          <span className="w-12 text-right text-xs font-bold">{fmtS(f.duration)}</span>
        </div>
        <span className={`text-xs ${muted}`}>Compte environ 1 seconde pour 3 mots. L&apos;accroche doit tenir en 2 secondes.</span>
      </div>
      )}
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
          <StoryThumb key={k} frame={x} n={k + 1} style={style} look={look} on={k === i} onClick={() => { setSel(k); setSelEl(null); setPlaying(null); setFocusCue(0); }} stickerName={fmtS(x.duration)} />
        ))}
        <label className={`flex aspect-[9/16] w-16 flex-none cursor-pointer flex-col items-center justify-center gap-1 rounded-[10px] text-center text-[11px] ${n >= MAX_SCENES ? "pointer-events-none opacity-40" : ""}`}
          style={{ border: "1.5px dashed rgba(241,230,222,0.5)", color: STRIP_FG }}>
          <Film size={16} aria-hidden="true" />
          + Mes vidéos
          <input type="file" accept="video/*" multiple className="sr-only" onChange={(e) => { importClips(Array.from(e.target.files ?? []), false); e.target.value = ""; }} />
        </label>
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
      <div className="flex gap-2">
        <label htmlFor="rl-video" className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[var(--cacao)] text-sm font-bold text-[var(--ivoire)]">
          <Film size={16} aria-hidden="true" /> Ma vidéo
        </label>
        <label htmlFor="rl-photo" className="flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-full border border-[var(--cacao)] text-sm font-bold text-[var(--cacao)]">Ma photo</label>
      </div>
      <input id="rl-video" type="file" accept="video/*" multiple className="sr-only" onChange={(e) => { importClips(Array.from(e.target.files ?? []), true); e.target.value = ""; }} />
      <input id="rl-photo" type="file" accept="image/*" onChange={onPhoto} className="sr-only" />
      <span className={`text-xs ${muted}`}>Tes vidéos restent sur cet appareil : elles ne sont pas envoyées en ligne. Sur un autre appareil, il faudra les réimporter.</span>
      {f.bg === "video" && f.video && (
        clips[f.video.id]
          ? <PhotoControls url={clips[f.video.id].url} video value={f.photo_style ?? { ...DEFAULT_PHOTO, shape: "plein" }} onChange={(ps) => upd({ photo_style: ps })} shapes={false} frameRatio={9 / 16} />
          : <p role="alert" className="m-0 text-[13px] text-[var(--cacao)]">La vidéo « {f.video.name} » n&apos;est pas sur cet appareil : clique sur « Ma vidéo » pour la réimporter.</p>
      )}
      <div className="flex gap-2">
        <button type="button" onClick={() => upd({ bg: "color", video: null, photo_url: null, bg_color: null, tone: f.tone === "dark" ? "pink" : f.tone === "pink" ? "light" : "dark" })}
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
        <ColorRow id="r-bg" label="Couleur de fond" value={f.bg_color} onChange={(v) => upd({ bg_color: v, bg: "color", video: v ? null : f.video, photo_url: v ? null : f.photo_url })} look={look} />
        <ColorRow id="r-fg" label="Couleur du texte" value={f.text_color} onChange={(v) => upd({ text_color: v })} look={look} />
      </div>
    </div>
  );

  const chip = (on: boolean) => `min-h-10 rounded-full px-3.5 text-[13px] font-bold ${on ? "bg-[var(--cacao)] text-[var(--ivoire)]" : "border border-[var(--mocha)]/40 text-[var(--cacao)]"}`;
  const hasVideo = scenes.some((x) => x.video);
  const cues = f.captions ?? [];
  const anyCues = scenes.some((x) => x.video && x.captions?.length);
  const subsPanel = (
    <div className={`${panel} gap-3`}>
      <div className="flex flex-col gap-0.5">
        <h2 className={h2}>Sous-titres</h2>
        <span className={`text-[13px] ${muted}`}>Le studio écoute ta vidéo et écrit les sous-titres pour toi.</span>
      </div>
      {!hasVideo ? (
        <p className={`m-0 text-[13px] ${muted}`}>Ajoute une de tes vidéos (bouton « Ma vidéo ») pour créer des sous-titres automatiques.</p>
      ) : (
        <>
          {f.video ? (
            <button type="button" onClick={() => makeSubs(false)} disabled={subBusy != null}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full px-4 font-bold disabled:opacity-60 ${cues.length ? "min-h-10 border border-[var(--cacao)] text-[13px] text-[var(--cacao)]" : "min-h-[52px] bg-[var(--cacao)] text-[15px] text-[var(--ivoire)]"}`}>
              <Captions size={cues.length ? 15 : 18} aria-hidden="true" />
              {subBusy === i ? "J'écoute ta vidéo…" : cues.length ? "Recommencer les sous-titres" : "Sous-titrer ma vidéo"}
            </button>
          ) : (
            <p className={`m-0 text-[13px] ${muted}`}>Choisis une scène vidéo dans la bande « Tes scènes » pour la sous-titrer.</p>
          )}
          {scenes.filter((x) => x.video).length > 1 && !anyCues && (
            <button type="button" onClick={() => makeSubs(true)} disabled={subBusy != null} className="min-h-10 rounded-full px-4 text-[13px] font-bold text-[var(--cacao)] underline disabled:opacity-60">
              {subBusy != null && subBusy !== i ? `Scène ${subBusy + 1} en cours…` : "Sous-titrer toutes mes vidéos d'un coup"}
            </button>
          )}
          {subError && <p role="alert" className="m-0 text-[13px] text-[var(--cacao)]">{subError}</p>}

          {subs && anyCues && (
            <>
              <div className="flex flex-col gap-1.5">
                <span className={lbl}>Choisis ton style</span>
                <div role="group" aria-label="Style des sous-titres" className="grid grid-cols-3 gap-2">
                  {SUB_STYLES.map((st) => {
                    const on = subs.style === st.id;
                    const demo: SubCue = { id: "demo", words: [{ w: "tes", s: 0, e: 0 }, { w: "sous-titres", s: 0, e: 0 }], key: 1 };
                    return (
                      <button key={st.id} type="button" aria-pressed={on} onClick={() => pickSubStyle(st.id)} title={st.hint}
                        className={`flex flex-col items-stretch gap-1 rounded-xl bg-[var(--ivoire)] p-1.5 text-left text-[var(--cacao)] ${on ? "border-2 border-[var(--cacao)]" : "border border-[var(--mocha-light)]"}`}>
                        <span aria-hidden="true" className="relative block h-14 overflow-hidden rounded-lg" style={{ background: "#6B5A52" }}>
                          <span className="absolute left-1/2 top-1/2 block h-[480px] w-[270px] -translate-x-1/2 -translate-y-1/2 scale-[0.5]">
                            <SubtitleCue cue={demo} k={0} center subs={{ ...subs, style: st.id, size: 1, ...(on ? {} : { color: null }) }} look={look} />
                          </span>
                        </span>
                        <span className="text-xs font-bold leading-tight">{st.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className={`m-0 text-xs ${muted}`}>
                {isMovable(subs.style) ? "Fais glisser un sous-titre sur l'aperçu pour le placer. " : ""}Clique sur un sous-titre dans l&apos;aperçu pour corriger un mot.
              </p>
              <details open={customOpen} onToggle={(e) => setCustomOpen(e.currentTarget.open)} className="rounded-xl border border-[var(--mocha-light)] px-3 py-2">
                <summary className="min-h-9 cursor-pointer py-1.5 text-[13px] font-bold text-[var(--cacao)]">Personnaliser (taille, couleur, textes)</summary>
                <div className="flex flex-col gap-3 pb-2 pt-2">
                  <div className="flex items-center gap-2">
                    <label htmlFor="rl-subsize" className={`${lbl} w-14`}>Taille</label>
                    <input id="rl-subsize" type="range" min={0.7} max={1.4} step={0.05} value={subs.size} onChange={(e) => setSubs({ ...subs, size: Number(e.target.value) })} className="min-h-8 flex-1 accent-[var(--cacao)]" />
                  </div>
                  {subs.style !== "editorial" && (
                    <div className="flex flex-col gap-1.5">
                      <span className={lbl}>Place {isMovable(subs.style) ? "par défaut" : "à l'écran"}</span>
                      <div role="group" aria-label="Place des sous-titres" className="flex gap-1.5">
                        {(["haut", "milieu", "bas"] as const).map((p) => (
                          <button key={p} type="button" aria-pressed={subs.pos === p} onClick={() => setSubs({ ...subs, pos: p })} className={chip(subs.pos === p)}>{p[0].toUpperCase() + p.slice(1)}</button>
                        ))}
                      </div>
                    </div>
                  )}
                  <ColorRow id="rl-subcolor" look={look} value={subs.color} onChange={(v) => setSubs({ ...subs, color: v })}
                    label={{ contour: "Couleur du texte", bandeau: "Couleur du bandeau", marque: "Couleur du mot fort", surligneur: "Couleur du feutre", editorial: "Couleur du texte", citation: "Couleur du texte" }[subs.style]} />
                  {subs.style === "citation" && (
                    <label className="flex min-h-9 items-center gap-2 text-[13px]">
                      <input type="checkbox" checked={subs.quotes} onChange={(e) => setSubs({ ...subs, quotes: e.target.checked })} className="h-4 w-4 accent-[var(--cacao)]" />
                      Entre guillemets
                    </label>
                  )}
                  {f.video && cues.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <span className={lbl}>Textes de la scène {i + 1}</span>
                      <span className={`text-xs ${muted}`}>Corrige un mot si besoin. Le mot foncé est le mot mis en avant : clique sur un autre pour le changer.</span>
                      <ol className="m-0 flex max-h-[420px] list-none flex-col gap-2 overflow-y-auto p-0">
                        {cues.map((c, ci) => (
                          <li key={c.id} id={`cue-${c.id}`} className={`flex flex-col gap-1.5 rounded-xl p-2 ${ci === focusCue ? "border-2 border-[var(--cacao)]" : "border border-[var(--mocha-light)]"}`}
                            onFocusCapture={() => setFocusCue(ci)} onClick={() => setFocusCue(ci)}>
                            <div className="flex items-center gap-2">
                              <span className={`w-10 flex-none text-[11px] ${muted}`}>{fmtS(Math.round((cueStart(c) - f.video!.start) * 10) / 10)}</span>
                              <input key={c.words.map((w) => w.w).join(" ")} type="text" aria-label={`Texte du sous-titre ${ci + 1}`} defaultValue={c.words.map((w) => w.w).join(" ")}
                                onBlur={(e) => { const nc = retime(c, e.target.value); if (nc !== c) updCues(cues.map((x, j) => (j === ci ? nc : x))); }}
                                className={`${field} min-w-0 flex-1 text-sm`} />
                              <button type="button" aria-label={`Supprimer le sous-titre ${ci + 1}`} onClick={(e) => { e.stopPropagation(); updCues(cues.filter((_, j) => j !== ci)); setFocusCue(Math.max(0, ci - 1)); }}
                                className="flex h-9 w-9 flex-none items-center justify-center rounded-full text-[var(--cacao)]"><X size={16} aria-hidden="true" /></button>
                            </div>
                            <div role="group" aria-label={`Mot mis en avant du sous-titre ${ci + 1}`} className="flex flex-wrap gap-1 pl-12">
                              {c.words.map((w, wi) => (
                                <button key={wi} type="button" aria-pressed={wi === c.key} onClick={() => updCues(cues.map((x, j) => (j === ci ? { ...x, key: wi } : x)))}
                                  className={`min-h-8 rounded-full px-2.5 text-xs ${wi === c.key ? "bg-[var(--cacao)] font-bold text-[var(--ivoire)]" : "border border-[var(--mocha-light)] text-[var(--cacao)]"}`}>{w.w}</button>
                              ))}
                            </div>
                          </li>
                        ))}
                      </ol>
                      <div className="flex flex-wrap gap-2">
                        {isMovable(subs.style) && cues.some((c) => c.x != null) && (
                          <button type="button" onClick={() => updCues(cues.map((c) => ({ ...c, x: null, y: null })))} className="min-h-9 rounded-full border border-[var(--mocha)]/40 px-3 text-xs text-[var(--cacao)]">Replacer tous les sous-titres</button>
                        )}
                        <button type="button" onClick={() => updCues(null)} className="min-h-9 rounded-full border border-[var(--mocha)]/40 px-3 text-xs text-[var(--cacao)]">Retirer les sous-titres de cette scène</button>
                      </div>
                    </div>
                  )}
                </div>
              </details>
            </>
          )}
        </>
      )}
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
      <span><strong>Pense à la musique :</strong> la vidéo garde seulement le son de tes vidéos (si tu l&apos;as gardé). Ajoute un son tendance dans Instagram au moment de publier, pour profiter de sa portée (et rester dans les règles des droits d&apos;auteur).</span>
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
      {notice && <p role="status" className="m-0 text-center text-sm text-[var(--cacao)]">{notice}</p>}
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
            {subs && x.video && x.captions?.map((c, ci) => (subs.style === "surligneur" ? HIGHLIGHT_STEPS : [1]).map((rv, st) => (
              <SubtitleExportFrame key={`${c.id}-${st}`} cue={c} k={ci} subs={subs} look={look} reveal={rv} innerRef={(el) => { layerRefs.current[`${k}-s${ci}-${st}`] = el; }} />
            )))}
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
    const tabs = ["Scène", "1. Style", "2. Fond", "Sous-titres", "3. Légende"];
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
        <div role="tabpanel">{[texts, stylePanel, bgPanel, subsPanel, captionPanel][mtab]}</div>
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
          {subsPanel}
          {validateBlock}
        </aside>
      </div>
    </div>
  );
}
