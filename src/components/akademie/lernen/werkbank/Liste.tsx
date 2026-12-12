"use client";

import { AUSGAENGE, AUSGANGSNAME, KNOTENNAME, alsDauer, inReihenfolge, kanteErlaubt, type Knoten, type Szenario, type Workflow } from "@/lib/akademie/lernen/workflow";

import type { Laufbild } from "./Flaeche";
import { Knotenformular } from "./Knotenformular";
import { FARBE, SYMBOL, kurzfassung } from "./optik";

/**
 * Derselbe Ablauf als Liste.
 *
 * Für kleine Bildschirme, für die Tastatur, für Vorleseprogramme: Jeder
 * Schritt ist ein Abschnitt, jede Verbindung eine Auswahl „führt zu". Wer
 * hier arbeitet, kann alles, was die Fläche kann.
 */
export function Liste({
  workflow,
  szenario,
  nurLesen,
  erweitert,
  zeiten = false,
  laufbild,
  onAendere,
  onEntferne,
  onVerbinde,
  onLoese,
  onMeldung,
}: {
  workflow: Workflow;
  szenario: Szenario;
  nurLesen: boolean;
  erweitert: boolean;
  zeiten?: boolean;
  laufbild: Laufbild | null;
  onAendere: (id: string, teil: Partial<Knoten>) => void;
  onEntferne: (id: string) => void;
  onVerbinde: (von: string, ausgang: string, nach: string) => void;
  onLoese: (von: string, ausgang: string) => void;
  onMeldung: (text: string | null) => void;
}) {
  const reihe = inReihenfolge(workflow);
  return (
    <ol className="space-y-3">
      {reihe.map((k, i) => {
        const Symbol = SYMBOL[k.art];
        const zustand = laufbild?.besucht[k.id];
        const aktiv = laufbild?.aktiv === k.id;
        return (
          <li
            key={k.id}
            className="rounded-xl border bg-[#0c1520] p-4"
            style={{ borderColor: zustand === "fehler" ? "#ff6b6b" : aktiv ? "#00b8ff" : zustand ? "#2c6f8f" : "#1a2840" }}
          >
            <div className="mb-3 flex items-start gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#1a2840] font-mono text-[11px] text-[#8a9bb0]">{i + 1}</span>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.2em]" style={{ color: FARBE[k.art] }}>
                  <Symbol size={11} aria-hidden /> {KNOTENNAME[k.art]}
                </p>
                <h4 className="text-[14px] font-semibold text-[#f0f0f0]">{k.titel}</h4>
                <p className="text-[11.5px] text-[#8a9bb0]">{kurzfassung(k, szenario)}</p>
                {zeiten && k.art !== "trigger" && (
                  <p className="mt-1 font-mono text-[10.5px] text-[#8a9bb0]">
                    <span className={k.minutenWarten ? "text-[#f5c46b]" : ""}>wartet {alsDauer(k.minutenWarten ?? 0)}</span> ·{" "}
                    <span className={k.minutenAktiv ? "text-[#9be8c6]" : ""}>Arbeit {alsDauer(k.minutenAktiv ?? 0)}</span>
                  </p>
                )}
              </div>
            </div>

            <details className="mb-3 rounded-lg border border-[#12203a] px-3 py-2">
              <summary className="cursor-pointer text-[12px] text-[#c9d4e4]">Einstellen</summary>
              <div className="pt-3">
                <Knotenformular
                  knoten={k}
                  szenario={szenario}
                  erweitert={erweitert}
                  zeiten={zeiten}
                  nurLesen={nurLesen}
                  onAendere={(teil) => onAendere(k.id, teil)}
                  onEntferne={k.art === "trigger" || nurLesen ? null : () => onEntferne(k.id)}
                />
              </div>
            </details>

            {AUSGAENGE[k.art].length === 0 ? (
              <p className="text-[11.5px] text-[#7b8da5]">Hier endet der Lauf.</p>
            ) : (
              <div className="space-y-2">
                {AUSGAENGE[k.art].map((port) => {
                  const kante = workflow.kanten.find((x) => x.von === k.id && x.ausgang === port);
                  const feldId = `l-${k.id}-${port}`;
                  return (
                    <div key={port} className="flex flex-wrap items-center gap-2">
                      <label htmlFor={feldId} className="w-[92px] shrink-0 font-mono text-[10.5px] text-[#8a9bb0]">
                        {AUSGANGSNAME[port] ?? port} →
                      </label>
                      <select
                        id={feldId}
                        disabled={nurLesen}
                        value={kante?.nach ?? ""}
                        onChange={(e) => {
                          const nach = e.target.value;
                          if (!nach) {
                            onLoese(k.id, port);
                            return;
                          }
                          const pruefung = kanteErlaubt(workflow, k.id, port, nach);
                          if (pruefung.ok) {
                            onVerbinde(k.id, port, nach);
                            onMeldung(null);
                          } else onMeldung(pruefung.grund);
                        }}
                        className="min-w-0 flex-1 rounded-lg border border-[#1a2840] bg-[#080c14] px-2.5 py-1.5 text-[13px] text-[#f0f0f0] focus:border-[#00b8ff] focus:outline-none"
                      >
                        <option value="">— endet hier —</option>
                        {reihe
                          .filter((z) => z.id !== k.id && z.art !== "trigger")
                          .map((z) => (
                            <option key={z.id} value={z.id}>
                              {reihe.indexOf(z) + 1} · {z.titel}
                            </option>
                          ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
