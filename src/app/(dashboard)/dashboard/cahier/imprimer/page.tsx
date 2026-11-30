import { PrintButton } from "@/components/cahier/PrintButton";
import { defaultMonth, getMonth, getStrategy } from "@/lib/cahier/data";
import { currentMonth, monthBounds, monthPublications, requireCahierUser } from "@/lib/cahier/page";
import { OBJECTIVE_PRESETS, monthRatios, pillarCounts } from "@/lib/cahier/plan";
import { DAY_SHORT, FORMAT_LABEL, MONTH_SHORT, kpiFor, parseDate } from "@/lib/studio/constants";

export const dynamic = "force-dynamic";
export const metadata = { title: "Cahier de bord à imprimer" };

const th = "border-b-2 border-[var(--cacao)] px-2 py-1.5 text-left text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--mocha)]";
const td = "border-b border-[var(--mocha-light)] px-2 py-1.5 align-top text-[12px]";

export default async function ImprimerRoute({ searchParams }: { searchParams: Promise<{ mois?: string; auto?: string }> }) {
  const { userId, settings } = await requireCahierUser();
  const sp = await searchParams;
  const now = new Date();
  const allowed = [currentMonth(now), currentMonth(new Date(now.getFullYear(), now.getMonth() + 1, 1)), currentMonth(new Date(now.getFullYear(), now.getMonth() - 1, 1))];
  const month = allowed.includes(sp.mois ?? "") ? (sp.mois as string) : allowed[0];
  const b = monthBounds(month);
  const [mo, strategy, pubs] = await Promise.all([getMonth(userId, month), getStrategy(userId), monthPublications(userId, month)]);
  const m = mo ?? defaultMonth(userId, month, settings.posts_per_week);
  const targets = monthRatios(m.objective, settings.pillars, m.pillar_ratios);
  const counts = pillarCounts(pubs, settings.pillars);
  const p = strategy?.persona;

  return (
    <article className="flex flex-col gap-6 rounded-2xl bg-white p-8 text-[var(--noir)] print:p-0">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--mocha)]">Cahier de bord{settings.handle ? ` · @${settings.handle.replace(/^@/, "")}` : ""}</span>
          <h1 className="m-0 font-serif text-[36px] font-semibold text-[var(--cacao)]">Ma ligne éditoriale de {b.name} {b.y}</h1>
          <p className="m-0 text-sm">
            Objectif : <b>{OBJECTIVE_PRESETS[m.objective].label}</b> · Rythme : <b>{m.posts_per_week} publications par semaine</b> · <b>{pubs.length}</b> contenus prévus
          </p>
        </div>
        <PrintButton auto={sp.auto === "1"} />
      </header>

      <section className="grid gap-6 md:grid-cols-2 print:grid-cols-2">
        <div className="flex flex-col gap-2">
          <h2 className="m-0 font-serif text-xl font-semibold text-[var(--cacao)]">Ma cliente idéale</h2>
          {p?.nom || p?.portrait ? <p className="m-0 text-[13px]"><b>{p?.nom}</b>{p?.portrait ? `, ${p.portrait}` : ""}</p> : null}
          {p?.problemes.length ? <p className="m-0 text-[13px]"><b>Ses problèmes :</b> {p.problemes.join(" ; ")}</p> : null}
          {p?.objections.length ? <p className="m-0 text-[13px]"><b>Ses objections :</b> {p.objections.join(" ; ")}</p> : null}
          {strategy?.promesse ? <p className="m-0 text-[13px]"><b>Ma promesse :</b> {strategy.promesse}</p> : null}
          {strategy?.messages.length ? <p className="m-0 text-[13px]"><b>Mes messages clés :</b> {strategy.messages.join(" ; ")}</p> : null}
          {!strategy && <p className="m-0 text-[13px] opacity-60">Stratégie pas encore remplie.</p>}
        </div>
        <div className="flex flex-col gap-2">
          <h2 className="m-0 font-serif text-xl font-semibold text-[var(--cacao)]">Mes piliers ce mois-ci</h2>
          <table className="w-full border-collapse">
            <thead><tr><th className={th}>Pilier</th><th className={th}>Visé</th><th className={th}>Prévu</th></tr></thead>
            <tbody>
              {settings.pillars.map((pl, i) => (
                <tr key={pl.name}><td className={td}>{pl.name}</td><td className={td}>{Math.round(targets[i])} %</td><td className={td}>{counts[i].count} ({counts[i].pct} %)</td></tr>
              ))}
            </tbody>
          </table>
          {m.temps_forts.length > 0 && (
            <p className="m-0 text-[13px]"><b>Temps forts :</b> {m.temps_forts.map((t) => `${Number(t.date.slice(8))}/${Number(t.date.slice(5, 7))} ${t.label}`).join(" ; ")}</p>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="m-0 font-serif text-xl font-semibold text-[var(--cacao)]">Mon calendrier</h2>
        {!pubs.length && <p className="m-0 text-[13px] opacity-60">Aucun contenu prévu pour ce mois.</p>}
        {pubs.length > 0 && (
          <table className="w-full border-collapse">
            <thead>
              <tr><th className={th}>Date</th><th className={th}>Format</th><th className={th}>Pilier</th><th className={th}>Sujet et accroche</th><th className={th}>Appel à l&apos;action</th><th className={th}>Objectif</th></tr>
            </thead>
            <tbody>
              {pubs.map((x) => {
                const d = parseDate(x.scheduled_date);
                return (
                  <tr key={x.id} className="break-inside-avoid">
                    <td className={`${td} whitespace-nowrap font-bold`}>{DAY_SHORT[d.getDay()]} {d.getDate()} {MONTH_SHORT[d.getMonth()]}</td>
                    <td className={td}>{FORMAT_LABEL[x.format]}</td>
                    <td className={td}>{x.pillar}</td>
                    <td className={td}><b>{x.title}</b>{x.hook ? <><br />{x.hook}</> : null}</td>
                    <td className={td}>{x.cta}</td>
                    <td className={td}>{x.objective}<br /><span className="opacity-60">À suivre : {kpiFor(x.format, x.objective)}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
      <p className="m-0 text-[11px] opacity-60">Lady Socialdown · cahier de bord généré le {now.toLocaleDateString("fr-FR")}</p>
    </article>
  );
}
