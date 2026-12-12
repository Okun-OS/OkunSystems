"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Calculator, ChevronRight, Download, FlaskConical, Info, RotateCcw, Scale, TrendingUp } from "lucide-react";

import { alsBericht, alsZahl, begrenze, berechne, leseWerte, leseZahl, rechenweg, startwerte, stufeVon, type Eingabe, type Werte } from "@/lib/akademie/lernen/rechner";
import type { RechnerInhalt } from "@/lib/akademie/lernen/schema";

import { Aufloesung, Auftragskarten, Schrittband, beschriftung, feldKlasse, knopf, ladeHerunter, type Schritt } from "../teile/Schritte";

type Stand = { v: 1; schritt: string; werte: Werte; offen: string[] };

const SYMBOLE = [Calculator, FlaskConical, Scale, TrendingUp];

function leseStand(roh: unknown, inhalt: RechnerInhalt): Stand {
  const o = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : {};
  const schritte = inhalt.schritte.map((s) => s.id);
  return {
    v: 1,
    schritt: schritte.includes(o.schritt as string) ? (o.schritt as string) : schritte[0],
    werte: o.werte ? leseWerte(inhalt.eingaben, o.werte) : startwerte(inhalt.eingaben),
    offen: Array.isArray(o.offen) ? o.offen.filter((x): x is string => typeof x === "string" && schritte.includes(x)) : [],
  };
}

const stellen = (schritt: number) => Math.max(0, (String(schritt).split(".")[1] ?? "").length);
const alsEingabe = (n: number) => String(n).replace(".", ",");

/**
 * Ein Zahlenfeld, in das man tippen kann wie auf Papier.
 *
 * Komma oder Punkt, beides geht. Während des Tippens bleibt stehen, was
 * getippt wurde — gerechnet wird mit dem Wert, der in den Bereich passt.
 * Weicht der vom Getippten ab, steht es darunter.
 */
function Zahlfeld({ id, eingabe, wert, onWert, children }: { id: string; eingabe: Eingabe; wert: number; onWert: (n: number) => void; children: ReactNode }) {
  const [getippt, setGetippt] = useState<{ text: string; fuer: number } | null>(null);
  const aktuell = getippt && getippt.fuer === wert ? getippt.text : null;
  const zahl = aktuell === null ? wert : leseZahl(aktuell);
  const abweichung = aktuell !== null && aktuell.trim() !== "" && zahl !== wert;
  const n = stellen(eingabe.schritt);
  return (
    <>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        role="spinbutton"
        aria-valuemin={eingabe.min}
        aria-valuemax={eingabe.max}
        aria-valuenow={wert}
        aria-describedby={abweichung ? `${id}-hinweis` : undefined}
        className={`${feldKlasse} font-mono`}
        value={aktuell ?? alsEingabe(wert)}
        onChange={(ev) => {
          const text = ev.target.value;
          const gelesen = leseZahl(text);
          const neu = gelesen === null ? wert : begrenze(eingabe, gelesen);
          setGetippt({ text, fuer: neu });
          if (neu !== wert) onWert(neu);
        }}
        onBlur={() => setGetippt(null)}
        onKeyDown={(ev) => {
          if (ev.key !== "ArrowUp" && ev.key !== "ArrowDown") return;
          ev.preventDefault();
          setGetippt(null);
          onWert(begrenze(eingabe, wert + (ev.key === "ArrowUp" ? eingabe.schritt : -eingabe.schritt)));
        }}
      />
      {children}
      {abweichung && (
        <p id={`${id}-hinweis`} className="col-span-2 text-[11.5px] leading-snug text-[#f5c46b]">
          {zahl === null
            ? `Das ist keine Zahl — gerechnet wird weiter mit ${alsZahl(wert, eingabe.einheit, n)}.`
            : `Gerechnet wird mit ${alsZahl(wert, eingabe.einheit, n)}: erlaubt sind ${alsZahl(eingabe.min, "", n)} bis ${alsZahl(eingabe.max, "", n)} in Schritten von ${alsZahl(eingabe.schritt, "", n)}.`}
        </p>
      )}
    </>
  );
}

/**
 * Der Rechner einer Lektion.
 *
 * Links die Eingaben, rechts die Kennzahlen — jede mit ihrem Rechenweg in
 * den Zahlen von jetzt. Vorbereitete Szenarien lassen sich laden und stehen
 * als Balken nebeneinander. Was sich nicht rechnen lässt, steht als Satz da,
 * nicht als Null. Die Annahmen stehen immer dabei.
 */
export function Rechner({ inhalt, gespeichert, onStand, titel }: { inhalt: RechnerInhalt; gespeichert: unknown; onStand: (daten: unknown) => void; titel: string }) {
  const [stand, setStand] = useState<Stand>(() => leseStand(gespeichert, inhalt));
  const erster = useRef(true);
  useEffect(() => {
    if (erster.current) {
      erster.current = false;
      return;
    }
    onStand(stand);
  }, [stand, onStand]);

  const band: Schritt[] = inhalt.schritte.map((s, i) => ({ key: s.id, name: s.titel, kurz: s.kurz, Symbol: SYMBOLE[i % SYMBOLE.length] }));
  const index = Math.max(0, inhalt.schritte.findIndex((s) => s.id === stand.schritt));
  const schritt = inhalt.schritte[index];
  const offen = stand.offen.includes(schritt.id);
  const ergebnisse = berechne(inhalt.kennzahlen, stand.werte);
  const alles: Record<string, number | null> = { ...stand.werte, ...ergebnisse };
  const fokus = new Set(schritt.fokus);
  const setzeWert = (key: string, roh: unknown) => {
    const e = inhalt.eingaben.find((x) => x.key === key);
    if (e) setStand((s) => ({ ...s, werte: { ...s.werte, [key]: begrenze(e, roh) } }));
  };
  const geladen = inhalt.szenarien.find((sz) => Object.entries({ ...startwerte(inhalt.eingaben), ...sz.werte }).every(([k, w]) => stand.werte[k] === w))?.id ?? null;

  // Die Szenarien nebeneinander: je Kennzahl ein Balkenbild, je Szenario ein Balken — und der eigene Stand.
  const szenarienwerte = inhalt.szenarien.map((sz) => ({ name: sz.titel, erg: berechne(inhalt.kennzahlen, leseWerte(inhalt.eingaben, { ...startwerte(inhalt.eingaben), ...sz.werte })) }));
  const bilder = inhalt.vergleiche.flatMap((v) => {
    const k = inhalt.kennzahlen.find((x) => x.key === v.kennzahl);
    if (!k) return [];
    const reihen = [...szenarienwerte.map((s) => ({ name: s.name, wert: s.erg[k.key], eigen: false })), ...(geladen ? [] : [{ name: "Dein Stand", wert: ergebnisse[k.key], eigen: true }])];
    const zahlen = reihen.map((r) => r.wert).filter((w): w is number => w !== null);
    // Verglichen wird, was man sieht: der gerundete Wert. Liegen alle gleichauf, ist keiner vorn.
    const sichtbar = zahlen.map((w) => Number(w.toFixed(k.nachkomma)));
    const spitze = v.gut && sichtbar.length > 1 ? (v.gut === "hoch" ? Math.max(...sichtbar) : Math.min(...sichtbar)) : null;
    const bester = spitze !== null && sichtbar.some((w) => w !== spitze) ? spitze : null;
    return [{ v, k, reihen, groesste: Math.max(1e-9, ...zahlen.map(Math.abs)), hatMinus: zahlen.some((w) => w < 0), bester }];
  });

  // Das Profil: ausgewählte Eingaben als Balken. Markiert wird, was am niedrigsten steht — wenn nicht alles gleich ist.
  const anteil = (e: Eingabe, wert: number) => (wert - e.min) / (e.max - e.min);
  const profilwerte = (inhalt.profil?.eingaben ?? []).flatMap((key) => {
    const e = inhalt.eingaben.find((x) => x.key === key);
    return e ? [{ e, wert: stand.werte[key] ?? e.wert }] : [];
  });
  const tiefster = Math.min(...profilwerte.map((p) => anteil(p.e, p.wert)));
  const ungleich = profilwerte.some((p) => anteil(p.e, p.wert) !== tiefster);
  const profil = profilwerte.map((p) => ({ ...p, unten: ungleich && anteil(p.e, p.wert) === tiefster }));

  return (
    <div aria-label={`Rechner: ${titel}`}>
      <p className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#f5a524]/35 bg-[#f5a524]/[0.05] px-4 py-3 text-[12.5px] leading-relaxed text-[#f5c46b]">
        <Info size={15} className="mt-0.5 shrink-0" />
        <span>{inhalt.hinweis}</span>
      </p>

      {band.length > 1 && <Schrittband schritte={band} aktiv={schritt.id} onWahl={(key) => setStand((s) => ({ ...s, schritt: key }))} label="Schritte im Rechner" />}

      <div key={schritt.id} className="ak-auf" role={band.length > 1 ? "tabpanel" : undefined}>
        <Auftragskarten zeile={`Schritt ${index + 1} von ${band.length}`} titel={schritt.titel} einfuehrung={schritt.einfuehrung} auftrag={schritt.auftrag} tipp={schritt.tipp} />

        <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
          {/* ——— Eingaben ——— */}
          <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Eingaben">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h4 className="text-[13px] font-semibold text-[#f0f0f0]">Eingaben</h4>
              <span className="flex-1" />
              <button type="button" className={knopf} onClick={() => setStand((s) => ({ ...s, werte: startwerte(inhalt.eingaben) }))}>
                <RotateCcw size={12} /> Zurücksetzen
              </button>
            </div>
            <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Szenario laden">
              {inhalt.szenarien.map((sz) => (
                <button
                  key={sz.id}
                  type="button"
                  title={sz.beschreibung}
                  aria-pressed={geladen === sz.id}
                  onClick={() => setStand((s) => ({ ...s, werte: leseWerte(inhalt.eingaben, { ...startwerte(inhalt.eingaben), ...sz.werte }) }))}
                  className={`rounded-full border px-3 py-1 text-[12px] transition-colors motion-reduce:transition-none ${geladen === sz.id ? "border-[#00b8ff] bg-[#00b8ff]/10 text-[#f0f0f0]" : "border-[#1a2840] text-[#8a9bb0] hover:border-[#33496b]"}`}
                >
                  {sz.titel}
                </button>
              ))}
            </div>
            {geladen && <p className="mb-4 text-[12px] leading-snug text-[#8a9bb0]">{inhalt.szenarien.find((sz) => sz.id === geladen)?.beschreibung}</p>}
            <div className="space-y-3.5">
              {inhalt.eingaben.map((e) => {
                const id = `re-${e.key}`;
                const wert = stand.werte[e.key] ?? e.wert;
                const wichtig = fokus.has(e.key);
                return (
                  <div key={e.key} className={wichtig ? "-mx-2 rounded-lg border border-[#00b8ff]/35 bg-[#00b8ff]/[0.04] px-2 py-2" : ""}>
                    <label htmlFor={id} className={beschriftung}>
                      {e.label}
                      {e.einheit ? ` (${e.einheit})` : ""}
                    </label>
                    <div className="grid grid-cols-[110px_1fr] items-center gap-3">
                      <Zahlfeld id={id} eingabe={e} wert={wert} onWert={(n) => setzeWert(e.key, n)}>
                        <input type="range" aria-label={`${e.label} — Regler`} aria-valuetext={e.stufen ? `${alsEingabe(wert)} — ${stufeVon(e, wert)}` : undefined} min={e.min} max={e.max} step={e.schritt} value={wert} onChange={(ev) => setzeWert(e.key, Number(ev.target.value))} className="w-full accent-[#00b8ff]" />
                      </Zahlfeld>
                    </div>
                    {e.stufen && (
                      <p className="mt-1 text-[12px] leading-snug text-[#c9d4e4]">
                        <span className="font-mono text-[#00b8ff]">{alsEingabe(wert)}</span> · {stufeVon(e, wert)}
                      </p>
                    )}
                    {e.hilfe && <p className="mt-1 text-[11.5px] leading-snug text-[#8a9bb0]">{e.hilfe}</p>}
                  </div>
                );
              })}
            </div>
          </section>

          {/* ——— Ergebnisse, darunter das Profil ——— */}
          <div className="space-y-4">
            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Ergebnisse" aria-live="polite">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h4 className="text-[13px] font-semibold text-[#f0f0f0]">Ergebnisse</h4>
                <span className="flex-1" />
                <button
                  type="button"
                  className={knopf}
                  onClick={() => ladeHerunter("rechnung.md", alsBericht(titel, inhalt.eingaben, inhalt.kennzahlen, stand.werte, inhalt.annahmen, new Date().toISOString().slice(0, 10)), "text/markdown;charset=utf-8")}
                  title="Eingaben, Ergebnisse mit Rechenweg und Annahmen als Textdatei"
                >
                  <Download size={12} /> Rechnung
                </button>
              </div>
              <dl className="space-y-2.5">
                {inhalt.kennzahlen.map((k) => {
                  const w = ergebnisse[k.key];
                  const weg = rechenweg(k.formel, alles);
                  const wichtig = fokus.has(k.key) || k.betont;
                  return (
                    <div key={k.key} className={`rounded-lg border px-3.5 py-3 ${wichtig ? "border-[#00b8ff]/40 bg-[#00b8ff]/[0.05]" : "border-[#12203a] bg-[#080c14]"}`}>
                      <dt className="text-[12px] text-[#8a9bb0]">{k.label}</dt>
                      <dd>
                        {w === null ? (
                          <span className="block text-[13.5px] leading-snug text-[#f5c46b]">{k.ohneWert ?? "Nicht berechenbar mit diesen Eingaben."}</span>
                        ) : (
                          <span className={`font-mono ${wichtig ? "text-[24px]" : "text-[18px]"} ${w < 0 ? "text-[#ff9c9c]" : "text-[#f0f0f0]"}`}>{alsZahl(w, k.einheit, k.nachkomma)}</span>
                        )}
                        {!(w === null && weg.startsWith("nicht berechenbar")) && <span className="mt-0.5 block font-mono text-[11px] text-[#8a9bb0]">= {weg}</span>}
                        <span className="mt-1 block text-[11.5px] leading-snug text-[#8a9bb0]">{k.erklaerung}</span>
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>
            {profil.length > 0 && inhalt.profil && (
              <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Profil">
                <h4 className="mb-3 text-[13px] font-semibold text-[#f0f0f0]">{inhalt.profil.titel}</h4>
                <ul className="space-y-2.5">
                  {profil.map(({ e, wert, unten }) => (
                    <li key={e.key} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5">
                      <span className="truncate text-[12.5px] text-[#c9d4e4]">{e.label}</span>
                      <span className={`text-right text-[12px] ${unten ? "text-[#f5c46b]" : "text-[#f0f0f0]"}`}>
                        <span className="font-mono">{alsZahl(wert, e.einheit, stellen(e.schritt))}</span>
                        {stufeVon(e, wert) ? ` · ${stufeVon(e, wert)}` : ""}
                        {unten && <span className="sr-only"> — niedrigster Wert im Profil</span>}
                      </span>
                      <span className="relative col-span-2 h-[12px] rounded-full bg-[#101b2c]" aria-hidden>
                        <span className="absolute left-0 top-0 h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${anteil(e, wert) * 100}%`, background: unten ? "#f5a524" : "#00b8ff" }} />
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[11.5px] text-[#8a9bb0]">Gelb: der niedrigste Wert im Profil.</p>
              </section>
            )}
          </div>
        </div>

        {bilder.length > 0 && (
          <section className="mt-4 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Szenarien im Vergleich">
            <div className={`grid gap-x-8 gap-y-5 ${bilder.length > 1 ? "lg:grid-cols-2" : ""}`}>
              {bilder.map(({ v, k, reihen, groesste, hatMinus, bester }) => (
                <div key={v.kennzahl}>
                  <h4 className="mb-3 text-[13px] font-semibold text-[#f0f0f0]">{v.titel}</h4>
                  <ul className="space-y-2">
                    {reihen.map((r) => {
                      const breite = r.wert === null ? 0 : (Math.abs(r.wert) / groesste) * (hatMinus ? 50 : 100);
                      const minus = (r.wert ?? 0) < 0;
                      const vorn = bester !== null && r.wert !== null && Number(r.wert.toFixed(k.nachkomma)) === bester;
                      return (
                        <li key={r.name} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 sm:grid-cols-[minmax(90px,170px)_1fr_auto]">
                          <span className={`truncate text-[12.5px] ${r.eigen ? "font-semibold text-[#00b8ff]" : "text-[#c9d4e4]"}`}>{r.name}</span>
                          <span className="relative order-3 col-span-2 h-[14px] rounded-full bg-[#101b2c] sm:order-none sm:col-span-1" aria-hidden>
                            {hatMinus && <span className="absolute left-1/2 top-[-3px] h-[20px] w-px bg-[#33496b]" />}
                            <span
                              className="absolute top-0 h-full rounded-full transition-[width,left] duration-300 motion-reduce:transition-none"
                              style={{ width: `${breite}%`, left: hatMinus ? (minus ? `${50 - breite}%` : "50%") : 0, background: minus ? "#ff6b6b" : vorn ? "#3ddc97" : r.eigen ? "#00b8ff" : "#5b7aa6" }}
                            />
                          </span>
                          <span className={`whitespace-nowrap text-right font-mono text-[12px] sm:min-w-[120px] ${minus ? "text-[#ff9c9c]" : vorn ? "text-[#3ddc97]" : "text-[#f0f0f0]"}`}>
                            {r.wert === null ? "—" : alsZahl(r.wert, k.einheit, k.nachkomma)}
                            {vorn && <span className="sr-only"> — {v.gut === "hoch" ? "höchster" : "niedrigster"} Wert</span>}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  {v.gut && <p className="mt-2 text-[11.5px] text-[#8a9bb0]">Grün: der {v.gut === "hoch" ? "höchste" : "niedrigste"} Wert.</p>}
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="mt-4 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Annahmen">
          <h4 className="mb-2 text-[13px] font-semibold text-[#f0f0f0]">Annahmen dieser Rechnung</h4>
          <ul className="list-disc space-y-1 pl-5 text-[12.5px] leading-relaxed text-[#c9d4e4] marker:text-[#33496b]">
            {inhalt.annahmen.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </section>

        <Aufloesung text={schritt.aufloesung} offen={offen} onOffen={(an) => setStand((s) => ({ ...s, offen: an ? [...new Set([...s.offen, schritt.id])] : s.offen.filter((x) => x !== schritt.id) }))} />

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
