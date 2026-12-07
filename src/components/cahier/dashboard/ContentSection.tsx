"use client";

import { useState } from "react";
import { Plus, RefreshCw, Sparkles, X } from "lucide-react";
import { field, muted, textarea } from "@/components/studio/ui";
import type { PlanPart, PublicationContent, StudioPublication } from "@/types/studio";

const lbl = "text-[13px] font-bold uppercase tracking-[0.08em] text-[var(--mocha)]";
const small = "text-xs font-bold text-[var(--noir)]";
const NAMES = { carrousel: ["Contenu du carrousel", "Slide"], reel: ["Script du reel", "Scène"], story: ["Contenu de la story", "Visuel"] } as const;

/**
 * Contenu d'une publication dans le cahier de bord :
 * avant la création, le contenu préparé (slides, script, visuels), écrit gratuitement et modifiable ;
 * après, les textes créés dans le studio, modifiables aussi (la mise en page se fait dans le studio).
 */
export function ContentSection({ pub, onContent }: {
  pub: StudioPublication;
  /** save = false : le serveur a déjà enregistré, on met seulement l'écran à jour. */
  onContent: (content: PublicationContent, save: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [heading, part] = NAMES[pub.format];
  const toCreate = pub.status === "a_creer";
  const plan = pub.content?.plan?.parts ?? [];

  async function write() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/studio/publications/${pub.id}/plan`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      onContent(json.content, false);
    } catch (e) {
      setError((e as Error).message || "Le contenu n'a pas pu être écrit. Réessaie.");
    } finally {
      setBusy(false);
    }
  }

  const savePlan = (parts: PlanPart[]) => onContent({ ...pub.content, plan: parts.length ? { parts } : null }, true);

  // Avant la création : le contenu préparé.
  if (toCreate) {
    return (
      <section aria-labelledby="c-heading" className="flex flex-col gap-2.5 rounded-2xl border border-[var(--mocha-light)] bg-white p-4">
        <h3 id="c-heading" className={`${lbl} m-0`}>{heading}</h3>
        {!plan.length ? (
          <>
            <p className={`m-0 text-[13px] ${muted}`}>
              {pub.format === "reel"
                ? "Prépare ton script scène par scène : ce qui s'affiche, ce que tu dis, ce qu'on voit. "
                : `Prépare le contenu ${pub.format === "carrousel" ? "slide par slide" : "visuel par visuel"}. `}
              C&apos;est gratuit, tu peux tout modifier, et le studio suivra ce contenu à la création.
            </p>
            <button type="button" onClick={write} disabled={busy}
              className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-full bg-[var(--cacao)] px-5 text-sm font-bold text-[var(--ivoire)] disabled:opacity-60">
              <Sparkles size={16} aria-hidden="true" />
              {busy ? "J'écris…" : pub.format === "reel" ? "Écrire le script" : "Écrire le contenu"}
            </button>
            <button type="button" onClick={() => savePlan([{ title: "", text: "" }])} className="self-start text-[13px] text-[var(--cacao)] underline">
              Ou l&apos;écrire moi-même
            </button>
          </>
        ) : (
          <>
            <p className={`m-0 text-xs ${muted}`}>Modifie ce que tu veux : le studio suivra ce contenu quand tu le créeras.</p>
            <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
              {plan.map((p, k) => (
                <PlanRow key={`${k}:${p.title}:${p.text}:${p.say ?? ""}`} part={p} name={`${part} ${k + 1}`} reel={pub.format === "reel"}
                  onChange={(np) => savePlan(plan.map((x, j) => (j === k ? np : x)))}
                  onRemove={() => savePlan(plan.filter((_, j) => j !== k))} />
              ))}
            </ol>
            <div className="flex flex-wrap gap-2">
              {plan.length < 12 && (
                <button type="button" onClick={() => savePlan([...plan, { title: "", text: "", ...(pub.format === "reel" ? { say: "" } : {}) }])}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--mocha)]/40 px-3.5 text-[13px] text-[var(--cacao)]">
                  <Plus size={14} aria-hidden="true" /> Ajouter {pub.format === "reel" ? "une scène" : pub.format === "carrousel" ? "une slide" : "un visuel"}
                </button>
              )}
              <button type="button" onClick={() => { if (confirm("Réécrire tout le contenu ? Tes modifications seront remplacées.")) write(); }} disabled={busy}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--mocha)]/40 px-3.5 text-[13px] text-[var(--cacao)] disabled:opacity-60">
                <RefreshCw size={14} aria-hidden="true" /> {busy ? "J'écris…" : "Tout réécrire"}
              </button>
            </div>
          </>
        )}
        {error && <p role="alert" className="m-0 text-[13px] text-[var(--cacao)]">{error}</p>}
      </section>
    );
  }

  // Après la création : les textes du studio.
  const c = pub.content ?? {};
  const items = pub.format === "carrousel"
    ? (c.slides ?? []).map((s) => ({ title: s.title, text: s.body }))
    : (pub.format === "reel" ? c.scenes ?? [] : c.frames ?? []).map((s) => ({ title: s.title, text: s.sub }));
  const saveItem = (k: number, v: { title: string; text: string }) => {
    if (pub.format === "carrousel") onContent({ ...c, slides: (c.slides ?? []).map((s, j) => (j === k ? { ...s, title: v.title, body: v.text } : s)) }, true);
    else if (pub.format === "reel") onContent({ ...c, scenes: (c.scenes ?? []).map((s, j) => (j === k ? { ...s, title: v.title, sub: v.text } : s)) }, true);
    else onContent({ ...c, frames: (c.frames ?? []).map((s, j) => (j === k ? { ...s, title: v.title, sub: v.text } : s)) }, true);
  };
  const said = plan.filter((p) => p.say);

  return (
    <section aria-labelledby="c-heading" className="flex flex-col gap-2.5 rounded-2xl border border-[var(--mocha-light)] bg-white p-4">
      <h3 id="c-heading" className={`${lbl} m-0`}>{pub.format === "reel" ? "Textes du reel" : heading}</h3>
      {!items.length ? (
        <p className={`m-0 text-[13px] ${muted}`}>Pas encore de texte : ouvre ce contenu dans le studio.</p>
      ) : (
        <>
          <p className={`m-0 text-xs ${muted}`}>Corrige les textes ici. La mise en page, les photos et les couleurs se changent dans le studio.</p>
          <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
            {items.map((it, k) => (
              <TextRow key={`${k}:${it.title}:${it.text}`} name={`${part} ${k + 1}`} value={it} second={pub.format === "carrousel" ? "Texte" : "Petit texte"} onChange={(v) => saveItem(k, v)} />
            ))}
          </ol>
        </>
      )}
      {pub.format === "reel" && said.length > 0 && (
        <details className="rounded-xl bg-[var(--sable)] px-3 py-2">
          <summary className="min-h-9 cursor-pointer py-1.5 text-[13px] font-bold text-[var(--cacao)]">Ton script à dire face caméra</summary>
          <ol className="m-0 flex flex-col gap-1.5 py-2 pl-5 text-[13px]">
            {plan.map((p, k) => p.say && <li key={k}>{p.say}{p.text && <span className={`block text-xs ${muted}`}>On voit : {p.text}</span>}</li>)}
          </ol>
        </details>
      )}
    </section>
  );
}

function PlanRow({ part, name, reel, onChange, onRemove }: { part: PlanPart; name: string; reel: boolean; onChange: (p: PlanPart) => void; onRemove: () => void }) {
  const [d, setD] = useState(part);
  const commit = () => { if (d.title !== part.title || d.text !== part.text || (d.say ?? "") !== (part.say ?? "")) onChange(d); };
  const id = name.replace(/\s/g, "-");
  return (
    <li className="flex flex-col gap-1.5 rounded-xl border border-[var(--mocha-light)] p-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-bold text-[var(--cacao)]">{name}</span>
        <button type="button" onClick={onRemove} aria-label={`Supprimer : ${name}`} className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--cacao)]"><X size={16} aria-hidden="true" /></button>
      </div>
      <label htmlFor={`${id}-t`} className={small}>{reel ? "Texte à l'écran" : "Titre"}</label>
      <input id={`${id}-t`} type="text" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} onBlur={commit} className={`${field} text-sm`} />
      {reel && (
        <>
          <label htmlFor={`${id}-s`} className={small}>Ce que tu dis</label>
          <textarea id={`${id}-s`} rows={2} value={d.say ?? ""} onChange={(e) => setD({ ...d, say: e.target.value })} onBlur={commit} className={`${textarea} resize-y text-sm`} />
        </>
      )}
      <label htmlFor={`${id}-x`} className={small}>{reel ? "Ce qu'on voit" : "Texte"}</label>
      <textarea id={`${id}-x`} rows={reel ? 1 : 2} value={d.text} onChange={(e) => setD({ ...d, text: e.target.value })} onBlur={commit} className={`${textarea} resize-y text-sm`} />
    </li>
  );
}

function TextRow({ name, value, second, onChange }: { name: string; value: { title: string; text: string }; second: string; onChange: (v: { title: string; text: string }) => void }) {
  const [d, setD] = useState(value);
  const commit = () => { if (d.title !== value.title || d.text !== value.text) onChange(d); };
  const id = name.replace(/\s/g, "-");
  return (
    <li className="flex flex-col gap-1.5 rounded-xl border border-[var(--mocha-light)] p-2.5">
      <span className="text-[13px] font-bold text-[var(--cacao)]">{name}</span>
      <label htmlFor={`${id}-t`} className={small}>Titre</label>
      <input id={`${id}-t`} type="text" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} onBlur={commit} className={`${field} text-sm`} />
      <label htmlFor={`${id}-x`} className={small}>{second}</label>
      <textarea id={`${id}-x`} rows={2} value={d.text} onChange={(e) => setD({ ...d, text: e.target.value })} onBlur={commit} className={`${textarea} resize-y text-sm`} />
    </li>
  );
}
