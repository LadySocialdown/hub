"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Plus, X } from "lucide-react";
import { card, field, muted } from "@/components/studio/ui";
import { OBJECTIVE_PRESETS } from "@/lib/cahier/plan";
import type { BalanceScore } from "@/lib/cahier/score";
import { KPIS } from "@/lib/studio/constants";
import { pillarColor } from "@/lib/studio/theme";
import type { MonthObjective, TempsFort } from "@/types/cahier";
import { h2 } from "../ui";

const pill = (on: boolean) =>
  `min-h-11 rounded-full px-4 text-sm font-bold ${on ? "border border-[var(--cacao)] bg-[var(--cacao)] text-[var(--ivoire)]" : "border border-[var(--mocha)]/40 bg-transparent text-[var(--cacao)]"}`;

function Bar({ value, color = "var(--cacao)", label }: { value: number; color?: string; label: string }) {
  return (
    <div role="img" aria-label={label} className="h-2 w-full overflow-hidden rounded-full bg-[var(--sable)]">
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
    </div>
  );
}

export function ScoreCards({ score, hasContent, alertAction }: {
  score: BalanceScore;
  hasContent: boolean;
  alertAction: (id: string) => { label: string; run: () => void } | null;
}) {
  const text = !hasContent
    ? "Ton score apparaît dès que ton calendrier contient des publications."
    : score.score >= 80 ? "Ta ligne éditoriale est bien équilibrée. Continue comme ça."
    : score.score >= 60 ? "C'est un bon début : regarde les alertes pour l'améliorer."
    : "Ton mois est déséquilibré : les alertes te disent quoi ajuster.";
  const parcours = [
    { key: "decouverte", label: "Découverte", value: score.parcours.decouverte, color: "#C9A99A" },
    { key: "confiance", label: "Confiance", value: score.parcours.confiance, color: "#8A604F" },
    { key: "vente", label: "Vente", value: score.parcours.vente, color: "#5A3E36" },
  ];
  return (
    <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(300px,1fr))]">
      <section aria-labelledby="t-score" className="flex flex-col gap-3 rounded-[20px] bg-[var(--cacao)] p-6 text-[var(--ivoire)]">
        <h2 id="t-score" className="m-0 text-[13px] font-bold uppercase tracking-[0.1em] text-[#F1E6DE]">Score d&apos;équilibre</h2>
        <p className="m-0 flex items-baseline gap-1.5">
          <span className="font-serif text-[56px] font-bold leading-none">{hasContent ? score.score : "–"}</span>
          <span className="text-sm">/ 100</span>
        </p>
        <p className="m-0 text-sm">{text}</p>
        {hasContent && (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {score.parts.map((p) => (
              <li key={p.name} className="flex flex-col gap-1">
                <span className="flex justify-between text-[13px]"><span>{p.name}</span><span className="font-bold">{p.value}</span></span>
                <Bar value={p.value} color="#F1E6DE" label={`${p.name} : ${p.value} sur 100`} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="t-parcours" className={`${card} flex flex-col gap-3 p-6`}>
        <h2 id="t-parcours" className={`${h2} text-[26px]`}>Le parcours de ta cliente</h2>
        <p className={`m-0 text-sm ${muted}`}>Découverte pour attirer, confiance pour rassurer, vente pour convertir. Pendant une campagne, la part de vente augmente automatiquement.</p>
        {parcours.map((p) => (
          <div key={p.key} className="flex flex-col gap-1">
            <span className="flex justify-between text-sm"><span className="font-bold">{p.label}</span><span>{hasContent ? `${p.value} %` : "–"}</span></span>
            <Bar value={hasContent ? p.value : 0} color={p.color} label={`${p.label} : ${p.value} %`} />
          </div>
        ))}
      </section>

      <section aria-labelledby="t-alertes" className={`${card} flex flex-col gap-3 p-6`}>
        <h2 id="t-alertes" className={`${h2} text-[26px]`}>
          {!hasContent ? "Tes alertes" : score.alerts.length ? `${score.alerts.length} point${score.alerts.length > 1 ? "s" : ""} à ajuster` : "Rien à signaler"}
        </h2>
        {!hasContent && <p className={`m-0 text-sm ${muted}`}>Les alertes te préviennent quand ton mois se déséquilibre : trop de vente, un pilier oublié, un message clé absent.</p>}
        {hasContent && !score.alerts.length && <p className={`m-0 text-sm ${muted}`}>Tes piliers, tes formats et tes messages clés sont bien répartis.</p>}
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {score.alerts.map((a) => {
            const act = alertAction(a.id);
            return (
              <li key={a.id} className="flex flex-col gap-2 rounded-[14px] bg-[var(--sable)] p-3.5">
                <span className="text-sm">{a.text}</span>
                {act && <button type="button" onClick={act.run} className="min-h-10 self-start rounded-full border border-[var(--cacao)] px-3.5 text-[13px] font-bold text-[var(--cacao)]">{act.label}</button>}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

export function MonthSettingsCard({ objective, postsPerWeek, tempsForts, monthly, month, onChange }: {
  objective: MonthObjective;
  postsPerWeek: 3 | 5 | 7;
  tempsForts: TempsFort[];
  monthly: number;
  month: string;
  onChange: (patch: { objective?: MonthObjective; posts_per_week?: 3 | 5 | 7; temps_forts?: TempsFort[] }) => void;
}) {
  const [date, setDate] = useState("");
  const [label, setLabel] = useState("");
  const [y, m] = month.split("-").map(Number);
  const last = new Date(y, m, 0).getDate();
  const add = () => {
    if (!date || !label.trim()) return;
    onChange({ temps_forts: [...tempsForts, { date, label: label.trim() }].sort((a, b) => a.date.localeCompare(b.date)) });
    setDate("");
    setLabel("");
  };
  return (
    <section aria-labelledby="t-reglages" className={`${card} flex flex-col gap-5 p-6`}>
      <h2 id="t-reglages" className={`${h2} text-[26px]`}>Tes réglages du mois</h2>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-bold">Objectif du mois</span>
        <div role="group" aria-label="Objectif du mois" className="flex flex-wrap gap-1.5">
          {(Object.keys(OBJECTIVE_PRESETS) as MonthObjective[]).map((o) => (
            <button key={o} type="button" aria-pressed={objective === o} onClick={() => onChange({ objective: o })} className={pill(objective === o)}>
              {OBJECTIVE_PRESETS[o].label}
            </button>
          ))}
        </div>
        <p className={`m-0 text-[13px] ${muted}`}>{OBJECTIVE_PRESETS[objective].hint}</p>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-bold">Ton rythme réel</span>
        <div role="group" aria-label="Publications par semaine" className="flex flex-wrap gap-1.5">
          {([3, 5, 7] as const).map((r) => (
            <button key={r} type="button" aria-pressed={postsPerWeek === r} onClick={() => onChange({ posts_per_week: r })} className={pill(postsPerWeek === r)}>
              {r} par semaine
            </button>
          ))}
        </div>
        <p className={`m-0 text-[13px] ${muted}`}>Soit {monthly} publications ce mois-ci. Choisis le rythme que tu peux vraiment tenir.</p>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-bold">Tes temps forts</span>
        {tempsForts.length > 0 && (
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {tempsForts.map((t, i) => (
              <li key={t.date + t.label} className="flex items-center gap-2.5 rounded-xl bg-[var(--sable)] py-1 pl-3.5 pr-1 text-sm">
                <span className="font-bold">{Number(t.date.slice(8))}/{Number(t.date.slice(5, 7))}</span>
                <span className="flex-1">{t.label}</span>
                <button type="button" onClick={() => onChange({ temps_forts: tempsForts.filter((_, j) => j !== i) })} aria-label={`Retirer le temps fort ${t.label}`}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--mocha)]">
                  <X size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-2">
          <label htmlFor="tf-date" className="sr-only">Date du temps fort</label>
          <input id="tf-date" type="date" min={`${month}-01`} max={`${month}-${last}`} value={date} onChange={(e) => setDate(e.target.value)} className={`${field} w-auto flex-none`} />
          <label htmlFor="tf-label" className="sr-only">Nom du temps fort</label>
          <input id="tf-label" type="text" value={label} onChange={(e) => setLabel(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Ex. : Noël, soldes, lancement" className={`${field} min-w-0 flex-[1_1_160px]`} />
          <button type="button" onClick={add} disabled={!date || !label.trim()} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--cacao)] px-4 text-sm text-[var(--cacao)] disabled:opacity-40">
            <Plus size={16} aria-hidden="true" />
            Ajouter
          </button>
        </div>
        <p className={`m-0 text-[13px] ${muted}`}>La semaine qui précède un temps fort, ton dernier pilier (ton offre) est renforcé automatiquement.</p>
      </div>
    </section>
  );
}

export function DistributionCards({ pillars, objectives, total, adjusted, onReset }: {
  pillars: { name: string; description: string; target: number; count: number; pct: number }[];
  objectives: Record<string, number>;
  total: number;
  adjusted?: boolean;
  onReset?: () => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="t-piliers" className={`${card} flex flex-col gap-3 p-6`}>
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="t-piliers" className={`${h2} text-[26px]`}>Répartition de tes piliers</h2>
          <span className={`text-sm ${muted}`}>{total} publication{total > 1 ? "s" : ""}</span>
        </div>
        {pillars.map((p, i) => {
          const col = pillarColor(i);
          return (
            <div key={p.name} className="flex flex-col gap-1">
              <span className="flex items-center justify-between gap-2 text-sm">
                <span className="rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: col.bg, color: col.fg }}>{p.name}</span>
                <span><b>{p.count}</b> <span className={muted}>({p.pct} %, visé {p.target} %)</span></span>
              </span>
              <Bar value={p.pct} color={col.bg} label={`${p.name} : ${p.pct} % pour ${p.target} % visés`} />
            </div>
          );
        })}
        {adjusted && (
          <p className={`m-0 text-[13px] ${muted}`}>
            Répartition ajustée par ta revue du mois.{" "}
            <button type="button" onClick={onReset} className="min-h-8 text-[var(--cacao)] underline">Revenir à celle de ton objectif</button>
          </p>
        )}
      </section>
      <section aria-labelledby="t-objectifs" className={`${card} flex flex-col gap-2 p-6`}>
        <h2 id="t-objectifs" className={`${h2} text-[26px]`}>Tes objectifs de contenu</h2>
        <p className={`m-0 text-sm ${muted}`}>Chaque publication a un seul objectif et un indicateur à suivre.</p>
        <ul className="m-0 flex list-none flex-col p-0">
          {Object.keys(KPIS).map((o) => (
            <li key={o} className="flex items-center justify-between gap-3 border-t border-[var(--mocha-light)] py-2">
              <span className="flex flex-col">
                <span className="text-sm font-bold">{o}</span>
                <span className={`text-xs ${muted}`}>À suivre : {KPIS[o]}</span>
              </span>
              <span className="font-serif text-2xl font-bold text-[var(--cacao)]">{objectives[o] ?? 0}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** Accompagnement du premier mois : les quatre étapes à faire une fois. */
export function SetupSteps({ steps }: { steps: { done: boolean; title: string; text: string; href: string; cta: string }[] }) {
  const next = steps.findIndex((s) => !s.done);
  const done = steps.filter((s) => s.done).length;
  return (
    <section aria-labelledby="t-setup" className={`${card} flex flex-col gap-4 p-6`}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2 id="t-setup" className={`${h2} text-[26px]`}>Prépare ton cahier de bord</h2>
          <p className={`m-0 text-sm ${muted}`}>Les deux premières étapes se font une seule fois : ensuite, chaque mois se prépare en quelques minutes.</p>
        </div>
        <span className="rounded-full bg-[var(--sable)] px-3 py-1 text-sm font-bold text-[var(--cacao)]">{done} sur {steps.length}</span>
      </div>
      <ol className="m-0 grid list-none gap-3 p-0 [grid-template-columns:repeat(auto-fit,minmax(230px,1fr))]">
        {steps.map((s, i) => (
          <li key={s.title} className={`flex flex-col gap-2 rounded-[16px] p-4 ${i === next ? "bg-[var(--cacao)] text-[var(--ivoire)]" : "bg-[var(--sable)]"}`}>
            <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${s.done ? "bg-[var(--cacao)] text-[var(--ivoire)]" : i === next ? "bg-[var(--ivoire)] text-[var(--cacao)]" : "border border-[var(--mocha)] text-[var(--cacao)]"}`}>
              {s.done ? <Check size={16} aria-label="Fait" /> : i + 1}
            </span>
            <span className="text-[15px] font-bold">{s.title}</span>
            <span className={`text-[13px] ${i === next ? "" : muted}`}>{s.text}</span>
            {!s.done && (
              <Link href={s.href} className={`mt-auto inline-flex min-h-10 items-center self-start rounded-full px-4 text-[13px] font-bold ${i === next ? "bg-[var(--ivoire)] text-[var(--cacao)]" : "border border-[var(--cacao)] text-[var(--cacao)]"}`}>
                {s.cta}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
