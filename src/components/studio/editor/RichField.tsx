"use client";

import { useRef } from "react";
import { Bold, Italic } from "lucide-react";

/**
 * Champ de texte avec deux boutons : gras et italique. On sélectionne des mots,
 * on clique : ils sont entourés de ** (gras) ou * (italique), affichés mis en forme sur le visuel.
 */
export function RichField({ id, label, value, onChange, rows, className }: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  className: string;
}) {
  const ref = useRef<HTMLTextAreaElement & HTMLInputElement>(null);

  function wrap(mark: "**" | "*") {
    const el = ref.current;
    if (!el) return;
    let a = el.selectionStart ?? 0;
    let b = el.selectionEnd ?? 0;
    // Sans sélection : on prend le mot sous le curseur.
    if (a === b) {
      while (a > 0 && /[\p{L}\p{N}'’-]/u.test(value[a - 1])) a--;
      while (b < value.length && /[\p{L}\p{N}'’-]/u.test(value[b])) b++;
      if (a === b) return;
    }
    const sel = value.slice(a, b);
    const before = value.slice(0, a);
    const after = value.slice(b);
    const m = mark.length;
    let next: string;
    let start: number;
    let end: number;
    const isBold = (s: string, e: string) => s.endsWith("**") && e.startsWith("**");
    const wrapped = mark === "**" ? isBold(before, after) : before.endsWith("*") && after.startsWith("*") && !isBold(before, after) || (before.endsWith("***") && after.startsWith("***"));
    if (wrapped) {
      next = before.slice(0, -m) + sel + after.slice(m);
      start = a - m;
      end = b - m;
    } else {
      next = before + mark + sel + mark + after;
      start = a + m;
      end = b + m;
    }
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start, end);
    });
  }

  const btn = "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--mocha)]/40 bg-[var(--ivoire)] text-[var(--cacao)]";
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-bold">{label}</label>
        <div role="group" aria-label={`Mise en forme : ${label}`} className="flex gap-1">
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => wrap("**")} aria-label="Mettre en gras les mots sélectionnés" title="Gras" className={btn}>
            <Bold size={14} aria-hidden="true" />
          </button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => wrap("*")} aria-label="Mettre en italique les mots sélectionnés" title="Italique" className={btn}>
            <Italic size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
      {rows ? (
        <textarea ref={ref} id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} className={className} />
      ) : (
        <input ref={ref} id={id} type="text" value={value} onChange={(e) => onChange(e.target.value)} className={className} />
      )}
    </div>
  );
}
