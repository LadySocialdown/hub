import { StatsPage } from "@/components/cahier/StatsPage";
import { monthBounds, monthPublications, recentMonths, requireCahierUser } from "@/lib/cahier/page";
import { isoDate } from "@/lib/cahier/plan";

export const dynamic = "force-dynamic";
export const metadata = { title: "Statistiques · Cahier de bord" };

export default async function StatistiquesRoute({ searchParams }: { searchParams: Promise<{ mois?: string }> }) {
  const { userId } = await requireCahierUser();
  const months = recentMonths();
  const sp = await searchParams;
  const month = months.some((m) => m.value === sp.mois) ? (sp.mois as string) : months[0].value;
  const today = isoDate(new Date());
  const pubs = (await monthPublications(userId, month)).filter((p) => p.scheduled_date <= today);
  return <StatsPage key={month} initial={pubs} month={month} monthName={monthBounds(month).name} months={months} />;
}
