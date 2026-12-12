"use client";

import { useEffect, useRef, useState } from "react";
import { Bug, CheckCircle2, CircleAlert, ClipboardCheck, Download, FlaskConical, Info, Play, Plus, RotateCcw, ShieldCheck, Trash2, TriangleAlert, Wrench, XCircle } from "lucide-react";

import { EINGABE_MAX, STANDTEXT, alsCode, alsEingabe, alsErgebnis, alsProtokoll, bewerte, erkenne, lageVon, laufe, leseLage, matrix, nenne, obergrenze, type Fall, type Labor, type Lage } from "@/lib/akademie/lernen/testlabor";
import type { TestlaborInhalt } from "@/lib/akademie/lernen/schema";

import { Aufloesung, Auftragskarten, Schrittband, beschriftung, feldKlasse, knopf, ladeHerunter, type Schritt } from "../teile/Schritte";

type Stand = { v: 1; schritt: string; lage: Lage; offen: string[] };

const SYMBOLE = [Bug, Wrench, FlaskConical, ShieldCheck];
const STANDFARBE = {
  abgesichert: "border-[#3ddc97]/40 bg-[#3ddc97]/[0.05] text-[#7be8b8]",
  luecke: "border-[#f5a524]/40 bg-[#f5a524]/[0.05] text-[#f5c46b]",
  widerspruch: "border-[#ff6b6b]/40 bg-[#ff6b6b]/[0.04] text-[#ff9c9c]",
  leer: "border-[#1a2840] bg-[#080c14] text-[#c9d4e4]",
} as const;

function leseStand(roh: unknown, inhalt: TestlaborInhalt): Stand {
  const o = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : {};
  const schritte = inhalt.schritte.map((s) => s.id);
  return {
    v: 1,
    schritt: schritte.includes(o.schritt as string) ? (o.schritt as string) : schritte[0],
    lage: leseLage(inhalt as Labor, o.lage),
    offen: Array.isArray(o.offen) ? o.offen.filter((x): x is string => typeof x === "string" && schritte.includes(x)) : [],
  };
}

/**
 * Das Testlabor: links die Beispielanwendung mit ihrem einen Feld und die
 * Fassung des Prüflings als Code; rechts die Testfälle, ihre Läufe nebeneinander
 * und die Prüfung der Fälle. Was im Code steht, wird aus den Operationen der
 * Lektionsdatei erzeugt — es läuft genau das, was dasteht.
 */
export function Testlabor({ inhalt, gespeichert, onStand, titel }: { inhalt: TestlaborInhalt; gespeichert: unknown; onStand: (daten: unknown) => void; titel: string }) {
  const [stand, setStand] = useState<Stand>(() => leseStand(gespeichert, inhalt));
  const erster = useRef(true);
  useEffect(() => {
    if (erster.current) {
      erster.current = false;
      return;
    }
    onStand(stand);
  }, [stand, onStand]);

  // Der Fokus folgt der Bedienung: Ein neuer Fall bekommt ihn in seinem Eingabefeld; nach dem Entfernen steht er auf dem
  // Entfernen-Knopf des Falls, der nachrückt — oder auf „hinzufügen“. Sonst fiele er mit dem Knopf an den Anfang der Seite.
  const wurzel = useRef<HTMLDivElement>(null);
  const fokusziel = useRef<{ fall: number; was: "feld" | "entfernen" } | null>(null);
  useEffect(() => {
    const ziel = fokusziel.current;
    fokusziel.current = null;
    const liste = ziel ? wurzel.current?.querySelector('section[aria-label="Testfälle"]') : null;
    if (!ziel || !liste) return;
    const zeilen = liste.querySelectorAll<HTMLElement>("[data-fall]");
    const zeile = zeilen[Math.min(ziel.fall, zeilen.length - 1)];
    const element = zeile ? zeile.querySelector<HTMLElement>(ziel.was === "feld" ? "input" : 'button[aria-label$=" entfernen"]') : liste.querySelector<HTMLElement>("button[data-hinzu]");
    element?.focus();
  }, [stand.lage.faelle.length]);

  const labor = inhalt as Labor;
  const p = labor.pruefling;
  const band: Schritt[] = inhalt.schritte.map((s, i) => ({ key: s.id, name: s.titel, kurz: s.kurz, Symbol: SYMBOLE[i % SYMBOLE.length] }));
  const index = Math.max(0, inhalt.schritte.findIndex((s) => s.id === stand.schritt));
  const schritt = inhalt.schritte[index];
  const offen = stand.offen.includes(schritt.id);
  const lage = stand.lage;
  const fassung = labor.fassungen.find((f) => f.id === lage.fassung) ?? labor.fassungen[0];
  const geladen = erkenne(labor, lage);
  const live = laufe(p, fassung, lage.eingabe);
  const laeufe = matrix(labor, lage);
  const b = bewerte(labor, lage.faelle);
  const max = obergrenze(labor);
  const voll = lage.faelle.length >= max;

  const setze = (aendere: (alt: Lage) => Lage) => setStand((s) => ({ ...s, lage: aendere(s.lage) }));
  /** Jede Änderung an den Fällen macht die bisherigen Läufe ungültig — sie gehören zu den Fällen, wie sie waren. */
  const setzeFaelle = (aendere: (alt: Fall[]) => Fall[]) => setze((alt) => ({ ...alt, faelle: aendere(alt.faelle), gelaufen: [] }));
  const lade = (id: string) => {
    const v = labor.szenarien.find((x) => x.id === id);
    if (v) setze(() => lageVon(v));
  };
  const hinzu = (eingabe: string) => {
    fokusziel.current = { fall: lage.faelle.length, was: "feld" };
    setzeFaelle((alt) => (alt.length >= max ? alt : [...alt, { eingabe, erwartet: null }]));
  };
  const entferne = (i: number) => {
    fokusziel.current = { fall: i, was: "entfernen" };
    setzeFaelle((alt) => alt.filter((_, j) => j !== i));
  };
  const fuehreAus = () => setze((alt) => (alt.faelle.length === 0 ? alt : { ...alt, gelaufen: [...alt.gelaufen.filter((id) => id !== alt.fassung), alt.fassung] }));

  const fehler = b.befunde.filter((x) => x.stufe === "fehler");
  const hinweise = b.befunde.filter((x) => x.stufe === "hinweis");
  const gut = b.befunde.filter((x) => x.stufe === "gut");

  return (
    <div ref={wurzel} aria-label={`Testlabor: ${titel}`}>
      <p className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#f5a524]/35 bg-[#f5a524]/[0.05] px-4 py-3 text-[12.5px] leading-relaxed text-[#f5c46b]">
        <Info size={15} className="mt-0.5 shrink-0" />
        <span>{inhalt.hinweis}</span>
      </p>

      {band.length > 1 && <Schrittband schritte={band} aktiv={schritt.id} onWahl={(key) => setStand((s) => ({ ...s, schritt: key }))} label="Schritte im Testlabor" />}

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

        <div className="grid items-start gap-4 lg:grid-cols-[1fr_1.15fr]">
          {/* ——— Die Anwendung und ihr Code ——— */}
          <div className="min-w-0 space-y-4">
            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Beispielanwendung">
              <h4 className="mb-1 text-[13px] font-semibold text-[#f0f0f0]">Die Beispielanwendung</h4>
              <p className="mb-3 text-[12px] leading-snug text-[#a8b6c8]">{inhalt.anwendung.beschreibung}</p>
              <div className="rounded-lg border border-[#22344f] bg-[#080c14] p-4">
                <p className="text-[14px] font-semibold text-[#f0f0f0]">{inhalt.anwendung.titel}</p>
                <dl className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-[12px]">
                  {inhalt.anwendung.zeilen.map((z) => (
                    <div key={z.label} className="flex gap-1.5">
                      <dt className="text-[#8a9bb0]">{z.label}</dt>
                      <dd className="text-[#c9d4e4]">{z.wert}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                  <div>
                    <label htmlFor="tl-eingabe" className={beschriftung}>
                      {inhalt.anwendung.feld}
                    </label>
                    <input
                      id="tl-eingabe"
                      type="text"
                      value={lage.eingabe}
                      maxLength={EINGABE_MAX}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={inhalt.anwendung.platzhalter}
                      aria-describedby="tl-ankommt"
                      onChange={(e) => setze((alt) => ({ ...alt, eingabe: e.target.value }))}
                      className={`${feldKlasse} font-mono`}
                    />
                  </div>
                  <p data-status={live.ergebnis ? "ja" : "nein"} aria-live="polite" className={`inline-flex items-center gap-1.5 self-end justify-self-start rounded-full border px-3 py-1.5 text-[12.5px] ${live.ergebnis ? "border-[#3ddc97]/45 bg-[#3ddc97]/[0.06] text-[#7be8b8]" : "border-[#f5a524]/45 bg-[#f5a524]/[0.05] text-[#f5c46b]"}`}>
                    {live.ergebnis ? <CheckCircle2 size={13} /> : <CircleAlert size={13} />}
                    <span className="sr-only">Status: </span>
                    {alsErgebnis(p, live.ergebnis)}
                  </p>
                </div>
                <p id="tl-ankommt" data-ankommt={lage.eingabe.length} className="mt-2 font-mono text-[11.5px] text-[#8a9bb0]">
                  Im Feld steht {alsEingabe(lage.eingabe)} — ␣ ist ein Leerzeichen.
                </p>
              </div>
              <button type="button" className={`${knopf} mt-3`} disabled={voll} onClick={() => hinzu(lage.eingabe)} title={voll ? `Mehr als ${max} Fälle fasst das Labor nicht.` : "Die Eingabe aus dem Feld als neuen Testfall anlegen"}>
                <Plus size={12} /> Als Testfall übernehmen
              </button>
            </section>

            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Fassung">
              <fieldset>
                <legend className="text-[13px] font-semibold text-[#f0f0f0]">Welche Fassung läuft</legend>
                <p className="mt-1 text-[12px] leading-snug text-[#a8b6c8]">Die Anwendung oben und die Tests laufen an der gewählten Fassung.</p>
                <ul className="mt-3 space-y-2">
                  {labor.fassungen.map((f) => {
                    const an = f.id === fassung.id;
                    return (
                      <li key={f.id} data-fassung={f.id} data-gewaehlt={an ? 1 : 0}>
                        <label className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-2.5 transition-colors motion-reduce:transition-none ${an ? "border-[#00b8ff]/45 bg-[#00b8ff]/[0.05]" : "border-[#12203a] bg-[#080c14] hover:border-[#33496b]"}`}>
                          <input type="radio" name="tl-fassung" checked={an} onChange={() => setze((alt) => ({ ...alt, fassung: f.id }))} className="mt-0.5 h-4 w-4 shrink-0 accent-[#00b8ff]" />
                          <span className="min-w-0">
                            <span className="block text-[13px] font-semibold text-[#f0f0f0]">{f.titel}</span>
                            <span className="block text-[12px] leading-snug text-[#a8b6c8]">{f.beschreibung}</span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
              <pre data-code={fassung.id} tabIndex={0} aria-label={`Code der Fassung „${fassung.titel}“`} className="mt-4 overflow-x-auto rounded-lg border border-[#12203a] bg-[#05080e] p-3.5 font-mono text-[12.5px] leading-relaxed text-[#c9e6ff] focus:border-[#00b8ff] focus:outline-none">
                <code>{alsCode(p, fassung).join("\n")}</code>
              </pre>
              <h5 className="mb-2 mt-4 text-[12px] font-semibold text-[#f0f0f0]">Die Spur der Eingabe aus dem Feld</h5>
              <ol data-spur={live.spur.length} aria-live="polite" className="space-y-1.5">
                {live.spur.map((z, i) => (
                  <li key={i} className="rounded-md border border-[#12203a] bg-[#080c14] px-3 py-2">
                    <code className="block whitespace-pre-wrap break-all font-mono text-[11.5px] text-[#8ad8ff]">{z.code}</code>
                    <span className="mt-0.5 block text-[12.5px] leading-snug text-[#c9d4e4]">{z.text}</span>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          {/* ——— Testfälle, Läufe, Prüfung ——— */}
          <div className="min-w-0 space-y-4">
            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Testfälle">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <h4 className="text-[13px] font-semibold text-[#f0f0f0]">Testfälle</h4>
                <span className="font-mono text-[10.5px] text-[#8a9bb0]">
                  {lage.faelle.length} von {max}
                </span>
              </div>
              <p className="mb-3 text-[12px] leading-snug text-[#a8b6c8]">
                Ein Fall ist eine Eingabe und das Ergebnis, das du erwartest. {p.anforderung}
              </p>
              {lage.faelle.length === 0 ? (
                <p className="text-[12.5px] leading-snug text-[#8a9bb0]">Noch kein Fall.</p>
              ) : (
                <ol className="space-y-2.5">
                  {lage.faelle.map((f, i) => (
                    <li key={i} data-fall={i} className={`rounded-lg border px-3.5 py-3 ${b.widerspruch.includes(i) ? "border-[#ff6b6b]/50 bg-[#ff6b6b]/[0.04]" : "border-[#12203a] bg-[#080c14]"}`}>
                      <div className="grid gap-2.5 sm:grid-cols-[1fr_11rem_auto] sm:items-end">
                        <div className="min-w-0">
                          <label htmlFor={`tl-fall-${i}-eingabe`} className={beschriftung}>
                            Fall {i + 1} · Eingabe
                          </label>
                          <input
                            id={`tl-fall-${i}-eingabe`}
                            type="text"
                            value={f.eingabe}
                            maxLength={EINGABE_MAX}
                            autoComplete="off"
                            spellCheck={false}
                            aria-describedby={`tl-fall-${i}-sicht`}
                            onChange={(e) => setzeFaelle((alt) => alt.map((x, j) => (j === i ? { ...x, eingabe: e.target.value } : x)))}
                            className={`${feldKlasse} font-mono`}
                          />
                        </div>
                        <div>
                          <label htmlFor={`tl-fall-${i}-erwartet`} className={beschriftung}>
                            Erwartet
                          </label>
                          <select
                            id={`tl-fall-${i}-erwartet`}
                            value={f.erwartet === null ? "" : f.erwartet ? "ja" : "nein"}
                            onChange={(e) => setzeFaelle((alt) => alt.map((x, j) => (j === i ? { ...x, erwartet: e.target.value === "" ? null : e.target.value === "ja" } : x)))}
                            className={feldKlasse}
                          >
                            <option value="">— noch offen —</option>
                            <option value="ja">{p.ja}</option>
                            <option value="nein">{p.nein}</option>
                          </select>
                        </div>
                        <button type="button" className={`${knopf} justify-self-start`} aria-label={`Fall ${i + 1} entfernen`} onClick={() => entferne(i)}>
                          <Trash2 size={12} />
                        </button>
                      </div>
                      <p id={`tl-fall-${i}-sicht`} className="mt-1.5 font-mono text-[11px] text-[#8a9bb0]">
                        {alsEingabe(f.eingabe)}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" data-hinzu className={knopf} disabled={voll} onClick={() => hinzu("")} title={voll ? `Mehr als ${max} Fälle fasst das Labor nicht.` : undefined}>
                  <Plus size={12} /> Testfall hinzufügen
                </button>
                <span className="flex-1" />
                <button
                  type="button"
                  data-ausfuehren
                  disabled={lage.faelle.length === 0}
                  onClick={fuehreAus}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00b8ff] px-3.5 py-1.5 text-[12.5px] font-semibold text-black transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none"
                >
                  <Play size={12} /> Tests ausführen
                  <span className="font-normal">· {fassung.titel}</span>
                </button>
              </div>
            </section>

            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Ergebnisse" aria-live="polite">
              <h4 className="mb-3 text-[13px] font-semibold text-[#f0f0f0]">Vorher und nachher</h4>
              {laeufe.length === 0 ? (
                <p className="text-[12.5px] leading-snug text-[#8a9bb0]" data-laeufe={0}>
                  {lage.faelle.length === 0 ? "Ohne Fälle gibt es nichts auszuführen." : "Diese Fälle sind noch an keiner Fassung gelaufen. Jede Änderung an einem Fall verwirft die bisherigen Läufe — sie gehörten zu den Fällen, wie sie waren."}
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg focus:outline-none focus-visible:ring-1 focus-visible:ring-[#00b8ff]" role="region" aria-label="Die Ergebnisse je Fassung" tabIndex={0}>
                  <table className="w-full min-w-[22rem] border-collapse text-left text-[12.5px]" data-matrix data-laeufe={laeufe.length}>
                    <caption className="sr-only">Je Testfall das Ergebnis an jeder Fassung, an der die Fälle gelaufen sind — in der Reihenfolge der Läufe.</caption>
                    <thead>
                      <tr className="border-b border-[#1a2840] text-[11.5px] text-[#8a9bb0]">
                        <th scope="col" className="py-1.5 pr-3 font-normal">
                          Fall
                        </th>
                        <th scope="col" className="py-1.5 pr-3 font-normal">
                          Erwartet
                        </th>
                        {laeufe.map((l, n) => (
                          <th key={l.fassung.id} scope="col" data-lauf={l.fassung.id} className="py-1.5 pr-3 font-normal text-[#c9d4e4]">
                            <span className="block font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#7b8da5]">Lauf {n + 1}</span>
                            {l.fassung.titel}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {lage.faelle.map((f, i) => (
                        <tr key={i} className="border-b border-[#12203a] align-top">
                          <th scope="row" className="py-2 pr-3 font-normal text-[#c9d4e4]">
                            <span className="font-mono text-[10.5px] text-[#8a9bb0]">{i + 1} · </span>
                            {nenne(f.eingabe)}
                          </th>
                          <td className="py-2 pr-3 text-[#c9d4e4]">{f.erwartet === null ? "—" : alsErgebnis(p, f.erwartet)}</td>
                          {laeufe.map((l) => {
                            const e = l.ergebnisse[i];
                            return (
                              <td key={l.fassung.id} data-zelle={`${i}:${l.fassung.id}`} data-bestanden={e.bestanden === null ? "" : e.bestanden ? 1 : 0} className="py-2 pr-3">
                                {e.bestanden === null ? (
                                  <span className="text-[#8a9bb0]">{alsErgebnis(p, e.ist)} — keine Erwartung</span>
                                ) : e.bestanden ? (
                                  <span className="inline-flex items-center gap-1.5 text-[#7be8b8]">
                                    <CheckCircle2 size={13} /> bestanden
                                  </span>
                                ) : (
                                  <span className="inline-flex items-start gap-1.5 text-[#ff9c9c]">
                                    <XCircle size={13} className="mt-0.5 shrink-0" /> fehlgeschlagen: {alsErgebnis(p, e.ist)}
                                  </span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="text-[#a8b6c8]">
                        <th scope="row" colSpan={2} className="py-2 pr-3 font-normal">
                          Bestanden
                        </th>
                        {laeufe.map((l) => (
                          <td key={l.fassung.id} data-summe={`${l.fassung.id}:${l.bestanden}`} className={`py-2 pr-3 font-mono ${l.bestanden === lage.faelle.length ? "text-[#7be8b8]" : "text-[#ff9c9c]"}`}>
                            {l.bestanden} von {lage.faelle.length}
                          </td>
                        ))}
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </section>

            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Prüfung" aria-live="polite">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h4 className="text-[13px] font-semibold text-[#f0f0f0]">Was die Fälle leisten</h4>
                <span className="flex-1" />
                <button type="button" className={knopf} title="Anforderung, Fälle, Läufe und Bewertung als Textdatei" onClick={() => ladeHerunter(inhalt.export.datei, alsProtokoll({ titel, labor, lage, hinweise: inhalt.grenzen, datum: new Date().toISOString().slice(0, 10) }), "text/markdown;charset=utf-8")}>
                  <Download size={12} /> {inhalt.export.knopf}
                </button>
              </div>
              <p data-stand={b.stand} className={`mb-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12.5px] ${STANDFARBE[b.stand]}`}>
                <ClipboardCheck size={13} /> {STANDTEXT[b.stand]}
              </p>
              {b.befunde.length === 0 ? (
                <p className="text-[12.5px] leading-snug text-[#8a9bb0]">Leg einen Fall an und entscheide, was herauskommen soll.</p>
              ) : (
                <ul className="space-y-1.5">
                  {fehler.map((x) => (
                    <li key={x.id} data-befund={x.id} data-stufe="fehler" className="flex items-start gap-2 text-[12.5px] leading-snug text-[#ff9c9c]">
                      <CircleAlert size={14} className="mt-0.5 shrink-0" />
                      <span>{x.text}</span>
                    </li>
                  ))}
                  {hinweise.map((x) => (
                    <li key={x.id} data-befund={x.id} data-stufe="hinweis" className="flex items-start gap-2 text-[12.5px] leading-snug text-[#f5c46b]">
                      <TriangleAlert size={14} className="mt-0.5 shrink-0" />
                      <span>{x.text}</span>
                    </li>
                  ))}
                  {gut.map((x) => (
                    <li key={x.id} data-befund={x.id} data-stufe="gut" className="flex items-start gap-2 text-[12.5px] leading-snug text-[#7be8b8]">
                      <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
                      <span>{x.text}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 border-t border-[#12203a] pt-3 text-[11.5px] leading-snug text-[#8a9bb0]">Bewertet werden die Testfälle, nicht du: Das Labor lässt sie an jeder vorbereiteten Fassung laufen und sagt, welche sie auseinanderhalten. Es läuft kein Modell.</p>
            </section>

            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Grenzen">
              <h4 className="mb-2.5 text-[13px] font-semibold text-[#f0f0f0]">Was dieses Labor nicht kann</h4>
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

        <Aufloesung text={schritt.aufloesung} offen={offen} onOffen={(an) => setStand((s) => ({ ...s, offen: an ? [...new Set([...s.offen, schritt.id])] : s.offen.filter((x) => x !== schritt.id) }))} />
      </div>
    </div>
  );
}
