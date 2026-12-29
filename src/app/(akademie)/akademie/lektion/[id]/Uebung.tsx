"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Lightbulb, Loader2, PenLine, Sparkles, Target } from "lucide-react";

import type { Spielkarte } from "@/lib/akademie/spiele";
import type { Musterloesung } from "@/lib/akademie/uebung";

import { Spiel } from "./Spiel";

type Rueckmeldung = {
  punkte: number;
  staerken: string[];
  luecken: string[];
  naechsterSchritt: string;
};

type Lauf = {
  runde: number;
  eingabe: string;
  ergebnis: string;
  /** Null, wenn Übungen gerade nicht bewertet werden. */
  punkte: number | null;
  bestanden: boolean;
  rueckmeldung: Rueckmeldung;
  letzteRunde: boolean;
};

/**
 * Zwei Prompts, ein Ergebnis.
 *
 * Der Lernende schreibt einen Auftrag, sieht sofort, was dabei herauskommt,
 * bekommt eine Rückmeldung — und schreibt ihn noch einmal. Der Lerneffekt
 * steckt im Unterschied zwischen den beiden Ergebnissen, nicht in den
 * Punkten; deshalb steht das Ergebnis groß und die Zahl klein.
 */
export type Schritt = { name: string; minuten: number; jeMonat: number; vonHand: boolean };

export function Uebung({
  aufgabeId,
  art,
  titel,
  auftrag,
  xp,
  schwelle,
  bereitsBestanden,
  schritte = [],
  eigenerKontext = null,
  laufId = null,
  spiel = null,
  loesung = null,
}: {
  aufgabeId: string;
  art: string;
  titel: string;
  auftrag: string;
  /** Null, wenn XP gerade nicht gezeigt werden. */
  xp: number | null;
  schwelle: number;
  bereitsBestanden: boolean;
  /** Bei „Wo klemmt's?": der Ablauf zur Auswahl. */
  schritte?: Schritt[];
  /** Bei „Am eigenen Betrieb": seine größten Posten als Gedächtnisstütze. */
  eigenerKontext?: string[] | null;
  /** In der Prüfung: der Lauf, zu dem dieser Versuch gehört. */
  laufId?: string | null;
  /** Bei Spielen: die Bausteine. Dann gibt es kein Textfeld. */
  spiel?: Spielkarte | null;
  /** Die Musterlösung, wenn sie schon gezeigt werden darf. */
  loesung?: Musterloesung | null;
}) {
  const router = useRouter();
  const [wahl, setWahl] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeufe, setLaeufe] = useState<Lauf[]>([]);
  const [muster, setMuster] = useState<Musterloesung | null>(loesung);

  const letzter = laeufe[laeufe.length - 1] ?? null;
  const geschafft = bereitsBestanden || laeufe.some((l) => l.bestanden);
  // In der Prüfung gibt es keine zweite Runde — das ist ihr Unterschied zum
  // Üben.
  const zweiteRunde =
    laufId === null && letzter !== null && !letzter.bestanden && !letzter.letzteRunde;
  const istEngpass = art === "engpass";
  const inPruefung = laufId !== null;
  const fertig = inPruefung && letzter !== null;

  async function schicken(e: React.FormEvent) {
    e.preventDefault();
    if (istEngpass && wahl === null) {
      setFehler("Wählen Sie zuerst einen Schritt.");
      return;
    }
    if (text.trim().length < 10) {
      setFehler("Schreiben Sie ein paar Sätze mehr.");
      return;
    }
    setFehler(null);
    setLaeuft(true);
    try {
      const antwort = await fetch("/api/akademie/uebung", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aufgabeId,
          eingabe: text,
          ...(wahl !== null ? { wahl } : {}),
          ...(laufId ? { laufId } : {}),
        }),
      });
      const daten = await antwort.json();
      if (!antwort.ok) {
        setFehler(daten.error ?? "Das hat nicht geklappt.");
        return;
      }
      setLaeufe((bisher) => [
        ...bisher,
        {
          runde: daten.runde,
          eingabe: text,
          ergebnis: daten.ergebnis,
          punkte: daten.punkte,
          bestanden: daten.bestanden,
          rueckmeldung: daten.rueckmeldung,
          letzteRunde: daten.letzteRunde,
        },
      ]);
      if (daten.loesung) setMuster(daten.loesung);
      setText("");
      setWahl(null);
      // In der Prüfung zählt die Seite mit, wie viele Aufgaben offen sind —
      // die Zahl muss stimmen, sobald eine beantwortet ist.
      if (laufId || daten.bestanden) router.refresh();
    } catch {
      setFehler("Keine Verbindung. Ihr Text steht noch da.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <div id={`uebung-${aufgabeId}`} className="scroll-mt-6 bg-[#0c1520] border border-[#1a2840] rounded-xl p-6">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="flex items-center gap-2 min-w-0">
          <Target size={16} className="text-[#00b8ff] shrink-0" />
          <h3 className="text-[#f0f0f0] font-semibold text-sm truncate">{titel}</h3>
        </div>
        <span className="text-[11px] text-[#5b6b7f] shrink-0">
          {spiel && <span className="mr-2 text-[#8a9bb0]">{spiel.name}</span>}
          {geschafft ? "geschafft" : xp !== null ? `${xp} XP ab ${schwelle} Punkten` : ""}
        </span>
      </div>

      <p className="text-[#a8b5c6] text-sm leading-relaxed whitespace-pre-wrap mb-5">{auftrag}</p>

      {spiel && <Spiel aufgabeId={aufgabeId} karte={spiel} schwelle={schwelle} laufId={laufId} loesungAmAnfang={loesung} />}
      {!spiel && <>

      {laeufe.map((l, i) => (
        <div key={i} className="mb-5 border-l-2 border-[#1a2840] pl-4">
          <p className="text-[11px] uppercase tracking-wide text-[#5b6b7f] mb-2">
            {l.runde === 1 ? "Ihr erster Auftrag" : "Ihr überarbeiteter Auftrag"}
          </p>
          <p className="text-[12.5px] text-[#8b9bb0] whitespace-pre-wrap mb-3">{l.eingabe}</p>

          <p className="text-[11px] uppercase tracking-wide text-[#5b6b7f] mb-2 flex items-center gap-1.5">
            <Sparkles size={11} /> {istEngpass ? "Der Ablauf in Zahlen" : "Was dabei herauskam"}
          </p>
          <div className="bg-[#080c14] border border-[#12203a] rounded-lg p-4 mb-3">
            <p className="text-[12.5px] text-[#c9d4e4] whitespace-pre-wrap leading-relaxed">
              {l.ergebnis}
            </p>
          </div>

          {l.punkte !== null && (
            <div className="flex items-center gap-2 mb-2">
              <span
                className={`text-sm font-semibold ${
                  l.bestanden ? "text-[#4ade80]" : l.punkte >= 50 ? "text-[#f59e0b]" : "text-[#ff6b6b]"
                }`}
              >
                {l.punkte} Punkte
              </span>
              {l.bestanden && <CheckCircle2 size={14} className="text-[#4ade80]" />}
            </div>
          )}

          {l.rueckmeldung.staerken.length > 0 && (
            <ul className="mb-2 space-y-0.5">
              {l.rueckmeldung.staerken.map((s, k) => (
                <li key={k} className="text-[12px] text-[#4ade80] leading-snug">
                  + {s}
                </li>
              ))}
            </ul>
          )}
          {l.rueckmeldung.luecken.length > 0 && (
            <ul className="mb-2 space-y-0.5">
              {l.rueckmeldung.luecken.map((s, k) => (
                <li key={k} className="text-[12px] text-[#f59e0b] leading-snug">
                  − {s}
                </li>
              ))}
            </ul>
          )}
          {l.rueckmeldung.naechsterSchritt && (
            <p className="text-[12px] text-[#8b9bb0] leading-relaxed mt-2">
              {l.rueckmeldung.naechsterSchritt}
            </p>
          )}
        </div>
      ))}

      {fertig ? (
        <div className="flex items-center gap-2 text-[#8b9bb0] text-sm">
          <CheckCircle2 size={15} className="text-[#00b8ff]" />
          <span>Antwort gezählt.</span>
        </div>
      ) : geschafft ? (
        <div className="flex items-center gap-2 text-[#4ade80] text-sm">
          <CheckCircle2 size={15} />
          <span>Geschafft. Sie können die Übung jederzeit wiederholen.</span>
        </div>
      ) : (
        <form onSubmit={schicken}>
          {zweiteRunde && (
            <p className="text-[12px] text-[#00b8ff] mb-2">
              Jetzt noch einmal — mit dem, was Ihnen aufgefallen ist.
            </p>
          )}

          {istEngpass && schritte.length > 0 && (
            <div className="mb-4 space-y-1.5">
              {schritte.map((s, i) => {
                const stunden = Math.round(((s.minuten * s.jeMonat) / 60) * 10) / 10;
                return (
                  <label
                    key={i}
                    className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 cursor-pointer transition-colors ${
                      wahl === i
                        ? "border-[#00b8ff] bg-[rgba(0,184,255,.06)]"
                        : "border-[#1a2840] hover:border-[#2a3a52]"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`schritt-${aufgabeId}`}
                      checked={wahl === i}
                      onChange={() => setWahl(i)}
                      className="accent-[#00b8ff]"
                    />
                    <span className="text-[12.5px] text-[#c9d4e4] flex-1 min-w-0">{s.name}</span>
                    <span className="text-[11px] text-[#5b6b7f] shrink-0">
                      {s.minuten} min × {s.jeMonat} = {stunden} h
                      {!s.vonHand && " · läuft automatisch"}
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          {eigenerKontext && eigenerKontext.length > 0 && (
            <div className="mb-3 rounded-lg border border-[#12203a] bg-[#080c14] px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wide text-[#5b6b7f] mb-1.5">
                Aus Ihrem Blueprint — falls es hilft
              </p>
              <ul className="space-y-0.5">
                {eigenerKontext.map((k, i) => (
                  <li key={i} className="text-[11.5px] text-[#8b9bb0]">
                    {k}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            placeholder={
              istEngpass
                ? "Warum dieser Schritt zuerst? Rechnen Sie mit den Zahlen."
                : zweiteRunde
                  ? "Ihr überarbeiteter Auftrag…"
                  : art === "eigener_betrieb"
                    ? "Ihr Fall und Ihr Auftrag — mit Zahlen, Programmen und Beteiligten…"
                    : "Schreiben Sie den Auftrag…"
            }
            disabled={laeuft}
            className="w-full bg-[#080c14] border border-[#1a2840] rounded-lg px-4 py-3 text-sm
              text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none
              disabled:opacity-60 resize-y"
          />
          {fehler && <p className="text-[#ff6b6b] text-xs mt-2">{fehler}</p>}
          <button
            type="submit"
            disabled={laeuft}
            className="mt-3 bg-[#00b8ff] text-black font-semibold text-sm rounded-lg px-5 py-2.5
              hover:bg-[#33c7ff] transition-colors disabled:opacity-60 flex items-center gap-2"
          >
            {laeuft ? <Loader2 size={15} className="animate-spin" /> : <PenLine size={15} />}
            {laeuft
              ? "Läuft…"
              : zweiteRunde
                ? "Noch einmal"
                : istEngpass
                  ? "Antwort abgeben"
                  : "Ausprobieren"}
          </button>
        </form>
      )}

      {muster?.text && !inPruefung && (
        <details className="mt-5 rounded-lg border border-[#1a2840] bg-[#080c14]">
          <summary className="flex cursor-pointer items-center gap-2 px-4 py-3 text-xs text-[#c9d4e4] hover:text-[#f0f0f0]">
            <Lightbulb size={14} className="text-[#00b8ff]" /> Musterlösung ansehen
          </summary>
          <p className="whitespace-pre-wrap border-t border-[#12203a] px-4 py-3.5 text-[13px] leading-relaxed text-[#c9d4e4]">
            {muster.text}
          </p>
        </details>
      )}
      </>}
    </div>
  );
}
