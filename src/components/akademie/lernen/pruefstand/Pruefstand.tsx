"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronRight, Download, EyeOff, FlaskConical, GitCompareArrows, ListPlus, RotateCcw, Table2, Trash2, X } from "lucide-react";

import {
  EIGENE_MAX,
  abweichungen,
  alsTestprotokoll,
  bilanz,
  leseEigene,
  leseUrteile,
  regressionen,
  verdeckteReihe,
  zelle,
  type EigenerFall,
  type Urteile,
} from "@/lib/akademie/lernen/prompttest";
import type { Herkunft, PromptTestInhalt } from "@/lib/akademie/lernen/schema";

import { Aufloesung, Auftragskarten, Schrittband, beschriftung, feldKlasse, knopf, ladeHerunter, type Schritt } from "../teile/Schritte";

type Stand = { v: 1; schritt: string; urteile: Urteile; verdeckt: boolean; offen: string[]; eigene: EigenerFall[] };

const EIGENE = "eigene";
const SYMBOLE = [FlaskConical, Table2, GitCompareArrows, Table2];

function leseStand(roh: unknown, inhalt: PromptTestInhalt): Stand {
  const o = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : {};
  const schritte = [...inhalt.schritte.map((s) => s.id), EIGENE];
  return {
    v: 1,
    schritt: schritte.includes(o.schritt as string) ? (o.schritt as string) : schritte[0],
    urteile: leseUrteile(o.urteile, inhalt.varianten.map((v) => v.id), inhalt.faelle.map((f) => f.id)),
    verdeckt: o.verdeckt === true,
    offen: Array.isArray(o.offen) ? o.offen.filter((x): x is string => typeof x === "string" && schritte.includes(x)) : [],
    eigene: leseEigene(o.eigene),
  };
}

function herkunftszeile(h: Herkunft): string {
  const [j, m, t] = h.datum.split("-");
  return h.art === "synthetisch" ? `Vorbereitete Beispiele · redaktionell geschrieben · ${t}.${m}.${j} · keine Antworten eines Modells` : `Vorbereitete Modellausgaben · ${h.modell} · ${t}.${m}.${j}`;
}

/**
 * Der Prüfstand: mehrere Fassungen eines Prompts gegen mehrere Testfälle.
 *
 * Wer hier arbeitet, urteilt selbst — Feld für Feld, besteht oder besteht
 * nicht. Die Bilanz zählt die eigenen Urteile zusammen und zeigt, wo eine
 * neue Fassung verliert, was die alte konnte. Kein Modell antwortet: Die
 * Ausgaben sind vorbereitet und so gekennzeichnet.
 */
export function Pruefstand({
  inhalt,
  gespeichert,
  onStand,
  selbstkontrolle,
  titel,
}: {
  inhalt: PromptTestInhalt;
  gespeichert: unknown;
  onStand: (daten: unknown) => void;
  selbstkontrolle: boolean;
  titel: string;
}) {
  const [stand, setStand] = useState<Stand>(() => leseStand(gespeichert, inhalt));
  const [neu, setNeu] = useState({ eingabe: "", erwartet: "" });
  const erster = useRef(true);

  useEffect(() => {
    if (erster.current) {
      erster.current = false;
      return;
    }
    onStand(stand);
  }, [stand, onStand]);

  const band: Schritt[] = [
    ...inhalt.schritte.map((s, i) => ({ key: s.id, name: s.titel, kurz: s.kurz, Symbol: SYMBOLE[i % SYMBOLE.length] })),
    { key: EIGENE, name: "Eigene Fälle", kurz: "Testliste zum Mitnehmen", Symbol: ListPlus },
  ];
  const schritt = inhalt.schritte.find((s) => s.id === stand.schritt);
  const index = band.findIndex((b) => b.key === stand.schritt);
  const variante = (id: string) => inhalt.varianten.find((v) => v.id === id);
  const fall = (id: string) => inhalt.faelle.find((f) => f.id === id);

  const exportiere = () =>
    ladeHerunter("testprotokoll.md", alsTestprotokoll(titel, inhalt.varianten, inhalt.faelle, stand.urteile, stand.eigene, new Date().toISOString().slice(0, 10)), "text/markdown;charset=utf-8");

  return (
    <div aria-label={`Prüfstand: ${titel}`}>
      <Schrittband schritte={band} aktiv={stand.schritt} onWahl={(key) => setStand((s) => ({ ...s, schritt: key }))} label="Schritte im Prüfstand" />

      {schritt &&
        (() => {
          const varianten = schritt.varianten;
          const faelle = schritt.faelle;
          const offen = stand.offen.includes(schritt.id);
          const zahlen = bilanz(varianten, faelle, stand.urteile);
          const verloren = regressionen(varianten, faelle, stand.urteile);
          const anders = abweichungen(stand.urteile, inhalt.ausgaben, varianten, faelle);
          const gefaellt = zahlen.reduce((n, z) => n + z.bestanden + z.durchgefallen, 0);
          const felder = varianten.length * faelle.length;
          const verdeckt = stand.verdeckt && varianten.length > 1;
          return (
            <div key={schritt.id} className="ak-auf" role="tabpanel">
              <Auftragskarten zeile={`Schritt ${index + 1} von ${band.length}`} titel={schritt.titel} einfuehrung={schritt.einfuehrung} auftrag={schritt.auftrag} tipp={schritt.tipp} />

              {/* ——— Aufgabe und Fassungen ——— */}
              <section className="mb-4 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Aufgabe und Fassungen">
                <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.22em] text-[#7b8da5]">Was der Prompt leisten soll</p>
                <p className="mb-4 max-w-[80ch] text-[13.5px] leading-relaxed text-[#e6eef8]">{inhalt.aufgabe}</p>
                <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${varianten.length > 2 ? 220 : 260}px, 1fr))` }}>
                  {varianten.map((id) => {
                    const v = variante(id);
                    if (!v) return null;
                    return (
                      <div key={id} className="rounded-lg border border-[#12203a] bg-[#080c14] p-3.5">
                        <p className="mb-1.5 text-[12.5px] font-semibold text-[#f0f0f0]">{v.name}</p>
                        <p className="whitespace-pre-wrap font-mono text-[11.5px] leading-relaxed text-[#c9d4e4]">{v.prompt}</p>
                        {v.aenderung && <p className="mt-2 border-t border-[#12203a] pt-2 text-[11.5px] leading-snug text-[#8a9bb0]">Geändert: {v.aenderung}</p>}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* ——— Leiste ——— */}
              <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
                {varianten.length > 1 && (
                  <button type="button" onClick={() => setStand((s) => ({ ...s, verdeckt: !s.verdeckt }))} aria-pressed={stand.verdeckt} className={`${knopf} ${stand.verdeckt ? "border-[#00b8ff]/60 text-[#f0f0f0]" : ""}`} title="Namen der Fassungen ausblenden und die Reihenfolge je Testfall mischen">
                    <EyeOff size={12} /> Verdeckt bewerten
                  </button>
                )}
                <span className="font-mono text-[10.5px] text-[#8a9bb0]" aria-live="polite">
                  {gefaellt} von {felder} beurteilt
                </span>
                <span className="flex-1" />
                <button
                  type="button"
                  className={knopf}
                  onClick={() =>
                    setStand((s) => ({
                      ...s,
                      offen: s.offen.filter((x) => x !== schritt.id),
                      urteile: Object.fromEntries(Object.entries(s.urteile).filter(([k]) => !varianten.some((v) => faelle.some((f) => k === zelle(v, f))))),
                    }))
                  }
                >
                  <RotateCcw size={12} /> Urteile dieser Runde löschen
                </button>
                <button type="button" className={knopf} onClick={exportiere} title="Fassungen, Testfälle und deine Urteile als Textdatei">
                  <Download size={12} /> Testprotokoll
                </button>
              </div>

              {/* ——— Die Matrix: je Testfall die Antworten der Fassungen ——— */}
              <div className="space-y-3">
                {faelle.map((fid, nr) => {
                  const f = fall(fid);
                  if (!f) return null;
                  const reihe = verdeckt ? verdeckteReihe(varianten, faelle, fid, schritt.id) : varianten;
                  return (
                    <section key={fid} className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-4 sm:p-5" aria-label={`Testfall ${nr + 1}: ${f.titel}`}>
                      <div className="mb-3 grid gap-3 md:grid-cols-[1.3fr_1fr]">
                        <div>
                          <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.2em] text-[#00b8ff]">
                            Testfall {nr + 1} · {f.titel}
                          </p>
                          <p className="text-[14px] leading-relaxed text-[#f0f0f0]">„{f.eingabe}“</p>
                        </div>
                        <div className="rounded-lg border border-[#12203a] bg-[#080c14] px-3 py-2">
                          <p className="mb-0.5 font-mono text-[9px] uppercase tracking-[0.2em] text-[#7b8da5]">Erwartet</p>
                          <p className="text-[13px] leading-snug text-[#e6eef8]">{f.erwartet}</p>
                          {offen && f.warum && <p className="mt-1 text-[11.5px] leading-snug text-[#8a9bb0]">{f.warum}</p>}
                        </div>
                      </div>
                      <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${reihe.length > 2 ? 200 : 240}px, 1fr))` }}>
                        {reihe.map((vid, stelle) => {
                          const a = inhalt.ausgaben.find((x) => x.variante === vid && x.fall === fid);
                          const v = variante(vid);
                          if (!a || !v) return null;
                          const schluessel = zelle(vid, fid);
                          const urteil = stand.urteile[schluessel];
                          const name = verdeckt ? `Antwort ${stelle + 1}` : v.name;
                          const setze = (wert: boolean) =>
                            setStand((s) => {
                              const urteile = { ...s.urteile };
                              if (urteile[schluessel] === wert) delete urteile[schluessel];
                              else urteile[schluessel] = wert;
                              return { ...s, urteile };
                            });
                          return (
                            <div
                              key={vid}
                              className={`flex flex-col rounded-lg border bg-[#080c14] p-3 transition-colors motion-reduce:transition-none ${
                                urteil === true ? "border-[#3ddc97]/45" : urteil === false ? "border-[#ff6b6b]/45" : "border-[#12203a]"
                              }`}
                            >
                              <p className="mb-1.5 font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#8a9bb0]">{name}</p>
                              <p className="mb-3 flex-1 whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#e6eef8]">{a.text}</p>
                              <div className="flex gap-1.5" role="group" aria-label={`Dein Urteil: ${name}, Testfall ${nr + 1}`}>
                                <button
                                  type="button"
                                  aria-pressed={urteil === true}
                                  onClick={() => setze(true)}
                                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-[12px] transition-colors motion-reduce:transition-none ${
                                    urteil === true ? "border-[#3ddc97] bg-[#3ddc97]/[0.12] text-[#9be8c6]" : "border-[#1a2840] text-[#8a9bb0] hover:border-[#3ddc97]/50 hover:text-[#c9d4e4]"
                                  }`}
                                >
                                  <Check size={12} /> besteht
                                </button>
                                <button
                                  type="button"
                                  aria-pressed={urteil === false}
                                  onClick={() => setze(false)}
                                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-[12px] transition-colors motion-reduce:transition-none ${
                                    urteil === false ? "border-[#ff6b6b] bg-[#ff6b6b]/[0.1] text-[#ff9c9c]" : "border-[#1a2840] text-[#8a9bb0] hover:border-[#ff6b6b]/50 hover:text-[#c9d4e4]"
                                  }`}
                                >
                                  <X size={12} /> besteht nicht
                                </button>
                              </div>
                              {offen && (
                                <p className="ak-auf mt-2.5 border-t border-[#12203a] pt-2 text-[12px] leading-snug text-[#c9d4e4]">
                                  <span className={a.besteht ? "text-[#3ddc97]" : "text-[#ff9c9c]"}>
                                    Redaktion: {a.besteht ? "besteht" : "besteht nicht"}
                                    {verdeckt ? ` · ${v.name}` : ""}.
                                  </span>{" "}
                                  {a.begruendung}
                                  {selbstkontrolle && urteil !== undefined && urteil !== a.besteht && <span className="mt-1 block text-[#f5a524]">Du hast anders geurteilt — lies die Erwartung noch einmal gegen die Antwort.</span>}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
              <p className="mt-2 text-[11px] text-[#7b8da5]">{herkunftszeile(inhalt.herkunft)}</p>

              {/* ——— Bilanz der eigenen Urteile ——— */}
              <section className="mt-4 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Bilanz" aria-live="polite">
                <h4 className="mb-3 text-[13px] font-semibold text-[#f0f0f0]">Bilanz nach deinem Urteil</h4>
                {verdeckt && !offen ? (
                  <p className="text-[12.5px] leading-relaxed text-[#8a9bb0]">Solange du verdeckt bewertest, bleibt die Bilanz zu — sonst wüsstest du, welche Antwort zu welcher Fassung gehört. Schalte „Verdeckt bewerten“ aus oder öffne die Auflösung.</p>
                ) : (
                  <>
                    <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(170px, 1fr))` }}>
                      {zahlen.map((z) => (
                        <div key={z.variante} className="rounded-lg border border-[#12203a] bg-[#080c14] px-3.5 py-3">
                          <p className="text-[12.5px] font-semibold text-[#f0f0f0]">{variante(z.variante)?.name}</p>
                          <p className="mt-0.5 font-mono text-[18px] text-[#f0f0f0]">
                            {z.bestanden} <span className="text-[11px] text-[#8a9bb0]">von {z.faelle} bestanden</span>
                          </p>
                          <div className="mt-2 flex h-[6px] overflow-hidden rounded-full bg-[#101b2c]" aria-hidden>
                            <span className="bg-[#3ddc97]" style={{ width: `${(z.bestanden / z.faelle) * 100}%` }} />
                            <span className="bg-[#ff6b6b]" style={{ width: `${(z.durchgefallen / z.faelle) * 100}%` }} />
                          </div>
                          {z.offen > 0 && <p className="mt-1.5 text-[11px] text-[#8a9bb0]">{z.offen} noch offen</p>}
                        </div>
                      ))}
                    </div>
                    {verloren.length > 0 && (
                      <ul className="mt-3 space-y-1.5">
                        {verloren.map((r) => (
                          <li key={`${r.nach}:${r.fall}`} className="rounded-lg border border-[#f5a524]/40 bg-[#f5a524]/[0.06] px-3 py-2 text-[12.5px] leading-snug text-[#f5c46b]">
                            <strong className="font-semibold">Regression:</strong> „{fall(r.fall)?.titel}“ bestand bei „{variante(r.von)?.name}“ und besteht bei „{variante(r.nach)?.name}“ nicht mehr.
                          </li>
                        ))}
                      </ul>
                    )}
                    {gefaellt === 0 && <p className="mt-3 text-[12.5px] text-[#8a9bb0]">Noch kein Urteil. Lies eine Antwort gegen die Erwartung und entscheide.</p>}
                    {selbstkontrolle && offen && gefaellt > 0 && (
                      <p className={`mt-3 text-[12.5px] ${anders.length === 0 ? "text-[#3ddc97]" : "text-[#f5a524]"}`}>
                        {anders.length === 0 ? "Deine Urteile decken sich mit denen der Redaktion." : `In ${anders.length} ${anders.length === 1 ? "Feld urteilt" : "Feldern urteilt"} die Redaktion anders als du.`}
                      </p>
                    )}
                  </>
                )}
              </section>

              <Aufloesung
                text={schritt.aufloesung}
                offen={offen}
                onOffen={(an) => setStand((s) => ({ ...s, offen: an ? [...new Set([...s.offen, schritt.id])] : s.offen.filter((x) => x !== schritt.id) }))}
              />

              <div className="mt-4 flex justify-end">
                <button type="button" onClick={() => setStand((s) => ({ ...s, schritt: band[index + 1].key }))} className="inline-flex items-center gap-1.5 rounded-lg border border-[#00b8ff]/40 px-4 py-2 text-[13px] text-[#00b8ff] hover:bg-[#00b8ff]/[0.07]">
                  Weiter: {band[index + 1].name} <ChevronRight size={14} />
                </button>
              </div>
            </div>
          );
        })()}

      {stand.schritt === EIGENE && (
        <div className="ak-auf" role="tabpanel">
          <Auftragskarten zeile={`Schritt ${band.length} von ${band.length}`} titel="Eigene Fälle" einfuehrung={inhalt.eigene.einfuehrung} auftrag={inhalt.eigene.auftrag} />
          <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Neuer Testfall">
              <h4 className="mb-3 text-[13px] font-semibold text-[#f0f0f0]">Neuer Testfall</h4>
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const eingabe = neu.eingabe.trim();
                  const erwartet = neu.erwartet.trim();
                  if (!eingabe || !erwartet || stand.eigene.length >= EIGENE_MAX) return;
                  setStand((s) => ({ ...s, eigene: [...s.eigene, { id: `e${Date.now().toString(36)}`, eingabe: eingabe.slice(0, 600), erwartet: erwartet.slice(0, 300) }] }));
                  setNeu({ eingabe: "", erwartet: "" });
                }}
              >
                <div>
                  <label htmlFor="pt-eingabe" className={beschriftung}>
                    Eingabe — was der Prompt zu lesen bekommt
                  </label>
                  <textarea id="pt-eingabe" rows={3} maxLength={600} className={feldKlasse} value={neu.eingabe} onChange={(e) => setNeu((n) => ({ ...n, eingabe: e.target.value }))} placeholder="Erfundene Angaben, keine echten Namen oder Adressen." />
                </div>
                <div>
                  <label htmlFor="pt-erwartet" className={beschriftung}>
                    Erwartet — woran du erkennst, dass die Antwort stimmt
                  </label>
                  <input id="pt-erwartet" maxLength={300} className={feldKlasse} value={neu.erwartet} onChange={(e) => setNeu((n) => ({ ...n, erwartet: e.target.value }))} />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="submit" disabled={!neu.eingabe.trim() || !neu.erwartet.trim() || stand.eigene.length >= EIGENE_MAX} className="inline-flex items-center gap-1.5 rounded-lg bg-[#00b8ff] px-4 py-1.5 text-[13px] font-semibold text-black hover:bg-[#33c7ff] disabled:opacity-50">
                    <ListPlus size={14} /> In die Testliste
                  </button>
                  {inhalt.eigene.beispiel && (
                    <button type="button" className={knopf} onClick={() => setNeu({ eingabe: inhalt.eigene.beispiel?.eingabe ?? "", erwartet: inhalt.eigene.beispiel?.erwartet ?? "" })}>
                      Ein Beispiel einsetzen
                    </button>
                  )}
                </div>
                {stand.eigene.length >= EIGENE_MAX && <p className="text-[12px] text-[#f5a524]">Die Liste fasst {EIGENE_MAX} eigene Fälle.</p>}
              </form>
              <p className="mt-4 border-t border-[#12203a] pt-3 text-[12px] leading-relaxed text-[#8a9bb0]">{inhalt.eigene.grenzen}</p>
            </section>

            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Deine Testliste">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h4 className="text-[13px] font-semibold text-[#f0f0f0]">Deine Testliste</h4>
                <span className="font-mono text-[10.5px] text-[#8a9bb0]">
                  {inhalt.faelle.length} aus der Lektion · {stand.eigene.length} eigene
                </span>
                <span className="flex-1" />
                <button type="button" className={knopf} onClick={exportiere}>
                  <Download size={12} /> Testprotokoll
                </button>
              </div>
              <ol className="space-y-1.5">
                {inhalt.faelle.map((f, i) => (
                  <li key={f.id} className="rounded-lg border border-[#12203a] bg-[#080c14] px-3 py-2">
                    <p className="text-[12.5px] leading-snug text-[#c9d4e4]">
                      <span className="font-mono text-[10px] text-[#7b8da5]">{i + 1} · </span>„{f.eingabe}“
                    </p>
                    <p className="text-[11.5px] text-[#8a9bb0]">Erwartet: {f.erwartet}</p>
                  </li>
                ))}
                {stand.eigene.map((e, i) => (
                  <li key={e.id} className="flex items-start gap-2 rounded-lg border border-[#00b8ff]/30 bg-[#00b8ff]/[0.04] px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[12.5px] leading-snug text-[#e6eef8]">
                        <span className="font-mono text-[10px] text-[#00b8ff]">{inhalt.faelle.length + i + 1} · eigener · </span>„{e.eingabe}“
                      </p>
                      <p className="break-words text-[11.5px] text-[#8a9bb0]">Erwartet: {e.erwartet}</p>
                    </div>
                    <button type="button" onClick={() => setStand((s) => ({ ...s, eigene: s.eigene.filter((x) => x.id !== e.id) }))} className="rounded-md p-1.5 text-[#8a9bb0] hover:text-[#ff6b6b]" aria-label={`Eigenen Testfall ${i + 1} entfernen`}>
                      <Trash2 size={13} />
                    </button>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-[11.5px] leading-relaxed text-[#8a9bb0]">Das Testprotokoll enthält alle Fassungen im Wortlaut, die Testfälle, deine Urteile und für eigene Fälle leere Spalten für Ergebnis, Modell und Datum.</p>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
