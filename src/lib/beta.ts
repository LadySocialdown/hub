import "server-only";
import { cache } from "react";
import { clerkClient } from "@clerk/nextjs/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export type BetaTester = {
  email: string; until: string; credits: number; note: string | null;
  user_id: string | null; created_at: string; activated_at: string | null;
};
export type Feedback = {
  id: string; user_id: string; email: string | null; kind: FeedbackKind; page: string | null;
  message: string; status: "nouveau" | "traite"; created_at: string;
};
import { FEEDBACK_KINDS, type FeedbackKind } from "@/lib/beta-kinds";
export { FEEDBACK_KINDS, type FeedbackKind };

export const todayIso = () => new Date().toISOString().slice(0, 10);

export async function primaryEmail(userId: string): Promise<string | null> {
  try {
    const u = await (await clerkClient()).users.getUser(userId);
    return (u.emailAddresses.find((e) => e.id === u.primaryEmailAddressId)?.emailAddress ?? null)?.toLowerCase() ?? null;
  } catch {
    return null;
  }
}

/**
 * Statut bêta de l'utilisatrice. À sa première connexion, une bêta testeuse ajoutée
 * par email est rattachée à son compte et reçoit ses crédits offerts.
 */
export const getBetaStatus = cache(async (userId: string): Promise<{ beta: boolean; until: string | null }> => {
  try {
    const supabase = createServerSupabaseClient();
    const { data: mine } = await supabase.from("beta_testers").select("*").eq("user_id", userId).maybeSingle();
    let row = mine as BetaTester | null;
    if (!row) {
      const email = await primaryEmail(userId);
      if (!email) return { beta: false, until: null };
      const { data: pending } = await supabase.from("beta_testers").select("*").eq("email", email).is("user_id", null).maybeSingle();
      row = pending as BetaTester | null;
      if (row) {
        const { error } = await supabase.from("beta_testers").update({ user_id: userId, activated_at: new Date().toISOString() }).eq("email", email).is("user_id", null);
        if (!error && row.credits > 0) {
          await supabase.from("studio_credit_ledger").insert({
            user_id: userId, delta: row.credits, bucket: "pack", reason: "Crédits offerts : bêta testeuse",
            expires_at: new Date(`${row.until}T23:59:59Z`).toISOString(),
          });
        }
      }
    }
    if (!row) return { beta: false, until: null };
    return { beta: row.until >= todayIso(), until: row.until };
  } catch {
    // Tables pas encore créées (migration 015) : pas de bêta.
    return { beta: false, until: null };
  }
});
