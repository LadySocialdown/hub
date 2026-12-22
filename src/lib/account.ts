import "server-only";
import { cache } from "react";
import { clerkClient } from "@clerk/nextjs/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Supabase = ReturnType<typeof createServerSupabaseClient>;
type Account = { id: string; email: string; name: string | null };

/** Ce compte existe-t-il encore côté Clerk ? En cas de doute (panne), on répond oui. */
async function existsInClerk(userId: string): Promise<boolean> {
  try {
    await (await clerkClient()).users.getUser(userId);
    return true;
  } catch (e) {
    return (e as { status?: number }).status !== 404;
  }
}

/** Ouvre les formations auxquelles cet email a été invité avant la création du compte. */
async function acceptInvitations(supabase: Supabase, userId: string, email: string) {
  const { data: pending } = await supabase
    .from("formation_invitations")
    .select("id, course_id, granted_by")
    .eq("email", email)
    .eq("status", "pending");
  for (const inv of pending ?? []) {
    const { error } = await supabase
      .from("course_enrollments")
      .upsert({ user_id: userId, course_id: inv.course_id, granted_by: inv.granted_by }, { onConflict: "user_id,course_id" });
    if (error) throw error;
    await supabase
      .from("formation_invitations")
      .update({ status: "accepted", accepted_at: new Date().toISOString() })
      .eq("id", inv.id);
  }
}

/**
 * Enregistre un compte Clerk dans `users`. Si son email appartient à un ancien
 * identifiant qui n'existe plus dans Clerk (passage en production, compte recréé),
 * tous ses contenus sont transférés vers le nouveau. L'email doit être vérifié.
 */
export async function saveAccount({ id, email: rawEmail, name }: Account): Promise<void> {
  const supabase = createServerSupabaseClient();
  const email = rawEmail.toLowerCase();

  const { data: mine, error: readError } = await supabase.from("users").select("id").eq("id", id).maybeSingle();
  if (readError) throw readError;

  if (!mine) {
    const { data: previous, error } = await supabase.from("users").select("id").ilike("email", email.replace(/[\\%_]/g, "\\$&")).maybeSingle();
    if (error) throw error;
    if (previous) {
      if (await existsInClerk(previous.id)) throw new Error("Cet email appartient déjà à un autre compte.");
      const { error: transferError } = await supabase.rpc("transfer_user", { old_id: previous.id, new_id: id });
      if (transferError) throw transferError;
    }
  }

  const { error } = await supabase.from("users").upsert({ id, email, name }, { onConflict: "id" });
  if (error) throw error;
  if (!mine) await acceptInvitations(supabase, id, email);
}

const known = new Set<string>();

/**
 * Garantit que la personne connectée a sa ligne dans `users`, même si le webhook Clerk
 * n'est pas passé. N'empêche jamais la page de s'afficher.
 */
export const ensureAccount = cache(async (userId: string): Promise<void> => {
  if (known.has(userId)) return;
  try {
    const { data } = await createServerSupabaseClient().from("users").select("id").eq("id", userId).maybeSingle();
    if (!data) {
      const user = await (await clerkClient()).users.getUser(userId);
      const primary = user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId);
      if (!primary || primary.verification?.status !== "verified") return;
      const name = [user.firstName, user.lastName].filter(Boolean).join(" ") || null;
      await saveAccount({ id: userId, email: primary.emailAddress, name });
    }
    known.add(userId);
  } catch (e) {
    console.error("Compte non synchronisé", e);
  }
});
