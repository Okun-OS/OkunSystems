"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, ChevronRight, CornerDownRight, Download, Flag, GitBranch, Info, MessagesSquare, RotateCcw, Scale, Undo2 } from "lucide-react";

import { alsProtokoll, leseWahlen, spiele, type Fall, type Moeglichkeit, type Zugart } from "@/lib/akademie/lernen/szenario";
import type { SzenarioInhalt } from "@/lib/akademie/lernen/schema";

import { Aufloesung, Auftragskarten, Schrittband, knopf, ladeHerunter, type Schritt } from "../teile/Schritte";

type Stand = { v: 1; schritt: string; verlauf: string; wahlen: string[]; offen: string[] };

const SYMBOLE = [MessagesSquare, GitBranch, Scale, CheckCircle2];
const TON = { gut: "border-[#3ddc97]/50 text-[#7be8b8]", neutral: "border-[#33496b] text-[#c9d4e4]", heikel: "border-[#f5a524]/60 text-[#f5c46b]" } as const;

function leseStand(roh: unknown, inhalt: SzenarioInhalt): Stand {
  const o = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : {};
  const schritte = inhalt.schritte.map((s) => s.id);
  const verlauf = inhalt.verlaeufe.some((v) => v.id === o.verlauf) ? (o.verlauf as string) : inhalt.verlaeufe[0].id;
  // Nur, was sich wirklich spielen lässt, bleibt stehen — eine Wahl, die es nicht mehr gibt, beendet den Weg davor.
  const wahlen = spiele(inhalt as Fall, verlauf, leseWahlen(o.wahlen)).weg.map((s) => s.wahl.id);
  return {
    v: 1,
    schritt: schritte.includes(o.schritt as string) ? (o.schritt as string) : schritte[0],
    verlauf,
    wahlen,
    offen: Array.isArray(o.offen) ? o.offen.filter((x): x is string => typeof x === "string" && schritte.includes(x)) : [],
  };
}

/** Die Marke an einer Möglichkeit: welche Art von Zug es war. Sie steht erst da, wenn entschieden ist. */
function Marke({ art, zugarten }: { art: string | undefined; zugarten: Zugart[] }) {
  const z = zugarten.find((x) => x.key === art);
  if (!z) return null;
  return <span className={`shrink-0 rounded-full border px-2 py-px text-[10.5px] ${TON[z.ton]}`}>{z.label}</span>;
}

/** Was eine Wahl an den Größen ändert — als kurze Zeile unter der Folge. */
function Wirkung({ wahl, fall }: { wahl: Moeglichkeit; fall: Fall }) {
  const teile = fall.groessen.flatMap((g) => {
    const d = wahl.wirkung?.[g.key] ?? 0;
    return d === 0 ? [] : [`${g.label} ${d > 0 ? "+" : "−"}${Math.abs(d)}`];
  });
  if (teile.length === 0) return null;
  return <p className="mt-2 font-mono text-[11px] text-[#8ad8ff]">{teile.join(" · ")}</p>;
}

/**
 * Das Szenario einer Lektion.
 *
 * Links der Weg: Station für Station, mit der eigenen Entscheidung, ihrer
 * Folge und der Begründung — und, sobald entschieden ist, den anderen
 * Möglichkeiten. Rechts, was sich dadurch geändert hat: die Größen, der
 * Vermerk, die Züge. Jeder Schritt lässt sich zurücknehmen; der Weg lässt
 * sich als Textdatei mitnehmen.
 */
export function Szenario({ inhalt, gespeichert, onStand, titel }: { inhalt: SzenarioInhalt; gespeichert: unknown; onStand: (daten: unknown) => void; titel: string }) {
  const [stand, setStand] = useState<Stand>(() => leseStand(gespeichert, inhalt));
  const erster = useRef(true);
  useEffect(() => {
    if (erster.current) {
      erster.current = false;
      return;
    }
    onStand(stand);
  }, [stand, onStand]);

  const fall = inhalt as Fall;
  const band: Schritt[] = inhalt.schritte.map((s, i) => ({ key: s.id, name: s.titel, kurz: s.kurz, Symbol: SYMBOLE[i % SYMBOLE.length] }));
  const index = Math.max(0, inhalt.schritte.findIndex((s) => s.id === stand.schritt));
  const schritt = inhalt.schritte[index];
  const offen = stand.offen.includes(schritt.id);
  const spiel = spiele(fall, stand.verlauf, stand.wahlen);
  const gefuellt = fall.vermerk.filter((f) => spiel.vermerk[f.key].length > 0).length;

  // Wer entscheidet, verliert den Knopf, auf dem der Fokus lag — er verschwindet mit der Entscheidung. Der Fokus geht
  // deshalb dorthin, wo es weitergeht: nach einer Wahl auf die eben entschiedene Station (dort stehen Folge und
  // Begründung), nach „Zurück“ und „Neu beginnen“ auf die wieder offene. Nur nach eigener Bedienung, nie beim Laden.
  const wegliste = useRef<HTMLOListElement>(null);
  const fokus = useRef<"entschieden" | "offen" | null>(null);
  useEffect(() => {
    const ziel = fokus.current;
    fokus.current = null;
    if (!ziel || !wegliste.current) return;
    const entschieden = wegliste.current.querySelectorAll<HTMLElement>(":scope > li[data-wahl]");
    const offene = wegliste.current.querySelector<HTMLElement>(":scope > li[data-offen]");
    (ziel === "entschieden" ? (entschieden[entschieden.length - 1] ?? offene) : (offene ?? entschieden[entschieden.length - 1]))?.focus();
  }, [stand.wahlen, stand.verlauf]);

  const waehle = (id: string) => {
    fokus.current = "entschieden";
    setStand((s) => ({ ...s, wahlen: [...s.wahlen, id] }));
  };
  const zurueck = () => {
    fokus.current = "offen";
    setStand((s) => ({ ...s, wahlen: s.wahlen.slice(0, -1) }));
  };
  const neu = () => {
    fokus.current = "offen";
    setStand((s) => ({ ...s, wahlen: [] }));
  };
  const lade = (verlauf: string) => setStand((s) => ({ ...s, verlauf, wahlen: [] }));

  return (
    <div aria-label={`Szenario: ${titel}`}>
      <p className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#f5a524]/35 bg-[#f5a524]/[0.05] px-4 py-3 text-[12.5px] leading-relaxed text-[#f5c46b]">
        <Info size={15} className="mt-0.5 shrink-0" />
        <span>{inhalt.hinweis}</span>
      </p>

      {band.length > 1 && <Schrittband schritte={band} aktiv={schritt.id} onWahl={(key) => setStand((s) => ({ ...s, schritt: key }))} label="Schritte im Szenario" />}

      <div key={schritt.id} className="ak-auf" role={band.length > 1 ? "tabpanel" : undefined}>
        <Auftragskarten zeile={`Schritt ${index + 1} von ${band.length}`} titel={schritt.titel} einfuehrung={schritt.einfuehrung} auftrag={schritt.auftrag} tipp={schritt.tipp} />

        <section className="mb-4 rounded-xl border border-[#1a2840] bg-[#0c1520] px-5 py-4" aria-label="Ausgangslage">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-[13px] font-semibold text-[#f0f0f0]">Verlauf</span>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Verlauf wählen">
              {inhalt.verlaeufe.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={v.id === spiel.verlauf.id}
                  onClick={() => lade(v.id)}
                  className={`rounded-full border px-3 py-1 text-[12.5px] transition-colors motion-reduce:transition-none ${v.id === spiel.verlauf.id ? "border-[#00b8ff] bg-[#00b8ff]/10 text-[#f0f0f0]" : "border-[#1a2840] text-[#c9d4e4] hover:border-[#33496b]"}`}
                >
                  {v.titel}
                </button>
              ))}
            </div>
            <span className="flex-1" />
            <button type="button" className={knopf} onClick={neu} disabled={stand.wahlen.length === 0}>
              <RotateCcw size={12} /> Neu beginnen
            </button>
          </div>
          <p className="mt-2.5 text-[12.5px] leading-snug text-[#a8b6c8]">{spiel.verlauf.beschreibung}</p>
        </section>

        <div className="grid items-start gap-4 lg:grid-cols-[1.25fr_1fr]">
          {/* ——— Der Weg ——— */}
          <section className="min-w-0 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Weg" aria-live="polite">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h4 className="text-[13px] font-semibold text-[#f0f0f0]">Dein Weg</h4>
              <span className="font-mono text-[11px] text-[#8a9bb0]" data-entscheidungen={spiel.weg.length}>
                {spiel.weg.length === 0 ? "noch keine Entscheidung" : spiel.weg.length === 1 ? "eine Entscheidung" : `${spiel.weg.length} Entscheidungen`}
              </span>
              <span className="flex-1" />
              <button type="button" className={knopf} onClick={zurueck} disabled={spiel.weg.length === 0}>
                <Undo2 size={12} /> Einen Schritt zurück
              </button>
            </div>

            <ol ref={wegliste} className="space-y-3">
              {spiel.weg.map((s, i) => {
                const andere = s.station.moeglichkeiten.filter((m) => m.id !== s.wahl.id);
                return (
                  <li key={`${s.station.id}-${i}`} tabIndex={-1} data-station={s.station.id} data-wahl={s.wahl.id} className="rounded-lg border border-[#12203a] bg-[#080c14] p-4 focus:outline-none focus-visible:border-[#00b8ff]/70">
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#7b8da5]">
                      Station {i + 1} · {s.station.titel}
                    </p>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-[#c9d4e4]">
                      {s.station.quelle && <span className="font-semibold text-[#f0f0f0]">{s.station.quelle}: </span>}
                      {s.station.lage}
                    </p>
                    <div className="mt-3 rounded-lg border border-[#00b8ff]/30 bg-[#00b8ff]/[0.05] px-3.5 py-2.5">
                      <p className="flex flex-wrap items-center gap-2 text-[11px] text-[#8ad8ff]">
                        <CornerDownRight size={12} /> Deine Entscheidung <Marke art={s.wahl.art} zugarten={fall.zugarten} />
                      </p>
                      <p className="mt-1 text-[13.5px] leading-relaxed text-[#f0f0f0]">{s.wahl.text}</p>
                    </div>
                    <p className="mt-3 text-[13px] leading-relaxed text-[#c9d4e4]">
                      <span className="font-semibold text-[#f0f0f0]">Was daraufhin geschieht: </span>
                      {s.wahl.folge}
                    </p>
                    <p className="mt-2 text-[13px] leading-relaxed text-[#c9d4e4]">
                      <span className="font-semibold text-[#f0f0f0]">Warum: </span>
                      {s.wahl.begruendung}
                    </p>
                    <Wirkung wahl={s.wahl} fall={fall} />
                    <details className="mt-3 text-[12.5px]">
                      <summary className="cursor-pointer text-[#8ad8ff] hover:text-[#bfeaff]">{andere.length === 1 ? "Die andere Möglichkeit" : `Die ${andere.length} anderen Möglichkeiten`}</summary>
                      <ul className="mt-2 space-y-2.5">
                        {andere.map((m) => (
                          <li key={m.id} className="border-l-2 border-[#1a2840] pl-3">
                            <p className="flex flex-wrap items-center gap-2 leading-relaxed text-[#c9d4e4]">
                              {m.text} <Marke art={m.art} zugarten={fall.zugarten} />
                            </p>
                            <p className="mt-0.5 leading-relaxed text-[#a8b6c8]">{m.begruendung}</p>
                          </li>
                        ))}
                      </ul>
                    </details>
                  </li>
                );
              })}

              {spiel.jetzt && (
                <li tabIndex={-1} data-station={spiel.jetzt.id} data-offen className="rounded-lg border border-[#00b8ff]/50 bg-[#00b8ff]/[0.04] p-4 focus:outline-none focus-visible:border-[#00b8ff]">
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#8ad8ff]">
                    Station {spiel.weg.length + 1} · {spiel.jetzt.titel}
                  </p>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#f0f0f0]">
                    {spiel.jetzt.quelle && <span className="font-semibold">{spiel.jetzt.quelle}: </span>}
                    {spiel.jetzt.lage}
                  </p>
                  <p className="mt-3 text-[13px] font-semibold text-[#f0f0f0]" id={`frage-${spiel.jetzt.id}`}>
                    {spiel.jetzt.frage}
                  </p>
                  <div className="mt-2.5 space-y-2" role="group" aria-labelledby={`frage-${spiel.jetzt.id}`}>
                    {spiel.jetzt.moeglichkeiten.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        data-moeglichkeit={m.id}
                        onClick={() => waehle(m.id)}
                        className="block w-full rounded-lg border border-[#1a2840] bg-[#080c14] px-3.5 py-2.5 text-left text-[13.5px] leading-relaxed text-[#f0f0f0] transition-colors hover:border-[#00b8ff]/60 hover:bg-[#00b8ff]/[0.06] focus-visible:border-[#00b8ff] focus-visible:outline-none motion-reduce:transition-none"
                      >
                        {m.text}
                      </button>
                    ))}
                  </div>
                </li>
              )}
            </ol>

            {spiel.ende && (
              <div className="mt-3 rounded-lg border border-[#3ddc97]/40 bg-[#3ddc97]/[0.05] p-4" data-ausgang={spiel.ausgang?.id ?? ""}>
                <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#7be8b8]">
                  <Flag size={12} /> So endet dieser Weg
                </p>
                {spiel.ausgang && (
                  <>
                    <p className="mt-2 text-[15px] font-semibold text-[#f0f0f0]">{spiel.ausgang.titel}</p>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-[#c9d4e4]">{spiel.ausgang.text}</p>
                  </>
                )}
                <p className="mt-3 text-[12.5px] leading-snug text-[#a8b6c8]">Nimm den letzten Schritt zurück oder beginne neu, um einen anderen Weg zu gehen.</p>
              </div>
            )}
          </section>

          {/* ——— Was sich geändert hat ——— */}
          <div className="min-w-0 space-y-4">
            {fall.groessen.length > 0 && (
              <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Größen" aria-live="polite">
                <h4 className="mb-3 text-[13px] font-semibold text-[#f0f0f0]">Stand des Falls</h4>
                <dl className="space-y-3.5">
                  {fall.groessen.map((g) => {
                    const w = spiel.werte[g.key];
                    const anteil = ((w - g.min) / (g.max - g.min)) * 100;
                    return (
                      <div key={g.key} data-groesse={g.key} data-wert={w}>
                        <dt className="flex items-baseline justify-between gap-2 text-[12.5px] text-[#c9d4e4]">
                          <span>{g.label}</span>
                          <span className="font-mono text-[12px] text-[#f0f0f0]">
                            {w} von {g.max}
                          </span>
                        </dt>
                        <dd>
                          <div role="meter" aria-label={g.label} aria-valuemin={g.min} aria-valuemax={g.max} aria-valuenow={w} aria-valuetext={`${w} von ${g.max}`} className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#12203a]">
                            <div className={`h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none ${g.gut === "hoch" ? "bg-[#3ddc97]" : "bg-[#f5a524]"}`} style={{ width: `${anteil}%` }} />
                          </div>
                          {g.erklaerung && <span className="mt-1 block text-[11px] leading-snug text-[#8a9bb0]">{g.erklaerung}</span>}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </section>
            )}

            {fall.vermerk.length > 0 && (
              <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Vermerk" aria-live="polite">
                <div className="mb-3 flex items-baseline justify-between gap-2">
                  <h4 className="text-[13px] font-semibold text-[#f0f0f0]">{inhalt.vermerktitel ?? "Vermerk"}</h4>
                  <span className="font-mono text-[11px] text-[#8a9bb0]" data-vermerk-gefuellt={gefuellt}>
                    {gefuellt} von {fall.vermerk.length}
                  </span>
                </div>
                <dl className="space-y-2.5">
                  {fall.vermerk.map((f) => {
                    const eintraege = spiel.vermerk[f.key];
                    return (
                      <div key={f.key} data-vermerk={f.key}>
                        <dt className="text-[11.5px] text-[#8a9bb0]">{f.label}</dt>
                        <dd className={`text-[13px] leading-relaxed ${eintraege.length ? "text-[#f0f0f0]" : "text-[#f5c46b]"}`}>
                          {eintraege.length === 0 ? "noch offen" : eintraege.length === 1 ? eintraege[0] : <ul className="list-disc space-y-0.5 pl-4">{eintraege.map((e, i) => <li key={i}>{e}</li>)}</ul>}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </section>
            )}

            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Protokoll">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-[13px] font-semibold text-[#f0f0f0]">Deine Züge</h4>
                <span className="flex-1" />
                <button
                  type="button"
                  className={knopf}
                  title="Der Weg mit jeder Entscheidung, ihrer Folge und Begründung als Textdatei"
                  onClick={() => ladeHerunter(inhalt.export.datei, alsProtokoll({ titel, fall, stand: spiel, hinweise: inhalt.grenzen, datum: new Date().toISOString().slice(0, 10) }), "text/markdown;charset=utf-8")}
                >
                  <Download size={12} /> {inhalt.export.knopf}
                </button>
              </div>
              {fall.zugarten.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {fall.zugarten.map((z) => (
                    <li key={z.key} data-zugart={z.key} data-zahl={spiel.zuege[z.key]} className={`rounded-full border px-2.5 py-0.5 text-[12px] ${spiel.zuege[z.key] > 0 ? TON[z.ton] : "border-[#12203a] text-[#7b8da5]"}`}>
                      {z.label} <span className="font-mono">{spiel.zuege[z.key]}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-[11.5px] leading-snug text-[#8a9bb0]">Jede Lage, jede Folge und jede Begründung ist vorbereitet. Niemand spielt die Gegenseite, und nichts wird bewertet.</p>
            </section>

            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Grenzen">
              <h4 className="mb-2.5 text-[13px] font-semibold text-[#f0f0f0]">Was dieses Szenario nicht kann</h4>
              <ul className="space-y-1.5 text-[12.5px] leading-relaxed text-[#c9d4e4]">
                {inhalt.grenzen.map((g, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-[#33496b]" aria-hidden />
                    {g}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>

        <Aufloesung text={schritt.aufloesung} offen={offen} onOffen={(an) => setStand((s) => ({ ...s, offen: an ? [...new Set([...s.offen, schritt.id])] : s.offen.filter((v) => v !== schritt.id) }))} />

        {index < band.length - 1 && (
          <div className="mt-4 flex justify-end">
            <button type="button" onClick={() => setStand((s) => ({ ...s, schritt: band[index + 1].key }))} className="inline-flex items-center gap-1.5 rounded-lg border border-[#00b8ff]/40 px-4 py-2 text-[13px] text-[#00b8ff] hover:bg-[#00b8ff]/[0.07]">
              Weiter: {band[index + 1].name} <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
