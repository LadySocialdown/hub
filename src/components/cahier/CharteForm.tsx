"use client";

import { useState } from "react";
import { Plus, Sparkles, X } from "lucide-react";
import { card, field, muted, textarea } from "@/components/studio/ui";
import { OBJECTIVES } from "@/lib/cahier/plan";
import { pillarColor } from "@/lib/studio/theme";
import type { CahierCharte } from "@/types/cahier";
import type { StudioPillar } from "@/types/studio";
import { ChipList, PageIntro, SaveBadge, h2, kicker, sand, useDebouncedSave } from "./ui";

const pill = (on: boolean) =>
  `min-h-11 rounded-full px-4 text-sm font-bold ${on ? "border border-[var(--cacao)] bg-[var(--cacao)] text-[var(--ivoire)]" : "border border-[var(--mocha)]/40 bg-transparent text-[var(--cacao)]"}`;

/** Exemple de légende construit à partir de la charte (aucun appel à l'IA). */
function samplecaption(c: CahierCharte, envie: string, pillar: string) {
  const tu = c.tutoiement;
  const e1 = c.emojis_maison[0] ?? "";
  const e2 = c.emojis_maison[1] ?? e1;
  const em = (x: string) => (c.emojis === 0 || !x ? "" : " " + x);
  const want = envie ? envie.charAt(0).toLowerCase() + envie.slice(1) : "un résultat qui te ressemble";
  const opener = c.chaleur <= 2
    ? `${tu ? "Tu veux" : "Vous voulez"} ${tu ? want : want.replace(/\bte\b/g, "vous").replace(/\bton\b/g, "votre").replace(/\bta\b/g, "votre")} ?`
    : `Trois points pour ${want.replace(/^(.)/, (m) => m)}.`;
  const middle = c.legerete <= 2
    ? `Je ${tu ? "t'" : "vous "}explique tout, simplement.${em(e1)}`
    : `Voici la méthode que j'applique au quotidien, étape par étape.${em(e1)}`;
  const ctaList = c.ctas["Apporter de la valeur"] ?? [];
  const cta = (ctaList[0] || (tu ? "Enregistre ce post pour plus tard" : "Enregistrez ce post pour plus tard")) + (c.emojis === 2 ? " " + e2 + e1 : em(e2));
  const tags = c.hashtags[pillar] ?? "";
  return [opener, middle, cta, c.signature, tags].filter(Boolean).join("\n\n");
}

export function CharteForm({ initial, pillars, envie }: { initial: CahierCharte; pillars: StudioPillar[]; envie: string }) {
  const [c, setC] = useState(initial);
  const [ai, setAi] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const { state, save } = useDebouncedSave("/api/cahier/charte");

  const update = (patch: Partial<CahierCharte>) => {
    const next = { ...c, ...patch };
    setC(next);
    save(next);
  };
  const setCtas = (o: string, list: string[]) => update({ ctas: { ...c.ctas, [o]: list } });

  async function suggest(objective: string) {
    setAi(objective);
    setError(null);
    try {
      const res = await fetch("/api/cahier/suggest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "ctas", objective, tutoiement: c.tutoiement }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      const cur = c.ctas[objective] ?? [];
      setCtas(objective, [...cur, ...(json.ctas as string[]).filter((x) => !cur.includes(x))]);
    } catch (e) {
      setError((e as Error).message || "La suggestion n'a pas abouti.");
    } finally {
      setAi(null);
    }
  }

  const preview = samplecaption(c, envie, pillars[0]?.name ?? "");
  const banned = c.mots_non.filter((w) => preview.toLowerCase().includes(w.toLowerCase()));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageIntro kicker="Ma charte éditoriale" title="Ta façon" italic="de parler"
          text="Ton ton, tes mots, tes emojis, tes appels à l'action et tes hashtags. Le studio les applique à chaque légende et chaque slide, pour que tout sonne comme toi." />
        <SaveBadge state={state} />
      </div>
      {error && <p role="alert" className="m-0 text-sm text-[var(--cacao)]">{error}</p>}

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[2_1_640px] flex-col gap-5">
          <section aria-labelledby="t-ton" className={`${card} flex flex-col gap-4 p-6`}>
            <h2 id="t-ton" className={h2}>1. Ton ton</h2>
            <div className="flex flex-wrap gap-5">
              <div className="flex flex-[1_1_220px] flex-col gap-2">
                <span className="text-sm font-bold">Tu t&apos;adresses à ta cliente en</span>
                <div role="group" aria-label="Tutoiement ou vouvoiement" className="flex gap-1.5">
                  <button type="button" aria-pressed={c.tutoiement} onClick={() => update({ tutoiement: true })} className={pill(c.tutoiement)}>Tutoiement</button>
                  <button type="button" aria-pressed={!c.tutoiement} onClick={() => update({ tutoiement: false })} className={pill(!c.tutoiement)}>Vouvoiement</button>
                </div>
              </div>
              <div className="flex flex-[1_1_220px] flex-col gap-2">
                <span className="text-sm font-bold">Les emojis</span>
                <div role="group" aria-label="Quantité d'emojis" className="flex flex-wrap gap-1.5">
                  {(["Aucun", "Quelques-uns", "Beaucoup"] as const).map((l, i) => (
                    <button key={l} type="button" aria-pressed={c.emojis === i} onClick={() => update({ emojis: i as 0 | 1 | 2 })} className={pill(c.emojis === i)}>{l}</button>
                  ))}
                </div>
              </div>
            </div>
            {([["chaleur", "Chaleureuse", "Experte"], ["legerete", "Légère", "Sérieuse"]] as const).map(([k, left, right]) => (
              <div key={k} className="flex flex-col gap-1.5">
                <div className="flex justify-between text-sm font-bold"><span>{left}</span><span>{right}</span></div>
                <label htmlFor={`ch-${k}`} className="sr-only">{left} ou {right}</label>
                <input id={`ch-${k}`} type="range" min={0} max={4} value={c[k]} onChange={(e) => update({ [k]: Number(e.target.value) })} className="min-h-8 w-full accent-[var(--cacao)]" />
              </div>
            ))}
          </section>

          <section aria-labelledby="t-mots" className={`${card} flex flex-col gap-4 p-6`}>
            <h2 id="t-mots" className={h2}>2. Tes mots</h2>
            <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(280px,1fr))]">
              <div className={sand}><span className={kicker}>À utiliser</span><ChipList id="add-oui" items={c.mots_oui} onChange={(v) => update({ mots_oui: v })} addLabel="Ajouter un mot à utiliser" placeholder="Ex. : de saison" /></div>
              <div className={sand}><span className={kicker}>À éviter</span><ChipList id="add-non" items={c.mots_non} onChange={(v) => update({ mots_non: v })} addLabel="Ajouter un mot à éviter" placeholder="Ex. : pas cher" /></div>
              <div className={sand}><span className={kicker}>Tes emojis maison</span><ChipList id="add-emo" items={c.emojis_maison} onChange={(v) => update({ emojis_maison: v })} addLabel="Ajouter un emoji" placeholder="Ex. : 🌿" /></div>
              <div className={sand}>
                <label htmlFor="ch-sign" className={kicker}>Ta signature</label>
                <input id="ch-sign" type="text" value={c.signature} onChange={(e) => update({ signature: e.target.value })} placeholder="Sania, fleuriste à Tours" className={field} />
                <p className={`m-0 text-[13px] ${muted}`}>Ajoutée à la fin de chaque légende.</p>
              </div>
            </div>
          </section>

          <section aria-labelledby="t-cta" className={`${card} flex flex-col gap-1 p-6`}>
            <h2 id="t-cta" className={h2}>3. Tes appels à l&apos;action</h2>
            <p className={`m-0 mb-2 text-sm ${muted}`}>Écris les tiens, modifie ceux proposés ou demande d&apos;autres idées. Le studio pioche dedans et les fait tourner pour ne pas se répéter.</p>
            {OBJECTIVES.map((o, oi) => {
              const list = c.ctas[o] ?? [];
              return (
                <div key={o} className="flex flex-col gap-2.5 border-t border-[var(--mocha-light)] py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[15px] font-bold">{o}</span>
                    <button type="button" onClick={() => suggest(o)} disabled={!!ai}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--cacao)] px-3.5 text-[13px] text-[var(--cacao)] disabled:opacity-50">
                      <Sparkles size={14} aria-hidden="true" />
                      {ai === o ? "Recherche…" : "Proposer d'autres idées"}
                    </button>
                  </div>
                  {list.map((t, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <label htmlFor={`cta-${oi}-${i}`} className="sr-only">Appel à l&apos;action {i + 1} pour {o}</label>
                      <input id={`cta-${oi}-${i}`} type="text" value={t} onChange={(e) => setCtas(o, list.map((x, j) => (j === i ? e.target.value : x)))} className={`${field} min-w-0 flex-1 text-sm`} />
                      <button type="button" onClick={() => setCtas(o, list.filter((_, j) => j !== i))} aria-label="Retirer cet appel à l'action"
                        className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-full text-[var(--mocha)]">
                        <X size={16} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                  <button type="button" onClick={() => setCtas(o, [...list, ""])}
                    className="inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-dashed border-[var(--mocha)] px-4 text-sm text-[var(--cacao)]">
                    <Plus size={16} aria-hidden="true" />
                    Ajouter un appel à l&apos;action
                  </button>
                </div>
              );
            })}
          </section>

          <section aria-labelledby="t-tags" className={`${card} flex flex-col gap-4 p-6`}>
            <div className="flex flex-col gap-1">
              <h2 id="t-tags" className={h2}>4. Tes groupes de hashtags</h2>
              <p className={`m-0 text-sm ${muted}`}>Un groupe par pilier : le studio ajoute le bon groupe selon le pilier du contenu.</p>
            </div>
            <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(260px,1fr))]">
              {pillars.map((p, i) => {
                const col = pillarColor(i);
                const text = c.hashtags[p.name] ?? "";
                return (
                  <div key={p.name} className="flex flex-col gap-2 rounded-[20px] bg-[var(--sable)] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: col.bg, color: col.fg }}>{p.name}</span>
                      <button type="button" disabled={!text} onClick={() => { navigator.clipboard?.writeText(text); setCopied(p.name); setTimeout(() => setCopied(null), 1500); }}
                        className="min-h-9 rounded-full border border-[var(--mocha)]/40 px-3 text-xs text-[var(--cacao)] disabled:opacity-40">
                        {copied === p.name ? "Copié" : "Copier"}
                      </button>
                    </div>
                    <label htmlFor={`tags-${i}`} className="sr-only">Hashtags du pilier {p.name}</label>
                    <textarea id={`tags-${i}`} rows={3} value={text} onChange={(e) => update({ hashtags: { ...c.hashtags, [p.name]: e.target.value } })}
                      placeholder="#tonmetier #taville #tonsujet" className={`${textarea} resize-y bg-white text-[13px]`} />
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <aside aria-label="Aperçu de ta charte" className="flex min-w-0 flex-[1_1_340px] flex-col gap-4 lg:sticky lg:top-5">
          <div className={`${card} flex flex-col gap-3 p-6`}>
            <h2 className={`${h2} text-[26px]`}>Aperçu d&apos;une légende</h2>
            <p className={`m-0 text-[13px] ${muted}`}>Ta charte appliquée à une légende type. Change un réglage pour voir la différence.</p>
            <div className="whitespace-pre-line rounded-2xl bg-[var(--sable)] p-4 text-sm leading-relaxed">{preview}</div>
            {banned.length > 0 && (
              <p role="status" className="m-0 rounded-xl bg-[#8E4E45] px-3 py-2.5 text-[13px] text-[var(--ivoire)]">
                Attention : « {banned.join(" », « ")} » fait partie de tes mots à éviter. Le studio le remplacera.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
