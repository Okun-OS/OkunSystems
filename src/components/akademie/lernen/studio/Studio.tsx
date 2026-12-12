"use client";

import { useEffect, useRef, useState } from "react";
import { GitCompareArrows, PenLine, Puzzle } from "lucide-react";

import { leererStand, type Bausteinstand, type Fassung } from "@/lib/akademie/lernen/prompt";
import type { PromptStudioInhalt } from "@/lib/akademie/lernen/schema";

import { Anatomie } from "./Anatomie";
import { Eigener, type EigenerStand } from "./Eigener";
import { Vergleich, type Wertung } from "./Vergleich";

type Modus = "anatomie" | "vergleich" | "eigener";

type Stand = {
  v: 1;
  modus: Modus;
  an: string[];
  variablen: Record<string, string>;
  fall: string;
  links: string;
  rechts: string;
  wertung: Wertung;
  aufgedeckt: string[];
  eigener: EigenerStand;
};

const istObjekt = (x: unknown): x is Record<string, unknown> => Boolean(x) && typeof x === "object" && !Array.isArray(x);
const texte = (x: unknown, max = 40): Record<string, string> =>
  istObjekt(x) ? Object.fromEntries(Object.entries(x).filter(([, v]) => typeof v === "string").slice(0, max).map(([k, v]) => [k.slice(0, 40), (v as string).slice(0, 1200)])) : {};

function bausteinstand(x: unknown, inhalt: PromptStudioInhalt): Bausteinstand {
  const leer = leererStand(inhalt.bausteine);
  if (!istObjekt(x)) return leer;
  for (const b of inhalt.bausteine) {
    const e = x[b.key];
    if (istObjekt(e)) leer[b.key] = { an: e.an === true, text: typeof e.text === "string" ? e.text.slice(0, 1200) : "" };
  }
  return leer;
}

/** Einen gespeicherten Stand lesen — Feld für Feld, nichts wird ungeprüft übernommen. */
function leseStand(roh: unknown, inhalt: PromptStudioInhalt): Stand {
  const o = istObjekt(roh) ? roh : {};
  const keys = new Set(inhalt.bausteine.map((b) => b.key));
  const ersterFall = inhalt.vergleiche[0];
  const fall = inhalt.vergleiche.find((v) => v.id === o.fall) ?? ersterFall;
  const e = istObjekt(o.eigener) ? o.eigener : {};
  const fassungen: Fassung[] = Array.isArray(e.fassungen)
    ? e.fassungen
        .filter(istObjekt)
        .slice(-12)
        .map((f, i) => ({
          id: typeof f.id === "string" ? f.id.slice(0, 30) : `f${i}`,
          name: typeof f.name === "string" ? f.name.slice(0, 60) : `Fassung ${i + 1}`,
          stand: bausteinstand(f.stand, inhalt),
          variablen: texte(f.variablen),
          am: typeof f.am === "string" ? f.am.slice(0, 30) : new Date(0).toISOString(),
        }))
    : [];
  const wertung: Wertung = {};
  if (istObjekt(o.wertung)) {
    for (const v of inhalt.vergleiche) {
      const w = o.wertung[v.id];
      if (!istObjekt(w)) continue;
      wertung[v.id] = {};
      for (const f of v.fassungen) {
        const x = w[f.id];
        if (istObjekt(x)) wertung[v.id][f.id] = Object.fromEntries(Object.entries(x).filter(([, n]) => n === 0 || n === 1 || n === 2)) as Record<string, number>;
      }
    }
  }
  return {
    v: 1,
    modus: o.modus === "vergleich" || o.modus === "eigener" ? o.modus : "anatomie",
    an: Array.isArray(o.an) ? o.an.filter((k): k is string => typeof k === "string" && keys.has(k)) : [],
    variablen: { ...Object.fromEntries(inhalt.fall.variablen.map((v) => [v.name, v.wert])), ...texte(o.variablen) },
    fall: fall.id,
    links: fall.fassungen.find((f) => f.id === o.links)?.id ?? fall.fassungen[0].id,
    rechts: fall.fassungen.find((f) => f.id === o.rechts)?.id ?? fall.fassungen[fall.fassungen.length - 1].id,
    wertung,
    aufgedeckt: Array.isArray(o.aufgedeckt) ? o.aufgedeckt.filter((x): x is string => typeof x === "string").slice(0, 12) : [],
    eigener: { titel: typeof e.titel === "string" ? e.titel.slice(0, 120) : "", stand: bausteinstand(e.stand, inhalt), variablen: texte(e.variablen), fassungen },
  };
}

const MODI: { key: Modus; name: string; kurz: string; Symbol: typeof Puzzle }[] = [
  { key: "anatomie", name: "Anatomie", kurz: "Sechs Bausteine am Praxisfall", Symbol: Puzzle },
  { key: "vergleich", name: "Vergleichen", kurz: "Fassungen und ihre Ausgaben", Symbol: GitCompareArrows },
  { key: "eigener", name: "Dein Prompt", kurz: "Schreiben, sichern, mitnehmen", Symbol: PenLine },
];

/**
 * Das Prompt Studio einer Lektion.
 *
 * Drei Schritte, frei wählbar: am Praxisfall sehen, was jeder Baustein
 * klärt; an vorbereiteten Ausgaben vergleichen, was sein Fehlen kostet;
 * einen eigenen Auftrag bauen und mitnehmen.
 */
export function Studio({
  inhalt,
  gespeichert,
  onStand,
  titel,
  inBibliothek,
}: {
  inhalt: PromptStudioInhalt;
  gespeichert: unknown;
  onStand: (daten: unknown) => void;
  titel: string;
  inBibliothek?: (titel: string, text: string) => Promise<{ ok: boolean; hinweis: string }>;
}) {
  const [stand, setStand] = useState<Stand>(() => leseStand(gespeichert, inhalt));
  const erster = useRef(true);

  useEffect(() => {
    if (erster.current) {
      erster.current = false;
      return;
    }
    onStand(stand);
  }, [stand, onStand]);

  return (
    <div aria-label={`Prompt Studio: ${titel}`}>
      <div
        className="mb-5 grid grid-cols-3 gap-2"
        role="tablist"
        aria-label="Schritte im Studio"
        onKeyDown={(e) => {
          // Wie bei Reitern üblich: Pfeiltasten wechseln, Pos1 und Ende springen an den Rand.
          const i = MODI.findIndex((m) => m.key === stand.modus);
          const ziel = e.key === "ArrowRight" ? (i + 1) % MODI.length : e.key === "ArrowLeft" ? (i + MODI.length - 1) % MODI.length : e.key === "Home" ? 0 : e.key === "End" ? MODI.length - 1 : -1;
          if (ziel < 0) return;
          e.preventDefault();
          setStand((s) => ({ ...s, modus: MODI[ziel].key }));
          e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[ziel]?.focus();
        }}
      >
        {MODI.map((m, i) => {
          const an = stand.modus === m.key;
          return (
            <button
              key={m.key}
              type="button"
              role="tab"
              aria-selected={an}
              tabIndex={an ? 0 : -1}
              onClick={() => setStand((s) => ({ ...s, modus: m.key }))}
              className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-center transition-colors motion-reduce:transition-none sm:flex-row sm:gap-3 sm:px-4 sm:py-3 sm:text-left ${
                an ? "border-[#00b8ff]/60 bg-[#00b8ff]/[0.07]" : "border-[#1a2840] bg-[#0c1520] hover:border-[#33496b]"
              }`}
            >
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${an ? "bg-[#00b8ff] text-black" : "border border-[#1f3252] text-[#8a9bb0]"}`}>
                <m.Symbol size={16} />
              </span>
              <span className="min-w-0">
                <span className="hidden font-mono text-[9px] uppercase tracking-[0.2em] text-[#7b8da5] sm:block">Schritt {i + 1}</span>
                <span className={`block text-[12.5px] font-semibold sm:text-[14px] ${an ? "text-[#f0f0f0]" : "text-[#c9d4e4]"}`}>{m.name}</span>
                <span className="hidden truncate text-[11.5px] text-[#8a9bb0] sm:block">{m.kurz}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div key={stand.modus} className="ak-auf" role="tabpanel">
        {stand.modus === "anatomie" && (
          <Anatomie
            inhalt={inhalt}
            an={stand.an}
            variablen={stand.variablen}
            onAn={(an) => setStand((s) => ({ ...s, an }))}
            onVariable={(name, wert) => setStand((s) => ({ ...s, variablen: { ...s.variablen, [name]: wert } }))}
          />
        )}
        {stand.modus === "vergleich" && (
          <Vergleich
            inhalt={inhalt}
            fallId={stand.fall}
            links={stand.links}
            rechts={stand.rechts}
            wertung={stand.wertung}
            aufgedeckt={stand.aufgedeckt.includes(stand.fall)}
            onWahl={(teil) => setStand((s) => ({ ...s, ...teil }))}
            onWertung={(fassung, kriterium, wert) =>
              setStand((s) => ({
                ...s,
                wertung: { ...s.wertung, [s.fall]: { ...(s.wertung[s.fall] ?? {}), [fassung]: { ...(s.wertung[s.fall]?.[fassung] ?? {}), [kriterium]: wert } } },
              }))
            }
            onAufdecken={(an) => setStand((s) => ({ ...s, aufgedeckt: an ? [...new Set([...s.aufgedeckt, s.fall])] : s.aufgedeckt.filter((x) => x !== s.fall) }))}
          />
        )}
        {stand.modus === "eigener" && <Eigener inhalt={inhalt} eigener={stand.eigener} onAendere={(eigener) => setStand((s) => ({ ...s, eigener }))} inBibliothek={inBibliothek} />}
      </div>
    </div>
  );
}
