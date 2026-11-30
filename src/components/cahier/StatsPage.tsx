"use client";

import { useState } from "react";
import Link from "next/link";
import { BarChart3, Check, ImageUp, Link2 } from "lucide-react";
import { card, field, muted } from "@/components/studio/ui";
import { STAT_FIELDS, hasStats } from "@/lib/cahier/stats";
import { DAY_SHORT, FORMAT_LABEL, MONTH_SHORT, parseDate } from "@/lib/studio/constants";
import { FORMAT_BADGE } from "@/lib/studio/theme";
import type { ContentStats } from "@/types/cahier";
import type { StudioPublication } from "@/types/studio";
import { PageIntro, h2 } from "./ui";

const REQUIREMENTS = [
  ["Compte Instagram professionnel obligatoire", "Créateur ou Entreprise. Le changement est gratuit et prend deux minutes dans les paramètres d'Instagram."],
  ["Lecture seule", "La plateforme lit tes statistiques. Elle ne publie rien, ne modifie rien et n'accède pas à tes messages."],
  ["Renouvellement automatique", "La connexion est prolongée toute seule, tu n'as rien à faire."],
  ["Quand te reconnecter", "Si tu changes ton mot de passe Instagram, si tu retires l'accès depuis Instagram, ou si la connexion n'a pas pu être renouvelée pendant 60 jours. Un bandeau te prévient à l'avance."],
  ["Mise à jour une fois par jour", "Les chiffres d'un contenu arrivent 24 à 48 heures après sa publication."],
  ["Tes données t'appartiennent", "Tu peux te déconnecter à tout moment : tes statistiques sont alors supprimées de la plateforme."],
];

/** Réduit la capture avant envoi (plus rapide, et sous la limite de taille). */
async function toDataUrl(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

function StatsForm({ pub, onSaved }: { pub: StudioPublication; onSaved: (p: StudioPublication) => void }) {
  const [vals, setVals] = useState<ContentStats>(pub.stats ?? {});
  const [source, setSource] = useState<"capture" | "manuel">(pub.stats_source === "capture" ? "capture" : "manuel");
  const [busy, setBusy] = useState<string | null>(null);
  const [read, setRead] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  async function readCapture(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Dépose une image : la capture de l'écran Statistiques de ta publication.");
      return;
    }
    setBusy("read");
    setError(null);
    try {
      const res = await fetch("/api/cahier/stats/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image: await toDataUrl(file) }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      const next: ContentStats = { ...vals };
      for (const f of STAT_FIELDS) if (typeof json[f.key] === "number") next[f.key] = json[f.key];
      setVals(next);
      setSource("capture");
      setRead(true);
    } catch (e) {
      setError((e as Error).message || "La capture n'a pas pu être lue.");
    } finally {
      setBusy(null);
    }
  }
  async function save() {
    setBusy("save");
    setError(null);
    try {
      const res = await fetch(`/api/cahier/publications/${pub.id}/result`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stats: vals, source }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      onSaved(json as StudioPublication);
    } catch (e) {
      setError((e as Error).message || "L'enregistrement n'a pas abouti.");
    } finally {
      setBusy(null);
    }
  }
  const id = pub.id.slice(0, 8);

  return (
    <div className="flex flex-col gap-4 rounded-[14px] bg-white p-4">
      <label
        htmlFor={`cap-${id}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); readCapture(e.dataTransfer.files[0]); }}
        className={`flex min-h-[110px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[14px] border-[1.5px] border-dashed p-4 text-center ${over ? "border-[var(--cacao)] bg-[var(--sable)]" : "border-[var(--mocha)]"}`}
      >
        <ImageUp size={22} aria-hidden="true" className="text-[var(--cacao)]" />
        <span className="text-sm font-bold text-[var(--cacao)]">{busy === "read" ? "Lecture de ta capture…" : "Dépose ta capture ou clique pour la choisir"}</span>
        <span className={`text-xs ${muted}`}>L&apos;écran « Statistiques » de la publication, dans Instagram</span>
        <input id={`cap-${id}`} type="file" accept="image/*" className="sr-only" onChange={(e) => readCapture(e.target.files?.[0])} />
      </label>
      {read && <p role="status" className="m-0 text-[13px] font-bold text-[var(--cacao)]">Chiffres lus sur ta capture. Vérifie-les avant d&apos;enregistrer.</p>}
      {error && <p role="alert" className="m-0 text-[13px] text-[#8E4E45]">{error}</p>}
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(150px,1fr))]">
        {STAT_FIELDS.map((f) => (
          <div key={f.key} className="flex flex-col gap-1">
            <label htmlFor={`${f.key}-${id}`} className="text-[13px] font-bold">{(pub.format === "story" && f.story) || f.label}</label>
            <input id={`${f.key}-${id}`} type="number" min={0} inputMode="numeric" value={vals[f.key] ?? ""}
              onChange={(e) => setVals({ ...vals, [f.key]: e.target.value === "" ? null : Number(e.target.value) })} className={field} />
          </div>
        ))}
      </div>
      <button type="button" onClick={save} disabled={!!busy || !hasStats(vals)} className="inline-flex min-h-11 items-center gap-2 self-start rounded-full bg-[var(--cacao)] px-5 text-sm font-bold text-[var(--ivoire)] disabled:opacity-50">
        <Check size={16} aria-hidden="true" />
        {busy === "save" ? "Enregistrement…" : "Enregistrer"}
      </button>
    </div>
  );
}

export function StatsPage({ initial, monthName, month, months }: {
  initial: StudioPublication[];
  monthName: string;
  month: string;
  months: { value: string; label: string }[];
}) {
  const [pubs, setPubs] = useState(initial);
  const [open, setOpen] = useState<string | null>(initial.find((p) => !hasStats(p.stats))?.id ?? null);
  const done = pubs.filter((p) => hasStats(p.stats)).length;

  return (
    <div className="flex flex-col gap-6">
      <PageIntro kicker="Statistiques" title="Ce que tes contenus" italic="ont vraiment donné"
        text="Ajoute les chiffres de tes publications : ta revue du mois compare chaque contenu à son objectif, et ton cahier de bord ajuste le mois suivant." />
      <nav aria-label="Mois" className="flex flex-wrap gap-2">
        {months.map((m) => (
          <Link key={m.value} href={`/dashboard/cahier/statistiques?mois=${m.value}`} aria-current={m.value === month ? "page" : undefined}
            className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm ${m.value === month ? "bg-[var(--cacao)] font-bold text-[var(--ivoire)]" : "border border-[var(--mocha)]/40 text-[var(--cacao)]"}`}>
            {m.label}
          </Link>
        ))}
      </nav>

      <div className="flex flex-wrap items-start gap-6">
        <section aria-labelledby="t-contenus" className={`${card} flex min-w-0 flex-[2_1_640px] flex-col gap-4 p-6`}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2 id="t-contenus" className={h2}>Tes contenus de {monthName}</h2>
              <p className={`m-0 text-sm ${muted}`}>Pour chaque contenu publié, dépose une capture de ses statistiques Instagram ou tape les chiffres.</p>
            </div>
            <span className="rounded-full bg-[var(--sable)] px-3 py-1 text-sm font-bold text-[var(--cacao)]">{done} sur {pubs.length} complétés</span>
          </div>
          {!pubs.length && <p className={`m-0 text-sm ${muted}`}>Aucun contenu prévu jusqu&apos;à aujourd&apos;hui sur ce mois.</p>}
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {pubs.map((p) => {
              const d = parseDate(p.scheduled_date);
              const ok = hasStats(p.stats);
              const isOpen = open === p.id;
              const badge = FORMAT_BADGE[p.format];
              return (
                <li key={p.id} className="flex flex-col gap-3 rounded-[14px] bg-[var(--sable)] p-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="w-[86px] flex-none text-[13px] font-bold">{DAY_SHORT[d.getDay()]} {d.getDate()} {MONTH_SHORT[d.getMonth()]}</span>
                    <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: badge.bg, color: badge.fg }}>{FORMAT_LABEL[p.format]}</span>
                    <span className="min-w-0 flex-[1_1_220px] text-sm">{p.title}</span>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${ok ? "bg-[var(--cacao)] text-[var(--ivoire)]" : "border border-[var(--mocha-light)] bg-white text-[var(--cacao)]"}`}>
                      {ok ? "Complété" : "À compléter"}
                    </span>
                    <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : p.id)} className="min-h-10 rounded-full border border-[var(--cacao)] px-3.5 text-[13px] font-bold text-[var(--cacao)]">
                      {isOpen ? "Fermer" : ok ? "Modifier" : "Ajouter les chiffres"}
                    </button>
                  </div>
                  {isOpen && (
                    <StatsForm pub={p} onSaved={(np) => {
                      const list = pubs.map((x) => (x.id === np.id ? np : x));
                      setPubs(list);
                      setOpen(list.find((x) => !hasStats(x.stats))?.id ?? null);
                    }} />
                  )}
                </li>
              );
            })}
          </ul>
          <Link href={`/dashboard/cahier/revue?mois=${month}`} className="inline-flex min-h-11 items-center gap-2 self-start rounded-full bg-[var(--cacao)] px-5 text-sm font-bold text-[var(--ivoire)]">
            <BarChart3 size={16} aria-hidden="true" />
            Voir ma revue du mois
          </Link>
        </section>

        <aside aria-labelledby="t-insta" className={`${card} flex min-w-0 flex-[1_1_340px] flex-col gap-4 p-6`}>
          <span className="self-start rounded-full bg-[var(--sable)] px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] text-[var(--mocha)]">Bientôt</span>
          <h2 id="t-insta" className={`${h2} text-[26px]`}>Connecter ton compte Instagram</h2>
          <p className={`m-0 text-sm ${muted}`}>Tes chiffres arriveront tout seuls, sans capture. En attendant, ajoute-les à la main ou par capture.</p>
          <button type="button" disabled className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[var(--mocha-light)] px-5 text-sm font-bold text-[var(--cacao)] opacity-60">
            <Link2 size={16} aria-hidden="true" />
            Bientôt disponible
          </button>
          <h3 className="m-0 border-t border-[var(--mocha-light)] pt-4 text-[15px] font-bold">Avant de connecter ton compte</h3>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {REQUIREMENTS.map(([t, d]) => (
              <li key={t} className="flex flex-col gap-0.5">
                <span className="text-sm font-bold">{t}</span>
                <span className={`text-[13px] ${muted}`}>{d}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
