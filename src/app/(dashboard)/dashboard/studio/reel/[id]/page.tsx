import { ReelEditor } from "@/components/studio/editor/ReelEditor";
import { loadEditor } from "@/lib/studio/page-data";

export const dynamic = "force-dynamic";
export const metadata = { title: "Créer ton reel · Studio de création" };

export default async function ReelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await loadEditor(id, "reel");
  return <ReelEditor key={data.pub.updated_at} {...data} />;
}
