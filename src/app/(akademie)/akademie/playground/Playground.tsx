"use client";

import { useState, useTransition } from "react";
import { Loader2, Play } from "lucide-react";

import type { Playgroundlauf } from "@/lib/akademie/tutor-dienst";
import { PLAYGROUND_MAX } from "@/lib/akademie/tutor";
import { Kopierknopf } from "@/components/akademie/kopierknopf";

type Antwort = { modell: string; text: string | null; hinweis: string | null };

/**
 * Der Playground.
 *
 * Einen Auftrag schreiben, ausführen lassen, das Ergebnis ansehen — und auf
 * Wunsch daneben, was ein kleineres Modell aus demselben Auftrag macht.
 */
export function Playground({
  anfang,
  restAmAnfang,
  grenze,
  ausfuehren,
  speichern,
}: {
  anfang: string;
  restAmAnfang: number;
  grenze: number;
  ausfuehren: (auftrag: string, vergleich: boolean) => Promise<Playgroundlauf>;
  speichern: (eingabe: { titel: string; text: string }) => Promise<{ id: string } | { fehler: string }>;
}) {
  const [auftrag, setAuftrag] = useState(anfang);
  const [vergleich, setVergleich] = useState(false);
  const [antworten, setAntworten] = useState<Antwort[] | null>(null);
  const [gelaufen, setGelaufen] = useState("");
  const [rest, setRest] = useState(restAmAnfang);
  const [hinweis, setHinweis] = useState<string | null>(null);
  const [laeuft, starte] = useTransition();
  const noetig = vergleich ? 2 : 1;

  function los(e: React.FormEvent) {
    e.preventDefault();
    const text = auftrag.trim();
    if (!text || laeuft) return;
    setHinweis(null);
    starte(async () => {
      const a = await ausfuehren(text, vergleich);
      if (a.art === "ergebnis") {
        setAntworten(a.antworten);
        setGelaufen(text);
        setRest(a.rest);
      } else if (a.art === "grenze") {
        setHinweis(`Für heute sind ${a.grenze} Läufe erreicht. Morgen geht es weiter.`);
      } else if (a.art === "aus") {
        setHinweis("Der Playground ist gerade abgeschaltet.");
      } else {
        setHinweis(a.text);
      }
    });
  }

  function merke() {
    setHinweis(null);
    starte(async () => {
      const ergebnis = await speichern({ titel: gelaufen.split("\n")[0].slice(0, 80) || "Aus dem Playground", text: gelaufen });
      setHinweis("fehler" in ergebnis ? ergebnis.fehler : "In „Meine Prompts“ gespeichert.");
    });
  }

  return (
    <div>
      <form onSubmit={los} className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
        <label className="block">
          <span className="mb-1.5 block text-xs text-[#c9d4e4]">Ihr Auftrag</span>
          <textarea
            value={auftrag}
            onChange={(e) => setAuftrag(e.target.value)}
            rows={8}
            maxLength={PLAYGROUND_MAX}
            placeholder="Schreiben Sie den Auftrag so, wie Sie ihn einer KI geben würden …"
            className="w-full rounded-lg border border-[#1a2840] bg-[#080c14] px-3 py-2.5 font-mono text-[13px] leading-relaxed text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none"
          />
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button
            type="submit"
            disabled={laeuft || !auftrag.trim() || rest < noetig}
            className="inline-flex items-center gap-2 rounded-lg bg-[#00b8ff] px-5 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-[#33c7ff] disabled:opacity-50"
          >
            {laeuft ? <Loader2 size={15} className="animate-spin motion-reduce:animate-none" /> : <Play size={15} />}
            {laeuft ? "Läuft …" : "Ausführen"}
          </button>
          <label className="flex items-center gap-2 text-[12.5px] text-[#c9d4e4]">
            <input type="checkbox" checked={vergleich} onChange={(e) => setVergleich(e.target.checked)} className="accent-[#00b8ff]" />
            Mit einem kleineren Modell vergleichen <span className="text-[#5b6b7f]">(zählt als zwei Läufe)</span>
          </label>
        </div>
        <p className="mt-3 text-[11px] text-[#5b6b7f]" aria-live="polite">
          Noch {rest} von {grenze} Läufen heute
          {rest < noetig && rest > 0 && " — für den Vergleich reicht es heute nicht mehr"}
          {hinweis && <span className="ml-2 text-[#f5a524]">{hinweis}</span>}
        </p>
      </form>

      {antworten && (
        <div className={`mt-5 grid gap-5 ${antworten.length > 1 ? "lg:grid-cols-2" : ""}`} aria-live="polite">
          {antworten.map((a) => (
            <section key={a.modell} className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
              <div className="mb-3 flex items-center gap-3">
                <h2 className="mr-auto font-mono text-[10px] uppercase tracking-[0.2em] text-[#5b6b7f]">{a.modell}</h2>
                {a.text && <Kopierknopf text={a.text} klein />}
              </div>
              {a.text ? (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#c9d4e4]">{a.text}</p>
              ) : (
                <p className="text-sm text-[#f5a524]">{a.hinweis}</p>
              )}
            </section>
          ))}
        </div>
      )}

      {antworten && gelaufen && (
        <button type="button" onClick={merke} disabled={laeuft} className="mt-4 text-xs text-[#00b8ff] hover:underline disabled:opacity-50">
          Diesen Auftrag in „Meine Prompts“ speichern
        </button>
      )}
    </div>
  );
}
