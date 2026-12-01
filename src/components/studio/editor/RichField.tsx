"use client";

import { useRef } from "react";
import { AlignCenter, AlignLeft, AlignRight, Bold, Italic } from "lucide-react";
import type { TextAlign } from "@/types/studio";

/**
 * Champ de texte avec deux boutons : gras et italique. On sélectionne des mots,
 * on clique : ils sont entourés de ** (gras) ou * (italique), affichés mis en forme sur le visuel.
 */
export function RichField({ id, label, value, onChange, rows, className, align, onAlign }: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  className: string;
  /** Alignement actuel du texte sur le visuel, et son réglage. */
  align?: TextAlign;
  onAlign?: (a: TextAlign) => void;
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
    // Les espaces sélectionnés restent hors des repères (sinon « ** mot ** » ne serait pas reconnu).
    while (a < b && /\s/.test(value[a])) a++;
    while (b > a && /\s/.test(value[b - 1])) b--;
    if (a === b) return;
    const sel = value.slice(a, b);
    const before = value.slice(0, a);
    const after = value.slice(b);
    const m = mark.length;
    // Combien d'étoiles entourent déjà la sélection : 1 = italique, 2 = gras, 3 = les deux.
    const starsBefore = (before.match(/\*+$/) ?? [""])[0].length;
    const starsAfter = (after.match(/^\*+/) ?? [""])[0].length;
    const around = Math.min(starsBefore, starsAfter);
    const has = mark === "**" ? around >= 2 : around === 1 || around === 3;
    let next: string;
    let start: number;
    let end: number;
    if (has) {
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
          {onAlign && ([["left", "Aligner à gauche", AlignLeft], ["center", "Centrer", AlignCenter], ["right", "Aligner à droite", AlignRight]] as const).map(([v, l, Icon]) => (
            <button key={v} type="button" aria-pressed={align === v} onClick={() => onAlign(v)} aria-label={`${l} : ${label}`} title={l}
              className={align === v ? "inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--cacao)] text-[var(--ivoire)]" : btn}>
              <Icon size={14} aria-hidden="true" />
            </button>
          ))}
          {onAlign && <span aria-hidden="true" className="mx-0.5 w-px self-stretch bg-[var(--mocha-light)]" />}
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
