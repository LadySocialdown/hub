"use client";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useBilling } from "./useBilling";

const cls = "inline-flex min-h-[52px] items-center justify-center rounded-full bg-[var(--cacao)] px-7 text-[15px] font-bold text-[var(--ivoire)] no-underline disabled:cursor-not-allowed disabled:opacity-50";

export function SubscribeButton({ enabled }: { enabled: boolean }) {
  const { isSignedIn } = useAuth();
  const { busy, error, go } = useBilling();
  if (!enabled) return <button type="button" disabled className={cls}>Bientôt disponible</button>;
  if (!isSignedIn) return <Link href="/inscription?redirect_url=/studio" className={cls}>Je m&apos;abonne</Link>;
  return (
    <span className="flex flex-col gap-2">
      <button type="button" disabled={!!busy} onClick={() => go("abonnement")} className={cls}>{busy ? "Ouverture du paiement…" : "Je m'abonne"}</button>
      {error && <span role="alert" className="max-w-[320px] text-sm text-[#8E4E45]">{error}</span>}
    </span>
  );
}
