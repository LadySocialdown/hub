"use client";

import { card, muted } from "@/components/studio/ui";
import { DAY_SHORT, FORMAT_LABEL } from "@/lib/studio/constants";
import { STATUS_STYLE, pillarColor } from "@/lib/studio/theme";
import type { TempsFort } from "@/types/cahier";
import type { StudioPillar, StudioPublication } from "@/types/studio";
import { h2 } from "../ui";

export type Placing = { kind: "pub" | "idea"; id: string; title: string } | null;

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function MonthCalendar({ month, monthName, pubs, pillars, tempsForts, today, placing, selectedId, onSelect, onDrop, onCancelPlacing }: {
  month: string;
  monthName: string;
  pubs: StudioPublication[];
  pillars: StudioPillar[];
  tempsForts: TempsFort[];
  today: string;
  placing: Placing;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onDrop: (payload: { kind: "pub" | "idea"; id: string }, date: string) => void;
  onCancelPlacing: () => void;
}) {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  const last = new Date(y, m, 0);
  const end = new Date(last);
  end.setDate(last.getDate() + ((7 - last.getDay()) % 7));
  const days: string[] = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) days.push(iso(d));

  const byDay = new Map<string, StudioPublication[]>();
  for (const p of pubs) byDay.set(p.scheduled_date, [...(byDay.get(p.scheduled_date) ?? []), p]);
  const pIndex = (name: string) => Math.max(0, pillars.findIndex((p) => p.name === name));
  const tfOf = (d: string) => tempsForts.find((t) => t.date === d)?.label;

  const readDrop = (e: React.DragEvent) => {
    const raw = e.dataTransfer.getData("text/plain");
    const [kind, id] = raw.split(":");
    return (kind === "pub" || kind === "idea") && id ? { kind, id } as const : null;
  };

  const pubCard = (p: StudioPublication, compact = false) => {
    const col = pillarColor(pIndex(p.pillar));
    const st = STATUS_STYLE[p.status];
    return (
      <button
        key={p.id}
        type="button"
        draggable
        onDragStart={(e) => { e.dataTransfer.setData("text/plain", `pub:${p.id}`); e.dataTransfer.effectAllowed = "move"; }}
        onClick={() => onSelect(p.id)}
        aria-pressed={selectedId === p.id}
        className={`flex w-full cursor-grab flex-col gap-1 rounded-xl bg-white p-2 text-left text-[var(--cacao)] shadow-[0_2px_8px_rgba(90,62,54,0.08)] ${selectedId === p.id ? "outline outline-2 outline-[var(--cacao)]" : ""}`}
        style={{ borderLeft: `4px solid ${col.bg}` }}
      >
        <span className="flex flex-wrap gap-x-1.5 text-[11px] font-bold text-[var(--mocha)]"><span className="uppercase tracking-[0.06em]">{p.pillar}</span><span>{FORMAT_LABEL[p.format]}</span></span>
        <span className={`${compact ? "line-clamp-3" : ""} text-[13px] font-medium leading-snug`}>{p.title}</span>
        {p.status !== "a_creer" && <span className="self-start rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: st.bg, color: st.fg, border: "1px solid var(--mocha-light)" }}>{st.label}</span>}
      </button>
    );
  };

  const cell = (d: string, mobile = false) => {
    const inMonth = d.slice(0, 7) === month;
    const list = byDay.get(d) ?? [];
    const tf = tfOf(d);
    const past = d < today;
    const dt = new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8)));
    const canPlace = !!placing && inMonth && !(placing.kind === "pub" && list.some((p) => p.id === placing.id));
    return (
      <div
        key={d}
        onDragOver={(e) => { if (inMonth) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; } }}
        onDrop={(e) => { e.preventDefault(); const p = readDrop(e); if (p && inMonth) onDrop(p, d); }}
        className={`flex min-h-[120px] flex-col gap-1.5 rounded-[14px] p-2 ${inMonth ? "bg-[var(--sable)]" : "bg-transparent opacity-40"} ${past && inMonth ? "opacity-70" : ""} ${d === today ? "ring-2 ring-[var(--cacao)]" : ""} ${mobile ? "min-h-0" : ""}`}
      >
        <span className="flex items-center justify-between gap-1">
          <span className="text-xs font-bold text-[var(--cacao)]">{mobile ? `${DAY_SHORT[dt.getDay()]} ${dt.getDate()}` : dt.getDate()}</span>
          {tf && <span className="truncate rounded-full bg-[var(--cacao)] px-2 py-0.5 text-[10px] font-bold text-[var(--ivoire)]" title={tf}>{tf}</span>}
        </span>
        {inMonth && list.map((p) => pubCard(p, !mobile))}
        {canPlace ? (
          <button type="button" onClick={() => onDrop({ kind: placing.kind, id: placing.id }, d)}
            className="mt-auto min-h-10 rounded-xl border border-dashed border-[var(--cacao)] bg-white text-[13px] font-bold text-[var(--cacao)]">
            Placer ici
          </button>
        ) : inMonth && !list.length && !mobile ? (
          <span className={`mt-auto text-[11px] ${muted}`}>Jour libre</span>
        ) : null}
      </div>
    );
  };

  return (
    <section aria-labelledby="t-cal" className={`${card} flex flex-col gap-4 p-6`}>
      <div className="flex flex-col gap-1">
        <h2 id="t-cal" className={h2}>Ta ligne éditoriale de {monthName}</h2>
        <p className={`m-0 text-sm ${muted}`}>
          Glisse une publication sur un autre jour pour la déplacer (sur un jour déjà pris, les deux s&apos;échangent). Clique dessus pour voir son détail, changer d&apos;idée ou la mettre en réserve.
        </p>
      </div>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Légende des piliers">
        {pillars.map((p, i) => {
          const col = pillarColor(i);
          return <li key={p.name} className="rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: col.bg, color: col.fg }}>{p.name}</li>;
        })}
        <li className="rounded-full bg-[var(--cacao)] px-2.5 py-0.5 text-xs font-bold text-[var(--ivoire)]">Temps fort</li>
      </ul>
      {placing && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-[var(--cacao)] px-4 py-3 text-sm text-[var(--ivoire)]">
          <span>Choisis un jour pour placer « {placing.title} »</span>
          <button type="button" onClick={onCancelPlacing} className="min-h-10 rounded-full border border-[var(--ivoire)] px-4 font-bold">Annuler</button>
        </div>
      )}
      <div className="hidden grid-cols-7 gap-2 md:grid">
        {WEEKDAYS.map((w) => <span key={w} className={`px-1 text-xs font-bold uppercase tracking-[0.08em] ${muted}`}>{DAY_SHORT[w]}</span>)}
        {days.map((d) => cell(d))}
      </div>
      <div className="flex flex-col gap-2 md:hidden">
        {days.filter((d) => d.slice(0, 7) === month && (placing || byDay.has(d) || tfOf(d))).map((d) => cell(d, true))}
      </div>
    </section>
  );
}
