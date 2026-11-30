"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { card, muted, textarea } from "@/components/studio/ui";
import { reviewMonth } from "@/lib/cahier/review";
import { metricLabel } from "@/lib/cahier/stats";
import { DAY_SHORT, FORMAT_LABEL, MONTH_SHORT, parseDate } from "@/lib/studio/constants";
import { pillarColor } from "@/lib/studio/theme";
import type { ContentStats, MonthReview } from "@/types/cahier";
import type { StudioPillar, StudioPublication } from "@/types/studio";
import { PageIntro, SaveBadge, h2, useDebouncedSave } from "./ui";

const fmt = (n: number | null) => (n == null ? "–" : n.toLocaleString("fr-FR"));

export function ReviewPage({ month, monthName, nextMonth, nextName, objectiveLabel, pillars, currentRatios, initialPubs, initialReview, applied }: {
  month: string;
  monthName: string;
  nextMonth: string;
  nextName: string;
  objectiveLabel: string;
  pillars: StudioPillar[];
  currentRatios: number[];
  initialPubs: StudioPublication[];
  initialReview: MonthReview;
  applied: boolean;
}) {
  const [pubs, setPubs] = useState(initialPubs);
  const [review, setReview] = useState(initialReview);
  const [isApplied, setApplied] = useState(applied);
  const [error, setError] = useState<string | null>(null);
  const { state, save } = useDebouncedSave("/api/cahier/review");
  const r = reviewMonth(pubs, pillars, currentRatios);

  async function setResult(id: string, body: { objective_reached?: boolean | null; published?: boolean }) {
    setError(null);
    try {
      const res = await fetch(`/api/cahier/publications/${id}/result`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setPubs((l) => l.map((p) => (p.id === id ? (json as StudioPublication) : p)));
    } catch (e) {
      setError((e as Error).message || "L'enregistrement n'a pas abouti.");
    }
  }
  async function apply() {
    setError(null);
    try {
      const res = await fetch("/api/cahier/review", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: nextMonth, ratios: Object.fromEntries(r.proposal.map((p) => [p.name, p.to])) }) });
      if (!res.ok) throw new Error((await res.json()).error);
      setApplied(true);
    } catch (e) {
      setError((e as Error).message || "L'application n'a pas abouti.");
    }
  }
  const setText = (k: keyof MonthReview, v: string) => {
    const next = { ...review, [k]: v };
    setReview(next);
    save({ month, ...next });
  };

  const tiles = [
    { label: "Publiées", value: `${r.published} / ${r.planned}`, text: r.planned - r.published ? `${r.planned - r.published} contenu${r.planned - r.published > 1 ? "s" : ""} non publié${r.planned - r.published > 1 ? "s" : ""}` : "Tout ce qui était prévu est publié" },
    { label: "Objectifs atteints", value: `${r.hit} / ${r.evaluated}`, text: r.evaluated ? `${Math.round((r.hit / r.evaluated) * 100)} % des publications évaluées` : "Indique pour chaque publication si elle a atteint son objectif" },
    { label: "Pilier le plus efficace", value: r.bestPillar?.name ?? "–", text: r.bestPillar ? `${r.bestPillar.hit} objectifs atteints sur ${r.bestPillar.evaluated}` : "Il faut au moins 2 publications évaluées par pilier" },
    { label: "Format le plus efficace", value: r.bestFormat?.name ?? "–", text: r.bestFormat ? `${r.bestFormat.hit} objectifs atteints sur ${r.bestFormat.evaluated}` : "Il faut au moins 2 publications évaluées par format" },
  ];
  const btn = (on: boolean) => `min-h-10 rounded-full px-3 text-[13px] font-bold ${on ? "bg-[var(--cacao)] text-[var(--ivoire)]" : "border border-[var(--mocha)]/40 text-[var(--cacao)]"}`;

  return (
    <div className="flex flex-col gap-6">
      <PageIntro kicker={`Revue du mois · objectif ${objectiveLabel}`} title="Ta revue de" italic={monthName}
        text={`Pour chaque publication, regarde si elle a atteint son objectif. Ton cahier de bord en tire des enseignements et te propose des ajustements pour ${nextName}.`} />
      {error && <p role="alert" className="m-0 rounded-xl bg-[#8E4E45] px-4 py-3 text-sm text-[var(--ivoire)]">{error}</p>}

      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
        {tiles.map((t, i) => (
          <div key={t.label} className={i === 0 ? "flex flex-col gap-1 rounded-[20px] bg-[var(--cacao)] p-5 text-[var(--ivoire)]" : `${card} flex flex-col gap-1 p-5`}>
            <span className={`text-[13px] font-bold uppercase tracking-[0.1em] ${i === 0 ? "text-[#F1E6DE]" : "text-[var(--mocha)]"}`}>{t.label}</span>
            <span className={`font-serif text-[34px] font-bold leading-tight ${i === 0 ? "" : "text-[var(--cacao)]"}`}>{t.value}</span>
            <span className={`text-[13px] ${i === 0 ? "" : muted}`}>{t.text}</span>
          </div>
        ))}
      </div>

      <section aria-labelledby="t-pubs" className={`${card} flex flex-col gap-4 p-6`}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="t-pubs" className={h2}>Publication par publication</h2>
          <Link href={`/dashboard/cahier/statistiques?mois=${month}`} className="min-h-10 rounded-full border border-[var(--mocha)]/40 px-4 py-2 text-sm text-[var(--cacao)]">Ajouter mes chiffres</Link>
        </div>
        <p className={`m-0 text-sm ${muted}`}>Le repère est ta moyenne du mois pour l&apos;indicateur suivi. C&apos;est toi qui tranches : un contenu peut avoir atteint son but autrement.</p>
        {!pubs.length && <p className={`m-0 text-sm ${muted}`}>Aucun contenu prévu ce mois-ci.</p>}
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {r.rows.map(({ pub, metric, result, average, suggested }) => {
            const d = parseDate(pub.scheduled_date);
            const col = pillarColor(Math.max(0, pillars.findIndex((p) => p.name === pub.pillar)));
            const published = pub.status === "publie";
            return (
              <li key={pub.id} className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[14px] bg-[var(--sable)] px-3.5 py-3 ${published ? "" : "opacity-70"}`}>
                <span className="w-[86px] flex-none text-[13px] font-bold">{DAY_SHORT[d.getDay()]} {d.getDate()} {MONTH_SHORT[d.getMonth()]}</span>
                <span className="flex min-w-0 flex-[1_1_240px] flex-col gap-1">
                  <span className="text-sm font-medium">{pub.title}</span>
                  <span className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="rounded-full px-2 py-0.5 font-bold" style={{ background: col.bg, color: col.fg }}>{pub.pillar}</span>
                    <span className={muted}>{FORMAT_LABEL[pub.format]} · {pub.objective}</span>
                  </span>
                </span>
                {published ? (
                  <>
                    <span className="flex w-[150px] flex-col text-xs">
                      <span className="font-bold">{metricLabel(metric as keyof ContentStats, pub.format)} : {fmt(result)}</span>
                      <span className={muted}>Ta moyenne : {fmt(average)}{suggested != null && pub.objective_reached == null ? (suggested ? " · au-dessus" : " · en dessous") : ""}</span>
                    </span>
                    <span role="group" aria-label={`Objectif atteint pour ${pub.title}`} className="flex gap-1.5">
                      <button type="button" aria-pressed={pub.objective_reached === true} onClick={() => setResult(pub.id, { objective_reached: pub.objective_reached === true ? null : true })} className={btn(pub.objective_reached === true)}>Atteint</button>
                      <button type="button" aria-pressed={pub.objective_reached === false} onClick={() => setResult(pub.id, { objective_reached: pub.objective_reached === false ? null : false })} className={btn(pub.objective_reached === false)}>Pas atteint</button>
                    </span>
                  </>
                ) : (
                  <span className="flex items-center gap-2">
                    <span className="rounded-full border border-[var(--mocha-light)] bg-white px-2.5 py-1 text-xs font-bold text-[var(--cacao)]">Pas publiée</span>
                    <button type="button" onClick={() => setResult(pub.id, { published: true })} className="min-h-10 rounded-full px-3 text-[13px] text-[var(--cacao)] underline">Je l&apos;ai publiée</button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="t-lessons" className={`${card} flex flex-col gap-3 p-6`}>
          <h2 id="t-lessons" className={`${h2} text-[26px]`}>Ce que ton mois t&apos;apprend</h2>
          {r.byPillar.map((g) => {
            const col = pillarColor(Math.max(0, pillars.findIndex((p) => p.name === g.name)));
            return (
              <div key={g.name} className="flex flex-col gap-1">
                <span className="flex justify-between text-sm"><span className="font-bold">{g.name}</span><span>{g.hit} sur {g.evaluated} atteints</span></span>
                <div role="img" aria-label={`${g.name} : ${Math.round(g.rate * 100)} % d'objectifs atteints`} className="h-2 overflow-hidden rounded-full bg-[var(--sable)]">
                  <div className="h-full rounded-full" style={{ width: `${Math.round(g.rate * 100)}%`, background: col.bg }} />
                </div>
              </div>
            );
          })}
          {r.lessons.length ? (
            <ul className="m-0 flex flex-col gap-2 pl-5 text-sm">{r.lessons.map((l) => <li key={l}>{l}</li>)}</ul>
          ) : (
            <p className={`m-0 text-sm ${muted}`}>Indique « Atteint » ou « Pas atteint » pour tes publications : les enseignements apparaissent ici.</p>
          )}
        </section>

        <section aria-labelledby="t-prop" className={`${card} flex flex-col gap-3 p-6`}>
          <h2 id="t-prop" className={`${h2} text-[26px]`}>Ma proposition pour {nextName}</h2>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {r.proposal.map((p) => (
              <li key={p.name} className="flex items-center gap-3 border-t border-[var(--mocha-light)] pt-2 text-sm">
                <span className="flex-1 font-bold">{p.name}</span>
                <span>{p.from} %</span>
                <ArrowRight size={14} aria-label="devient" />
                <span className="font-bold">{p.to} %</span>
                <span className={`w-10 text-right text-xs ${muted}`}>{p.to - p.from > 0 ? `+${p.to - p.from}` : p.to - p.from || ""}</span>
              </li>
            ))}
          </ul>
          <p className={`m-0 text-[13px] ${muted}`}>
            {r.changed ? "Les piliers qui atteignent le plus souvent leur objectif gagnent de la place, sans faire disparaître les autres." : "Pas assez de publications évaluées pour proposer un changement : ta répartition reste la même."}
          </p>
          {isApplied ? (
            <p role="status" className="m-0 inline-flex items-center gap-2 text-sm font-bold text-[var(--cacao)]"><Check size={16} aria-hidden="true" />Appliqué : ton cahier de bord de {nextName} part de ces ratios.</p>
          ) : (
            <button type="button" onClick={apply} disabled={!r.changed} className="inline-flex min-h-11 items-center gap-2 self-start rounded-full bg-[var(--cacao)] px-5 text-sm font-bold text-[var(--ivoire)] disabled:opacity-50">
              Appliquer à {nextName}
            </button>
          )}
        </section>
      </div>

      <section aria-labelledby="t-ressenti" className={`${card} flex flex-col gap-4 p-6`}>
        <div className="flex items-center justify-between gap-3">
          <h2 id="t-ressenti" className={`${h2} text-[26px]`}>Ton ressenti</h2>
          <SaveBadge state={state} />
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {([["best", "Ce qui a le mieux marché selon toi"], ["missed", "Ce que tu n'as pas tenu, et pourquoi"], ["adjust", `Ce que tu ajustes en ${nextName}`]] as const).map(([k, label]) => (
            <div key={k} className="flex flex-col gap-1.5">
              <label htmlFor={`rv-${k}`} className="text-sm font-bold">{label}</label>
              <textarea id={`rv-${k}`} rows={4} value={review[k] ?? ""} onChange={(e) => setText(k, e.target.value)} className={`${textarea} resize-y text-sm`} />
            </div>
          ))}
        </div>
        <p className={`m-0 text-[13px] ${muted}`}>À apporter au prochain live du Cercle Social.</p>
      </section>
    </div>
  );
}
