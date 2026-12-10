import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/auth";
import { todayIso, type BetaTester, type Feedback } from "@/lib/beta";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AddBetaForm, FeedbackList, TestersList } from "./BetaAdmin";

export const metadata: Metadata = { title: "Bêta — Admin" };
export const dynamic = "force-dynamic";

const serif = { fontFamily: "var(--font-cormorant), Georgia, serif" };

export default async function AdminBetaPage() {
  await requireAdminPage();
  const supabase = createServerSupabaseClient();
  const [t, f] = await Promise.all([
    supabase.from("beta_testers").select("*").order("created_at", { ascending: false }),
    supabase.from("feedback").select("*").order("created_at", { ascending: false }).limit(200),
  ]);
  const missing = !!(t.error || f.error);
  const testers = (t.data ?? []) as BetaTester[];
  const feedback = (f.data ?? []) as Feedback[];
  const today = todayIso();
  const d = new Date(); d.setDate(d.getDate() + 60);
  const nouveaux = feedback.filter((x) => x.status === "nouveau").length;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.3em] font-medium text-[var(--mocha)] mb-2">Plateforme</p>
        <h1 className="text-3xl font-semibold text-[var(--cacao)]" style={serif}>Bêta testeuses</h1>
        <p className="text-sm text-[var(--noir)] opacity-60 mt-1">
          {testers.filter((x) => x.until >= today).length} en cours · {nouveaux} avis à lire. Les candidatures arrivent par email depuis la page /beta.
        </p>
      </div>
      {missing && (
        <p role="alert" className="rounded-2xl bg-white border border-[var(--cacao)] p-4 text-sm text-[var(--cacao)]">
          Les tables de la bêta n&apos;existent pas encore : lance la migration 015 dans Supabase pour activer cette page.
        </p>
      )}
      <section className="rounded-2xl bg-white border border-[var(--mocha-light)] p-6 space-y-4">
        <h2 className="text-xl font-semibold text-[var(--cacao)] m-0" style={serif}>Ajouter une bêta testeuse</h2>
        <p className="m-0 text-sm text-[var(--noir)] opacity-70">Elle crée son compte avec cet email : son accès bêta et ses crédits offerts s&apos;activent à sa première connexion.</p>
        <AddBetaForm defaultUntil={d.toISOString().slice(0, 10)} />
      </section>
      <section className="rounded-2xl bg-white border border-[var(--mocha-light)] p-6 space-y-2">
        <h2 className="text-xl font-semibold text-[var(--cacao)] m-0" style={serif}>Les testeuses</h2>
        <TestersList testers={testers} today={today} />
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-[var(--cacao)] m-0" style={serif}>Leurs avis</h2>
        <FeedbackList items={feedback} />
      </section>
    </div>
  );
}
