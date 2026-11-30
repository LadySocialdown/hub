import { CharteForm } from "@/components/cahier/CharteForm";
import { defaultCharte, getCharte, getStrategy } from "@/lib/cahier/data";
import { requireCahierUser } from "@/lib/cahier/page";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ma charte éditoriale · Cahier de bord" };

export default async function ChartePage() {
  const { userId, settings } = await requireCahierUser();
  const [charte, strategy] = await Promise.all([getCharte(userId), getStrategy(userId)]);
  const initial = charte ?? { ...defaultCharte(userId), signature: settings.handle ? "@" + settings.handle : "" };
  return <CharteForm initial={initial} pillars={settings.pillars} envie={strategy?.persona.envies[0] ?? ""} />;
}
