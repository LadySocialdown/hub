"use client";

import { btnSecondary } from "../ui";
import { useBilling } from "./useBilling";

export function ManageButtons({ enabled, canCancel }: { enabled: boolean; canCancel: boolean }) {
  const { busy, error, go } = useBilling();
  return (
    <div className="mt-2 flex flex-col gap-2">
      <button type="button" disabled={!enabled || !!busy} onClick={() => go("carte")} className={btnSecondary}>Changer de carte</button>
      {canCancel ? (
        <button type="button" disabled={!enabled || !!busy} onClick={() => go("resilier")} className="min-h-11 text-[13px] text-[var(--mocha)] underline disabled:opacity-50">Résilier mon abonnement</button>
      ) : (
        <button type="button" disabled={!enabled || !!busy} onClick={() => go("gerer")} className="min-h-11 text-[13px] text-[var(--mocha)] underline disabled:opacity-50">Gérer mon abonnement</button>
      )}
      {error && <span role="alert" className="text-sm text-[#8E4E45]">{error}</span>}
    </div>
  );
}
