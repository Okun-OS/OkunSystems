"use client";

import { useState, useTransition } from "react";

type Ergebnis = {
  geprueft: number;
  faellig: { email: string; schritt: string | null; karten: number }[];
  gesendet: number;
  hinweis: string | null;
};

/**
 * Ein Lauf von Hand.
 *
 * Die Probe zeigt, wer jetzt eine Erinnerung bekäme, und verschickt nichts.
 * Der echte Lauf tut dasselbe wie der Zeitplan — er fragt vorher nach.
 */
export function Lauf({ starte, versandMoeglich }: { starte: (probe: boolean) => Promise<Ergebnis | null>; versandMoeglich: boolean }) {
  const [ergebnis, setErgebnis] = useState<(Ergebnis & { probe: boolean }) | null>(null);
  const [fehler, setFehler] = useState(false);
  const [laeuft, beginne] = useTransition();

  function los(probe: boolean) {
    if (!probe && !window.confirm("Die fälligen Erinnerungen jetzt wirklich verschicken?")) return;
    setFehler(false);
    beginne(async () => {
      const e = await starte(probe);
      if (!e) setFehler(true);
      else setErgebnis({ ...e, probe });
    });
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => los(true)}
          disabled={laeuft}
          className="rounded-lg bg-[#00b8ff] px-4 py-2 text-sm font-semibold text-black hover:bg-[#33c7ff] disabled:opacity-50"
        >
          Probelauf
        </button>
        <button
          type="button"
          onClick={() => los(false)}
          disabled={laeuft || !versandMoeglich}
          title={versandMoeglich ? undefined : "Der E-Mail-Versand ist nicht eingerichtet."}
          className="rounded-lg border border-[#1a2840] px-4 py-2 text-sm text-[#c9d4e4] hover:border-[#00b8ff]/60 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Jetzt verschicken
        </button>
      </div>

      <div aria-live="polite" className="mt-4">
        {laeuft && <p className="text-xs text-[#5b6b7f]">Läuft …</p>}
        {fehler && <p className="text-xs text-[#ff6b6b]">Der Lauf ließ sich nicht starten.</p>}
        {ergebnis && !laeuft && (
          <div className="rounded-lg border border-[#1a2840] bg-[#080c14] p-4">
            <p className="text-sm text-[#c9d4e4]">
              {ergebnis.probe ? "Probe: " : ""}
              {ergebnis.geprueft} {ergebnis.geprueft === 1 ? "Konto wünscht" : "Konten wünschen"} Erinnerungen,{" "}
              {ergebnis.faellig.length} {ergebnis.faellig.length === 1 ? "wäre" : "wären"} jetzt dran
              {ergebnis.probe ? "." : ` — ${ergebnis.gesendet} verschickt.`}
            </p>
            {ergebnis.hinweis && <p className="mt-1.5 text-xs text-[#f5a524]">{ergebnis.hinweis}</p>}
            {ergebnis.faellig.length > 0 && (
              <ul className="mt-3 space-y-1.5 border-t border-[#12203a] pt-3">
                {ergebnis.faellig.map((f) => (
                  <li key={f.email} className="text-xs text-[#8a9bb0]">
                    <span className="text-[#c9d4e4]">{f.email}</span>
                    {f.schritt ? ` · nächster Schritt: ${f.schritt}` : ""}
                    {f.karten > 0 ? ` · ${f.karten} ${f.karten === 1 ? "Karte" : "Karten"} fällig` : ""}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
