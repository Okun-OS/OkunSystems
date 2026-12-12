"use client";

import { Check, Eye, EyeOff, Minus, X } from "lucide-react";

import { standAus, unterschied, woerter } from "@/lib/akademie/lernen/prompt";
import type { PromptStudioInhalt } from "@/lib/akademie/lernen/schema";

import { Auftragstext, farbeVon, herkunftszeile } from "./teile";

export type Wertung = Record<string, Record<string, Record<string, number>>>;

const STUFEN = [
  { wert: 2, name: "erfüllt", Symbol: Check, farbe: "#3ddc97" },
  { wert: 1, name: "teilweise", Symbol: Minus, farbe: "#f5a524" },
  { wert: 0, name: "nicht erfüllt", Symbol: X, farbe: "#ff6b6b" },
] as const;

/**
 * Zwei Fassungen desselben Auftrags, nebeneinander.
 *
 * Die Ausgaben sind vorbereitet und so gekennzeichnet. Die Matrix darunter
 * ist ein Werkzeug zum Hinsehen: Die Einschätzung trifft, wer lernt — die
 * Hinweise der Redaktion kommen erst auf Wunsch dazu, und niemand zählt.
 */
export function Vergleich({
  inhalt,
  fallId,
  links,
  rechts,
  wertung,
  aufgedeckt,
  onWahl,
  onWertung,
  onAufdecken,
}: {
  inhalt: PromptStudioInhalt;
  fallId: string;
  links: string;
  rechts: string;
  wertung: Wertung;
  aufgedeckt: boolean;
  onWahl: (teil: { fall?: string; links?: string; rechts?: string }) => void;
  onWertung: (fassung: string, kriterium: string, wert: number) => void;
  onAufdecken: (an: boolean) => void;
}) {
  const fall = inhalt.vergleiche.find((v) => v.id === fallId) ?? inhalt.vergleiche[0];
  const a = fall.fassungen.find((f) => f.id === links) ?? fall.fassungen[0];
  const b = fall.fassungen.find((f) => f.id === rechts) ?? fall.fassungen[fall.fassungen.length - 1];
  const standA = standAus(inhalt.bausteine, a.texte);
  const standB = standAus(inhalt.bausteine, b.texte);
  const diff = unterschied(inhalt.bausteine, standA, standB);
  const neu = inhalt.bausteine.filter((x) => diff[x.key] === "neu");
  const geaendert = inhalt.bausteine.filter((x) => diff[x.key] === "geaendert");
  const eigene = wertung[fall.id] ?? {};

  const spalte = (f: typeof a, stand: typeof standA, seite: "links" | "rechts") => (
    <div className="flex min-w-0 flex-col rounded-xl border border-[#1a2840] bg-[#0c1520]">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#12203a] px-4 py-3" role="radiogroup" aria-label={seite === "links" ? "Fassung A" : "Fassung B"}>
        <span className="mr-1 font-mono text-[9px] uppercase tracking-[0.2em] text-[#7b8da5]">{seite === "links" ? "Fassung A" : "Fassung B"}</span>
        {fall.fassungen.map((x) => {
          const an = x.id === f.id;
          return (
            <button
              key={x.id}
              type="button"
              role="radio"
              aria-checked={an}
              onClick={() => onWahl({ [seite]: x.id })}
              className={`rounded-full border px-2.5 py-0.5 text-[11.5px] transition-colors motion-reduce:transition-none ${an ? "border-[#00b8ff] bg-[#00b8ff]/10 text-[#f0f0f0]" : "border-[#1a2840] text-[#8a9bb0] hover:border-[#33496b]"}`}
            >
              {x.name}
            </button>
          );
        })}
      </div>
      <div className="space-y-3 p-4">
        <Auftragstext bausteine={inhalt.bausteine} stand={stand} variablen={{}} mitLuecken />
      </div>
      <div className="mt-auto border-t border-[#12203a] p-4">
        <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.2em] text-[#7b8da5]">Ausgabe</p>
        <div key={f.id} className="ak-auf rounded-lg border border-[#1f3252] bg-[#0f1a2a] p-4">
          <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#dde6f2]">{f.ausgabe}</p>
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] leading-relaxed text-[#7b8da5]">
          <span className="font-mono text-[#8a9bb0]">{woerter(f.ausgabe)} Wörter</span>
          <span>{herkunftszeile(f.herkunft)}</span>
        </p>
      </div>
    </div>
  );

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Fall">
        {inhalt.vergleiche.map((v, i) => {
          const an = v.id === fall.id;
          return (
            <button
              key={v.id}
              type="button"
              role="radio"
              aria-checked={an}
              onClick={() => onWahl({ fall: v.id, links: v.fassungen[0].id, rechts: v.fassungen[v.fassungen.length - 1].id })}
              className={`rounded-lg border px-3 py-1.5 text-[12.5px] transition-colors motion-reduce:transition-none ${an ? "border-[#00b8ff]/60 bg-[#00b8ff]/[0.07] font-semibold text-[#f0f0f0]" : "border-[#1a2840] text-[#8a9bb0] hover:border-[#33496b]"}`}
            >
              <span className="mr-1.5 font-mono text-[10px] text-[#7b8da5]">Fall {i + 1}</span>
              {v.titel}
            </button>
          );
        })}
      </div>

      <div className="mb-4 rounded-xl border border-[#00b8ff]/25 bg-[#00b8ff]/[0.04] px-4 py-3">
        <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.22em] text-[#00b8ff]">Die Lage</p>
        <p className="max-w-[90ch] text-[13.5px] leading-relaxed text-[#e6eef8]">{fall.lage}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {spalte(a, standA, "links")}
        {spalte(b, standB, "rechts")}
      </div>

      {a.id !== b.id && (neu.length > 0 || geaendert.length > 0) && (
        <p className="mt-3 text-[12.5px] leading-relaxed text-[#8a9bb0]">
          Von A nach B{" "}
          {neu.length > 0 && (
            <>
              neu:{" "}
              {neu.map((x, i) => (
                <span key={x.key}>
                  {i > 0 && ", "}
                  <span style={{ color: farbeVon(inhalt.bausteine, x.key) }}>{x.label}</span>
                </span>
              ))}
            </>
          )}
          {neu.length > 0 && geaendert.length > 0 && " · "}
          {geaendert.length > 0 && <>geändert: {geaendert.map((x) => x.label).join(", ")}</>}
          . Was in der Ausgabe anders ist, lässt sich darauf zurückführen.
        </p>
      )}

      {/* ——— Die Matrix ——— */}
      <section className="mt-5 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Bewertungsmatrix">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[14px] font-semibold text-[#f0f0f0]">Sieh genau hin: vier Kriterien, zwei Ausgaben</h3>
          <button
            type="button"
            onClick={() => onAufdecken(!aufgedeckt)}
            aria-pressed={aufgedeckt}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3 py-1.5 text-[12px] text-[#c9d4e4] hover:border-[#00b8ff]/60"
          >
            {aufgedeckt ? <EyeOff size={13} /> : <Eye size={13} />} {aufgedeckt ? "Hinweise ausblenden" : "Mit den Hinweisen der Redaktion vergleichen"}
          </button>
        </div>
        <p className="mb-4 text-[12px] leading-relaxed text-[#7b8da5]">Triff erst deine eigene Einschätzung. Sie wird nicht bewertet und nicht gezählt — sie hilft dir, vier Dinge getrennt anzusehen statt „gefällt mir“.</p>
        <div className="space-y-3">
          {inhalt.kriterien.map((k) => (
            <div key={k.key} className="grid gap-3 border-t border-[#12203a] pt-3 lg:grid-cols-[0.9fr_1fr_1fr]">
              <div>
                <p className="text-[13.5px] font-semibold text-[#f0f0f0]">{k.label}</p>
                <p className="text-[12px] leading-snug text-[#8a9bb0]">{k.frage}</p>
              </div>
              {[a, b].map((f, spalteNr) => {
                const meine = eigene[f.id]?.[k.key];
                return (
                  <div key={`${f.id}-${spalteNr}`}>
                    <div className="flex items-center gap-1" role="radiogroup" aria-label={`${k.label}, Fassung ${spalteNr === 0 ? "A" : "B"}: ${f.name}`}>
                      <span className="mr-1.5 w-4 font-mono text-[10px] text-[#7b8da5]">{spalteNr === 0 ? "A" : "B"}</span>
                      {STUFEN.map(({ wert, name, Symbol, farbe }) => {
                        const an = meine === wert;
                        return (
                          <button
                            key={wert}
                            type="button"
                            role="radio"
                            aria-checked={an}
                            aria-label={name}
                            title={name}
                            onClick={() => onWertung(f.id, k.key, wert)}
                            className="flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] transition-colors motion-reduce:transition-none"
                            style={{ borderColor: an ? farbe : "#1a2840", color: an ? farbe : "#7b8da5", background: an ? `${farbe}14` : "transparent" }}
                          >
                            <Symbol size={12} />
                            <span className="hidden sm:inline">{name}</span>
                          </button>
                        );
                      })}
                    </div>
                    {aufgedeckt && f.hinweise[k.key] && (
                      <p className="ak-auf mt-2 border-l-2 border-[#33496b] pl-2.5 text-[12.5px] leading-relaxed text-[#c9d4e4]">{f.hinweise[k.key]}</p>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
