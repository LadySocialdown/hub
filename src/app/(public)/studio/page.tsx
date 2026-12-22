import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SubscribeButton } from "@/components/studio/abonnement/SubscribeButton";
import { billingEnabled, billingVisible } from "@/lib/studio/billing";
import { PACKS, SUBSCRIPTION_CENTS, euros } from "@/lib/studio/offers";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Le Studio",
  description: "Ta stratégie planifiée, tes contenus créés : le cahier de bord et le studio de création Lady Socialdown.",
};

const FEATURES = [
  "Ton cahier de bord : ligne éditoriale, piliers et objectifs calculés chaque mois",
  "20 crédits de création par mois",
  "Carrousels et stories à ta charte, avec 4 styles et ton style de référence",
  "Montage de tes Reels avec sous-titres",
  "Déclinaison d'un contenu en d'autres formats",
  "Ta revue du mois",
];
const UNITS = [
  { name: "Un carrousel", desc: "Toutes ses slides comprises, jusqu'à 10." },
  { name: "Un Reel", desc: "Le script, les textes et le montage de ta vidéo." },
  { name: "Un visuel de story", desc: "Une séquence de 3 stories utilise donc 3 crédits." },
];
const FAQ = [
  { q: "Que se passe-t-il si je n'utilise pas tous mes crédits ?", a: "Les crédits de l'abonnement sont renouvelés chaque mois, à la date de ton paiement, et ne sont pas reportés. Pense à les utiliser pour des stories en plus ou pour préparer le mois suivant." },
  { q: "Les crédits achetés en plus expirent-ils ?", a: "Ils restent valables 6 mois. Ton studio utilise d'abord les crédits du mois, puis ceux de tes packs." },
  { q: "Est-ce que je peux modifier un contenu sans utiliser de crédit ?", a: "Oui. Les retouches de texte sont illimitées, et tu as 2 réécritures gratuites par contenu." },
  { q: "Dois-je filmer moi-même mes Reels ?", a: "Pour un Reel filmé, oui : le studio te donne le script, puis tu montes tes vidéos dedans. Il crée aussi des Reels en texte animé, sans tournage." },
  { q: "Puis-je résilier quand je veux ?", a: "Oui, sans engagement. Tu gardes l'accès jusqu'à la fin de la période déjà payée." },
];

const h2 = "m-0 font-serif text-[34px] font-semibold leading-[1.05] text-[var(--cacao)] md:text-[42px]";

export default function StudioOfferPage() {
  if (!billingVisible()) notFound();
  const enabled = billingEnabled();
  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-14 px-4 py-12 md:px-8 md:py-14">
      <section className="flex flex-wrap items-center gap-10">
        <div className="flex flex-[1_1_440px] flex-col gap-[18px]">
          <span className="text-[13px] font-bold uppercase tracking-[0.12em] text-[var(--mocha)]">Le Studio Lady Socialdown</span>
          <h1 className="m-0 font-serif text-[44px] font-semibold leading-[1.02] text-[var(--cacao)] md:text-[60px]">Ta stratégie planifiée. <span className="font-medium italic">Tes contenus créés.</span></h1>
          <p className="m-0 max-w-[540px] text-lg opacity-80">Ton cahier de bord calcule ta ligne éditoriale chaque mois. Ton studio crée tes carrousels, tes stories et tes Reels, à ta charte. Un seul contenu peut devenir toute une semaine.</p>
          <div className="flex flex-wrap items-start gap-2.5">
            <SubscribeButton enabled={enabled} />
            <a href="#credits" className="inline-flex min-h-[52px] items-center rounded-full border border-[var(--cacao)] px-[26px] text-[15px] text-[var(--cacao)] no-underline">Comment marchent les crédits</a>
          </div>
        </div>
        <div className="flex flex-[1_1_320px] flex-col gap-4 rounded-[28px] bg-[var(--cacao)] p-8 text-[var(--ivoire)] md:max-w-[400px]">
          <span className="text-[13px] font-bold uppercase tracking-[0.12em] text-[#E9B8B0]">Abonnement mensuel</span>
          <div className="flex items-baseline gap-2"><span className="font-serif text-[56px] font-bold leading-none">{euros(SUBSCRIPTION_CENTS)}</span><span className="text-[15px]">par mois</span></div>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-[15px]">
            {FEATURES.map((f) => <li key={f} className="flex items-start gap-2.5"><span aria-hidden="true" className="text-[#E9B8B0]">✓</span>{f}</li>)}
          </ul>
          <span className="text-[13px] text-[var(--mocha-light)]">Sans engagement, résiliable à tout moment.</span>
        </div>
      </section>

      <section id="credits" className="flex scroll-mt-20 flex-col gap-5">
        <h2 className={h2}>Comment marchent les crédits</h2>
        <div className="grid gap-3.5 md:grid-cols-3">
          {UNITS.map((u) => (
            <div key={u.name} className="flex flex-col gap-2 rounded-[20px] bg-[var(--sable)] p-[22px]">
              <span className="font-serif text-[30px] font-bold leading-none text-[var(--cacao)]">{u.name}</span>
              <span className="font-bold">1 crédit</span>
              <span className="text-sm opacity-80">{u.desc}</span>
            </div>
          ))}
        </div>
        <p className="m-0 text-[15px] opacity-80">Par exemple, 20 crédits, c&apos;est 8 carrousels, 4 Reels et 8 visuels de stories.</p>
      </section>

      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h2 className={h2}>Besoin de plus de contenus ?</h2>
          <p className="m-0 text-[15px] opacity-80">Avec ton abonnement, tu peux ajouter des crédits à tout moment. Ils restent valables 6 mois.</p>
        </div>
        <div className="grid gap-3.5 md:grid-cols-3">
          {PACKS.map((p) => (
            <div key={p.n} className={`flex flex-col gap-1.5 rounded-[20px] p-[22px] ${p.n === 10 ? "border-2 border-[var(--cacao)]" : "border border-[var(--mocha-light)]"}`}>
              <span className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--mocha)]">{p.tag}</span>
              <span className="font-serif text-[38px] font-bold leading-none text-[var(--cacao)]">{p.n} crédits</span>
              <span className="text-xl font-bold">{euros(p.cents)}</span>
              <span className="text-sm opacity-80">{p.desc}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className={`${h2} mb-1.5`}>Questions fréquentes</h2>
        {FAQ.map((f) => (
          <details key={f.q} className="rounded-2xl border border-[var(--mocha-light)] px-5 py-4">
            <summary className="cursor-pointer font-bold">{f.q}</summary>
            <p className="mb-0 mt-2.5 text-[15px] opacity-80">{f.a}</p>
          </details>
        ))}
      </section>

      <section className="flex flex-wrap items-center justify-between gap-5 rounded-[28px] bg-[var(--sable)] p-8 md:p-10">
        <span className="font-serif text-[32px] font-semibold leading-[1.1] text-[var(--cacao)] md:text-[38px]">Ta ligne éditoriale t&apos;attend. <span className="font-medium italic">Tes contenus aussi.</span></span>
        <SubscribeButton enabled={enabled} />
      </section>
    </div>
  );
}
