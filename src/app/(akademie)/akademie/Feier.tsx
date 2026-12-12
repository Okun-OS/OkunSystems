"use client";

import { useEffect, useState } from "react";
import { Award, ChevronsUp, GitBranch, Layers, Medal, X, type LucideIcon } from "lucide-react";

import type { Errungenschaft } from "@/lib/akademie/errungenschaften";

const ART: Record<Errungenschaft["art"], { label: string; symbol: LucideIcon }> = {
  stufe: { label: "Aufstieg", symbol: ChevronsUp },
  modul: { label: "Modul", symbol: Layers },
  kompetenz: { label: "Kompetenz", symbol: GitBranch },
  auszeichnung: { label: "Auszeichnung", symbol: Medal },
  zeugnis: { label: "Zeugnis", symbol: Award },
};

/** So lange steht eine Würdigung, wenn niemand sie schließt. */
const DAUER_MS = 9000;

/**
 * Würdigungen: Aufstieg, Modulabschluss, gemeisterte Kompetenz, Zeugnis.
 *
 * Eine Karte am Rand, die nichts verdeckt und auf nichts warten lässt: Sie
 * geht auf, bleibt ein paar Sekunden und geht wieder — oder sofort, wenn
 * man sie schließt. Kein Konfetti, kein Ton, kein Fenster, das man
 * wegklicken muss, um weiterzuarbeiten.
 */
export function Feier({
  anstehend,
  merken,
  gezeigt,
}: {
  anstehend: Errungenschaft[];
  /** Was als gewürdigt zu merken ist — auch beim ersten Abgleich, wenn nichts zu zeigen ist. */
  merken: string[] | null;
  gezeigt: (schluessel: string[]) => Promise<void>;
}) {
  // Was einmal angekommen ist, bleibt stehen, bis es geschlossen wird — auch
  // wenn der Server es beim nächsten Seitenwechsel schon nicht mehr schickt.
  const [bekannt, setBekannt] = useState<Errungenschaft[]>(anstehend);
  const [letzte, setLetzte] = useState(anstehend);
  const [geschlossen, setGeschlossen] = useState<Set<string>>(new Set());
  if (letzte !== anstehend) {
    setLetzte(anstehend);
    const neu = anstehend.filter((a) => !bekannt.some((b) => b.schluessel === a.schluessel));
    if (neu.length > 0) setBekannt([...bekannt, ...neu]);
  }

  // Auch eine leere Liste wird gemerkt: Sie hält fest, dass der erste Abgleich
  // stattgefunden hat — sonst gälte das erste Erreichte wieder als „schon da".
  const zuMerken = merken === null ? null : merken.join("|");
  useEffect(() => {
    if (zuMerken !== null) void gezeigt(zuMerken === "" ? [] : zuMerken.split("|"));
  }, [zuMerken, gezeigt]);

  const offen = bekannt.filter((e) => !geschlossen.has(e.schluessel));
  const aktuell = offen[0];
  const aktuellerSchluessel = aktuell?.schluessel;
  const [angehalten, setAngehalten] = useState(false);

  useEffect(() => {
    if (!aktuellerSchluessel || angehalten) return;
    const zeit = setTimeout(
      () => setGeschlossen((alt) => new Set(alt).add(aktuellerSchluessel)),
      DAUER_MS
    );
    return () => clearTimeout(zeit);
  }, [aktuellerSchluessel, angehalten]);

  if (!aktuell) return null;
  const { label, symbol: Symbol } = ART[aktuell.art];

  return (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={() => setAngehalten(true)}
      onMouseLeave={() => setAngehalten(false)}
      onFocus={() => setAngehalten(true)}
      onBlur={() => setAngehalten(false)}
      className="fixed inset-x-4 bottom-4 z-50 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[360px]"
    >
      <div
        key={aktuell.schluessel}
        className="ak-auf relative overflow-hidden rounded-xl border border-[#00b8ff]/35 bg-[#0a131f]/95 p-4 shadow-[0_18px_50px_rgba(0,0,0,.55),0_0_0_1px_rgba(0,184,255,.06)] backdrop-blur"
      >
        <div className="flex items-center gap-4">
          <div className="relative h-14 w-14 shrink-0">
            <svg viewBox="0 0 56 56" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
              <circle cx="28" cy="28" r="25" fill="none" stroke="#12203a" strokeWidth="2" />
              <circle
                cx="28"
                cy="28"
                r="25"
                fill="none"
                stroke="#00b8ff"
                strokeWidth="2"
                strokeLinecap="round"
                pathLength={1}
                className="ak-zeichnen"
              />
            </svg>
            <span className="ak-glimmen absolute inset-2 rounded-full bg-[#00b8ff]/20 blur-md" aria-hidden />
            <Symbol size={22} className="absolute inset-0 m-auto text-[#00b8ff]" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#7b8da5]">{label}</p>
            <p className="text-[15px] font-semibold leading-snug text-[#f0f0f0]">{aktuell.titel}</p>
            <p className="truncate text-[12.5px] text-[#8a9bb0]">{aktuell.text}</p>
          </div>
          <button
            type="button"
            onClick={() => setGeschlossen((alt) => new Set(alt).add(aktuell.schluessel))}
            aria-label="Schließen"
            className="-mr-1 -mt-1 self-start rounded-md p-1.5 text-[#7b8da5] hover:text-[#c9d4e4]"
          >
            <X size={15} />
          </button>
        </div>
        {offen.length > 1 && (
          <p className="mt-2 text-right text-[10px] text-[#7b8da5]">und {offen.length - 1} weitere</p>
        )}
        {!angehalten && (
          <span
            aria-hidden
            className="ak-ablauf absolute inset-x-0 bottom-0 h-[2px] bg-[#00b8ff]/60"
            style={{ animationDuration: `${DAUER_MS}ms` }}
          />
        )}
      </div>
    </div>
  );
}
