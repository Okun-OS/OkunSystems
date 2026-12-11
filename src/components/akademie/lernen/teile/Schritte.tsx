"use client";

import { useState } from "react";
import { Eye, EyeOff, Lightbulb, type LucideIcon } from "lucide-react";

export type Schritt = { key: string; name: string; kurz: string; Symbol: LucideIcon };

/**
 * Das Band der Schritte einer Lernumgebung.
 *
 * Reiter im üblichen Sinn: Pfeiltasten wechseln, Pos1 und Ende springen an
 * den Rand, nur der gewählte Reiter liegt in der Tab-Reihenfolge.
 */
export function Schrittband({ schritte, aktiv, onWahl, label }: { schritte: Schritt[]; aktiv: string; onWahl: (key: string) => void; label: string }) {
  return (
    <div
      className="mb-5 grid gap-2"
      style={{ gridTemplateColumns: `repeat(${schritte.length}, minmax(0, 1fr))` }}
      role="tablist"
      aria-label={label}
      onKeyDown={(e) => {
        const i = schritte.findIndex((m) => m.key === aktiv);
        const n = schritte.length;
        const ziel = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i + n - 1) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
        if (ziel < 0) return;
        e.preventDefault();
        onWahl(schritte[ziel].key);
        e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[ziel]?.focus();
      }}
    >
      {schritte.map((m, i) => {
        const an = aktiv === m.key;
        return (
          <button
            key={m.key}
            type="button"
            role="tab"
            aria-selected={an}
            tabIndex={an ? 0 : -1}
            onClick={() => onWahl(m.key)}
            className={`flex flex-col items-center gap-1.5 rounded-xl border px-1.5 py-2.5 text-center transition-colors motion-reduce:transition-none lg:flex-row lg:gap-3 lg:px-4 lg:py-3 lg:text-left ${
              an ? "border-[#00b8ff]/60 bg-[#00b8ff]/[0.07]" : "border-[#1a2840] bg-[#0c1520] hover:border-[#33496b]"
            }`}
          >
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${an ? "bg-[#00b8ff] text-black" : "border border-[#1f3252] text-[#8a9bb0]"}`}>
              <m.Symbol size={16} />
            </span>
            <span className="min-w-0">
              <span className="hidden font-mono text-[9px] uppercase tracking-[0.2em] text-[#7b8da5] lg:block">Schritt {i + 1}</span>
              <span className={`block text-[11.5px] font-semibold leading-tight sm:text-[12.5px] lg:text-[14px] ${an ? "text-[#f0f0f0]" : "text-[#c9d4e4]"}`}>{m.name}</span>
              <span className="hidden truncate text-[11.5px] text-[#8a9bb0] lg:block">{m.kurz}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Worum es in einem Schritt geht — links die Einführung, rechts der Auftrag. */
export function Auftragskarten({ zeile, titel, einfuehrung, auftrag, tipp }: { zeile: string; titel: string; einfuehrung: string; auftrag: string; tipp?: string }) {
  const [tippOffen, setTippOffen] = useState(false);
  return (
    <div className="mb-5 grid gap-3 lg:grid-cols-[1.15fr_1fr]">
      <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
        <p className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.22em] text-[#7b8da5]">{zeile}</p>
        <h3 className="mb-2 text-[17px] font-semibold text-[#f0f0f0]">{titel}</h3>
        <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#c9d4e4]">{einfuehrung}</p>
      </div>
      <div className="rounded-xl border border-[#00b8ff]/30 bg-[#00b8ff]/[0.04] p-5">
        <p className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.22em] text-[#00b8ff]">Dein Auftrag</p>
        <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#e6eef8]">{auftrag}</p>
        {tipp && (
          <div className="mt-3">
            <button type="button" onClick={() => setTippOffen((o) => !o)} aria-expanded={tippOffen} className="inline-flex items-center gap-1.5 text-[12px] text-[#8a9bb0] hover:text-[#c9d4e4]">
              <Lightbulb size={12} /> {tippOffen ? "Tipp ausblenden" : "Ein Tipp"}
            </button>
            {tippOffen && <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8a9bb0]">{tipp}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

/** Die Auflösung eines Schritts — erst auf Wunsch, damit der eigene Versuch zuerst kommt. */
export function Aufloesung({ text, offen, onOffen, children }: { text: string; offen: boolean; onOffen: (an: boolean) => void; children?: React.ReactNode }) {
  return (
    <section className="mt-4 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Auflösung">
      <button
        type="button"
        onClick={() => onOffen(!offen)}
        aria-expanded={offen}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3 py-1.5 text-[12px] text-[#c9d4e4] transition-colors hover:border-[#00b8ff]/60 motion-reduce:transition-none"
      >
        {offen ? <EyeOff size={13} /> : <Eye size={13} />} {offen ? "Auflösung ausblenden" : "Mit der Auflösung vergleichen"}
      </button>
      {offen && (
        <div className="ak-auf mt-4 border-t border-[#12203a] pt-4">
          <p className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.22em] text-[#f5a524]">Auflösung</p>
          <p className="max-w-[72ch] whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#c9d4e4]">{text}</p>
          {children}
        </div>
      )}
    </section>
  );
}

export const knopf =
  "inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3 py-1.5 text-[12px] text-[#c9d4e4] transition-colors hover:border-[#00b8ff]/60 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none";
export const feldKlasse = "w-full rounded-lg border border-[#1a2840] bg-[#080c14] px-2.5 py-1.5 text-[13px] text-[#f0f0f0] placeholder:text-[#7b8da5] focus:border-[#00b8ff] focus:outline-none";
export const beschriftung = "mb-1 block text-[11px] text-[#8a9bb0]";

export function ladeHerunter(dateiname: string, inhalt: string, typ: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([inhalt], { type: typ }));
  a.download = dateiname;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Text in die Zwischenablage — mit einem Rückweg für Browser, die das verweigern. */
export async function kopiere(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
