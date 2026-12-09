"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";

import type { Spalte, Zeile } from "@/lib/akademie/bibliothek";

const feld =
  "w-full bg-[#080c14] border border-[#1a2840] rounded-lg px-3 py-2 text-sm text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none";

function leer(spalten: readonly Spalte[]): Zeile {
  return Object.fromEntries(
    spalten.map((s) => [s.schluessel, s.art === "ja_nein" ? false : s.art === "auswahl" ? s.optionen?.[0]?.wert ?? "" : ""])
  );
}

/**
 * Eine Liste gleichartiger Zeilen — Platzhalter, Eingabefelder, Schritte.
 *
 * Das Formular schickt sie als ein Feld mit JSON. Die Verwaltung sieht
 * davon nichts: Sie füllt Zeilen aus, fügt hinzu, schiebt, löscht.
 */
export function Zeileneditor({
  name,
  spalten,
  anfang,
  einheit,
}: {
  name: string;
  spalten: readonly Spalte[];
  anfang: Zeile[];
  einheit: string;
}) {
  const [zeilen, setZeilen] = useState<Zeile[]>(anfang);

  const setze = (i: number, schluessel: string, wert: string | boolean) =>
    setZeilen((alt) => alt.map((z, k) => (k === i ? { ...z, [schluessel]: wert } : z)));
  const schiebe = (i: number, richtung: -1 | 1) =>
    setZeilen((alt) => {
      const j = i + richtung;
      if (j < 0 || j >= alt.length) return alt;
      const neu = [...alt];
      [neu[i], neu[j]] = [neu[j], neu[i]];
      return neu;
    });

  return (
    <div>
      <input type="hidden" name={name} value={JSON.stringify(zeilen)} />
      <div className="space-y-3">
        {zeilen.map((z, i) => (
          <fieldset key={i} className="rounded-lg border border-[#1a2840] bg-[#0a121d] p-4">
            <legend className="sr-only">
              {einheit} {i + 1}
            </legend>
            <div className="mb-3 flex items-center gap-1">
              <span className="mr-auto font-mono text-[11px] text-[#5b6b7f]">
                {einheit} {i + 1}
              </span>
              <button
                type="button"
                onClick={() => schiebe(i, -1)}
                disabled={i === 0}
                aria-label={`${einheit} ${i + 1} nach oben`}
                className="rounded p-1 text-[#5b6b7f] hover:text-[#c9d4e4] disabled:opacity-30"
              >
                <ArrowUp size={14} />
              </button>
              <button
                type="button"
                onClick={() => schiebe(i, 1)}
                disabled={i === zeilen.length - 1}
                aria-label={`${einheit} ${i + 1} nach unten`}
                className="rounded p-1 text-[#5b6b7f] hover:text-[#c9d4e4] disabled:opacity-30"
              >
                <ArrowDown size={14} />
              </button>
              <button
                type="button"
                onClick={() => setZeilen((alt) => alt.filter((_, k) => k !== i))}
                aria-label={`${einheit} ${i + 1} entfernen`}
                className="rounded p-1 text-[#5b6b7f] hover:text-[#ff6b6b]"
              >
                <Trash2 size={14} />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {spalten.map((s) => (
                <label key={s.schluessel} className={`block ${s.art === "text" ? "sm:col-span-2" : ""}`}>
                  {s.art === "ja_nein" ? (
                    <span className="flex items-center gap-2 pt-5 text-xs text-[#c9d4e4]">
                      <input
                        type="checkbox"
                        checked={z[s.schluessel] === true}
                        onChange={(e) => setze(i, s.schluessel, e.target.checked)}
                        className="accent-[#00b8ff]"
                      />
                      {s.label}
                    </span>
                  ) : (
                    <>
                      <span className="mb-1 block text-[11px] text-[#8a9bb0]">{s.label}</span>
                      {s.art === "text" ? (
                        <textarea
                          rows={3}
                          value={String(z[s.schluessel] ?? "")}
                          onChange={(e) => setze(i, s.schluessel, e.target.value)}
                          placeholder={s.platzhalter}
                          className={feld}
                        />
                      ) : s.art === "auswahl" ? (
                        <select
                          value={String(z[s.schluessel] ?? "")}
                          onChange={(e) => setze(i, s.schluessel, e.target.value)}
                          className={feld}
                        >
                          {(s.optionen ?? []).map((o) => (
                            <option key={o.wert} value={o.wert}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={String(z[s.schluessel] ?? "")}
                          onChange={(e) => setze(i, s.schluessel, e.target.value)}
                          placeholder={s.platzhalter}
                          className={feld}
                        />
                      )}
                    </>
                  )}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setZeilen((alt) => [...alt, leer(spalten)])}
        className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-dashed border-[#1a2840] px-3 py-2 text-xs text-[#8a9bb0] hover:border-[#00b8ff]/60 hover:text-[#c9d4e4]"
      >
        <Plus size={13} /> {einheit} hinzufügen
      </button>
    </div>
  );
}
