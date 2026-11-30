"use client";

import { useState } from "react";
import { CalendarPlus, Trash2 } from "lucide-react";
import { card, field, muted } from "@/components/studio/ui";
import { pillarColor } from "@/lib/studio/theme";
import type { CahierIdea } from "@/types/cahier";
import type { StudioPillar } from "@/types/studio";
import { h2 } from "../ui";

export function IdeaReserve({ ideas, pillars, draftPillar, onAdd, onPlan, onDelete }: {
  ideas: CahierIdea[];
  pillars: StudioPillar[];
  draftPillar: string;
  onAdd: (title: string, pillar: string) => Promise<boolean>;
  onPlan: (idea: CahierIdea) => void;
  onDelete: (id: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [pillar, setPillar] = useState(draftPillar || pillars[0]?.name || "");
  const [prev, setPrev] = useState(draftPillar);
  if (draftPillar !== prev) {
    setPrev(draftPillar);
    if (draftPillar) setPillar(draftPillar);
  }
  const add = async () => {
    if (!title.trim()) return;
    if (await onAdd(title.trim(), pillar)) setTitle("");
  };
  const pIndex = (name: string) => Math.max(0, pillars.findIndex((p) => p.name === name));

  return (
    <section id="reserve" aria-labelledby="t-reserve" className={`${card} flex flex-col gap-4 p-6`}>
      <div className="flex flex-col gap-1">
        <h2 id="t-reserve" className={`${h2} text-[26px]`}>Mes idées en réserve</h2>
        <p className={`m-0 text-sm ${muted}`}>Note une idée dès qu&apos;elle arrive, puis glisse-la sur un jour du calendrier.</p>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="idea-title" className="text-sm font-bold">Nouvelle idée</label>
        <input id="idea-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="Ex. : les 3 fleurs qui tiennent le plus longtemps" className={field} />
        <div className="flex gap-2">
          <label htmlFor="idea-pillar" className="sr-only">Pilier de l&apos;idée</label>
          <select id="idea-pillar" value={pillar} onChange={(e) => setPillar(e.target.value)} className={`${field} min-w-0 flex-1`}>
            {pillars.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
          </select>
          <button type="button" onClick={add} disabled={!title.trim()} className="min-h-11 flex-none rounded-full bg-[var(--cacao)] px-4 text-sm font-bold text-[var(--ivoire)] disabled:opacity-50">
            Ajouter à la réserve
          </button>
        </div>
      </div>
      {!ideas.length && <p className={`m-0 text-sm ${muted}`}>Ta réserve est vide pour l&apos;instant.</p>}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {ideas.map((it) => {
          const col = pillarColor(pIndex(it.pillar));
          return (
            <li key={it.id} draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", `idea:${it.id}`); e.dataTransfer.effectAllowed = "move"; }}
              className="flex cursor-grab flex-col gap-2 rounded-[14px] bg-[var(--sable)] p-3.5">
              <span className="flex flex-wrap items-center gap-2">
                <span className="rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: col.bg, color: col.fg }}>{it.pillar}</span>
                <span className={`text-xs ${muted}`}>{it.source}</span>
              </span>
              <span className="text-sm font-medium">{it.title}</span>
              <span className="flex gap-2">
                <button type="button" onClick={() => onPlan(it)} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--cacao)] px-3.5 text-[13px] font-bold text-[var(--cacao)]">
                  <CalendarPlus size={14} aria-hidden="true" />
                  Planifier
                </button>
                <button type="button" onClick={() => onDelete(it.id)} className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[13px] text-[var(--mocha)]">
                  <Trash2 size={14} aria-hidden="true" />
                  Supprimer
                </button>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
