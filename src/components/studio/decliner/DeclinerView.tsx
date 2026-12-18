"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Layers } from "lucide-react";
import { FORMAT_LABEL } from "@/lib/studio/constants";
import { dayLabel, splitTitle } from "../editor/common";
import { PubThumb } from "../planning/PubThumb";
import type { CreditBalance, StudioFormat, StudioPublication, StudioSettings } from "@/types/studio";

type Option = { key: string; format: StudioFormat; label: string; hint: string; credits: number; date: string; time: string; done: boolean };

const h2 = "m-0 font-serif text-[26px] font-semibold text-[var(--cacao)]";
const muted = "text-[var(--mocha)]";

/** Décliner un contenu déjà créé en d'autres formats pour la semaine (maquette « Décliner un contenu »). */
export function DeclinerView({ src, settings, balance, options, existing }: {
  src: StudioPublication; settings: StudioSettings; balance: CreditBalance; options: Option[]; existing: StudioPublication[];
}) {
  const [doneKeys, setDoneKeys] = useState<string[]>(() => options.filter((o) => o.done).map((o) => o.key));
  const [sel, setSel] = useState<Record<string, boolean>>(() => Object.fromEntries(options.map((o) => [o.key, !o.done])));
  const [made, setMade] = useState<StudioPublication[]>([]);
  const [running, setRunning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [left, setLeft] = useState(balance.total);

  const chosen = options.filter((o) => sel[o.key] && !doneKeys.includes(o.key));
  const cost = chosen.reduce((a, o) => a + o.credits, 0);
  const done = doneKeys.length > 0 && !running && chosen.length === 0;
  const [a, b] = splitTitle(src.title);

  async function run() {
    if (running || !chosen.length) return;
    setError(null);
    for (const o of chosen) {
      setRunning(o.key);
      try {
        const res = await fetch(`/api/studio/publications/${src.id}/decliner`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: o.key }) });
        const json = await res.json();
        if (res.status === 402) { setError(`Il te manque des crédits : il en faut ${json.needed}, il t'en reste ${json.available}.`); break; }
        if (!res.ok) throw new Error(json.error);
        setDoneKeys((k) => [...k, o.key]);
        setMade((m) => [...m, json.publication]);
        if (json.balance) setLeft(json.balance.total);
      } catch (e) {
        setError((e as Error).message || "La déclinaison n'a pas abouti. Réessaie.");
        break;
      }
    }
    setRunning(null);
  }

  const unlimited = !!balance.unlimited;

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-6 px-4 py-8 md:px-8">
      <div className="flex flex-col gap-1.5">
        <Link href={`/dashboard/studio/${src.format}/${src.id}`} className="w-fit text-[13px] font-bold uppercase tracking-[0.12em] text-[var(--mocha)] hover:underline">← Retour à mon {FORMAT_LABEL[src.format]?.toLowerCase() ?? "contenu"}</Link>
        <h1 className="m-0 font-serif text-[38px] font-semibold leading-[1.05] text-[var(--cacao)] md:text-[48px]">
          Un contenu, <span className="font-medium italic">toute une semaine</span>
        </h1>
        <p className={`m-0 text-[15px] ${muted}`}>Le studio reprend ton contenu dans d&apos;autres formats, à ta charte, et les ajoute à ton planning « à relire ».</p>
      </div>

      <section className="flex flex-wrap items-center gap-5 rounded-[20px] border border-[var(--mocha-light)] bg-[var(--ivoire)] p-4">
        <div className="w-[92px] flex-none"><PubThumb pub={src} look={settings} on={false} onClick={() => {}} /></div>
        <div className="flex min-w-[220px] flex-1 flex-col gap-0.5">
          <span className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--mocha)]">Depuis ton {FORMAT_LABEL[src.format]?.toLowerCase()} du {dayLabel(src.scheduled_date)}</span>
          <span className="font-serif text-[26px] font-semibold leading-[1.1] text-[var(--cacao)]">{a} {b && <span className="font-medium italic">{b}</span>}</span>
          <span className={`text-[13px] ${muted}`}>Pilier {src.pillar} · objectif {src.objective}</span>
        </div>
        <ArrowRight size={28} aria-hidden="true" className="text-[var(--cacao)]" />
        <span role="status" className={`rounded-full px-4 py-1.5 text-[13px] font-bold ${done ? "bg-[var(--cacao)] text-[var(--ivoire)]" : "bg-[var(--sable)] text-[var(--cacao)]"}`}>
          {done ? "Déclinaison terminée" : running ? `Création : ${made.length} / ${made.length + chosen.length}` : "Prêt à décliner"}
        </span>
      </section>

      <div className="flex flex-wrap items-start gap-6">
        <section aria-label="Tes déclinaisons" className="flex min-w-0 flex-[3_1_560px] flex-col gap-4">
          <h2 className={h2}>Tes déclinaisons</h2>
          {made.length === 0 && existing.length === 0 && (
            <p className={`m-0 rounded-2xl border border-dashed border-[var(--mocha-light)] p-6 text-center text-sm ${muted}`}>
              Choisis ce que tu veux créer, puis clique sur « Décliner ». Chaque contenu apparaît ici dès qu&apos;il est prêt.
            </p>
          )}
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(150px,1fr))]">
            {[...existing, ...made].map((p) => (
              <Link key={p.id} href={`/dashboard/studio/${p.format}/${p.id}`} className="studio-appear flex flex-col gap-1.5 no-underline">
                <PubThumb pub={p} look={settings} on={false} onClick={() => {}} />
                <span className="text-xs font-bold text-[var(--cacao)]">{FORMAT_LABEL[p.format]} · {dayLabel(p.scheduled_date, true)} · {p.scheduled_time}</span>
                <span className="text-xs text-[var(--cacao)] underline">Ouvrir pour relire</span>
              </Link>
            ))}
            {running && (
              <div aria-hidden="true" className="flex aspect-[4/5] items-center justify-center rounded-[14px] border-[1.5px] border-dashed border-[var(--mocha-light)] bg-[var(--sable)] text-xs text-[var(--mocha)]">
                En création…
              </div>
            )}
          </div>
        </section>

        <aside className="flex min-w-0 flex-[1_1_280px] flex-col gap-3.5">
          <fieldset className="m-0 flex flex-col gap-1 rounded-[20px] border border-[var(--mocha-light)] bg-[var(--ivoire)] p-5">
            <legend className="px-1.5 font-serif text-[24px] font-semibold text-[var(--cacao)]">Ce que tu crées</legend>
            {options.map((o) => {
              const isDone = doneKeys.includes(o.key);
              return (
                <label key={o.key} className={`flex min-h-[52px] cursor-pointer items-center gap-3 text-sm ${isDone ? "opacity-60" : ""}`}>
                  {isDone
                    ? <Check size={18} aria-hidden="true" className="flex-none text-[var(--cacao)]" />
                    : <input type="checkbox" checked={!!sel[o.key]} disabled={!!running} onChange={(e) => setSel((s) => ({ ...s, [o.key]: e.target.checked }))} className="h-[18px] w-[18px] flex-none accent-[var(--cacao)]" />}
                  <span className="flex flex-1 flex-col">
                    <span className="font-bold text-[var(--cacao)]">{o.label}</span>
                    <span className={`text-xs ${muted}`}>{o.hint} · {dayLabel(o.date, true)} à {o.time}</span>
                  </span>
                  <span className={`text-xs ${muted}`}>{isDone ? "créé" : `${o.credits} crédit`}</span>
                </label>
              );
            })}
          </fieldset>
          <div className="flex flex-col gap-1 rounded-[18px] bg-[var(--cacao)] p-[18px] text-[var(--ivoire)]">
            <span className="font-serif text-[34px] font-bold leading-none">{cost} crédit{cost > 1 ? "s" : ""}</span>
            <span className="text-[13px] opacity-90">{unlimited ? "Crédits illimités (compte fondatrice)." : `Il t'en restera ${Math.max(0, left - cost)} ensuite.`}</span>
          </div>
          <button type="button" onClick={run} disabled={!!running || !cost}
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-[var(--cacao)] text-[15px] font-bold text-[var(--ivoire)] disabled:border disabled:border-[var(--mocha-light)] disabled:bg-[var(--sable)] disabled:text-[var(--mocha)]">
            <Layers size={18} aria-hidden="true" />
            {running ? "Création en cours…" : cost ? `Décliner (${cost} crédit${cost > 1 ? "s" : ""})` : done ? "Déclinaison terminée" : "Choisis au moins un format"}
          </button>
          {error && <p role="alert" className="m-0 text-sm text-[var(--cacao)]">{error}</p>}
          {done && (
            <>
              <p role="status" className="m-0 rounded-[14px] bg-[var(--sable)] p-3.5 text-[13px] text-[var(--cacao)]">
                C&apos;est ajouté à ton planning, avec le statut « À relire ». Relis chaque contenu avant de le publier.
              </p>
              <Link href={`/dashboard/studio?semaine=${src.scheduled_date}`} className="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--cacao)] text-sm font-bold text-[var(--cacao)] no-underline">
                Voir ma semaine
              </Link>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
