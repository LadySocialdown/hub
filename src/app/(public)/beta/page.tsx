import type { Metadata } from "next";
import { BetaForm } from "./BetaForm";

export const metadata: Metadata = {
  title: "Deviens bêta testeuse",
  description: "Teste en avant-première la plateforme Lady Socialdown : ton cahier de bord éditorial et ton studio de création de contenus Instagram.",
};

const serif = { fontFamily: "var(--font-cormorant), Georgia, serif" };

const FEATURES = [
  { t: "Ton cahier de bord", d: "Ta ligne éditoriale du mois, posée selon ta stratégie, tes piliers et tes jours de publication. Avec le contenu de chaque post déjà préparé." },
  { t: "Ton studio de création", d: "Carrousels, stories et reels créés à ta charte graphique, prêts à publier. Tu ajustes les textes, les photos et les couleurs en quelques clics." },
  { t: "Tes reels montés", d: "Tes vidéos montées, découpées et sous-titrées automatiquement, dans le style qui te ressemble." },
];

const ASK = [
  "Utiliser la plateforme pour préparer et créer tes vrais contenus",
  "Me dire ce qui t'aide, ce qui te bloque et ce qui manque",
  "Répondre à quelques questions sur ton expérience",
];

export default function BetaPage() {
  return (
    <div>
      <section className="bg-[var(--ivoire)] pt-16 pb-12 px-4 text-center">
        <div className="max-w-2xl mx-auto space-y-4">
          <p className="text-xs uppercase tracking-[0.3em] font-medium text-[var(--mocha)]">Places limitées</p>
          <h1 className="text-4xl sm:text-5xl font-semibold text-[var(--cacao)]" style={serif}>Deviens bêta testeuse de ma plateforme</h1>
          <p className="text-[var(--noir)] opacity-75 text-lg">
            Tu passes des heures à te demander quoi publier ? J&apos;ai créé un outil qui pose ta ligne éditoriale et crée tes contenus avec toi.
            Avant de l&apos;ouvrir à tout le monde, je cherche des entrepreneuses pour le tester et m&apos;aider à le rendre parfait.
          </p>
          <a href="#candidature" className="inline-flex px-8 py-4 bg-[var(--cacao)] text-[var(--ivoire)] rounded-full text-sm font-semibold hover:bg-[var(--mocha)] transition-colors">Je candidate</a>
        </div>
      </section>

      <section className="bg-[var(--sable)] py-16 px-4">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl font-semibold text-[var(--cacao)] text-center mb-10" style={serif}>Ce que tu vas tester</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {FEATURES.map((f) => (
              <div key={f.t} className="bg-white border border-[var(--mocha-light)] rounded-2xl p-6 space-y-2">
                <h3 className="text-xl font-semibold text-[var(--cacao)]" style={serif}>{f.t}</h3>
                <p className="text-sm text-[var(--noir)] opacity-80 leading-relaxed">{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[var(--ivoire)] py-16 px-4">
        <div className="max-w-2xl mx-auto space-y-4">
          <h2 className="text-3xl font-semibold text-[var(--cacao)] text-center" style={serif}>Ce que je te demande en échange</h2>
          <ul className="space-y-2.5">
            {ASK.map((a) => (
              <li key={a} className="flex gap-3 text-[var(--noir)]"><span aria-hidden="true" className="mt-2 h-2 w-2 flex-none rounded-full bg-[var(--mocha)]" />{a}</li>
            ))}
          </ul>
        </div>
      </section>

      <section id="candidature" className="bg-[var(--sable)] py-16 px-4 scroll-mt-20">
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-3xl font-semibold text-[var(--cacao)]" style={serif}>Ta candidature</h2>
            <p className="text-[var(--noir)] opacity-75">Deux minutes suffisent. Je lis chaque candidature moi-même.</p>
          </div>
          <BetaForm />
        </div>
      </section>
    </div>
  );
}
