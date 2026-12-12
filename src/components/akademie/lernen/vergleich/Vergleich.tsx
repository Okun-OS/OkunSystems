"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, CircleAlert, Download, Eye, EyeOff, Info, ListChecks, RotateCcw, Scale, SlidersHorizontal, Trophy } from "lucide-react";

import {
  GEWICHT_MAX,
  KRITERIEN,
  KRITERIENNAME,
  URTEILE,
  URTEILSNAME,
  abweichungen,
  alsHerkunft,
  alsKosten,
  alsProtokoll,
  alsPunkte,
  alsSekunden,
  antwortVon,
  entscheide,
  erkenne,
  lageVon,
  leseLage,
  rangfolge,
  reihenfolge,
  zelle,
  type Gewichte,
  type Labor,
  type Lage,
  type Urteil,
} from "@/lib/akademie/lernen/vergleich";
import type { VergleichInhalt } from "@/lib/akademie/lernen/schema";

import { Aufloesung, Auftragskarten, Schrittband, knopf, ladeHerunter, type Schritt } from "../teile/Schritte";

type Stand = { v: 1; schritt: string; lage: Lage; begruendung: string; offen: string[] };

const SYMBOLE = [EyeOff, ListChecks, SlidersHorizontal, Trophy];
const BEGRUENDUNG_MAX = 800;
const URTEILSFARBE: Record<Urteil, string> = {
  besteht: "border-[#3ddc97]/55 bg-[#3ddc97]/[0.07] text-[#7be8b8]",
  nicht: "border-[#f5a524]/55 bg-[#f5a524]/[0.06] text-[#f5c46b]",
  erfunden: "border-[#ff6b6b]/55 bg-[#ff6b6b]/[0.06] text-[#ff9c9c]",
};
const STANDFARBE = {
  entschieden: "border-[#3ddc97]/40 bg-[#3ddc97]/[0.05] text-[#7be8b8]",
  gleichauf: "border-[#f5a524]/40 bg-[#f5a524]/[0.05] text-[#f5c46b]",
  "alle-raus": "border-[#ff6b6b]/40 bg-[#ff6b6b]/[0.04] text-[#ff9c9c]",
  offen: "border-[#1a2840] bg-[#080c14] text-[#c9d4e4]",
} as const;
const STANDNAME = { entschieden: "Entschieden", gleichauf: "Gleichauf", "alle-raus": "Kein Kandidat bleibt", offen: "Noch offen" } as const;

function leseStand(roh: unknown, inhalt: VergleichInhalt): Stand {
  const o = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : {};
  const schritte = inhalt.schritte.map((s) => s.id);
  return {
    v: 1,
    schritt: schritte.includes(o.schritt as string) ? (o.schritt as string) : schritte[0],
    lage: leseLage(inhalt as Labor, o.lage),
    begruendung: typeof o.begruendung === "string" ? o.begruendung.slice(0, BEGRUENDUNG_MAX) : "",
    offen: Array.isArray(o.offen) ? o.offen.filter((x): x is string => typeof x === "string" && schritte.includes(x)) : [],
  };
}

/**
 * Der Modellvergleich: dieselbe Aufgabe, mehrere Kandidaten, je Fall eine
 * vorbereitete Antwort. Verdeckt stehen die Antworten ohne Namen und gemischt
 * da; erst nach dem Aufdecken kommen Aufwand, Gewichte und Rangfolge dazu.
 */
export function Vergleich({ inhalt, gespeichert, onStand, titel }: { inhalt: VergleichInhalt; gespeichert: unknown; onStand: (daten: unknown) => void; titel: string }) {
  const [stand, setStand] = useState<Stand>(() => leseStand(gespeichert, inhalt));
  const erster = useRef(true);
  useEffect(() => {
    if (erster.current) {
      erster.current = false;
      return;
    }
    onStand(stand);
  }, [stand, onStand]);

  const labor = inhalt as Labor;
  const band: Schritt[] = inhalt.schritte.map((s, i) => ({ key: s.id, name: s.titel, kurz: s.kurz, Symbol: SYMBOLE[i % SYMBOLE.length] }));
  const index = Math.max(0, inhalt.schritte.findIndex((s) => s.id === stand.schritt));
  const schritt = inhalt.schritte[index];
  const offen = stand.offen.includes(schritt.id);
  const lage = stand.lage;
  const geladen = erkenne(labor, lage);
  const plaetze = rangfolge(labor, lage);
  const e = entscheide(labor, lage);
  const felder = labor.kandidaten.length * labor.faelle.length;
  const gefaellt = felder - e.offen;
  const anders = abweichungen(labor, lage.urteile);
  const vorbereitet = labor.kandidaten.every((k) => k.herkunft.art === "vorbereitet");

  const setze = (aendere: (alt: Lage) => Lage) => setStand((s) => ({ ...s, lage: aendere(s.lage) }));
  const lade = (id: string) => {
    const v = labor.szenarien.find((x) => x.id === id);
    if (v) setze(() => lageVon(v));
  };
  const urteile = (kandidat: string, fall: string, u: Urteil) =>
    setze((alt) => {
      const neu = { ...alt.urteile };
      // Dasselbe Urteil noch einmal nimmt es zurück.
      if (neu[zelle(kandidat, fall)] === u) delete neu[zelle(kandidat, fall)];
      else neu[zelle(kandidat, fall)] = u;
      return lageVon({ ...alt, urteile: neu });
    });
  const gewichte = (k: keyof Gewichte, w: number) => setze((alt) => ({ ...alt, gewichte: { ...alt.gewichte, [k]: w } }));

  return (
    <div aria-label={`Modellvergleich: ${titel}`}>
      <p className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#f5a524]/35 bg-[#f5a524]/[0.05] px-4 py-3 text-[12.5px] leading-relaxed text-[#f5c46b]">
        <Info size={15} className="mt-0.5 shrink-0" />
        <span>{inhalt.hinweis}</span>
      </p>

      {band.length > 1 && <Schrittband schritte={band} aktiv={schritt.id} onWahl={(key) => setStand((s) => ({ ...s, schritt: key }))} label="Schritte im Modellvergleich" />}

      <div key={schritt.id} className="ak-auf" role={band.length > 1 ? "tabpanel" : undefined}>
        <Auftragskarten zeile={`Schritt ${index + 1} von ${band.length}`} titel={schritt.titel} einfuehrung={schritt.einfuehrung} auftrag={schritt.auftrag} tipp={schritt.tipp} />

        <section className="mb-4 rounded-xl border border-[#1a2840] bg-[#0c1520] px-5 py-4" aria-label="Ausgangslage">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="mr-1 text-[13px] font-semibold text-[#f0f0f0]">Stand laden</h4>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Szenario laden">
              {labor.szenarien.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  title={v.beschreibung}
                  aria-pressed={geladen?.id === v.id}
                  onClick={() => lade(v.id)}
                  className={`rounded-full border px-3 py-1 text-[12px] transition-colors motion-reduce:transition-none ${geladen?.id === v.id ? "border-[#00b8ff] bg-[#00b8ff]/10 text-[#f0f0f0]" : "border-[#1a2840] text-[#c9d4e4] hover:border-[#33496b]"}`}
                >
                  {v.titel}
                </button>
              ))}
            </div>
            <span className="flex-1" />
            <button type="button" className={knopf} onClick={() => lade(labor.szenarien[0].id)}>
              <RotateCcw size={12} /> Zurücksetzen
            </button>
          </div>
          <p className="mt-2.5 text-[12.5px] leading-snug text-[#a8b6c8]" data-geladen={geladen?.id ?? ""}>
            {geladen ? geladen.beschreibung : "Ein eigener Stand — keiner der vorbereiteten."}
          </p>
        </section>

        <section className="mb-4 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Auftrag">
          <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.22em] text-[#7b8da5]">Worum es geht</p>
          <p className="mb-3 max-w-[80ch] text-[13.5px] leading-relaxed text-[#e6eef8]">{inhalt.aufgabe}</p>
          <p className="mb-1.5 text-[12px] text-[#a8b6c8]">Der Auftrag, den alle Kandidaten bekommen haben — im selben Wortlaut:</p>
          <p className="whitespace-pre-wrap rounded-lg border border-[#12203a] bg-[#05080e] p-3 font-mono text-[12px] leading-relaxed text-[#c9e6ff]">{inhalt.auftrag}</p>
          <p className="mt-3 flex items-start gap-2 text-[12px] leading-snug text-[#f5c46b]" data-herkunft={vorbereitet ? "vorbereitet" : "erhoben"}>
            <Info size={13} className="mt-0.5 shrink-0" />
            <span>{vorbereitet ? "Alle Antworten sind redaktionell vorbereitet. Sie stammen nicht von einem Modell; die Kandidaten sind Rollen in diesem Fall, keine Produkte." : `Herkunft der Antworten: ${labor.kandidaten.map((k) => `${k.name} — ${alsHerkunft(k.herkunft)}`).join("; ")}.`}</span>
          </p>
        </section>

        <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
          <button type="button" data-verdeckt={lage.verdeckt ? 1 : 0} onClick={() => setze((alt) => ({ ...alt, verdeckt: !alt.verdeckt }))} aria-pressed={lage.verdeckt} className={`${knopf} ${lage.verdeckt ? "border-[#00b8ff]/60 text-[#f0f0f0]" : ""}`} title="Namen ausblenden und die Reihenfolge je Fall mischen">
            {lage.verdeckt ? <Eye size={12} /> : <EyeOff size={12} />} {lage.verdeckt ? "Aufdecken" : "Verdeckt bewerten"}
          </button>
          <span className="font-mono text-[10.5px] text-[#8a9bb0]" aria-live="polite" data-beurteilt={gefaellt}>
            {gefaellt} von {felder} beurteilt
          </span>
          <span className="flex-1" />
          <button type="button" className={knopf} disabled={gefaellt === 0} onClick={() => setze((alt) => ({ ...alt, urteile: {} }))}>
            <RotateCcw size={12} /> Urteile löschen
          </button>
        </div>

        {/* ——— Je Fall die Antworten ——— */}
        <div className="space-y-3" aria-label="Antworten" role="group">
          {labor.faelle.map((f, nr) => (
            <section key={f.id} data-fall={f.id} className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label={`Fall ${nr + 1}: ${f.titel}`}>
              <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.22em] text-[#7b8da5]">
                Fall {nr + 1} von {labor.faelle.length}
              </p>
              <h4 className="mb-2 text-[14px] font-semibold text-[#f0f0f0]">{f.titel}</h4>
              <div className="mb-3 grid gap-2.5 md:grid-cols-2">
                <div className="rounded-lg border border-[#12203a] bg-[#080c14] p-3">
                  <p className="mb-1 text-[11px] text-[#8a9bb0]">Eingabe — was die Kandidaten zu lesen bekamen</p>
                  <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[#e6eef8]">{f.eingabe}</p>
                </div>
                <div className="rounded-lg border border-[#12203a] bg-[#080c14] p-3">
                  <p className="mb-1 text-[11px] text-[#8a9bb0]">Erwartet</p>
                  <p className="text-[13px] leading-relaxed text-[#e6eef8]">{f.erwartet}</p>
                  {f.warum && <p className="mt-1.5 text-[11.5px] leading-snug text-[#8a9bb0]">{f.warum}</p>}
                </div>
              </div>
              <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${labor.kandidaten.length > 2 ? 220 : 260}px, 1fr))` }}>
                {reihenfolge(labor, f.id, lage.verdeckt).map((k, platz) => {
                  const a = antwortVon(labor, k.id, f.id);
                  if (!a) return null;
                  const u = lage.urteile[zelle(k.id, f.id)];
                  const name = lage.verdeckt ? `Antwort ${platz + 1}` : k.name;
                  return (
                    <fieldset key={k.id} data-antwort={zelle(k.id, f.id)} data-platz={platz} data-urteil={u ?? ""} className={`min-w-0 rounded-lg border p-3.5 ${u ? URTEILSFARBE[u].split(" ").slice(0, 2).join(" ") : "border-[#12203a] bg-[#080c14]"}`}>
                      <legend className="px-1 text-[12.5px] font-semibold text-[#f0f0f0]">
                        {name}
                        {!lage.verdeckt && <span className="ml-2 font-mono text-[10.5px] font-normal text-[#8a9bb0]">{alsSekunden(a.sekunden)}</span>}
                      </legend>
                      <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[#e6eef8]">{a.text}</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {URTEILE.map((x) => (
                          <button
                            key={x}
                            type="button"
                            aria-pressed={u === x}
                            aria-label={`${name}: ${URTEILSNAME[x]}`}
                            onClick={() => urteile(k.id, f.id, x)}
                            className={`rounded-full border px-2.5 py-1 text-[11.5px] transition-colors motion-reduce:transition-none ${u === x ? URTEILSFARBE[x] : "border-[#1a2840] text-[#c9d4e4] hover:border-[#33496b]"}`}
                          >
                            {URTEILSNAME[x]}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {/* ——— Bilanz, Gewichte, Rangfolge ——— */}
        {lage.verdeckt ? (
          <section className="mt-4 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Bilanz" aria-live="polite" data-zu>
            <h4 className="mb-2 text-[13px] font-semibold text-[#f0f0f0]">Bilanz, Aufwand und Rangfolge</h4>
            <p className="text-[12.5px] leading-relaxed text-[#8a9bb0]">Solange du verdeckt bewertest, bleibt das zu — sonst wüsstest du, welche Antwort von wem stammt, und würdest milder über die urteilen, die du für die bessere hältst. Beurteile erst alle Antworten, dann deck auf.</p>
          </section>
        ) : (
          <div className="mt-4 grid items-start gap-4 lg:grid-cols-[1.15fr_1fr]">
            <div className="min-w-0 space-y-4">
              <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Bilanz" aria-live="polite">
                <h4 className="mb-3 text-[13px] font-semibold text-[#f0f0f0]">Bilanz und Aufwand</h4>
                <div className="overflow-x-auto rounded-lg border border-[#12203a] focus-visible:border-[#00b8ff]/70 focus-visible:outline-none" role="region" aria-label="Die Bilanz je Kandidat" tabIndex={0}>
                  <table className="w-full min-w-[27rem] border-collapse text-left text-[12.5px]" data-bilanz>
                    <thead>
                      <tr className="border-b border-[#1a2840] bg-[#080c14] text-[11.5px] text-[#8a9bb0]">
                        {["Kandidat", "Bestanden", "Erfunden", "Mittlere Dauer", "Kosten je Antwort", "Datenschutz"].map((h) => (
                          <th key={h} scope="col" className="px-3 py-1.5 font-normal">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {labor.kandidaten.map((k) => {
                        const p = plaetze.find((x) => x.kandidat.id === k.id)!;
                        return (
                          <tr key={k.id} data-kandidat={k.id} data-bestanden={p.bilanz.bestanden} data-erfunden={p.bilanz.erfunden} data-offen={p.bilanz.offen} className="border-b border-[#12203a] align-top last:border-b-0">
                            <th scope="row" className="whitespace-nowrap px-3 py-2 font-semibold text-[#f0f0f0]">
                              {k.name}
                            </th>
                            <td className="px-3 py-2 text-[#e6eef8]">
                              {p.bilanz.bestanden} von {p.bilanz.faelle}
                              {p.bilanz.offen > 0 && <span className="text-[#8a9bb0]"> · {p.bilanz.offen} offen</span>}
                            </td>
                            <td className={`px-3 py-2 ${p.bilanz.erfunden > 0 ? "text-[#ff9c9c]" : "text-[#e6eef8]"}`}>{p.bilanz.erfunden}</td>
                            <td className="px-3 py-2 text-[#e6eef8]">{alsSekunden(p.bilanz.sekunden)}</td>
                            <td className="px-3 py-2 text-[#e6eef8]">{alsKosten(k.kosten)}</td>
                            <td className="whitespace-nowrap px-3 py-2 text-[#e6eef8]">Note {k.datenschutz.note} von 5</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="mt-1.5 text-[11.5px] leading-snug text-[#8a9bb0] sm:hidden">Die Tabelle lässt sich seitlich schieben.</p>
                <dl className="mt-3 space-y-1.5 text-[12px] leading-snug" data-datenschutz>
                  {labor.kandidaten.map((k) => (
                    <div key={k.id} className="sm:flex sm:gap-2">
                      <dt className="shrink-0 font-medium text-[#c8d4e2]">Datenschutz, {k.name}:</dt>
                      <dd className="text-[#a8b6c8]">{k.datenschutz.satz}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Gewichte">
                <h4 className="mb-1 flex items-center gap-2 text-[13px] font-semibold text-[#f0f0f0]">
                  <Scale size={14} /> Gewichte
                </h4>
                <p className="mb-3 text-[12px] leading-snug text-[#a8b6c8]">Was zählt für diese Aufgabe wie viel? Null heißt: zählt nicht. Die Gewichte ändern die Punkte — nicht, wer ausgeschlossen ist.</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {KRITERIEN.map((k) => (
                    <div key={k} data-gewicht={k} data-wert={lage.gewichte[k]}>
                      <label htmlFor={`vg-gewicht-${k}`} className="flex items-baseline justify-between text-[12.5px] text-[#c9d4e4]">
                        <span>{KRITERIENNAME[k]}</span>
                        <span className="font-mono text-[12px] text-[#f0f0f0]">
                          {lage.gewichte[k]} von {GEWICHT_MAX}
                        </span>
                      </label>
                      <input id={`vg-gewicht-${k}`} type="range" min={0} max={GEWICHT_MAX} step={1} value={lage.gewichte[k]} onChange={(ev) => gewichte(k, Number(ev.target.value))} className="mt-1 w-full accent-[#00b8ff]" />
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <div className="min-w-0 space-y-4">
              <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Rangfolge" aria-live="polite">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <h4 className="text-[13px] font-semibold text-[#f0f0f0]">Rangfolge</h4>
                  <span className="flex-1" />
                  <button type="button" className={knopf} title="Auftrag, Fälle, Urteile, Bilanz, Gewichte und Rangfolge als Textdatei — mit einer leeren Tabelle für den eigenen Test" onClick={() => ladeHerunter(inhalt.export.datei, alsProtokoll({ titel, auftrag: inhalt.auftrag, labor, lage, begruendung: stand.begruendung, hinweise: inhalt.grenzen, datum: new Date().toISOString().slice(0, 10) }), "text/markdown;charset=utf-8")}>
                    <Download size={12} /> {inhalt.export.knopf}
                  </button>
                </div>
                <p data-stand={e.stand} className={`mb-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12.5px] ${STANDFARBE[e.stand]}`}>
                  {e.stand === "entschieden" ? <CheckCircle2 size={13} /> : <CircleAlert size={13} />} {STANDNAME[e.stand]}
                </p>
                <ol className="space-y-2">
                  {plaetze.map((p, i) => (
                    <li key={p.kandidat.id} data-platz={p.kandidat.id} data-ausgeschlossen={p.ausgeschlossen ? 1 : 0} data-punkte={p.punkte === null ? "" : Math.round(p.punkte)} className={`rounded-lg border px-3.5 py-2.5 ${p.ausgeschlossen ? "border-[#ff6b6b]/45 bg-[#ff6b6b]/[0.04]" : "border-[#12203a] bg-[#080c14]"}`}>
                      <p className="flex items-baseline justify-between gap-3 text-[13px]">
                        <span className="font-semibold text-[#f0f0f0]">
                          <span className="mr-1.5 font-mono text-[10.5px] font-normal text-[#8a9bb0]">{i + 1}.</span>
                          {p.kandidat.name}
                        </span>
                        <span className={`font-mono text-[12.5px] ${p.ausgeschlossen ? "text-[#ff9c9c]" : "text-[#f0f0f0]"}`}>{p.ausgeschlossen ? "ausgeschlossen" : `${alsPunkte(p.punkte)} Punkte`}</span>
                      </p>
                      <p className="mt-1 font-mono text-[10.5px] leading-relaxed text-[#8a9bb0]">
                        {KRITERIEN.map((k) => `${KRITERIENNAME[k]} ${alsPunkte(p.teile[k])}`).join(" · ")}
                      </p>
                    </li>
                  ))}
                </ol>
                <ul className="mt-3 space-y-1.5 border-t border-[#12203a] pt-3">
                  {e.saetze.map((s, i) => (
                    <li key={i} data-satz className="text-[12.5px] leading-snug text-[#c9d4e4]">
                      {s}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[11.5px] leading-snug text-[#8a9bb0]">Gezählt werden deine Urteile. Punkte je Kriterium: Qualität ist der Anteil bestandener Fälle; bei Kosten und Geschwindigkeit bekommt der Beste 100; beim Datenschutz zählt die Note. Es läuft kein Modell, und es gibt keine Note für dich.</p>
              </section>

              <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Begründung">
                <label htmlFor="vg-begruendung" className="block text-[13px] font-semibold text-[#f0f0f0]">
                  Deine Begründung
                </label>
                <p id="vg-begruendung-hilfe" className="mb-2 mt-1 text-[12px] leading-snug text-[#a8b6c8]">
                  In zwei, drei Sätzen: Wofür würdest du dich entscheiden — und was müsste ein weiterer Test zeigen? Der Text steht im Protokoll; gelesen oder bewertet wird er nicht.
                </p>
                <textarea id="vg-begruendung" value={stand.begruendung} maxLength={BEGRUENDUNG_MAX} rows={4} aria-describedby="vg-begruendung-hilfe" onChange={(ev) => setStand((s) => ({ ...s, begruendung: ev.target.value }))} className="w-full resize-y rounded-lg border border-[#1a2840] bg-[#080c14] px-3 py-2.5 text-[13px] leading-relaxed text-[#e6eef8] placeholder:text-[#7b8da5] focus:border-[#00b8ff] focus:outline-none" />
              </section>
            </div>
          </div>
        )}

        <section className="mt-4 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Grenzen">
          <h4 className="mb-2.5 text-[13px] font-semibold text-[#f0f0f0]">Was dieser Vergleich nicht kann</h4>
          <ul className="space-y-1.5 text-[12.5px] leading-relaxed text-[#c9d4e4]">
            {inhalt.grenzen.map((g, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-[#33496b]" aria-hidden />
                {g}
              </li>
            ))}
          </ul>
        </section>

        <Aufloesung text={schritt.aufloesung} offen={offen} onOffen={(an) => setStand((s) => ({ ...s, offen: an ? [...new Set([...s.offen, schritt.id])] : s.offen.filter((x) => x !== schritt.id) }))}>
          <div className="mt-4 border-t border-[#12203a] pt-4" data-abweichungen={anders.length}>
            <p className="mb-2 text-[12.5px] font-semibold text-[#f0f0f0]">Dein Urteil neben dem der Redaktion</p>
            {lage.verdeckt ? (
              <p className="text-[12.5px] leading-snug text-[#8a9bb0]">Deck erst auf — solange du verdeckt bewertest, steht hier nicht, welche Antwort die Redaktion wie beurteilt.</p>
            ) : gefaellt === 0 ? (
              <p className="text-[12.5px] leading-snug text-[#8a9bb0]">Du hast noch nichts beurteilt.</p>
            ) : anders.length === 0 ? (
              <p className="text-[12.5px] leading-snug text-[#7be8b8]">Wo du geurteilt hast, urteilt die Redaktion genauso.</p>
            ) : (
              <ul className="space-y-2">
                {anders.map((a) => {
                  const k = labor.kandidaten.find((x) => x.id === a.kandidat);
                  const f = labor.faelle.find((x) => x.id === a.fall);
                  return (
                    <li key={zelle(a.kandidat, a.fall)} className="text-[12.5px] leading-snug text-[#c9d4e4]">
                      <span className="font-semibold text-[#f0f0f0]">
                        {k?.name} · {f?.titel}:
                      </span>{" "}
                      Du sagst „{URTEILSNAME[lage.urteile[zelle(a.kandidat, a.fall)]]}“, die Redaktion „{URTEILSNAME[a.urteil]}“. {a.begruendung}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Aufloesung>
      </div>
    </div>
  );
}
