import { CampaignsPage } from "@/components/cahier/CampaignsPage";
import { listCampaigns } from "@/lib/cahier/data";
import { requireCahierUser } from "@/lib/cahier/page";
import { isoDate } from "@/lib/cahier/plan";

export const dynamic = "force-dynamic";
export const metadata = { title: "Campagnes · Cahier de bord" };

export default async function CampagnesRoute() {
  const { userId } = await requireCahierUser();
  const campaigns = await listCampaigns(userId);
  return <CampaignsPage initial={campaigns} today={isoDate(new Date())} />;
}
