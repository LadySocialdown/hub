"use server";

import { auth } from "@clerk/nextjs/server";
import { Resend } from "resend";
import { FEEDBACK_KINDS, primaryEmail, type FeedbackKind } from "@/lib/beta";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Avis envoyé depuis la plateforme : enregistré, et transmis par email à Sania. */
export async function sendFeedback(input: { kind: FeedbackKind; message: string; page: string }): Promise<{ ok: boolean; error?: string }> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Reconnecte-toi pour envoyer ton avis." };
  const message = String(input.message ?? "").trim().slice(0, 4000);
  const kind = FEEDBACK_KINDS.some((k) => k.id === input.kind) ? input.kind : "autre";
  const page = String(input.page ?? "").slice(0, 200);
  if (message.length < 3) return { ok: false, error: "Écris quelques mots avant d'envoyer." };
  const email = await primaryEmail(userId);

  let saved = false;
  try {
    const { error } = await createServerSupabaseClient().from("feedback").insert({ user_id: userId, email, kind, page, message });
    saved = !error;
  } catch {
    saved = false;
  }

  const apiKey = process.env.RESEND_API_KEY;
  const admin = process.env.ADMIN_EMAIL;
  let mailed = false;
  if (apiKey && admin) {
    const label = FEEDBACK_KINDS.find((k) => k.id === kind)!.label;
    const res = await new Resend(apiKey).emails.send({
      from: "Lady Socialdown <hello@ladysocialdown.com>",
      to: admin,
      ...(email ? { replyTo: email } : {}),
      subject: `Avis bêta : ${label}${email ? ` (${email})` : ""}`,
      html: `<div style="font-family:sans-serif;color:#1A1410;max-width:520px">
        <p style="font-size:18px;color:#5A3E36">${esc(label)}</p>
        <p style="white-space:pre-wrap">${esc(message)}</p>
        <p style="font-size:13px;color:#A47864">Page : ${esc(page || "inconnue")}<br>De : ${esc(email ?? userId)}</p></div>`,
    }).catch(() => null);
    mailed = !!res && !res.error;
  }
  if (!saved && !mailed) return { ok: false, error: "Ton avis n'a pas pu être envoyé. Réessaie dans un instant." };
  return { ok: true };
}
