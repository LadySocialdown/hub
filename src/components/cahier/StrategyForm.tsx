"use client";

import { useState } from "react";
import { Plus, Sparkles, X } from "lucide-react";
import { card, field, muted, textarea } from "@/components/studio/ui";
import type { CahierStrategy, Persona } from "@/types/cahier";
import { ChipList, PageIntro, SaveBadge, h2, kicker, sand, useDebouncedSave } from "./ui";

const badge = (n: number) =>
  `rounded-full px-2.5 py-1 text-xs font-bold ${n === 0 ? "bg-[#8E4E45] text-[var(--ivoire)]" : n < 2 ? "bg-[var(--mocha-light)] text-[var(--cacao)]" : "border border-[var(--mocha-light)] bg-white text-[var(--cacao)]"}`;

export function StrategyForm({ initial, monthName, coverage, messageUsage }: {
  initial: CahierStrategy;
  monthName: string;
  coverage: Record<string, number>;
  messageUsage: Record<string, number>;
}) {
  const [s, setS] = useState(initial);
  const [ai, setAi] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { state, save } = useDebouncedSave("/api/cahier/strategy");

  const update = (next: CahierStrategy) => {
    setS(next);
    save(next);
  };
  const setPersona = (patch: Partial<Persona>) => update({ ...s, persona: { ...s.persona, ...patch } });

  async function suggest(kind: "persona" | "messages") {
    setAi(kind);
    setError(null);
    try {
      const res = await fetch("/api/cahier/suggest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      const merge = (a: string[], b: string[] = []) => [...a, ...b.filter((x) => !a.includes(x))];
      if (kind === "persona") {
        const p = s.persona;
        setPersona({ problemes: merge(p.problemes, json.problemes), envies: merge(p.envies, json.envies), objections: merge(p.objections, json.objections), mots: merge(p.mots, json.mots) });
      } else {
        update({ ...s, promesse: s.promesse || json.promesse, messages: merge(s.messages, json.messages).slice(0, 5) });
      }
    } catch (e) {
      setError((e as Error).message || "La suggestion n'a pas abouti.");
    } finally {
      setAi(null);
    }
  }

  const points = [
    ...s.persona.problemes.map((t) => ({ text: t, kind: "Problème" })),
    ...s.persona.objections.map((t) => ({ text: t, kind: "Objection" })),
  ];
  const covered = points.filter((p) => (coverage[p.text] ?? 0) > 0).length;
  const aiBtn = "inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--cacao)] px-5 text-sm font-bold text-[var(--ivoire)] disabled:opacity-60";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageIntro kicker="Ma stratégie" title="Ta cliente idéale" italic="et tes messages clés"
          text="La base de toute ta ligne éditoriale. Chaque contenu de ton calendrier répond à un problème ou une objection de ta cliente, et le studio écrit avec ses mots." />
        <SaveBadge state={state} />
      </div>
      {error && <p role="alert" className="m-0 text-sm text-[var(--cacao)]">{error}</p>}

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[2_1_640px] flex-col gap-5">
          <section aria-labelledby="t-cliente" className={`${card} flex flex-col gap-4 p-6`}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h2 id="t-cliente" className={h2}>1. Ta cliente idéale</h2>
                <p className={`m-0 text-sm ${muted}`}>Une seule personne précise, pas « tout le monde ». Plus elle est concrète, plus tes contenus parlent juste.</p>
              </div>
              <button type="button" onClick={() => suggest("persona")} disabled={!!ai} className={aiBtn}>
                <Sparkles size={16} aria-hidden="true" />
                {ai === "persona" ? "Recherche d'idées…" : "Compléter avec l'IA"}
              </button>
            </div>
            <div className="flex flex-wrap gap-3.5">
              <div className="flex flex-[1_1_200px] flex-col gap-1.5">
                <label htmlFor="st-nom" className="text-sm font-bold">Son prénom</label>
                <input id="st-nom" type="text" value={s.persona.nom} onChange={(e) => setPersona({ nom: e.target.value })} placeholder="Camille" className={field} />
              </div>
              <div className="flex flex-[2_1_320px] flex-col gap-1.5">
                <label htmlFor="st-portrait" className="text-sm font-bold">Son portrait en une phrase</label>
                <input id="st-portrait" type="text" value={s.persona.portrait} onChange={(e) => setPersona({ portrait: e.target.value })}
                  placeholder="34 ans, vit à Tours, offre des fleurs 4 à 5 fois par an" className={field} />
              </div>
            </div>
            <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(280px,1fr))]">
              {([
                ["problemes", "Ses problèmes", "Ex. : elle ne sait jamais quoi offrir"],
                ["envies", "Ses envies", "Ex. : faire plaisir sans se tromper"],
                ["objections", "Ses objections", "Ex. : c'est trop cher pour des fleurs"],
                ["mots", "Ses mots à elle", "Ex. : « je n'ai pas la main verte »"],
              ] as const).map(([key, title, ph]) => (
                <div key={key} className={sand}>
                  <span className={kicker}>{title}</span>
                  <ChipList id={`add-${key}`} items={s.persona[key]} onChange={(v) => setPersona({ [key]: v })} addLabel={`Ajouter : ${title.toLowerCase()}`} placeholder={ph} />
                  {key === "mots" && <p className={`m-0 text-[13px] ${muted}`}>Recopie des phrases entendues en message, en commentaire ou en boutique : le studio les reprend dans tes accroches.</p>}
                </div>
              ))}
            </div>
          </section>

          <section aria-labelledby="t-messages" className={`${card} flex flex-col gap-4 p-6`}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h2 id="t-messages" className={h2}>2. Tes messages clés</h2>
                <p className={`m-0 text-sm ${muted}`}>Ce que tu veux que ta cliente retienne de toi. Ils doivent revenir régulièrement dans tes contenus.</p>
              </div>
              <button type="button" onClick={() => suggest("messages")} disabled={!!ai} className={aiBtn}>
                <Sparkles size={16} aria-hidden="true" />
                {ai === "messages" ? "Recherche d'idées…" : "Proposer avec l'IA"}
              </button>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="st-promesse" className="text-sm font-bold">Ta promesse</label>
              <textarea id="st-promesse" rows={2} value={s.promesse} onChange={(e) => update({ ...s, promesse: e.target.value })}
                placeholder="Des fleurs de saison composées pour la personne que tu veux toucher, livrées à Tours en 24 h." className={`${textarea} resize-y`} />
            </div>
            <div className="flex flex-col gap-2.5">
              <span className="text-sm font-bold">Tes 3 à 5 messages à répéter</span>
              {s.messages.map((m, i) => {
                const n = messageUsage[m] ?? 0;
                return (
                  <div key={i} className="flex flex-wrap items-center gap-3 rounded-[14px] bg-[var(--sable)] px-3.5 py-2.5">
                    <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-[var(--cacao)] text-[13px] font-bold text-[var(--ivoire)]">{i + 1}</span>
                    <label htmlFor={`msg-${i}`} className="sr-only">Message {i + 1}</label>
                    <input id={`msg-${i}`} type="text" value={m} onChange={(e) => update({ ...s, messages: s.messages.map((x, j) => (j === i ? e.target.value : x)) })}
                      className={`${field} min-w-0 flex-[1_1_260px] bg-white`} />
                    <span className={badge(n)}>{n === 0 ? `Absent en ${monthName}` : `${n} fois en ${monthName}`}</span>
                    <button type="button" onClick={() => update({ ...s, messages: s.messages.filter((_, j) => j !== i) })} aria-label={`Retirer le message ${i + 1}`}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--mocha)]">
                      <X size={16} aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
              {s.messages.length < 5 && (
                <button type="button" onClick={() => update({ ...s, messages: [...s.messages, ""] })}
                  className="inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-dashed border-[var(--mocha)] px-4 text-sm text-[var(--cacao)]">
                  <Plus size={16} aria-hidden="true" />
                  Ajouter un message
                </button>
              )}
            </div>
            <div className="flex flex-col gap-2.5">
              <span className="text-sm font-bold">Tes preuves</span>
              <ChipList id="add-preuve" items={s.preuves} onChange={(v) => update({ ...s, preuves: v })} addLabel="Ajouter une preuve" placeholder="Ex. : 4,9/5 sur 87 avis Google" bg="bg-white" />
            </div>
          </section>
        </div>

        <aside aria-label="Couverture de ta stratégie" className="flex min-w-0 flex-[1_1_340px] flex-col gap-4 lg:sticky lg:top-5">
          <div className="flex flex-col gap-3 rounded-[20px] bg-[var(--cacao)] p-6 text-[var(--ivoire)]">
            <span className="text-[13px] font-bold uppercase tracking-[0.1em] text-[#F1E6DE]">En {monthName}</span>
            <span className="font-serif text-[44px] font-bold leading-none">{covered} / {points.length}</span>
            <span className="text-sm">problèmes et objections traités par au moins un contenu de ton calendrier.</span>
          </div>
          <div className={`${card} flex flex-col gap-2.5 p-6`}>
            <h2 className={`${h2} text-[26px]`}>Ce que ton calendrier traite</h2>
            {points.length === 0 && <p className={`m-0 text-sm ${muted}`}>Ajoute les problèmes et objections de ta cliente : tu verras ici lesquels tes contenus traitent.</p>}
            {points.map((p) => {
              const n = coverage[p.text] ?? 0;
              return (
                <div key={p.kind + p.text} className="flex items-center justify-between gap-2.5 border-t border-[var(--mocha-light)] py-2">
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">{p.text}</span>
                    <span className={`text-xs ${muted}`}>{p.kind}</span>
                  </div>
                  <span className={badge(n)}>{n === 0 ? "Aucun contenu" : `${n} contenu${n > 1 ? "s" : ""}`}</span>
                </div>
              );
            })}
            <p className={`m-0 text-[13px] ${muted}`}>Un point à 0 ? Ton cahier de bord le place en priorité dans les idées du mois prochain.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
