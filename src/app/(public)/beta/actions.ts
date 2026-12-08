"use server";

import { Resend } from "resend";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface BetaState {
  ok: boolean;
  message: string;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Candidature bêta : envoyée par email à Sania, avec un accusé de réception à la candidate. */
export async function applyBeta(_prev: BetaState | null, formData: FormData): Promise<BetaState> {
  const get = (k: string, max = 400) => String(formData.get(k) ?? "").trim().slice(0, max);
  const prenom = get("prenom", 80);
  const email = get("email", 160).toLowerCase();
  const instagram = get("instagram", 80);
  const activite = get("activite", 300);
  const abonnes = get("abonnes", 40);
  const frein = get("frein", 1200);
  const engagement = formData.get("engagement") === "on";

  if (get("site")) return { ok: true, message: "" }; // champ piège anti-robots
  if (!prenom || !email || !activite) return { ok: false, message: "Merci de remplir ton prénom, ton email et ton activité." };
  if (!EMAIL_REGEX.test(email)) return { ok: false, message: "Cet email ne semble pas valide." };
  if (!engagement) return { ok: false, message: "Coche l'engagement à tester et à donner ton avis pour envoyer ta candidature." };

  const apiKey = process.env.RESEND_API_KEY;
  const admin = process.env.ADMIN_EMAIL;
  if (!apiKey || !admin) return { ok: false, message: "Les candidatures sont momentanément fermées. Réessaie un peu plus tard." };
  const resend = new Resend(apiKey);

  const rows: [string, string][] = [
    ["Prénom", prenom], ["Email", email], ["Instagram", instagram || "non précisé"], ["Activité", activite],
    ["Abonnés", abonnes || "non précisé"], ["Ce qui lui prend le plus de temps", frein || "non précisé"],
  ];
  const sent = await resend.emails.send({
    from: "Lady Socialdown <hello@ladysocialdown.com>",
    to: admin,
    replyTo: email,
    subject: `Candidature bêta : ${prenom}${instagram ? ` (${instagram})` : ""}`,
    html: `<div style="font-family:sans-serif;color:#1A1410;max-width:520px">
      <p style="font-size:18px;color:#5A3E36">Nouvelle candidature bêta testeuse</p>
      <table style="border-collapse:collapse;font-size:14px">${rows.map(([k, v]) => `<tr><td style="padding:6px 12px 6px 0;color:#A47864;vertical-align:top">${k}</td><td style="padding:6px 0">${esc(v).replace(/\n/g, "<br>")}</td></tr>`).join("")}</table>
      <p style="font-size:13px;color:#A47864">Réponds directement à cet email pour lui écrire.</p></div>`,
  });
  if (sent.error) {
    console.error("[beta] envoi", sent.error.message);
    return { ok: false, message: "Ta candidature n'a pas pu être envoyée. Réessaie dans un instant." };
  }

  await resend.emails.send({
    from: "Lady Socialdown <hello@ladysocialdown.com>",
    to: email,
    subject: "Ta candidature bêta est bien reçue",
    html: `<div style="font-family:sans-serif;color:#1A1410;max-width:480px">
      <p style="font-size:20px;color:#5A3E36">Merci ${esc(prenom)} !</p>
      <p>Ta candidature pour tester la plateforme Lady Socialdown est bien arrivée. Je les lis toutes une par une et je reviens vers toi très vite par email.</p>
      <p style="margin-top:32px;font-size:14px">À très vite,<br />Sania, Lady Socialdown</p></div>`,
  }).catch(() => null);

  return { ok: true, message: "" };
}
