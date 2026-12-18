import { auth } from "@clerk/nextjs/server";
import { notFound, redirect } from "next/navigation";
import { DeclinerView } from "@/components/studio/decliner/DeclinerView";
import { getBalance } from "@/lib/studio/credits";
import { addDays, declineOptions } from "@/lib/studio/decline";
import { getPublication } from "@/lib/studio/publications";
import { getSettings } from "@/lib/studio/settings";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { StudioPublication } from "@/types/studio";

export const dynamic = "force-dynamic";
export const metadata = { title: "Décliner un contenu · Studio de création" };

export default async function DeclinerPage({ params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) redirect("/connexion");
  const settings = await getSettings(userId);
  if (!settings) redirect("/dashboard/studio/reglages");
  const { id } = await params;
  const src = await getPublication(userId, id);
  if (!src) notFound();
  if (src.status === "a_creer") redirect(`/dashboard/studio/${src.format}/${src.id}`);
  const [balance, existing] = await Promise.all([
    getBalance(userId),
    createServerSupabaseClient().from("studio_publications").select("*").eq("user_id", userId).eq("derived_from", src.id).order("scheduled_date"),
  ]);
  const made = (existing.data ?? []) as StudioPublication[];
  const options = declineOptions(src.format).map((o) => ({
    done: made.some((m) => m.visual_idea === o.visual),
    key: o.key, format: o.format, label: o.label, hint: o.hint, credits: o.frames,
    date: addDays(src.scheduled_date, o.offset),
    time: settings.week_template?.times?.[o.format] || settings.preferred_time || src.scheduled_time,
  }));
  return <DeclinerView src={src} settings={settings} balance={balance} options={options} existing={made} />;
}
