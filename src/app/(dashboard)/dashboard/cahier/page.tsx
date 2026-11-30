import { CahierDashboard } from "@/components/cahier/dashboard/CahierDashboard";
import { defaultMonth, getCharte, getMonth, getStrategy, listIdeas } from "@/lib/cahier/data";
import { currentMonth, monthPublications, requireCahierUser } from "@/lib/cahier/page";
import { isoDate } from "@/lib/cahier/plan";
import { getBalance } from "@/lib/studio/credits";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tableau de bord · Cahier de bord" };

export default async function CahierPage({ searchParams }: { searchParams: Promise<{ mois?: string }> }) {
  const { userId, settings } = await requireCahierUser();
  const now = new Date();
  const cur = currentMonth(now);
  const next = currentMonth(new Date(now.getFullYear(), now.getMonth() + 1, 1));
  const sp = await searchParams;
  // Mois en cours et mois suivant uniquement (on prépare, on ne remonte pas le temps ici).
  const month = sp.mois === next ? next : cur;

  const [mo, pubs, ideas, strategy, charte, balance] = await Promise.all([
    getMonth(userId, month), monthPublications(userId, month), listIdeas(userId), getStrategy(userId), getCharte(userId), getBalance(userId),
  ]);
  return (
    <CahierDashboard
      key={month}
      month={month}
      today={isoDate(now)}
      nextMonth={month === cur ? next : null}
      settings={settings}
      initialMonth={mo ?? defaultMonth(userId, month, settings.posts_per_week)}
      initialPubs={pubs}
      initialIdeas={ideas}
      strategy={strategy}
      balance={balance}
      setup={{ strategy: !!strategy && strategy.persona.problemes.length > 0 && strategy.messages.length > 0, charte: !!charte, month: !!mo }}
    />
  );
}
