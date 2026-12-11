"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eraser, Save, Sparkles } from "lucide-react";

import { vollstaendigkeit, type Rahmenfeld } from "@/lib/akademie/bibliothek";
import { alsText, setzeEin } from "@/lib/akademie/vorlage";

import { Kopierknopf } from "./kopierknopf";
import { Textinhalt } from "./textinhalt";

export type StudioRahmen = {
  id: string;
  titel: string;
  kurz: string | null;
  kategorie: string | null;
  istTest: boolean;
  erklaerung: string | null;
  felder: Rahmenfeld[];
  vorlage: string;
};

const feld =
  "w-full rounded-lg border border-[#1a2840] bg-[#080c14] px-3 py-2 text-sm text-[#f0f0f0] placeholder-[#7b8da5] focus:border-[#00b8ff] focus:outline-none";

/**
 * Das Prompt Studio.
 *
 * Ein Rahmen ist eine Denkhilfe: Er fragt ab, was ein guter Prompt braucht,
 * und setzt die Antworten zu einem Text zusammen. Kein Modell ist beteiligt
 * — das Studio baut den Prompt, es führt ihn nicht aus. Darum kostet es
 * nichts und gibt nichts weiter.
 */
export function Studio({
  rahmen,
  anlegen,
}: {
  rahmen: StudioRahmen[];
  anlegen: (eingabe: { titel: string; kategorie?: string | null; text: string; vorlageId?: string | null }) => Promise<{ id: string } | { fehler: string }>;
}) {
  const router = useRouter();
  const [gewaehlt, setGewaehlt] = useState(rahmen[0]?.id ?? "");
  // Je Rahmen eigene Eingaben: Wer zwischen zwei Rahmen wechselt, verliert nichts.
  const [alle, setAlle] = useState<Record<string, Record<string, string>>>({});
  const [titel, setTitel] = useState("");
  const [meldung, setMeldung] = useState<string | null>(null);
  const [laeuft, starte] = useTransition();

  const r = rahmen.find((x) => x.id === gewaehlt) ?? rahmen[0];
  const werte = useMemo(() => alle[r?.id ?? ""] ?? {}, [alle, r]);
  const teile = useMemo(
    () => (r ? setzeEin(r.vorlage, werte, Object.fromEntries(r.felder.map((f) => [f.schluessel, f.label]))) : []),
    [r, werte]
  );
  const stand = useMemo(() => (r ? vollstaendigkeit(r.felder, werte) : { erfuellt: 0, von: 0, fehlt: [] }), [r, werte]);

  if (!r) return null;

  const setze = (schluessel: string, wert: string) =>
    setAlle((alt) => ({ ...alt, [r.id]: { ...(alt[r.id] ?? {}), [schluessel]: wert } }));
  const etwasEingetragen = Object.values(werte).some((w) => w.trim());
  const anteil = stand.von === 0 ? 100 : Math.round((stand.erfuellt / stand.von) * 100);

  function uebernimm() {
    setMeldung(null);
    starte(async () => {
      const ergebnis = await anlegen({
        titel: titel.trim() || r.titel,
        kategorie: r.kategorie,
        text: alsText(teile),
        vorlageId: r.id,
      });
      if ("fehler" in ergebnis) setMeldung(ergebnis.fehler);
      else router.push(`/akademie/prompts/eigene/${ergebnis.id}`);
    });
  }

  return (
    <div>
      <div role="radiogroup" aria-label="Rahmen" className="mb-6 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {rahmen.map((x) => {
          const aktiv = x.id === r.id;
          return (
            <button
              key={x.id}
              type="button"
              role="radio"
              aria-checked={aktiv}
              onClick={() => {
                setGewaehlt(x.id);
                setMeldung(null);
              }}
              className={`rounded-xl border p-4 text-left transition-colors ${
                aktiv ? "border-[#00b8ff] bg-[#00b8ff]/[0.06]" : "border-[#1a2840] bg-[#0c1520] hover:border-[#2a3d5c]"
              }`}
            >
              <span className="flex items-center gap-2">
                <span className={`text-sm font-semibold ${aktiv ? "text-[#00b8ff]" : "text-[#f0f0f0]"}`}>{x.titel}</span>
                {x.istTest && (
                  <span className="rounded border border-[#f5a524]/40 px-1.5 py-0.5 text-[10px] text-[#f5a524]">Testinhalt</span>
                )}
              </span>
              {x.kurz && <span className="mt-1 block text-[12px] leading-relaxed text-[#8a9bb0]">{x.kurz}</span>}
            </button>
          );
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h2 className="mr-auto text-sm font-semibold text-[#f0f0f0]">{r.titel}</h2>
            {r.felder.some((f) => f.beispiel) && (
              <button
                type="button"
                onClick={() =>
                  setAlle((alt) => ({
                    ...alt,
                    [r.id]: Object.fromEntries(r.felder.filter((f) => f.beispiel).map((f) => [f.schluessel, f.beispiel])),
                  }))
                }
                className="inline-flex items-center gap-1 text-[11px] text-[#00b8ff] hover:underline"
              >
                <Sparkles size={12} /> Beispiel einsetzen
              </button>
            )}
            {etwasEingetragen && (
              <button
                type="button"
                onClick={() => setAlle((alt) => ({ ...alt, [r.id]: {} }))}
                className="inline-flex items-center gap-1 text-[11px] text-[#8a9bb0] hover:text-[#c9d4e4]"
              >
                <Eraser size={12} /> Leeren
              </button>
            )}
          </div>

          {r.erklaerung && (
            <details className="mb-4 rounded-lg border border-[#12203a] bg-[#080c14]">
              <summary className="cursor-pointer px-3.5 py-2.5 text-xs text-[#8a9bb0] hover:text-[#c9d4e4]">
                Wie dieser Rahmen gedacht ist
              </summary>
              <div className="border-t border-[#12203a] px-3.5 py-3 text-[13px]">
                <Textinhalt text={r.erklaerung} />
              </div>
            </details>
          )}

          <div className="space-y-4">
            {r.felder.map((f) => (
              <label key={f.schluessel} className="block">
                <span className="mb-1 flex items-baseline gap-2 text-xs text-[#c9d4e4]">
                  {f.label}
                  {f.pflicht ? (
                    <span className="text-[10px] text-[#7b8da5]">Pflicht</span>
                  ) : (
                    <span className="text-[10px] text-[#7b8da5]">freiwillig</span>
                  )}
                </span>
                {f.art === "text" ? (
                  <textarea
                    rows={3}
                    value={werte[f.schluessel] ?? ""}
                    onChange={(e) => setze(f.schluessel, e.target.value)}
                    placeholder={f.beispiel}
                    className={feld}
                  />
                ) : f.art === "auswahl" ? (
                  <select value={werte[f.schluessel] ?? ""} onChange={(e) => setze(f.schluessel, e.target.value)} className={feld}>
                    <option value="">— bitte wählen —</option>
                    {f.optionen.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={werte[f.schluessel] ?? ""}
                    onChange={(e) => setze(f.schluessel, e.target.value)}
                    placeholder={f.beispiel}
                    className={feld}
                  />
                )}
                {f.hilfe && <span className="mt-1 block text-[11px] leading-relaxed text-[#7b8da5]">{f.hilfe}</span>}
              </label>
            ))}
          </div>
        </div>

        <div className="self-start rounded-xl border border-[#1a2840] bg-[#0c1520] p-5 lg:sticky lg:top-6">
          <div className="mb-3 flex items-center gap-3">
            <h2 className="mr-auto text-sm font-semibold text-[#f0f0f0]">Ihr Prompt</h2>
            <Kopierknopf text={() => alsText(teile)} betont />
          </div>

          {stand.von > 0 && (
            <div className="mb-3">
              <div
                className="h-1.5 overflow-hidden rounded-full bg-[#12203a]"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={stand.von}
                aria-valuenow={stand.erfuellt}
                aria-label="Pflichtangaben"
              >
                <div
                  className="h-full rounded-full bg-[#00b8ff] transition-[width] duration-300 motion-reduce:transition-none"
                  style={{ width: `${anteil}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-[#7b8da5]" aria-live="polite">
                {stand.fehlt.length === 0
                  ? "Alle Pflichtangaben stehen."
                  : `${stand.erfuellt} von ${stand.von} Pflichtangaben — es fehlt: ${stand.fehlt.join(", ")}`}
              </p>
            </div>
          )}

          <div className="max-h-[460px] overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[#12203a] bg-[#080c14] p-4 font-mono text-[13px] leading-relaxed text-[#c9d4e4]">
            {teile.map((t, i) =>
              t.art === "wert" ? (
                <mark key={i} className="rounded bg-[#00b8ff]/15 px-0.5 text-[#8ad8ff]">
                  {t.text}
                </mark>
              ) : t.art === "luecke" ? (
                <mark key={i} className="rounded bg-[#f5a524]/15 px-0.5 text-[#f5a524]">
                  {t.text}
                </mark>
              ) : (
                <span key={i}>{t.text}</span>
              )
            )}
          </div>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <label className="flex-1">
              <span className="sr-only">Titel für den gespeicherten Prompt</span>
              <input
                value={titel}
                onChange={(e) => setTitel(e.target.value)}
                maxLength={160}
                placeholder={`Titel, z. B. „${r.titel} für Angebote“`}
                className={feld}
              />
            </label>
            <button
              type="button"
              onClick={uebernimm}
              disabled={laeuft || !etwasEingetragen}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#1a2840] px-3.5 py-2 text-xs text-[#c9d4e4] transition-colors hover:border-[#00b8ff]/60 hover:text-[#f0f0f0] disabled:opacity-50"
            >
              <Save size={14} /> {laeuft ? "Wird gespeichert …" : "In meine Prompts"}
            </button>
          </div>
          {meldung && <p className="mt-2 text-[11px] text-[#ff6b6b]">{meldung}</p>}
          <p className="mt-3 text-[11px] leading-relaxed text-[#7b8da5]">
            Das Studio setzt den Text zusammen, ohne ihn an eine KI zu schicken. Ihre Eingaben bleiben im
            Browser, bis Sie den Prompt speichern.
          </p>
        </div>
      </div>
    </div>
  );
}
