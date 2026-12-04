"use client";

import { muted } from "@/components/studio/ui";
import { DAY_SHORT, FORMAT_LABEL } from "@/lib/studio/constants";
import { FORMAT_BADGE } from "@/lib/studio/theme";
import type { StudioFormat, WeekTemplate } from "@/types/studio";

const DAYS = [1, 2, 3, 4, 5, 6, 0];
const FORMATS: StudioFormat[] = ["carrousel", "reel", "story"];
const TIMES = Array.from({ length: 33 }, (_, k) => {
  const m = 7 * 60 + k * 30;
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
});

/** Semaine type : chaque jour, les formats publiés ; chaque format, son heure. */
export function WeekEditor({ week, onChange, monthly }: { week: WeekTemplate; onChange: (w: WeekTemplate) => void; monthly: number }) {
  const count = Object.values(week.days).reduce((a, f) => a + f.length, 0);
  const toggle = (d: number, f: StudioFormat) => {
    const cur = week.days[String(d)] ?? [];
    const next = cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f];
    const days = { ...week.days, [String(d)]: next };
    if (!next.length) delete days[String(d)];
    onChange({ ...week, days });
  };
  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-sm font-bold">Ta semaine type</span>
      <p className={`m-0 text-[13px] ${muted}`}>Choisis tes jours de publication et le format de chaque jour. Ton calendrier suit toujours cette semaine.</p>
      <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Jours et formats de publication">
        {DAYS.map((d) => {
          const on = week.days[String(d)] ?? [];
          return (
            <div key={d} className={`flex flex-col items-stretch gap-1 rounded-xl p-1.5 ${on.length ? "bg-[var(--sable)]" : "border border-dashed border-[var(--mocha-light)]"}`}>
              <span className="text-center text-xs font-bold">{DAY_SHORT[d]}</span>
              {FORMATS.map((f) => {
                const active = on.includes(f);
                const badge = FORMAT_BADGE[f];
                return (
                  <button key={f} type="button" aria-pressed={active} onClick={() => toggle(d, f)}
                    aria-label={`${FORMAT_LABEL[f]} le ${DAY_SHORT[d]}`}
                    className="min-h-8 rounded-lg px-0.5 text-[10px] font-bold leading-tight"
                    style={active ? { background: badge.bg, color: badge.fg } : { background: "transparent", color: "var(--mocha)", border: "1px solid var(--mocha-light)" }}>
                    {FORMAT_LABEL[f]}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-3">
        {FORMATS.map((f) => (
          <label key={f} className="flex items-center gap-1.5 text-[13px]">
            <span className="font-bold">{FORMAT_LABEL[f]}</span> à
            <select value={week.times[f]} onChange={(e) => onChange({ ...week, times: { ...week.times, [f]: e.target.value } })}
              className="min-h-9 rounded-lg border border-[var(--mocha-light)] bg-white px-2 text-[13px]">
              {[...new Set([week.times[f], ...TIMES])].map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
        ))}
      </div>
      <p className={`m-0 text-[13px] ${muted}`}>
        Soit {count} publication{count > 1 ? "s" : ""} par semaine, {monthly} ce mois-ci. Choisis un rythme que tu peux vraiment tenir.
      </p>
    </div>
  );
}
