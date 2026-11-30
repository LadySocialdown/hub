import { StrategyForm } from "@/components/cahier/StrategyForm";
import { defaultStrategy, getStrategy } from "@/lib/cahier/data";
import { currentMonth, monthBounds, monthPublications, requireCahierUser } from "@/lib/cahier/page";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ma stratégie · Cahier de bord" };

export default async function StrategiePage() {
  const { userId } = await requireCahierUser();
  const month = currentMonth();
  const [strategy, pubs] = await Promise.all([getStrategy(userId), monthPublications(userId, month)]);
  const coverage: Record<string, number> = {};
  const messageUsage: Record<string, number> = {};
  for (const p of pubs) {
    if (p.problem) coverage[p.problem] = (coverage[p.problem] ?? 0) + 1;
    if (p.key_message) messageUsage[p.key_message] = (messageUsage[p.key_message] ?? 0) + 1;
  }
  return <StrategyForm initial={strategy ?? defaultStrategy(userId)} monthName={monthBounds(month).name} coverage={coverage} messageUsage={messageUsage} />;
}
