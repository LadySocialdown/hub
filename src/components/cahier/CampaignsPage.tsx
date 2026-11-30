"use client";

import { useState } from "react";
import { CalendarCheck, Plus, RefreshCw, Trash2 } from "lucide-react";
import { card, field, muted } from "@/components/studio/ui";
import { OPEN_DAYS, PHASES, TEASING_WEEKS, addDays } from "@/lib/cahier/campaign";
import { OBJECTIVES } from "@/lib/cahier/plan";
import { DAY_SHORT, FORMAT_LABEL, MONTH_SHORT, parseDate } from "@/lib/studio/constants";
import { FORMAT_BADGE } from "@/lib/studio/theme";
import type { CahierCampaign, CampaignItem } from "@/types/cahier";
import { PageIntro, SaveBadge, h2, useDebouncedSave } from "./ui";

const pill = (on: boolean) =>
  `min-h-11 rounded-full px-4 text-sm font-bold ${on ? "border border-[var(--cacao)] bg-[var(--cacao)] text-[var(--ivoire)]" : "border border-[var(--mocha)]/40 bg-transparent text-[var(--cacao)]"}`;
const short = (iso: string) => {
  const d = parseDate(iso);
  return `${DAY_SHORT[d.getDay()]} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
};

async function call<T>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "L'action n'a pas abouti.");
  return json as T;
}

function Durations({ tw, od, onChange }: { tw: number; od: number; onChange: (p: { teasing_weeks?: number; open_days?: number }) => void }) {
  return (
    <div className="flex flex-wrap gap-5">
      <div className="flex flex-col gap-2">
        <span className="text-sm font-bold">Durée du teasing</span>
        <div role="group" aria-label="Durée du teasing" className="flex flex-wrap gap-1.5">
          {TEASING_WEEKS.map((w) => <button key={w} type="button" aria-pressed={tw === w} onClick={() => onChange({ teasing_weeks: w })} className={pill(tw === w)}>{w} semaine{w > 1 ? "s" : ""}</button>)}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-bold">Durée de l&apos;ouverture</span>
        <div role="group" aria-label="Durée de l'ouverture" className="flex flex-wrap gap-1.5">
          {OPEN_DAYS.map((d) => <button key={d} type="button" aria-pressed={od === d} onClick={() => onChange({ open_days: d })} className={pill(od === d)}>{d} jours</button>)}
        </div>
      </div>
    </div>
  );
}

function CampaignEditor({ initial, today, onDeleted, onChange }: { initial: CahierCampaign; today: string; onDeleted: () => void; onChange: (c: CahierCampaign) => void }) {
  const [c, setCState] = useState(initial);
  const setC = (next: CahierCampaign) => {
    setCState(next);
    onChange(next);
  };
  const [editing, setEditing] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { state, save } = useDebouncedSave(`/api/cahier/campaigns/${c.id}`);
  const update = (patch: Partial<CahierCampaign>) => {
    const next = { ...c, ...patch };
    setC(next);
    setNotice(null);
    save(next);
  };
  const setItem = (i: number, patch: Partial<CampaignItem>) => update({ items: c.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) });
  const durationChanged = c.teasing_weeks !== initial.teasing_weeks || c.open_days !== initial.open_days;

  const live = c.items.filter((it) => !it.removed);
  const offsets = live.map((it) => it.offset);
  const from = offsets.length ? addDays(c.open_date, Math.min(...offsets)) : c.open_date;
  const to = offsets.length ? addDays(c.open_date, Math.max(...offsets)) : c.open_date;
  const past = live.filter((it) => addDays(c.open_date, it.offset) < today).length;

  async function resequence() {
    if (!window.confirm("La séquence sera entièrement recalculée : tes modifications d'idées seront remplacées. Continuer ?")) return;
    setBusy("seq");
    setError(null);
    try {
      const next = await call<CahierCampaign>(`/api/cahier/campaigns/${c.id}/sequence`, "POST", c);
      setC(next);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  async function toCalendar() {
    setBusy("cal");
    setError(null);
    try {
      await call(`/api/cahier/campaigns/${c.id}`, "PUT", c);
      const out = await call<{ added: number; added_at: string }>(`/api/cahier/campaigns/${c.id}/calendar`, "POST");
      setC({ ...c, added_at: out.added_at });
      setNotice(out.added ? `${out.added} contenus envoyés dans ton calendrier. Tu les retrouves dans ton tableau de bord.` : "Tous les contenus de la campagne sont déjà passés ou créés.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  async function remove() {
    if (!window.confirm(`Supprimer la campagne « ${c.offer} » ? Ses contenus pas encore créés seront retirés du calendrier.`)) return;
    try {
      await call(`/api/cahier/campaigns/${c.id}`, "DELETE");
      onDeleted();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-5 lg:sticky lg:top-5">
        <section aria-labelledby="t-camp" className={`${card} flex flex-col gap-4 p-6`}>
          <div className="flex items-center justify-between gap-2">
            <h2 id="t-camp" className={`${h2} text-[26px]`}>Ta campagne</h2>
            <SaveBadge state={state} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="c-offer" className="text-sm font-bold">Ce que tu lances</label>
            <input id="c-offer" type="text" value={c.offer} onChange={(e) => update({ offer: e.target.value })} className={field} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="c-date" className="text-sm font-bold">Date d&apos;ouverture</label>
            <input id="c-date" type="date" value={c.open_date} onChange={(e) => e.target.value && update({ open_date: e.target.value })} className={field} />
          </div>
          <Durations tw={c.teasing_weeks} od={c.open_days} onChange={update} />
          {durationChanged && (
            <button type="button" onClick={resequence} disabled={!!busy} className="inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-[var(--cacao)] px-4 text-sm font-bold text-[var(--cacao)] disabled:opacity-50">
              <RefreshCw size={16} aria-hidden="true" />
              {busy === "seq" ? "Recalcul…" : "Recalculer la séquence avec ces durées"}
            </button>
          )}
        </section>
        <section aria-label="Résumé de la campagne" className="flex flex-col gap-3 rounded-[20px] bg-[var(--cacao)] p-6 text-[var(--ivoire)]">
          <span className="font-serif text-[40px] font-bold leading-none">{live.length} contenus</span>
          <span className="text-sm">du {short(from)} au {short(to)}{past ? `. ${past} sont déjà passés et ne seront pas ajoutés.` : ""}</span>
          <button type="button" onClick={toCalendar} disabled={!!busy || !live.length} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--ivoire)] px-5 text-sm font-bold text-[var(--cacao)] disabled:opacity-60">
            <CalendarCheck size={18} aria-hidden="true" />
            {busy === "cal" ? "Envoi en cours… (environ 30 s)" : c.added_at ? "Mettre à jour mon calendrier" : "Ajouter à mon calendrier"}
          </button>
          <span className="text-[13px] text-[#F1E6DE]">
            {c.added_at ? "Après une modification, mets à jour ton calendrier : les contenus déjà créés dans le studio ne bougent pas." : "Chaque contenu prend la place d'une idée libre du même jour. Tu pourras tout modifier ensuite."}
          </span>
        </section>
        {error && <p role="alert" className="m-0 rounded-xl bg-[#8E4E45] px-4 py-3 text-sm text-[var(--ivoire)]">{error}</p>}
        {notice && <p role="status" className="m-0 rounded-xl bg-[var(--sable)] px-4 py-3 text-sm text-[var(--cacao)]">{notice}</p>}
        <button type="button" onClick={remove} className="inline-flex min-h-11 items-center gap-2 self-start rounded-full px-3 text-sm text-[var(--mocha)]">
          <Trash2 size={16} aria-hidden="true" />
          Supprimer cette campagne
        </button>
      </div>

      <section aria-labelledby="t-seq" className={`${card} flex min-w-0 flex-[2_1_600px] flex-col gap-4 p-6`}>
        <div className="flex flex-col gap-1">
          <h2 id="t-seq" className={h2}>Ta séquence de lancement</h2>
          <p className={`m-0 text-sm ${muted}`}>Chaque phase a son rôle. Modifie une idée, son format, son objectif ou sa date, ajoute ou retire des contenus, avant de tout envoyer dans ton calendrier.</p>
        </div>
        {PHASES.map((ph) => {
          const rows = c.items.map((it, i) => ({ it, i })).filter((r) => r.it.phase === ph.key).sort((a, b) => a.it.offset - b.it.offset);
          const offs = rows.map((r) => r.it.offset);
          return (
            <div key={ph.key} className="flex flex-col gap-2.5 border-t border-[var(--mocha-light)] pt-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full px-3 py-1 text-xs font-bold text-white" style={{ background: ph.color }}>{ph.name}</span>
                {offs.length > 0 && <span className="text-[13px] font-bold">{short(addDays(c.open_date, Math.min(...offs)))}{Math.max(...offs) !== Math.min(...offs) ? ` au ${short(addDays(c.open_date, Math.max(...offs)))}` : ""}</span>}
                <span className={`text-[13px] ${muted}`}>{ph.role}</span>
              </div>
              {rows.map(({ it, i }) => {
                const open = editing === i;
                const badge = FORMAT_BADGE[it.format];
                return (
                  <div key={i} className={`flex flex-col gap-3 rounded-[14px] bg-[var(--sable)] px-3 py-2.5 ${it.removed ? "opacity-50" : ""}`}>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="w-[86px] flex-none text-[13px] font-bold">{short(addDays(c.open_date, it.offset))}</span>
                      <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: badge.bg, color: badge.fg }}>{FORMAT_LABEL[it.format]}</span>
                      <span className={`min-w-0 flex-[1_1_200px] text-sm ${it.removed ? "line-through" : ""}`}>{it.title}</span>
                      <span className={`text-xs ${muted}`}>{it.objective}</span>
                      <button type="button" aria-expanded={open} onClick={() => setEditing(open ? null : i)} className="min-h-10 rounded-full border border-[var(--mocha)]/40 px-3 text-[13px] text-[var(--cacao)]">
                        {open ? "Fermer" : "Modifier"}
                      </button>
                      <button type="button" onClick={() => setItem(i, { removed: !it.removed })} aria-label={`${it.removed ? "Remettre" : "Retirer"} : ${it.title}`} className="min-h-10 rounded-full px-3 text-[13px] text-[var(--mocha)]">
                        {it.removed ? "Remettre" : "Retirer"}
                      </button>
                    </div>
                    {open && (
                      <div className="flex flex-wrap items-end gap-3 rounded-xl bg-white p-3">
                        <div className="flex min-w-0 flex-[1_1_100%] flex-col gap-1.5">
                          <label htmlFor={`it-t-${i}`} className="text-[13px] font-bold">Idée du contenu</label>
                          <input id={`it-t-${i}`} type="text" value={it.title} onChange={(e) => setItem(i, { title: e.target.value })} className={field} />
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor={`it-f-${i}`} className="text-[13px] font-bold">Format</label>
                          <select id={`it-f-${i}`} value={it.format} onChange={(e) => setItem(i, { format: e.target.value as CampaignItem["format"] })} className={field}>
                            {(["reel", "carrousel", "story"] as const).map((f) => <option key={f} value={f}>{FORMAT_LABEL[f]}</option>)}
                          </select>
                        </div>
                        <div className="flex min-w-0 flex-[1_1_180px] flex-col gap-1.5">
                          <label htmlFor={`it-o-${i}`} className="text-[13px] font-bold">Objectif</label>
                          <select id={`it-o-${i}`} value={it.objective} onChange={(e) => setItem(i, { objective: e.target.value })} className={field}>
                            {OBJECTIVES.map((o) => <option key={o} value={o}>{o}</option>)}
                          </select>
                        </div>
                        <div role="group" aria-label="Décaler la date" className="flex items-center gap-1.5">
                          <span className="text-[13px] font-bold">Décaler</span>
                          <button type="button" onClick={() => setItem(i, { offset: it.offset - 1 })} aria-label="Un jour plus tôt" className="min-h-10 rounded-full border border-[var(--mocha)]/40 px-3 text-[13px]">− 1 j</button>
                          <button type="button" onClick={() => setItem(i, { offset: it.offset + 1 })} aria-label="Un jour plus tard" className="min-h-10 rounded-full border border-[var(--mocha)]/40 px-3 text-[13px]">+ 1 j</button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              <button type="button" onClick={() => {
                const lastRow = rows[rows.length - 1]?.it;
                update({ items: [...c.items, { phase: ph.key, offset: lastRow?.offset ?? 0, format: "story", title: "Ta nouvelle idée", objective: lastRow?.objective ?? "Faire découvrir" }] });
                setEditing(c.items.length);
              }} className="inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-dashed border-[var(--mocha)] px-4 text-sm text-[var(--cacao)]">
                <Plus size={16} aria-hidden="true" />
                Ajouter un contenu à cette phase
              </button>
            </div>
          );
        })}
      </section>
    </div>
  );
}

export function CampaignsPage({ initial, today }: { initial: CahierCampaign[]; today: string }) {
  const [list, setList] = useState(initial);
  const [current, setCurrent] = useState<string | null>(initial[initial.length - 1]?.id ?? null);
  const [creating, setCreating] = useState(initial.length === 0);
  const [draft, setDraft] = useState({ offer: "", open_date: "", teasing_weeks: 2, open_days: 7 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selected = list.find((c) => c.id === current) ?? null;

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const c = await call<CahierCampaign>("/api/cahier/campaigns", "POST", draft);
      setList((l) => [...l, c]);
      setCurrent(c.id);
      setCreating(false);
      setDraft({ offer: "", open_date: "", teasing_weeks: 2, open_days: 7 });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageIntro kicker="Campagnes" title="Prépare ton lancement" italic="en quelques clics"
        text="Choisis ton offre et sa date d'ouverture : ton cahier de bord prépare toute la séquence, du teasing à la fermeture, au bon rythme et avec le bon objectif pour chaque contenu." />
      {(list.length > 0 || !creating) && (
        <nav aria-label="Mes campagnes" className="flex flex-wrap gap-2">
          {list.map((c) => (
            <button key={c.id} type="button" aria-pressed={!creating && current === c.id} onClick={() => { setCurrent(c.id); setCreating(false); }} className={pill(!creating && current === c.id)}>
              {c.offer} · {short(c.open_date)}
            </button>
          ))}
          <button type="button" aria-pressed={creating} onClick={() => setCreating(true)} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-dashed border-[var(--mocha)] px-4 text-sm text-[var(--cacao)]">
            <Plus size={16} aria-hidden="true" />
            Nouvelle campagne
          </button>
        </nav>
      )}

      {creating ? (
        <section aria-labelledby="t-new" className={`${card} flex max-w-[760px] flex-col gap-4 p-6`}>
          <h2 id="t-new" className={`${h2} text-[26px]`}>Nouvelle campagne</h2>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="n-offer" className="text-sm font-bold">Ce que tu lances</label>
            <input id="n-offer" type="text" value={draft.offer} onChange={(e) => setDraft({ ...draft, offer: e.target.value })} placeholder="Ex. : Atelier composition de printemps" className={field} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="n-date" className="text-sm font-bold">Date d&apos;ouverture</label>
            <input id="n-date" type="date" min={today} value={draft.open_date} onChange={(e) => setDraft({ ...draft, open_date: e.target.value })} className={`${field} max-w-[240px]`} />
          </div>
          <Durations tw={draft.teasing_weeks} od={draft.open_days} onChange={(p) => setDraft({ ...draft, ...p })} />
          {error && <p role="alert" className="m-0 text-sm text-[var(--cacao)]">{error}</p>}
          <button type="button" onClick={create} disabled={busy || !draft.offer.trim() || !draft.open_date}
            className="inline-flex min-h-12 items-center gap-2 self-start rounded-full bg-[var(--cacao)] px-6 text-sm font-bold text-[var(--ivoire)] disabled:opacity-50">
            {busy ? "Préparation de ta séquence…" : "Préparer ma séquence"}
          </button>
        </section>
      ) : selected ? (
        <CampaignEditor key={selected.id} initial={selected} today={today} onChange={(v) => setList((l) => l.map((x) => (x.id === v.id ? v : x)))}
          onDeleted={() => { const rest = list.filter((c) => c.id !== selected.id); setList(rest); setCurrent(rest[rest.length - 1]?.id ?? null); setCreating(!rest.length); }} />
      ) : null}
    </div>
  );
}
