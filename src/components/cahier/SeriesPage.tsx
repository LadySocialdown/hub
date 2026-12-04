"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { card, field, muted } from "@/components/studio/ui";
import { OBJECTIVES } from "@/lib/cahier/plan";
import { SERIES_TEMPLATES, seriesDates } from "@/lib/cahier/series";
import { DAY_NAMES, DAY_SHORT, FORMAT_LABEL, MONTH_NAMES, MONTH_SHORT, parseDate } from "@/lib/studio/constants";
import { pillarColor } from "@/lib/studio/theme";
import type { CahierSeries } from "@/types/cahier";
import type { StudioPillar } from "@/types/studio";
import { ChipList, PageIntro, SaveBadge, h2, useDebouncedSave } from "./ui";

const DAYS = [1, 2, 3, 4, 5, 6, 0];
type Episode = { series_id: string; date: string; title: string };

function SeriesCard({ s, pillars, episodes, onChange, onDelete, pubDays, today }: {
  pubDays: number[];
  today: string;
  s: CahierSeries;
  pillars: StudioPillar[];
  episodes: Episode[];
  onChange: (next: CahierSeries) => void;
  onDelete: () => void;
}) {
  const { state, save } = useDebouncedSave(`/api/cahier/series/${s.id}`);
  const [ai, setAi] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const update = (patch: Partial<CahierSeries>) => {
    const next = { ...s, ...patch };
    onChange(next);
    save(next);
  };
  async function suggest() {
    setAi(true);
    setError(null);
    try {
      const res = await fetch("/api/cahier/suggest", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "episodes", series: { name: s.name, description: s.description, format: FORMAT_LABEL[s.format], pillar: s.pillar, ideas: s.ideas } }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      update({ ideas: [...s.ideas, ...(json.episodes as string[]).filter((x) => !s.ideas.includes(x))] });
    } catch (e) {
      setError((e as Error).message || "La suggestion n'a pas abouti.");
    } finally {
      setAi(false);
    }
  }
  const pi = Math.max(0, pillars.findIndex((p) => p.name === s.pillar));
  const id = s.id.slice(0, 8);

  return (
    <article aria-labelledby={`s-${id}`} className={`flex flex-col gap-4 rounded-[20px] border border-[var(--mocha-light)] bg-[var(--sable)] p-5 ${s.active ? "" : "opacity-60"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-1.5">
          <label htmlFor={`s-${id}`} className="sr-only">Nom de la série</label>
          <input id={`s-${id}`} type="text" value={s.name} onChange={(e) => update({ name: e.target.value })} className={`${field} bg-white font-serif text-xl font-semibold text-[var(--cacao)]`} />
          <label htmlFor={`sd-${id}`} className="sr-only">Description de la série</label>
          <input id={`sd-${id}`} type="text" value={s.description} onChange={(e) => update({ description: e.target.value })} placeholder="En une phrase, ce que ta série apporte" className={`${field} bg-white text-sm`} />
        </div>
        <div className="flex items-center gap-2">
          <SaveBadge state={state} />
          <button type="button" aria-pressed={s.active} onClick={() => update({ active: !s.active })}
            className={`min-h-10 rounded-full px-4 text-[13px] font-bold ${s.active ? "bg-[var(--cacao)] text-[var(--ivoire)]" : "border border-[var(--mocha)]/40 text-[var(--cacao)]"}`}>
            {s.active ? "Active" : "En pause"}
          </button>
          <button type="button" onClick={onDelete} aria-label={`Supprimer la série ${s.name}`} className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--mocha)]">
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-bold">Jour</span>
        <div role="group" aria-label="Jour de la série" className="flex flex-wrap gap-1.5">
          {DAYS.map((d) => (
            <button key={d} type="button" aria-pressed={s.weekday === d} onClick={() => update({ weekday: d })}
              className={`min-h-10 min-w-11 rounded-[10px] px-2 text-[13px] font-bold ${s.weekday === d ? "bg-[var(--cacao)] text-[var(--ivoire)]" : pubDays.includes(d) ? "border border-[var(--mocha-light)] bg-white text-[var(--cacao)]" : "border border-dashed border-[var(--mocha-light)] bg-transparent text-[var(--mocha)]"}`}>
              {DAY_SHORT[d]}
            </button>
          ))}
        </div>
        <span className="mt-1.5 text-[13px] font-bold">Rythme</span>
        <div role="group" aria-label="Rythme de la série" className="flex flex-wrap gap-1.5">
          {([["hebdo", "Chaque semaine"], ["bimensuel", "2 fois par mois"], ["mensuel", "1 fois par mois"]] as const).map(([v, l]) => {
            const on = (s.frequency ?? "hebdo") === v;
            return (
              <button key={v} type="button" aria-pressed={on} onClick={() => update({ frequency: v, month_weeks: v === "bimensuel" ? [1, 3] : v === "mensuel" ? [1] : [] })}
                className={`min-h-10 rounded-full px-3.5 text-[13px] font-bold ${on ? "bg-[var(--cacao)] text-[var(--ivoire)]" : "border border-[var(--mocha-light)] bg-white text-[var(--cacao)]"}`}>
                {l}
              </button>
            );
          })}
        </div>
        {s.frequency === "mensuel" && (
          <label className="flex flex-wrap items-center gap-2 text-[13px]">
            Le
            <select value={s.month_weeks?.[0] ?? 1} onChange={(e) => update({ month_weeks: [Number(e.target.value)] })} className={`${field} bg-white py-1 text-[13px]`} style={{ width: "auto" }}>
              {[[1, "1er"], [2, "2e"], [3, "3e"], [4, "4e"], [-1, "dernier"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            {DAY_NAMES[s.weekday].toLowerCase()} du mois
          </label>
        )}
        {s.frequency === "bimensuel" && (
          <label className="flex flex-wrap items-center gap-2 text-[13px]">
            Les
            <select value={(s.month_weeks ?? [1, 3]).join(",")} onChange={(e) => update({ month_weeks: e.target.value.split(",").map(Number) })} className={`${field} bg-white py-1 text-[13px]`} style={{ width: "auto" }}>
              <option value="1,3">1er et 3e</option>
              <option value="2,4">2e et 4e</option>
            </select>
            {DAY_NAMES[s.weekday].toLowerCase()}s du mois
          </label>
        )}
        {!pubDays.includes(s.weekday) && (
          <p className="m-0 text-[13px] text-[var(--mocha)]">Ce jour n&apos;est pas dans ta semaine type : l&apos;épisode prendra la place de ta publication la plus proche, sans en ajouter une.</p>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        {([
          ["format", "Format", (["carrousel", "story", "reel"] as const).map((f) => [f, FORMAT_LABEL[f]])],
          ["pillar", "Pilier", pillars.map((p) => [p.name, p.name])],
          ["objective", "Objectif", OBJECTIVES.map((o) => [o, o])],
        ] as const).map(([k, label, opts]) => (
          <div key={k} className="flex min-w-0 flex-[1_1_160px] flex-col gap-1.5">
            <label htmlFor={`${k}-${id}`} className="text-[13px] font-bold">{label}</label>
            <select id={`${k}-${id}`} value={s[k]} onChange={(e) => update({ [k]: e.target.value } as Partial<CahierSeries>)} className={`${field} bg-white text-sm`}>
              {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
        ))}
      </div>
      <span className="self-start rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: pillarColor(pi).bg, color: pillarColor(pi).fg }}>{s.pillar}</span>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13px] font-bold">Pistes d&apos;épisodes (modifiables)</span>
          <button type="button" onClick={suggest} disabled={ai} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--cacao)] px-3.5 text-[13px] text-[var(--cacao)] disabled:opacity-50">
            <Sparkles size={14} aria-hidden="true" />
            {ai ? "Recherche…" : "Proposer des épisodes"}
          </button>
        </div>
        {error && <p role="alert" className="m-0 text-[13px] text-[var(--cacao)]">{error}</p>}
        <ChipList id={`ep-${id}`} items={s.ideas} onChange={(v) => update({ ideas: v })} addLabel={`Ajouter une piste pour ${s.name}`} placeholder="Ex. : la question la plus posée ce mois-ci" />
        <p className={`m-0 text-[13px] ${muted}`}>Ton cahier de bord pioche dans ces pistes pour écrire chaque épisode.</p>
      </div>

      {(() => {
        // Prochaines dates selon le rythme, avec l'épisode du calendrier de la même semaine s'il existe.
        const weekKey = (iso: string) => { const d = parseDate(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toDateString(); };
        const [y, m] = today.split("-").map(Number);
        const months = [0, 1, 2].map((k) => { const d = new Date(y, m - 1 + k, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; });
        const dates = months.flatMap((mo) => seriesDates(mo, s)).filter((d) => d >= today).slice(0, 4);
        if (!s.active || !dates.length) return null;
        return (
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-bold">Prochains épisodes</span>
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {dates.map((iso) => {
                const ep = episodes.find((e) => weekKey(e.date) === weekKey(iso));
                const d = parseDate(ep?.date ?? iso);
                return (
                  <li key={iso} className="flex gap-2.5 rounded-xl bg-white px-3 py-2 text-sm">
                    <span className="w-[92px] flex-none font-bold">{DAY_SHORT[d.getDay()]} {d.getDate()} {MONTH_SHORT[d.getMonth()]}</span>
                    {ep ? <span>{ep.title}</span> : <span className={muted}>Pas encore dans ton calendrier</span>}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })()}
    </article>
  );
}

export function SeriesPage({ initial, pillars, month, monthTotal, episodes, pubDays, today }: {
  pubDays: number[];
  today: string;
  initial: CahierSeries[];
  pillars: StudioPillar[];
  month: string;
  monthTotal: number;
  episodes: Episode[];
}) {
  const [list, setList] = useState(initial);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const monthName = MONTH_NAMES[Number(month.slice(5)) - 1];
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  async function refresh() {
    if (!window.confirm(`Tes idées à venir de ${monthName} qui ne sont pas encore créées seront recalculées. Continuer ?`)) return;
    setSyncing(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/cahier/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ month, replace: true }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setNotice("Ton calendrier est à jour.");
      router.refresh();
    } catch (e) {
      setError((e as Error).message || "La mise à jour n'a pas abouti.");
    } finally {
      setSyncing(false);
    }
  }
  const active = list.filter((s) => s.active);
  const reserved = active.reduce((n, s) => n + seriesDates(month, s).length, 0);

  async function create(body: { template?: string; name?: string }) {
    setError(null);
    try {
      const res = await fetch("/api/cahier/series", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setList((l) => [...l, json as CahierSeries]);
      setDraft("");
    } catch (e) {
      setError((e as Error).message || "La série n'a pas pu être créée.");
    }
  }
  async function remove(s: CahierSeries) {
    if (!window.confirm(`Supprimer la série « ${s.name} » ? Ses épisodes pas encore créés seront retirés du calendrier.`)) return;
    setList((l) => l.filter((x) => x.id !== s.id));
    await fetch(`/api/cahier/series/${s.id}`, { method: "DELETE" }).catch(() => setError("La suppression n'a pas abouti."));
  }

  return (
    <div className="flex flex-col gap-6">
      <PageIntro kicker="Séries" title="Tes rendez-vous" italic="récurrents"
        text="Une série revient chaque semaine au même moment : ton audience l'attend, et tu as moins à inventer. Ton cahier de bord réserve leurs places et écrit une idée nouvelle à chaque épisode." />
      {error && <p role="alert" className="m-0 text-sm text-[var(--cacao)]">{error}</p>}

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[2_1_640px] flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1 rounded-[20px] bg-[var(--cacao)] p-5 text-[var(--ivoire)]">
              <span className="text-[13px] font-bold uppercase tracking-[0.1em] text-[#F1E6DE]">Séries actives</span>
              <span className="font-serif text-[44px] font-bold leading-none">{active.length}</span>
            </div>
            <div className={`${card} flex flex-col gap-1 p-5`}>
              <span className="text-[13px] font-bold uppercase tracking-[0.1em] text-[var(--mocha)]">Places réservées en {monthName}</span>
              <span className="font-serif text-[44px] font-bold leading-none text-[var(--cacao)]">{reserved} / {monthTotal}</span>
              <span className={`text-[13px] ${muted}`}>
                {reserved > monthTotal / 2 ? "Au-delà de la moitié, ta ligne éditoriale manque de variété." : `Il reste ${Math.max(0, monthTotal - reserved)} places pour tes autres contenus.`}
              </span>
            </div>
          </div>
          <section aria-labelledby="t-series" className={`${card} flex flex-col gap-4 p-6`}>
            <h2 id="t-series" className={h2}>Mes séries</h2>
            {!list.length && <p className={`m-0 text-sm ${muted}`}>Tu n&apos;as pas encore de série. Pars d&apos;un modèle à droite, ou crée la tienne.</p>}
            {list.map((s) => (
              <SeriesCard key={s.id} s={s} pillars={pillars} pubDays={pubDays} today={today} episodes={episodes.filter((e) => e.series_id === s.id)}
                onChange={(next) => setList((l) => l.map((x) => (x.id === next.id ? next : x)))} onDelete={() => remove(s)} />
            ))}
            <p className={`m-0 text-[13px] ${muted}`}>Chaque épisode prend la place d&apos;une de tes publications prévues : ton rythme ne change pas.</p>
            <div className="flex flex-wrap items-center gap-3 rounded-[14px] bg-[var(--sable)] p-3.5">
              <span className="min-w-0 flex-[1_1_260px] text-[13px]">Tu as changé un jour ou un rythme ? Mets ton calendrier à jour : tes idées à venir sont recalculées, ce qui est déjà créé dans le studio ne bouge pas.</span>
              <button type="button" onClick={refresh} disabled={syncing} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--cacao)] px-4 text-sm font-bold text-[var(--ivoire)] disabled:opacity-60">
                <RefreshCw size={16} aria-hidden="true" />
                {syncing ? "Mise à jour… (environ 30 s)" : "Mettre à jour mon calendrier"}
              </button>
            </div>
            {notice && <p role="status" className="m-0 text-[13px] font-bold text-[var(--cacao)]">{notice}</p>}
          </section>
        </div>

        <aside aria-labelledby="t-modeles" className={`${card} flex min-w-0 flex-[1_1_320px] flex-col gap-3 p-6 lg:sticky lg:top-5`}>
          <h2 id="t-modeles" className={`${h2} text-[26px]`}>Ajouter une série</h2>
          <p className={`m-0 text-sm ${muted}`}>Pars d&apos;un modèle qui marche, ou crée la tienne.</p>
          {SERIES_TEMPLATES.map((t) => {
            const has = list.some((s) => s.name === t.name);
            return (
              <div key={t.key} className="flex flex-col gap-1.5 border-t border-[var(--mocha-light)] pt-3">
                <span className="text-[15px] font-bold">{t.name}</span>
                <span className={`text-[13px] ${muted}`}>{t.description}</span>
                <button type="button" disabled={has} onClick={() => create({ template: t.key })}
                  className="min-h-10 self-start rounded-full border border-[var(--cacao)] px-3.5 text-[13px] text-[var(--cacao)] disabled:border-[var(--mocha-light)] disabled:opacity-60">
                  {has ? "Déjà ajoutée" : "Ajouter cette série"}
                </button>
              </div>
            );
          })}
          <div className="flex flex-col gap-2 border-t border-[var(--mocha-light)] pt-3">
            <label htmlFor="new-serie" className="text-[15px] font-bold">Ou crée ta série</label>
            <input id="new-serie" type="text" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && draft.trim() && create({ name: draft })}
              placeholder="Ex. : Le lundi des nouveautés" className={field} />
            <button type="button" disabled={!draft.trim()} onClick={() => create({ name: draft })}
              className="inline-flex min-h-11 items-center gap-2 self-start rounded-full bg-[var(--cacao)] px-4 text-sm font-bold text-[var(--ivoire)] disabled:opacity-50">
              <Plus size={16} aria-hidden="true" />
              Créer la série
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
