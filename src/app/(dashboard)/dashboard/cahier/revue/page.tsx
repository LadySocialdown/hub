import { ReviewPage } from "@/components/cahier/ReviewPage";
import { defaultMonth, getMonth } from "@/lib/cahier/data";
import { currentMonth, monthBounds, monthPublications, recentMonths, requireCahierUser } from "@/lib/cahier/page";
import { OBJECTIVE_PRESETS, monthRatios } from "@/lib/cahier/plan";

export const dynamic = "force-dynamic";
export const metadata = { title: "Revue du mois · Cahier de bord" };

export default async function RevueRoute({ searchParams }: { searchParams: Promise<{ mois?: string }> }) {
  const { userId, settings } = await requireCahierUser();
  const now = new Date();
  const months = recentMonths(now);
  const sp = await searchParams;
  // Début de mois : on fait plutôt la revue du mois qui vient de se terminer.
  const month = months.some((m) => m.value === sp.mois) ? (sp.mois as string) : now.getDate() <= 7 ? months[1].value : months[0].value;
  const b = monthBounds(month);
  const next = currentMonth(new Date(b.y, b.m, 1));
  const [mo, nextMo, pubs] = await Promise.all([getMonth(userId, month), getMonth(userId, next), monthPublications(userId, month)]);
  const m = mo ?? defaultMonth(userId, month, settings.posts_per_week);
  return (
    <ReviewPage
      key={month}
      month={month}
      monthName={b.name}
      nextMonth={next}
      nextName={monthBounds(next).name}
      objectiveLabel={OBJECTIVE_PRESETS[m.objective].label}
      pillars={settings.pillars}
      currentRatios={monthRatios(m.objective, settings.pillars, m.pillar_ratios)}
      initialPubs={pubs}
      initialReview={m.review ?? {}}
      applied={!!nextMo?.pillar_ratios}
    />
  );
}
