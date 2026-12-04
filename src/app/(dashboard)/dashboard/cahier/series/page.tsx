import { SeriesPage } from "@/components/cahier/SeriesPage";
import { defaultMonth, getMonth, listSeries } from "@/lib/cahier/data";
import { currentMonth, requireCahierUser } from "@/lib/cahier/page";
import { defaultWeek, isoDate, planMonth, weekCount } from "@/lib/cahier/plan";
import { listPublications } from "@/lib/studio/publications";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mes séries · Cahier de bord" };

export default async function SeriesRoute() {
  const { userId, settings } = await requireCahierUser();
  const now = new Date();
  const month = currentMonth(now);
  const later = new Date(now);
  later.setDate(later.getDate() + 60);
  const [series, mo, upcoming] = await Promise.all([listSeries(userId), getMonth(userId, month), listPublications(userId, isoDate(now), isoDate(later))]);
  const m = mo ?? defaultMonth(userId, month, settings.posts_per_week);
  const monthTotal = planMonth({ month, objective: m.objective, postsPerWeek: m.posts_per_week, pillars: settings.pillars, tempsForts: m.temps_forts, customRatios: m.pillar_ratios, week: settings.week_template }).length;
  const episodes = upcoming.filter((p) => p.series_id).map((p) => ({ series_id: p.series_id as string, date: p.scheduled_date, title: p.title }));
  const week = settings.week_template && weekCount(settings.week_template) ? settings.week_template : defaultWeek(m.posts_per_week, settings.preferred_time);
  const pubDays = Object.keys(week.days).map(Number);
  return <SeriesPage today={isoDate(now)} pubDays={pubDays} initial={series} pillars={settings.pillars} month={month} monthTotal={monthTotal} episodes={episodes} />;
}
