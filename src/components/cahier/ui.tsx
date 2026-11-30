"use client";

import { useRef, useState } from "react";
import { X } from "lucide-react";
import { field, muted } from "@/components/studio/ui";

export const sand = "flex flex-col gap-3.5 rounded-[20px] bg-[var(--sable)] p-5";
export const h2 = "m-0 font-serif text-[30px] font-semibold leading-[1.1] text-[var(--cacao)]";
export const kicker = "text-[13px] font-bold uppercase tracking-[0.1em] text-[var(--mocha)]";

export function PageIntro({ kicker: k, title, italic, text }: { kicker: string; title: string; italic?: string; text: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--mocha)]">{k}</span>
      <h1 className="m-0 font-serif text-[38px] font-semibold leading-[1.05] text-[var(--cacao)] md:text-[48px]">
        {title} {italic && <span className="font-medium italic">{italic}</span>}
      </h1>
      <p className={`m-0 max-w-[700px] text-[15px] ${muted}`}>{text}</p>
    </div>
  );
}

/** Liste de puces modifiable : retirer d'un clic, ajouter par le champ. */
export function ChipList({ id, items, onChange, addLabel, placeholder, bg = "bg-[var(--sable)]" }: {
  id: string; items: string[]; onChange: (v: string[]) => void; addLabel: string; placeholder: string; bg?: string;
}) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (!v || items.includes(v)) return;
    onChange([...items, v]);
    setDraft("");
  };
  return (
    <div className="flex flex-col gap-2.5">
      {items.length > 0 && (
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
          {items.map((t, i) => (
            <li key={t + i} className={`inline-flex items-center gap-1 rounded-full py-1 pl-3 pr-1 text-sm ${bg === "bg-[var(--sable)]" ? "bg-white" : "bg-[var(--sable)]"}`}>
              {t}
              <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Retirer : ${t}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--mocha)]">
                <X size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <label htmlFor={id} className="sr-only">{addLabel}</label>
        <input id={id} type="text" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={placeholder}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} className={`${field} min-w-0 flex-1 text-sm`} />
        <button type="button" onClick={add} className="min-h-11 flex-none rounded-full border border-[var(--cacao)] px-4 text-sm text-[var(--cacao)]">Ajouter</button>
      </div>
    </div>
  );
}

/** État d'enregistrement automatique partagé par les pages du cahier. */
export function useDebouncedSave(url: string) {
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const save = (payload: unknown) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = (
      setTimeout(async () => {
        setState("saving");
        try {
          const res = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
          setState(res.ok ? "saved" : "error");
        } catch {
          setState("error");
        }
      }, 700)
    );
  };
  return { state, save };
}

export function SaveBadge({ state }: { state: string }) {
  if (state === "idle") return null;
  return (
    <span aria-live="polite" className={`text-xs ${muted}`}>
      {state === "saving" ? "Enregistrement…" : state === "saved" ? "Enregistré" : "Enregistrement impossible, vérifie ta connexion"}
    </span>
  );
}
