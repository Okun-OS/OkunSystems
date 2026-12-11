"use client";

import { useRef, useState } from "react";
import { CheckCircle2, FileDown, Loader2 } from "lucide-react";

import { SKALA, fortschritt, type Abschnitt, type Antwort, type Antworten } from "@/lib/akademie/arbeitsbuch";

const feld =
  "w-full rounded-lg border border-[#1a2840] bg-[#080c14] px-3 py-2.5 text-sm text-[#f0f0f0] placeholder-[#7b8da5] focus:border-[#00b8ff] focus:outline-none";

/** Wie lange nach dem letzten Tastendruck gewartet wird, bevor gespeichert wird. */
const PAUSE_MS = 1200;

type Stand = { art: "bereit" } | { art: "ungesichert" } | { art: "laeuft" } | { art: "gesichert"; um: string } | { art: "fehler"; text: string };

/**
 * Ein Arbeitsbuch ausfüllen.
 *
 * Gespeichert wird von selbst, kurz nachdem jemand aufhört zu schreiben —
 * und die Zeile unter dem Titel sagt jederzeit, ob das Geschriebene sicher
 * ist. Niemand soll einen Knopf suchen müssen, um seine Arbeit zu behalten.
 */
export function Arbeitsbuch({
  eintragId,
  abschnitte,
  anfang,
  fertigAmAnfang,
  speichern,
}: {
  eintragId: string;
  abschnitte: Abschnitt[];
  anfang: Antworten;
  fertigAmAnfang: boolean;
  speichern: (
    eintragId: string,
    antworten: Antworten,
    fertig?: boolean
  ) => Promise<{ gespeichertAm: string; fertig: boolean } | { fehler: string }>;
}) {
  const [antworten, setAntworten] = useState<Antworten>(anfang);
  const [fertig, setFertig] = useState(fertigAmAnfang);
  const [stand, setStand] = useState<Stand>({ art: "bereit" });
  const zeit = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Der neueste Stand, auch wenn gerade ein älterer unterwegs ist.
  const neueste = useRef<Antworten>(anfang);
  const unterwegs = useRef(false);
  const nochmal = useRef(false);

  async function sichere(fertigNeu?: boolean) {
    if (unterwegs.current) {
      // Erst wenn der laufende Aufruf zurück ist, geht der nächste — sonst
      // könnte ein älterer Stand einen neueren überschreiben.
      nochmal.current = true;
      return;
    }
    unterwegs.current = true;
    setStand({ art: "laeuft" });
    try {
      const ergebnis = await speichern(eintragId, neueste.current, fertigNeu);
      if ("fehler" in ergebnis) setStand({ art: "fehler", text: ergebnis.fehler });
      else {
        setFertig(ergebnis.fertig);
        setStand({
          art: "gesichert",
          um: new Date(ergebnis.gespeichertAm).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }),
        });
      }
    } catch {
      setStand({ art: "fehler", text: "Keine Verbindung. Ihre Eingaben stehen noch im Feld — es wird erneut versucht, sobald Sie weiterschreiben." });
    } finally {
      unterwegs.current = false;
      if (nochmal.current) {
        nochmal.current = false;
        void sichere();
      }
    }
  }

  function setze(kennung: string, wert: Antwort) {
    const neu = { ...neueste.current, [kennung]: wert };
    neueste.current = neu;
    setAntworten(neu);
    setStand({ art: "ungesichert" });
    if (zeit.current) clearTimeout(zeit.current);
    zeit.current = setTimeout(() => void sichere(), PAUSE_MS);
  }

  /** Beim Verlassen eines Feldes sofort — wer wegklickt, will nicht warten. */
  function sofort() {
    if (stand.art !== "ungesichert") return;
    if (zeit.current) clearTimeout(zeit.current);
    void sichere();
  }

  const f = fortschritt(abschnitte, antworten);
  const anteil = f.von === 0 ? 0 : Math.round((f.beantwortet / f.von) * 100);

  return (
    <div>
      <div className="sticky top-14 z-10 -mx-1 mb-6 rounded-xl border border-[#1a2840] bg-[#0c1520]/95 px-4 py-3 backdrop-blur lg:top-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-[160px] flex-1">
            <div
              className="h-1.5 overflow-hidden rounded-full bg-[#12203a]"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={f.von}
              aria-valuenow={f.beantwortet}
              aria-label="Ausgefüllte Fragen"
            >
              <div className="ak-fuellen h-full rounded-full bg-[#00b8ff]" style={{ width: `${anteil}%` }} />
            </div>
            <p className="mt-1.5 text-[11px] text-[#7b8da5]" aria-live="polite">
              {f.beantwortet} von {f.von} ausgefüllt ·{" "}
              {stand.art === "laeuft" ? (
                <span className="inline-flex items-center gap-1 text-[#8a9bb0]">
                  <Loader2 size={11} className="animate-spin motion-reduce:animate-none" /> wird gespeichert
                </span>
              ) : stand.art === "gesichert" ? (
                <span className="text-[#3ddc97]">gespeichert um {stand.um}</span>
              ) : stand.art === "ungesichert" ? (
                <span className="text-[#f5a524]">noch nicht gespeichert</span>
              ) : stand.art === "fehler" ? (
                <span className="text-[#ff6b6b]">{stand.text}</span>
              ) : (
                "Ihre Eingaben werden von selbst gespeichert"
              )}
            </p>
          </div>
          <a
            href={`/api/akademie/arbeitsbuch/${eintragId}`}
            target="_blank"
            rel="noopener"
            onClick={sofort}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3.5 py-2 text-xs text-[#c9d4e4] transition-colors hover:border-[#00b8ff]/60 hover:text-[#f0f0f0]"
          >
            <FileDown size={14} /> Als PDF
          </a>
          <button
            type="button"
            onClick={() => {
              if (zeit.current) clearTimeout(zeit.current);
              void sichere(!fertig);
            }}
            aria-pressed={fertig}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs transition-colors ${
              fertig
                ? "border-[#3ddc97]/50 bg-[#3ddc97]/[0.06] text-[#3ddc97]"
                : "border-[#1a2840] text-[#c9d4e4] hover:border-[#00b8ff]/60 hover:text-[#f0f0f0]"
            }`}
          >
            <CheckCircle2 size={14} /> {fertig ? "Fertig" : "Als fertig markieren"}
          </button>
        </div>
      </div>

      <div className="space-y-8">
        {abschnitte.map((a, i) => (
          <section key={i}>
            {a.titel && <h2 className="mb-1.5 text-[17px] font-semibold text-[#f0f0f0]">{a.titel}</h2>}
            {a.einleitung && <p className="mb-4 whitespace-pre-wrap text-[13px] leading-relaxed text-[#8a9bb0]">{a.einleitung}</p>}
            <div className="space-y-4">
              {a.fragen.map((fr) => {
                const wert = antworten[fr.kennung];
                const text = typeof wert === "string" ? wert : "";
                const liste = Array.isArray(wert) ? wert : [];
                const beschriftung = `frage-${fr.kennung}`;
                return (
                  <div key={fr.kennung} className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-4 sm:p-5">
                    <p id={beschriftung} className="mb-1 text-sm font-medium text-[#f0f0f0]">
                      {fr.frage}
                    </p>
                    {fr.hilfe && <p className="mb-3 text-[12px] leading-relaxed text-[#7b8da5]">{fr.hilfe}</p>}
                    {!fr.hilfe && <div className="mb-2" />}

                    {fr.art === "text" && (
                      <textarea
                        aria-labelledby={beschriftung}
                        rows={4}
                        value={text}
                        onChange={(e) => setze(fr.kennung, e.target.value)}
                        onBlur={sofort}
                        maxLength={6000}
                        className={feld}
                      />
                    )}
                    {fr.art === "zeile" && (
                      <input
                        aria-labelledby={beschriftung}
                        type="text"
                        value={text}
                        onChange={(e) => setze(fr.kennung, e.target.value)}
                        onBlur={sofort}
                        maxLength={400}
                        className={feld}
                      />
                    )}
                    {fr.art === "auswahl" && (
                      <div role="radiogroup" aria-labelledby={beschriftung} className="space-y-1.5">
                        {fr.optionen.map((o) => (
                          <label key={o} className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#c9d4e4]">
                            <input
                              type="radio"
                              name={beschriftung}
                              checked={text === o}
                              onChange={() => setze(fr.kennung, o)}
                              className="accent-[#00b8ff]"
                            />
                            {o}
                          </label>
                        ))}
                      </div>
                    )}
                    {fr.art === "haken" && (
                      <div role="group" aria-labelledby={beschriftung} className="space-y-1.5">
                        {fr.optionen.map((o) => (
                          <label key={o} className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#c9d4e4]">
                            <input
                              type="checkbox"
                              checked={liste.includes(o)}
                              onChange={(e) => setze(fr.kennung, e.target.checked ? [...liste, o] : liste.filter((x) => x !== o))}
                              className="accent-[#00b8ff]"
                            />
                            {o}
                          </label>
                        ))}
                      </div>
                    )}
                    {fr.art === "skala" && (
                      <div role="radiogroup" aria-labelledby={beschriftung}>
                        <div className="flex gap-2">
                          {SKALA.map((n) => (
                            <label
                              key={n}
                              className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border font-mono text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#00b8ff] ${
                                text === n
                                  ? "border-[#00b8ff] bg-[#00b8ff]/10 text-[#00b8ff]"
                                  : "border-[#1a2840] text-[#8a9bb0] hover:border-[#2a3d5c]"
                              }`}
                            >
                              <input
                                type="radio"
                                name={beschriftung}
                                checked={text === n}
                                onChange={() => setze(fr.kennung, n)}
                                className="sr-only"
                                aria-label={`${n} von 5`}
                              />
                              {n}
                            </label>
                          ))}
                        </div>
                        <p className="mt-1.5 flex w-[232px] justify-between text-[10.5px] text-[#7b8da5]">
                          <span>trifft nicht zu</span>
                          <span>trifft voll zu</span>
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
