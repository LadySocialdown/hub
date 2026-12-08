"use client";

import { useCallback, useMemo, useState } from "react";
import { FounderViewToggle } from "@/components/studio/FounderViewToggle";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarRange, FileDown, RefreshCw, Settings, Sparkles, Wand2 } from "lucide-react";
import { card, muted } from "@/components/studio/ui";
import { defaultWeek, monthRatios, parcoursOf, pillarCounts, planMonth, weekCount } from "@/lib/cahier/plan";
import { balanceScore } from "@/lib/cahier/score";
import { MONTH_NAMES } from "@/lib/studio/constants";
import type { CahierIdea, CahierMonth, CahierStrategy, MonthObjective, TempsFort } from "@/types/cahier";
import type { CreditBalance, StudioPublication, StudioSettings, WeekTemplate } from "@/types/studio";
import { PageIntro, SaveBadge, h2, useDebouncedSave } from "../ui";
import { DetailSheet } from "./DetailSheet";
import { IdeaReserve } from "./IdeaReserve";
import { MonthCalendar, type Placing } from "./MonthCalendar";
import { DistributionCards, MonthSettingsCard, ScoreCards, SetupSteps } from "./MonthPanels";

const stateTouched = (s: string) => s === "saved" || s === "saving";

async function api<T>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "L'action n'a pas abouti.");
  return json as T;
}

export function CahierDashboard({ month, today, nextMonth, settings, initialMonth, initialPubs, initialIdeas, strategy, balance, setup }: {
  month: string;
  today: string;
  nextMonth: string | null;
  settings: StudioSettings;
  initialMonth: CahierMonth;
  initialPubs: StudioPublication[];
  initialIdeas: CahierIdea[];
  strategy: CahierStrategy | null;
  balance: CreditBalance;
  setup: { strategy: boolean; charte: boolean; month: boolean };
}) {
  const router = useRouter();
  const [mo, setMo] = useState(initialMonth);
  const [pubs, setPubs] = useState(initialPubs);
  const [ideas, setIdeas] = useState(initialIdeas);
  const [selected, setSelected] = useState<string | null>(null);
  const [placing, setPlacing] = useState<Placing>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [draftPillar, setDraftPillar] = useState("");
  const { state, save } = useDebouncedSave("/api/cahier/month");
  const [week, setWeek] = useState<WeekTemplate>(settings.week_template && weekCount(settings.week_template) ? settings.week_template : defaultWeek(initialMonth.posts_per_week, settings.preferred_time));
  const weekSave = useDebouncedSave("/api/cahier/week");

  const [y, m] = month.split("-").map(Number);
  const monthName = MONTH_NAMES[m - 1];
  const planned = useMemo(
    () => planMonth({ month, objective: mo.objective, postsPerWeek: mo.posts_per_week, pillars: settings.pillars, tempsForts: mo.temps_forts, customRatios: mo.pillar_ratios, week }).length,
    [month, mo.objective, mo.posts_per_week, mo.temps_forts, mo.pillar_ratios, settings.pillars, week],
  );
  const items = pubs.map((p) => ({ ...p, problem: p.problem ?? "", key_message: p.key_message ?? "" }));
  const score = balanceScore({ items, pillars: settings.pillars, objective: mo.objective, postsPerWeek: weekCount(week), persona: strategy?.persona, messages: strategy?.messages, customRatios: mo.pillar_ratios });
  const targets = monthRatios(mo.objective, settings.pillars, mo.pillar_ratios).map(Math.round);
  const counts = pillarCounts(pubs, settings.pillars);
  const objectives: Record<string, number> = {};
  for (const p of pubs) objectives[p.objective] = (objectives[p.objective] ?? 0) + 1;
  const cahierCount = pubs.filter((p) => p.source === "cahier").length;
  const isPast = `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}` < today;
  const problems = [...(strategy?.persona.problemes ?? []), ...(strategy?.persona.objections ?? [])];
  const messages = strategy?.messages ?? [];
  const selectedPub = pubs.find((p) => p.id === selected) ?? null;

  const fail = (e: unknown) => setError((e as Error).message || "L'action n'a pas abouti.");
  const updateMonth = (patch: { objective?: MonthObjective; posts_per_week?: 3 | 5 | 7; temps_forts?: TempsFort[] }) => {
    const next = { ...mo, ...patch };
    setMo(next);
    save({ month, objective: next.objective, posts_per_week: next.posts_per_week, temps_forts: next.temps_forts, reset_ratios: !next.pillar_ratios });
  };

  async function generate(replace: boolean) {
    if (replace && !window.confirm("Les idées à venir qui ne sont pas encore créées dans le studio seront remplacées. Les contenus déjà créés restent à leur place. Continuer ?")) return;
    setBusy("generate");
    setError(null);
    setNotice(null);
    try {
      const out = await api<{ publications: StudioPublication[]; added: number }>("/api/cahier/generate", "POST", { month, replace });
      setPubs(out.publications);
      setNotice(out.added ? `${out.added} idées ajoutées à ton calendrier.` : "Ton calendrier est déjà complet pour les jours à venir.");
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  }

  const patchPub = useCallback(async (id: string, patch: Partial<StudioPublication>) => {
    const local = patch.objective ? { ...patch, parcours: parcoursOf(patch.objective) } : patch;
    setPubs((list) => list.map((p) => (p.id === id ? { ...p, ...local } : p)));
    try {
      await api(`/api/studio/publications/${id}`, "PATCH", patch);
    } catch (e) {
      fail(e);
    }
  }, []);

  async function swapIdea(id: string) {
    setBusy("swap");
    setError(null);
    try {
      const pub = await api<StudioPublication>(`/api/cahier/publications/${id}/swap`, "POST");
      setPubs((list) => list.map((p) => (p.id === id ? pub : p)));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  }

  async function drop(payload: { kind: "pub" | "idea"; id: string }, date: string) {
    setPlacing(null);
    setError(null);
    if (payload.kind === "idea") {
      try {
        const pub = await api<StudioPublication>(`/api/cahier/ideas/${payload.id}/place`, "POST", { date });
        setIdeas((l) => l.filter((i) => i.id !== payload.id));
        setPubs((l) => [...l, pub].sort((a, b) => (a.scheduled_date + a.scheduled_time).localeCompare(b.scheduled_date + b.scheduled_time)));
        setSelected(pub.id);
      } catch (e) {
        fail(e);
      }
      return;
    }
    const pub = pubs.find((p) => p.id === payload.id);
    if (!pub || pub.scheduled_date === date) return;
    const other = pubs.find((p) => p.scheduled_date === date && p.id !== pub.id);
    setPubs((l) => l.map((p) => (p.id === pub.id ? { ...p, scheduled_date: date } : other && p.id === other.id ? { ...p, scheduled_date: pub.scheduled_date } : p)));
    try {
      await api("/api/cahier/move", "POST", { id: pub.id, date, swapId: other?.id });
    } catch (e) {
      fail(e);
      router.refresh();
    }
  }

  async function addIdea(title: string, pillar: string) {
    try {
      const idea = await api<CahierIdea>("/api/cahier/ideas", "POST", { title, pillar });
      setIdeas((l) => [idea, ...l]);
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  }

  async function reserve(id: string) {
    setBusy("reserve");
    try {
      const idea = await api<CahierIdea>("/api/cahier/ideas", "POST", { fromPublication: id });
      setIdeas((l) => [idea, ...l]);
      setPubs((l) => l.filter((p) => p.id !== id));
      setSelected(null);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  }

  async function deleteIdea(id: string) {
    setIdeas((l) => l.filter((i) => i.id !== id));
    try {
      await api(`/api/cahier/ideas/${id}`, "DELETE");
    } catch (e) {
      fail(e);
    }
  }

  /** Corrige un message clé ou un problème oublié : on l'attribue à la prochaine idée libre et on la réécrit. */
  async function fixAngle(field: "problem" | "key_message", value: string) {
    const target = pubs.find((p) => p.status === "a_creer" && p.scheduled_date >= today && !p[field] && p.format !== "story")
      ?? pubs.find((p) => p.status === "a_creer" && p.scheduled_date >= today);
    if (!target) {
      setError("Aucune idée à venir n'est libre : ajoute un contenu ou régénère le mois.");
      return;
    }
    setPubs((l) => l.map((p) => (p.id === target.id ? { ...p, [field]: value } : p)));
    await api(`/api/studio/publications/${target.id}`, "PATCH", { [field]: value }).catch(fail);
    await swapIdea(target.id);
    setSelected(target.id);
  }

  const alertAction = (id: string) => {
    if (id.startsWith("pilier-")) {
      const name = id.slice(7);
      return { label: `Noter une idée ${name}`, run: () => { setDraftPillar(name); document.getElementById("idea-title")?.focus(); } };
    }
    if (id.startsWith("msg-")) return { label: "L'intégrer à une idée", run: () => fixAngle("key_message", id.slice(4)) };
    if (id.startsWith("pb-")) return { label: "Créer un contenu dessus", run: () => fixAngle("problem", id.slice(3)) };
    return null;
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageIntro kicker={`${monthName} ${y}`} title="Ton cahier" italic="de bord"
          text="Choisis ton objectif du mois et ton rythme réel. Ta répartition de piliers, tes objectifs de contenu et ton calendrier de publications s'ajustent automatiquement." />
        <div className="flex flex-wrap gap-2">
          <a href={`/dashboard/cahier/imprimer?mois=${month}&auto=1`} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--mocha)]/40 px-4 text-sm text-[var(--cacao)]">
            <FileDown size={16} aria-hidden="true" />
            Exporter en PDF
          </a>
          <Link href="/dashboard/studio/reglages" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--mocha)]/40 px-4 text-sm text-[var(--cacao)]">
            <Settings size={16} aria-hidden="true" />
            Modifier mes réglages
          </Link>
          <Link href="/dashboard/studio" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--cacao)] px-5 text-sm font-bold text-[var(--ivoire)]">
            <Wand2 size={16} aria-hidden="true" />
            Ouvrir le studio de création
          </Link>
        </div>
      </div>
      <nav aria-label="Mois" className="flex flex-wrap items-center gap-2 text-sm">
        {month !== today.slice(0, 7) && (
          <Link href="/dashboard/cahier" className="min-h-10 rounded-full border border-[var(--mocha)]/40 px-4 py-2 text-[var(--cacao)]">Revenir au mois en cours</Link>
        )}
        {nextMonth && (
          <Link href={`/dashboard/cahier?mois=${nextMonth}`} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--mocha)]/40 px-4 py-2 text-[var(--cacao)]">
            <CalendarRange size={16} aria-hidden="true" />
            Préparer {MONTH_NAMES[Number(nextMonth.slice(5)) - 1]}
          </Link>
        )}
        <Link href="/dashboard/cahier/revue" className="min-h-10 rounded-full border border-[var(--mocha)]/40 px-4 py-2 text-[var(--cacao)]">Faire ma revue du mois</Link>
        <SaveBadge state={weekSave.state === "idle" ? state : weekSave.state} />
      </nav>
      {error && <p role="alert" className="m-0 rounded-xl bg-[#8E4E45] px-4 py-3 text-sm text-[var(--ivoire)]">{error}</p>}
      {notice && <p role="status" className="m-0 rounded-xl bg-[var(--sable)] px-4 py-3 text-sm text-[var(--cacao)]">{notice}</p>}

      {!(setup.strategy && setup.charte && cahierCount > 0) && (
        <SetupSteps steps={[
          { done: setup.strategy, title: "Décris ta cliente idéale et tes messages clés", text: "Ses problèmes, ses objections, ses mots : chaque idée du calendrier répondra à l'un d'eux.", href: "/dashboard/cahier/strategie", cta: "Remplir ma stratégie" },
          { done: setup.charte, title: "Pose ta charte éditoriale", text: "Ton ton, tes mots, tes appels à l'action et tes mots-clés : le studio écrira comme toi.", href: "/dashboard/cahier/charte", cta: "Remplir ma charte" },
          { done: setup.month || stateTouched(state), title: `Choisis ton objectif et ton rythme de ${monthName}`, text: "Juste en dessous : objectif du mois, nombre de publications par semaine, temps forts.", href: "#t-reglages", cta: "Voir mes réglages" },
          { done: cahierCount > 0, title: `Génère tes idées de ${monthName}`, text: "Une idée par jour de publication, que tu modifies comme tu veux.", href: "#t-gen", cta: "Générer mes idées" },
        ]} />
      )}

      <ScoreCards score={score} hasContent={pubs.length > 0} alertAction={alertAction} />

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="flex flex-col gap-5">
          <MonthSettingsCard objective={mo.objective} tempsForts={mo.temps_forts} monthly={planned} month={month} onChange={updateMonth}
            week={week} onWeek={(w) => { setWeek(w); weekSave.save({ week: w }); }} />
          <section aria-labelledby="t-credits" className={`${card} flex flex-col gap-2 p-6`}>
            <h2 id="t-credits" className={`${h2} text-[26px]`}>Tes crédits</h2>
            {balance.unlimited
              ? <p className="m-0 text-sm"><b>Crédits illimités</b> : compte fondatrice.</p>
              : <p className="m-0 text-sm"><b>{balance.total}</b> crédit{balance.total > 1 ? "s" : ""} disponible{balance.total > 1 ? "s" : ""}, dont {balance.monthly} de ton abonnement.</p>}
            {balance.founder && (
              <div className="flex flex-col items-start gap-1.5">
                {!balance.unlimited && <p className="m-0 text-[13px] font-bold text-[var(--cacao)]">Tu es en vue élève : les crédits sont décomptés comme pour tes élèves.</p>}
                <FounderViewToggle unlimited={!!balance.unlimited} />
              </div>
            )}
            <p className={`m-0 text-[13px] ${muted}`}>Les idées du cahier de bord sont gratuites : un crédit n&apos;est utilisé qu&apos;à la création d&apos;un visuel dans le studio. Les crédits de l&apos;abonnement ne sont pas reportés d&apos;un mois sur l&apos;autre.</p>
          </section>
        </div>
        <DistributionCards
          pillars={settings.pillars.map((p, i) => ({ name: p.name, description: p.description, target: targets[i], count: counts[i].count, pct: counts[i].pct }))}
          objectives={objectives}
          total={pubs.length}
          adjusted={!!mo.pillar_ratios}
          onReset={() => {
            const next = { ...mo, pillar_ratios: null };
            setMo(next);
            save({ month, objective: next.objective, posts_per_week: next.posts_per_week, temps_forts: next.temps_forts, reset_ratios: true });
          }}
        />
      </div>

      {!isPast && (
        cahierCount === 0 ? (
          <section aria-labelledby="t-gen" className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] bg-[var(--cacao)] p-6 text-[var(--ivoire)]">
            <div className="flex max-w-[640px] flex-col gap-1">
              <h2 id="t-gen" className="m-0 font-serif text-[28px] font-semibold">Tes idées de {monthName}</h2>
              <p className="m-0 text-sm">
                Le cahier de bord calcule ton mois ({planned} publications) et écrit une idée pour chaque jour : sujet, accroche, idée de visuel et appel à l&apos;action, à partir de ta stratégie et de ta charte. Tu pourras tout modifier.
              </p>
            </div>
            <button type="button" onClick={() => generate(false)} disabled={!!busy} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--ivoire)] px-6 text-sm font-bold text-[var(--cacao)] disabled:opacity-60">
              <Sparkles size={18} aria-hidden="true" />
              {busy === "generate" ? "Écriture des idées… (environ 30 s)" : `Générer mes idées de ${monthName}`}
            </button>
          </section>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => generate(true)} disabled={!!busy} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--cacao)] px-4 text-sm font-bold text-[var(--cacao)] disabled:opacity-50">
              <RefreshCw size={16} aria-hidden="true" />
              {busy === "generate" ? "Écriture des idées…" : "Recalculer les idées à venir"}
            </button>
            <span className={`text-[13px] ${muted}`}>À faire après avoir changé ton objectif ou ta semaine type. Les contenus déjà créés ne bougent pas.</span>
          </div>
        )
      )}

      <div className="flex flex-col gap-5">
        <MonthCalendar
          month={month}
          monthName={monthName}
          pubs={pubs}
          pillars={settings.pillars}
          tempsForts={mo.temps_forts}
          today={today}
          placing={placing}
          selectedId={selected}
          onSelect={setSelected}
          onDrop={drop}
          onCancelPlacing={() => setPlacing(null)}
        />
        <IdeaReserve
          ideas={ideas}
          pillars={settings.pillars}
          draftPillar={draftPillar}
          onAdd={addIdea}
          onPlan={(it) => { setPlacing({ kind: "idea", id: it.id, title: it.title }); document.getElementById("t-cal")?.scrollIntoView({ behavior: "smooth" }); }}
          onDelete={deleteIdea}
        />
      </div>

      {selectedPub && (
        <DetailSheet
          pub={selectedPub}
          pillars={settings.pillars}
          problems={problems}
          messages={messages}
          busy={busy}
          onClose={() => setSelected(null)}
          onPatch={(patch) => patchPub(selectedPub.id, patch)}
          onContent={(content, save) => (save ? patchPub(selectedPub.id, { content }) : setPubs((list) => list.map((p) => (p.id === selectedPub.id ? { ...p, content } : p))))}
          onSwapIdea={() => swapIdea(selectedPub.id)}
          onMove={() => { setPlacing({ kind: "pub", id: selectedPub.id, title: selectedPub.title }); setSelected(null); document.getElementById("t-cal")?.scrollIntoView({ behavior: "smooth" }); }}
          onReserve={() => reserve(selectedPub.id)}
        />
      )}
    </div>
  );
}
