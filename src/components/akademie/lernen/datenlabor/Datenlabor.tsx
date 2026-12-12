"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, ChevronRight, CircleAlert, Columns3, Download, FileSpreadsheet, Info, RotateCcw, Scissors, Send, TriangleAlert } from "lucide-react";

import { MERKMALNAME, STANDTEXT, alsBericht, alsZahl, alsZelle, erkenne, lageVon, leseLage, rechne, reihe, type Antwort, type Labor, type Lage } from "@/lib/akademie/lernen/datenlabor";
import type { DatenlaborInhalt } from "@/lib/akademie/lernen/schema";

import { Aufloesung, Auftragskarten, Schrittband, knopf, ladeHerunter, type Schritt } from "../teile/Schritte";

type Teil = { gestrichen: string[]; gefragt: string[] };
type Stand = { v: 1; schritt: string; tabelle: string; lagen: Record<string, Teil>; offen: string[] };

const SYMBOLE = [Columns3, Scissors, FileSpreadsheet, CheckCircle2];
const STANDFARBE = {
  sparsam: "border-[#3ddc97]/40 bg-[#3ddc97]/[0.05] text-[#7be8b8]",
  zuviel: "border-[#f5a524]/40 bg-[#f5a524]/[0.05] text-[#f5c46b]",
  unbeantwortet: "border-[#ff6b6b]/40 bg-[#ff6b6b]/[0.04] text-[#ff9c9c]",
} as const;

function leseStand(roh: unknown, inhalt: DatenlaborInhalt): Stand {
  const o = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : {};
  const labor = inhalt as Labor;
  const schritte = inhalt.schritte.map((s) => s.id);
  const gespeichert = o.lagen && typeof o.lagen === "object" ? (o.lagen as Record<string, unknown>) : {};
  const lagen: Record<string, Teil> = {};
  for (const t of labor.tabellen) {
    // Jede Tabelle beginnt mit ihrem ersten vorbereiteten Stand — oder mit dem, was gespeichert ist.
    const anfang = labor.szenarien.find((v) => v.tabelle === t.id);
    const alt = gespeichert[t.id] && typeof gespeichert[t.id] === "object" ? (gespeichert[t.id] as Record<string, unknown>) : null;
    const lage = leseLage(labor, alt ? { tabelle: t.id, gestrichen: alt.gestrichen, gefragt: alt.gefragt } : { tabelle: t.id, gestrichen: anfang?.gestrichen ?? [], gefragt: anfang?.gefragt ?? [] });
    lagen[t.id] = { gestrichen: lage.gestrichen, gefragt: lage.gefragt };
  }
  return {
    v: 1,
    schritt: schritte.includes(o.schritt as string) ? (o.schritt as string) : schritte[0],
    tabelle: labor.tabellen.some((t) => t.id === o.tabelle) ? (o.tabelle as string) : labor.szenarien[0].tabelle,
    lagen,
    offen: Array.isArray(o.offen) ? o.offen.filter((x): x is string => typeof x === "string" && schritte.includes(x)) : [],
  };
}

/** Das Ergebnis einer Frage: je Gruppe eine Zeile mit Balken — oder der Satz, warum es keines gibt. */
function Antwortkarte({ x }: { x: Antwort }) {
  const a = x.auswertung;
  const r = x.rechnung;
  const groesste = r ? Math.max(1, ...r.zeilen.map((z) => Math.abs(z.wert))) : 1;
  const richtig = a.gruppe.length > 0 ? `${x.richtig.zeilen.map((z) => `${z.gruppe.join(" · ")} ${alsZahl(z.wert, a.einheit)}`).join(", ")} — zusammen ${alsZahl(x.richtig.gesamt, a.einheit)}` : alsZahl(x.richtig.gesamt, a.einheit);
  return (
    <div data-antwort={a.id} data-moeglich={x.moeglich ? 1 : 0} data-stimmt={x.stimmt ? 1 : 0} data-gesamt={r ? r.gesamt : ""} className="rounded-lg border border-[#12203a] bg-[#080c14] p-4">
      <p className="text-[13px] font-semibold text-[#f0f0f0]">{a.kurz}</p>
      <p className="mt-0.5 text-[12px] leading-snug text-[#a8b6c8]">{a.frage}</p>
      {!r ? (
        <p className="mt-3 flex items-start gap-2 text-[12.5px] leading-relaxed text-[#ff9c9c]">
          <CircleAlert size={14} className="mt-0.5 shrink-0" />
          <span>
            Nicht zu beantworten: Es {x.fehlt.length === 1 ? "fehlt" : "fehlen"} {reihe(x.fehlt.map((s) => s.label))}.
          </span>
        </p>
      ) : (
        <>
          {a.gruppe.length === 0 ? (
            <p className="mt-3 font-mono text-[20px] text-[#f0f0f0]" data-wert={r.gesamt}>
              {alsZahl(r.gesamt, a.einheit)}
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {r.zeilen.map((z) => (
                <li key={z.gruppe.join("|")} data-gruppe={z.gruppe.join(" · ")} data-wert={z.wert}>
                  <p className="flex items-baseline justify-between gap-3 text-[12.5px]">
                    <span className="text-[#c9d4e4]">{z.gruppe.join(" · ")}</span>
                    <span className="font-mono text-[#f0f0f0]">{alsZahl(z.wert, a.einheit)}</span>
                  </p>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#12203a]" aria-hidden>
                    <div className={`h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none ${x.stimmt ? "bg-[#00b8ff]" : "bg-[#f5a524]"}`} style={{ width: `${(Math.abs(z.wert) / groesste) * 100}%` }} />
                  </div>
                </li>
              ))}
              <li className="flex items-baseline justify-between gap-3 border-t border-[#12203a] pt-2 text-[12.5px]" data-zusammen={r.gesamt}>
                <span className="text-[#a8b6c8]">Zusammen</span>
                <span className="font-mono text-[#f0f0f0]">{alsZahl(r.gesamt, a.einheit)}</span>
              </li>
            </ul>
          )}
          {r.doppelt > 0 && (
            <p className="mt-2 text-[11.5px] leading-snug text-[#8a9bb0]">
              {r.doppelt === 1 ? "Eine doppelte Zeile ist" : `${r.doppelt} doppelte Zeilen sind`} erkannt und nicht mitgezählt.
            </p>
          )}
          {!x.stimmt && (
            <p className="mt-3 flex items-start gap-2 text-[12.5px] leading-relaxed text-[#ff9c9c]">
              <CircleAlert size={14} className="mt-0.5 shrink-0" />
              <span>Das stimmt so nicht. Mit allen nötigen Spalten: {richtig}.</span>
            </p>
          )}
        </>
      )}
      {a.hinweis && (
        <p className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-[#f5c46b]">
          <TriangleAlert size={13} className="mt-0.5 shrink-0" />
          <span>{a.hinweis}</span>
        </p>
      )}
    </div>
  );
}

/**
 * Das Datenlabor einer Lektion.
 *
 * Links die Entscheidungen: welche Fragen gestellt sind und welche Spalten
 * hinausgehen. Rechts, was daraus folgt: die Tabelle, wie sie hinausgeht,
 * die Auswertung und die Prüfung — in ganzen Sätzen. Mehrere Tabellen und
 * vorbereitete Stände lassen sich laden; der Stand lässt sich als Textdatei
 * mitnehmen.
 */
export function Datenlabor({ inhalt, gespeichert, onStand, titel }: { inhalt: DatenlaborInhalt; gespeichert: unknown; onStand: (daten: unknown) => void; titel: string }) {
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
  const lage: Lage = { tabelle: stand.tabelle, ...stand.lagen[stand.tabelle] };
  const e = rechne(labor, lage);
  const t = e.tabelle;
  const geladen = erkenne(labor, e.lage);
  const gestellt = e.antworten.filter((x) => x.gefragt);
  const fehler = e.befunde.filter((b) => b.stufe === "fehler");
  const hinweise = e.befunde.filter((b) => b.stufe === "hinweis");

  /** Wechselt den Schritt — und mit ihm die Tabelle, wenn der Schritt an einer anderen arbeitet. Die Lage jeder Tabelle bleibt stehen. */
  const zuSchritt = (key: string) =>
    setStand((s) => {
      const ziel = inhalt.schritte.find((x) => x.id === key);
      return { ...s, schritt: key, tabelle: ziel?.tabelle && labor.tabellen.some((x) => x.id === ziel.tabelle) ? ziel.tabelle : s.tabelle };
    });
  const setze = (teil: (alt: Teil) => Teil) => setStand((s) => ({ ...s, lagen: { ...s.lagen, [s.tabelle]: teil(s.lagen[s.tabelle]) } }));
  const schalte = (liste: "gestrichen" | "gefragt", key: string) => setze((alt) => ({ ...alt, [liste]: alt[liste].includes(key) ? alt[liste].filter((k) => k !== key) : [...alt[liste], key] }));
  const lade = (id: string) => {
    const v = labor.szenarien.find((x) => x.id === id);
    if (!v) return;
    const l = lageVon(labor, v);
    setStand((s) => ({ ...s, tabelle: l.tabelle, lagen: { ...s.lagen, [l.tabelle]: { gestrichen: l.gestrichen, gefragt: l.gefragt } } }));
  };

  return (
    <div aria-label={`Datenlabor: ${titel}`}>
      <p className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#f5a524]/35 bg-[#f5a524]/[0.05] px-4 py-3 text-[12.5px] leading-relaxed text-[#f5c46b]">
        <Info size={15} className="mt-0.5 shrink-0" />
        <span>{inhalt.hinweis}</span>
      </p>

      {band.length > 1 && <Schrittband schritte={band} aktiv={schritt.id} onWahl={zuSchritt} label="Schritte im Datenlabor" />}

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
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#12203a] pt-3 text-[12.5px] text-[#c9d4e4]">
            {labor.tabellen.length > 1 && (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tabelle wählen">
                {labor.tabellen.map((x) => (
                  <button
                    key={x.id}
                    type="button"
                    aria-pressed={x.id === t.id}
                    onClick={() => setStand((s) => ({ ...s, tabelle: x.id }))}
                    className={`rounded-lg border px-2.5 py-1 text-[12px] transition-colors motion-reduce:transition-none ${x.id === t.id ? "border-[#00b8ff]/60 bg-[#00b8ff]/[0.07] text-[#f0f0f0]" : "border-[#1a2840] text-[#c9d4e4] hover:border-[#33496b]"}`}
                  >
                    {x.titel}
                  </button>
                ))}
              </div>
            )}
            <span className="min-w-0 flex-1 basis-full leading-snug text-[#a8b6c8] sm:basis-0">{t.beschreibung}</span>
          </div>
        </section>

        <div className="grid items-start gap-4 lg:grid-cols-[1fr_1.2fr]">
          {/* ——— Die Entscheidungen ——— */}
          <div className="min-w-0 space-y-4">
            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Fragen">
              <fieldset>
                <legend className="text-[13px] font-semibold text-[#f0f0f0]">Was gefragt ist</legend>
                <p className="mt-1 text-[12px] leading-snug text-[#a8b6c8]">Der Zweck bestimmt, welche Spalten gebraucht werden.</p>
                <ul className="mt-3 space-y-2">
                  {e.antworten.map((x) => (
                    <li key={x.auswertung.id} data-frage={x.auswertung.id} data-gefragt={x.gefragt ? 1 : 0}>
                      <label className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-2.5 transition-colors motion-reduce:transition-none ${x.gefragt ? "border-[#00b8ff]/45 bg-[#00b8ff]/[0.05]" : "border-[#12203a] bg-[#080c14] hover:border-[#33496b]"}`}>
                        <input type="checkbox" checked={x.gefragt} onChange={() => schalte("gefragt", x.auswertung.id)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#00b8ff]" />
                        <span className="min-w-0">
                          <span className="block text-[13px] font-semibold text-[#f0f0f0]">{x.auswertung.kurz}</span>
                          <span className="block text-[12px] leading-snug text-[#a8b6c8]">{x.auswertung.frage}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
            </section>

            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Spalten">
              <fieldset>
                <legend className="text-[13px] font-semibold text-[#f0f0f0]">Welche Spalten hinausgehen</legend>
                <p className="mt-1 text-[12px] leading-snug text-[#a8b6c8]">Ein Haken heißt: Die Spalte geht mit. Ohne Haken ist sie gestrichen.</p>
                <ul className="mt-3 space-y-2">
                  {t.spalten.map((s, i) => {
                    const bleibt = !e.lage.gestrichen.includes(s.key);
                    return (
                      <li key={s.key} data-spalte={s.key} data-bleibt={bleibt ? 1 : 0}>
                        <label className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-2.5 transition-colors motion-reduce:transition-none ${bleibt ? "border-[#1a2840] bg-[#080c14] hover:border-[#33496b]" : "border-[#12203a] bg-transparent hover:border-[#33496b]"}`}>
                          <input type="checkbox" checked={bleibt} onChange={() => schalte("gestrichen", s.key)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#00b8ff]" />
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className={`text-[13px] font-semibold ${bleibt ? "text-[#f0f0f0]" : "text-[#8a9bb0] line-through"}`}>{s.label}</span>
                              {s.merkmal && <span className="rounded-full border border-[#f5a524]/60 px-2 py-px text-[10.5px] text-[#f5c46b]">{MERKMALNAME[s.merkmal]}</span>}
                            </span>
                            <span className="mt-0.5 block break-words text-[12px] leading-snug text-[#a8b6c8]">
                              z. B. {alsZelle(t.zeilen[0][i], s)}
                              {s.erklaerung ? ` · ${s.erklaerung}` : ""}
                            </span>
                          </span>
                          <span className={`shrink-0 font-mono text-[10.5px] ${bleibt ? "text-[#8ad8ff]" : "text-[#8a9bb0]"}`}>{bleibt ? "geht hinaus" : "gestrichen"}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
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

          {/* ——— Was daraus folgt ——— */}
          <div className="min-w-0 space-y-4">
            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Was hinausgeht" aria-live="polite">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-[13px] font-semibold text-[#f0f0f0]">Was hinausgeht</h4>
                <span className="font-mono text-[11px] text-[#8a9bb0]" data-bleiben={e.zahlen.bleiben} data-heikel={e.zahlen.heikelBleibt}>
                  {e.zahlen.bleiben} von {e.zahlen.spalten} Spalten · {e.zahlen.heikelBleibt === 0 ? "keine heikle" : e.zahlen.heikelBleibt === 1 ? "eine heikle" : `${e.zahlen.heikelBleibt} heikle`}
                </span>
              </div>
              <p className="mt-1 flex items-start gap-1.5 text-[12px] leading-snug text-[#a8b6c8]">
                <Send size={12} className="mt-0.5 shrink-0" />
                <span>Ziel: {t.ziel}</span>
              </p>
              {e.bleibt.length === 0 ? (
                <p className="mt-3 rounded-lg border border-dashed border-[#1a2840] px-4 py-5 text-center text-[12.5px] text-[#a8b6c8]">Es geht nichts hinaus — jede Spalte ist gestrichen.</p>
              ) : (
                <div className="mt-3 overflow-x-auto rounded-lg border border-[#12203a] focus-visible:border-[#00b8ff]/70 focus-visible:outline-none" role="region" aria-label="Die Tabelle, wie sie hinausgeht" tabIndex={0}>
                  <table className="w-full border-collapse text-left text-[12.5px]" data-ausgang>
                    <caption className="sr-only">
                      {e.zahlen.zeilen} {e.zahlen.zeilen === 1 ? t.zeile.eins : t.zeile.viele} mit {e.bleibt.length === 1 ? "der Spalte" : "den Spalten"} {reihe(e.bleibt.map((s) => s.label))}
                    </caption>
                    <thead>
                      <tr className="border-b border-[#12203a] bg-[#080c14]">
                        {e.ausgang.spalten.map((s) => (
                          <th key={s.key} scope="col" className={`whitespace-nowrap px-3 py-2 font-semibold ${s.merkmal ? "text-[#f5c46b]" : "text-[#f0f0f0]"} ${s.art === "zahl" ? "text-right" : ""}`}>
                            {s.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {e.ausgang.zeilen.map((z, i) => (
                        <tr key={i} className="border-b border-[#12203a] last:border-b-0">
                          {z.map((c, j) => (
                            <td key={j} className={`whitespace-nowrap px-3 py-1.5 text-[#c9d4e4] ${e.ausgang.spalten[j].art === "zahl" ? "text-right font-mono" : ""}`}>
                              {alsZelle(c, e.ausgang.spalten[j])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="mt-2.5 text-[12px] leading-snug text-[#a8b6c8]" data-gestrichen={e.gestrichen.map((s) => s.key).join(",")}>
                Gestrichen: {e.gestrichen.length ? reihe(e.gestrichen.map((s) => s.label)) : "nichts"}.
              </p>
            </section>

            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Auswertung" aria-live="polite">
              <h4 className="mb-3 text-[13px] font-semibold text-[#f0f0f0]">Was sich damit beantworten lässt</h4>
              {gestellt.length === 0 ? (
                <p className="text-[12.5px] leading-relaxed text-[#a8b6c8]">Es ist keine Frage gestellt.</p>
              ) : (
                <div className="space-y-3">
                  {gestellt.map((x) => (
                    <Antwortkarte key={x.auswertung.id} x={x} />
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Prüfung" aria-live="polite">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-[13px] font-semibold text-[#f0f0f0]">Prüfung</h4>
                <span className="flex-1" />
                <button
                  type="button"
                  className={knopf}
                  title="Fragen, Tabelle, Auswertung und Prüfung dieses Stands als Textdatei"
                  onClick={() => ladeHerunter(inhalt.export.datei, alsBericht({ titel, ergebnis: e, hinweise: inhalt.grenzen, datum: new Date().toISOString().slice(0, 10) }), "text/markdown;charset=utf-8")}
                >
                  <Download size={12} /> {inhalt.export.knopf}
                </button>
              </div>
              <div className={`mt-3 rounded-lg border px-4 py-3 ${STANDFARBE[e.stand]}`} data-stand={e.stand}>
                <p className="text-[13.5px] font-semibold">{STANDTEXT[e.stand].titel}</p>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-[#c9d4e4]">{STANDTEXT[e.stand].text}</p>
              </div>
              {e.befunde.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {[...fehler, ...hinweise].map((b, i) => (
                    <li key={i} data-befund={b.art} data-stufe={b.stufe} className={`flex items-start gap-2 text-[12.5px] leading-relaxed ${b.stufe === "fehler" ? "text-[#ff9c9c]" : "text-[#f5c46b]"}`}>
                      {b.stufe === "fehler" ? <CircleAlert size={14} className="mt-0.5 shrink-0" /> : <TriangleAlert size={14} className="mt-0.5 shrink-0" />}
                      <span>{b.text}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-[11.5px] leading-snug text-[#8a9bb0]">Geprüft wird mit festen Regeln an den Zeilen dieser Tabelle. Die Daten sind erfunden; es rechnet kein KI-Modell.</p>
            </section>

          </div>
        </div>

        <Aufloesung text={schritt.aufloesung} offen={offen} onOffen={(an) => setStand((s) => ({ ...s, offen: an ? [...new Set([...s.offen, schritt.id])] : s.offen.filter((v) => v !== schritt.id) }))} />

        {index < band.length - 1 && (
          <div className="mt-4 flex justify-end">
            <button type="button" onClick={() => zuSchritt(band[index + 1].key)} className="inline-flex items-center gap-1.5 rounded-lg border border-[#00b8ff]/40 px-4 py-2 text-[13px] text-[#00b8ff] hover:bg-[#00b8ff]/[0.07]">
              Weiter: {band[index + 1].name} <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
