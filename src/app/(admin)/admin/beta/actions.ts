"use server";

import { revalidatePath } from "next/cache";
import { Resend } from "resend";
import { requireAdmin } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export type AdminState = { ok: boolean; message: string };

/** Ajoute une bêta testeuse et lui envoie son invitation. */
export async function addBetaTester(_prev: AdminState | null, form: FormData): Promise<AdminState> {
  await requireAdmin();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const prenom = String(form.get("prenom") ?? "").trim().slice(0, 60);
  const until = String(form.get("until") ?? "");
  const credits = Math.max(0, Math.min(500, Math.round(Number(form.get("credits") ?? 0)) || 0));
  const note = String(form.get("note") ?? "").trim().slice(0, 300) || null;
  if (!EMAIL_REGEX.test(email)) return { ok: false, message: "Cet email ne semble pas valide." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(until)) return { ok: false, message: "Choisis une date de fin de bêta." };

  const supabase = createServerSupabaseClient();
  const { data: existing } = await supabase.from("beta_testers").select("user_id").eq("email", email).maybeSingle();
  const { error } = existing
    ? await supabase.from("beta_testers").update({ until, note }).eq("email", email)
    : await supabase.from("beta_testers").insert({ email, until, credits, note });
  if (error) return { ok: false, message: error.message.includes("beta_testers") ? "La table des bêta testeuses n'existe pas encore : lance d'abord la migration 015 dans Supabase." : `Erreur : ${error.message}` };

  if (!existing && form.get("invite") === "on" && process.env.RESEND_API_KEY) {
    const fin = new Date(`${until}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
    await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: "Lady Socialdown <hello@ladysocialdown.com>",
      to: email,
      ...(process.env.ADMIN_EMAIL ? { replyTo: process.env.ADMIN_EMAIL } : {}),
      subject: "Ta place de bêta testeuse est confirmée",
      html: `<div style="font-family:sans-serif;color:#1A1410;max-width:480px">
        <p style="font-size:22px;color:#5A3E36">Bienvenue dans la bêta${prenom ? `, ${prenom}` : ""} !</p>
        <p>Ta candidature est retenue : tu fais partie des premières à tester ma plateforme, jusqu'au ${fin}.</p>
        <p><b>Pour commencer :</b> crée ton compte (ou connecte-toi) sur <a href="https://app.ladysocialdown.com/dashboard" style="color:#5A3E36">app.ladysocialdown.com</a> avec cette adresse email : ${email}. Ton accès bêta s'active tout seul${credits ? `, avec ${credits} crédits offerts` : ""}.</p>
        <p>Pendant la bêta, un bouton « Donner mon avis » t'accompagne sur chaque page : un bug, une idée, un coup de cœur, dis-moi tout.</p>
        <p style="margin-top:32px;font-size:14px">Merci pour ton aide,<br />Sania, Lady Socialdown</p></div>`,
    }).catch(() => null);
  }
  revalidatePath("/admin/beta");
  return { ok: true, message: existing ? "Bêta testeuse mise à jour." : `Ajoutée${form.get("invite") === "on" ? " et invitée par email" : ""}.` };
}

export async function removeBetaTester(email: string) {
  await requireAdmin();
  await createServerSupabaseClient().from("beta_testers").delete().eq("email", email);
  revalidatePath("/admin/beta");
}

export async function setFeedbackStatus(id: string, status: "nouveau" | "traite") {
  await requireAdmin();
  await createServerSupabaseClient().from("feedback").update({ status }).eq("id", id);
  revalidatePath("/admin/beta");
}
