"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRightLeft, Archive, Sparkles, Wand2, X } from "lucide-react";
import { field, muted, textarea } from "@/components/studio/ui";
import { DAY_NAMES, FORMAT_LABEL, MONTH_NAMES, OBJECTIVES, kpiFor, parseDate } from "@/lib/studio/constants";
import { STATUS_STYLE } from "@/lib/studio/theme";
import type { PublicationContent, StudioPillar, StudioPublication } from "@/types/studio";
import { ContentSection } from "./ContentSection";

type Patch = Partial<Pick<StudioPublication, "title" | "hook" | "cta" | "visual_idea" | "pillar" | "objective" | "format" | "problem" | "key_message">>;

export function DetailSheet({ pub, pillars, problems, messages, busy, onClose, onPatch, onContent, onSwapIdea, onMove, onReserve }: {
  pub: StudioPublication;
  pillars: StudioPillar[];
  problems: string[];
  messages: string[];
  busy: string | null;
  onClose: () => void;
  onPatch: (patch: Patch) => void;
  onContent: (content: PublicationContent, save: boolean) => void;
  onSwapIdea: () => void;
  onMove: () => void;
  onReserve: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState(pub);
  const [prevId, setPrevId] = useState(pub.id + pub.updated_at);
  if (prevId !== pub.id + pub.updated_at) {
    setPrevId(pub.id + pub.updated_at);
    setDraft(pub);
  }
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pub.id, onClose]);

  const d = parseDate(pub.scheduled_date);
  const toCreate = pub.status === "a_creer";
  const st = STATUS_STYLE[pub.status];
  const studioHref = `/dashboard/studio/${pub.format}/${pub.id}`;
  const text = (k: "title" | "hook" | "cta" | "visual_idea", label: string, rows: number) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`d-${k}`} className="text-[13px] font-bold uppercase tracking-[0.08em] text-[var(--mocha)]">{label}</label>
      <textarea id={`d-${k}`} rows={rows} value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
        onBlur={() => draft[k] !== pub[k] && onPatch({ [k]: draft[k] })} className={`${textarea} resize-y text-sm`} />
    </div>
  );
  const select = (k: "pillar" | "objective" | "format" | "problem" | "key_message", label: string, options: { value: string; label: string }[], disabled = false) => (
    <div className="flex min-w-0 flex-[1_1_160px] flex-col gap-1.5">
      <label htmlFor={`d-${k}`} className="text-[13px] font-bold uppercase tracking-[0.08em] text-[var(--mocha)]">{label}</label>
      <select id={`d-${k}`} value={pub[k] ?? ""} disabled={disabled} onChange={(e) => onPatch({ [k]: e.target.value } as Patch)} className={`${field} text-sm disabled:opacity-60`}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
  const withCurrent = (list: string[], cur?: string) => [...new Set([...(cur ? [cur] : []), ...list])];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="d-heading" tabIndex={-1} onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-[520px] flex-col gap-4 overflow-y-auto bg-[var(--ivoire)] p-6 shadow-2xl outline-none">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className={`text-sm ${muted}`}>{DAY_NAMES[d.getDay()]} {d.getDate()} {MONTH_NAMES[d.getMonth()]} · {pub.scheduled_time}</span>
            <h2 id="d-heading" className="m-0 font-serif text-[26px] font-semibold leading-tight text-[var(--cacao)]">{pub.title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer le détail" className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-full text-[var(--cacao)]">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="rounded-full border border-[var(--mocha-light)] px-2.5 py-1" style={{ background: st.bg, color: st.fg }}>{st.label}</span>
          <span className="rounded-full bg-[var(--sable)] px-2.5 py-1 text-[var(--cacao)]">{pub.platforms.join(", ")}</span>
          <span className="rounded-full bg-[var(--sable)] px-2.5 py-1 text-[var(--cacao)]">À suivre : {kpiFor(pub.format, pub.objective)}</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {studioHref ? (
            <Link href={studioHref} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--cacao)] px-5 text-sm font-bold text-[var(--ivoire)]">
              <Wand2 size={16} aria-hidden="true" />
              {toCreate ? "Créer dans le studio" : "Ouvrir dans le studio"}
            </Link>
          ) : (
            <p className={`m-0 rounded-xl bg-[var(--sable)] p-3 text-[13px] ${muted}`}>Un reel se filme avec ton téléphone : suis l&apos;accroche et l&apos;idée de visuel ci-dessous.</p>
          )}
          {toCreate && (
            <button type="button" onClick={onSwapIdea} disabled={!!busy} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--cacao)] px-4 text-sm font-bold text-[var(--cacao)] disabled:opacity-50">
              <Sparkles size={16} aria-hidden="true" />
              {busy === "swap" ? "Nouvelle idée…" : "Proposer une autre idée"}
            </button>
          )}
          <button type="button" onClick={onMove} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--mocha)]/40 px-4 text-sm text-[var(--cacao)]">
            <ArrowRightLeft size={16} aria-hidden="true" />
            Déplacer
          </button>
          {toCreate && (
            <button type="button" onClick={onReserve} disabled={!!busy} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--mocha)]/40 px-4 text-sm text-[var(--cacao)] disabled:opacity-50">
              <Archive size={16} aria-hidden="true" />
              Mettre en réserve
            </button>
          )}
        </div>

        {text("title", "Sujet", 2)}
        {text("hook", "Accroche", 2)}
        {text("visual_idea", "Idée de visuel", 3)}
        {text("cta", "Appel à l'action", 2)}
        <ContentSection pub={pub} onContent={onContent} />
        <div className="flex flex-wrap gap-3">
          {select("pillar", "Pilier", pillars.map((p) => ({ value: p.name, label: p.name })))}
          {select("format", "Format", (["carrousel", "story", "reel"] as const).map((f) => ({ value: f, label: FORMAT_LABEL[f] })), !toCreate)}
        </div>
        {select("objective", "Objectif", OBJECTIVES.map((o) => ({ value: o, label: o })))}
        {select("problem", "Problème ou objection traité", [{ value: "", label: "Aucun" }, ...withCurrent(problems, pub.problem).map((p) => ({ value: p, label: p }))])}
        {select("key_message", "Message clé", [{ value: "", label: "Aucun" }, ...withCurrent(messages, pub.key_message).map((m) => ({ value: m, label: m }))])}
        <p className={`m-0 text-xs ${muted}`}>Tes modifications sont enregistrées automatiquement.</p>
      </div>
    </div>
  );
}
