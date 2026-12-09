"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save, Sparkles } from "lucide-react";

import { alsText, offene, setzeEin, type Platzhalter } from "@/lib/akademie/vorlage";

import { Kopierknopf } from "./kopierknopf";

const feld =
  "w-full rounded-lg border border-[#1a2840] bg-[#080c14] px-3 py-2 text-sm text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none";

/**
 * Einen Prompt mit Platzhaltern ausfüllen und mitnehmen.
 *
 * Links die Felder, rechts der Text, wie er kopiert wird — eingesetzte
 * Werte hervorgehoben, offene Stellen markiert. Alles geschieht im Browser;
 * was jemand einträgt, verlässt das Gerät nicht.
 */
export function Promptwerkstatt({
  text,
  platzhalter,
  speichern,
}: {
  text: string;
  platzhalter: Platzhalter[];
  /** Wenn gesetzt: Knopf „In meine Prompts übernehmen". Liefert die Kennung des neuen Prompts. */
  speichern?: () => Promise<{ id: string } | { fehler: string }>;
}) {
  const router = useRouter();
  const [werte, setWerte] = useState<Record<string, string>>({});
  const [meldung, setMeldung] = useState<string | null>(null);
  const [laeuft, starte] = useTransition();

  const beschriftung = useMemo(
    () => Object.fromEntries(platzhalter.map((p) => [p.name, p.label])),
    [platzhalter]
  );
  const teile = useMemo(() => setzeEin(text, werte, beschriftung), [text, werte, beschriftung]);
  const offen = offene(teile);
  const mitBeispielen = platzhalter.some((p) => p.beispiel);

  function uebernimm() {
    if (!speichern) return;
    setMeldung(null);
    starte(async () => {
      const ergebnis = await speichern();
      if ("fehler" in ergebnis) setMeldung(ergebnis.fehler);
      else router.push(`/akademie/prompts/eigene/${ergebnis.id}`);
    });
  }

  return (
    <div className={`grid gap-5 ${platzhalter.length > 0 ? "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" : ""}`}>
      {platzhalter.length > 0 && (
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-[#f0f0f0]">Ausfüllen</h2>
            {mitBeispielen && (
              <button
                type="button"
                onClick={() =>
                  setWerte(Object.fromEntries(platzhalter.filter((p) => p.beispiel).map((p) => [p.name, p.beispiel])))
                }
                className="inline-flex items-center gap-1 text-[11px] text-[#00b8ff] hover:underline"
              >
                <Sparkles size={12} /> Beispiel einsetzen
              </button>
            )}
          </div>
          <div className="space-y-3.5">
            {platzhalter.map((p) => (
              <label key={p.name} className="block">
                <span className="mb-1 block text-xs text-[#c9d4e4]">{p.label}</span>
                {p.lang ? (
                  <textarea
                    rows={3}
                    value={werte[p.name] ?? ""}
                    onChange={(e) => setWerte({ ...werte, [p.name]: e.target.value })}
                    placeholder={p.beispiel}
                    className={feld}
                  />
                ) : (
                  <input
                    type="text"
                    value={werte[p.name] ?? ""}
                    onChange={(e) => setWerte({ ...werte, [p.name]: e.target.value })}
                    placeholder={p.beispiel}
                    className={feld}
                  />
                )}
              </label>
            ))}
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-[#5b6b7f]">
            Was Sie hier eintragen, bleibt in Ihrem Browser und wird nicht gespeichert.
          </p>
        </div>
      )}

      <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-sm font-semibold text-[#f0f0f0]">
            {platzhalter.length > 0 ? "Ihr Prompt" : "Der Prompt"}
          </h2>
          <Kopierknopf text={() => alsText(teile)} betont />
          {speichern && (
            <button
              type="button"
              onClick={uebernimm}
              disabled={laeuft}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3.5 py-2 text-xs text-[#c9d4e4] transition-colors hover:border-[#00b8ff]/60 hover:text-[#f0f0f0] disabled:opacity-50"
            >
              <Save size={14} /> {laeuft ? "Wird übernommen …" : "In meine Prompts"}
            </button>
          )}
        </div>

        <div className="whitespace-pre-wrap break-words rounded-lg border border-[#12203a] bg-[#080c14] p-4 font-mono text-[13px] leading-relaxed text-[#c9d4e4]">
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

        <p className="mt-3 text-[11px] text-[#5b6b7f]" aria-live="polite">
          {offen.length > 0
            ? `Noch offen: ${offen.map((n) => beschriftung[n] ?? n).join(", ")}`
            : platzhalter.length > 0
              ? "Alles ausgefüllt."
              : ""}
          {meldung && <span className="ml-2 text-[#ff6b6b]">{meldung}</span>}
        </p>
      </div>
    </div>
  );
}
