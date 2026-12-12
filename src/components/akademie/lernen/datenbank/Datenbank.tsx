"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, CircleAlert, Database, Download, GitBranch, History, Info, KeyRound, Link2, Play, RotateCcw, Table2, Undo2 } from "lucide-react";

import { ABFRAGE_MAX, ZEILEN_MAX, alsProtokoll, alsSchema, alsZelle, berechne, entwurfVon, erkenne, lageVon, leseLage, type Bild, type Ergebnis, type Labor, type Lage, type Wert } from "@/lib/akademie/lernen/datenbank";
import type { DatenbankInhalt } from "@/lib/akademie/lernen/schema";

import { Aufloesung, Auftragskarten, Schrittband, knopf, ladeHerunter, type Schritt } from "../teile/Schritte";
import { ladeSqlite, type Sqlite } from "./sqlite";

type Teil = { angewandt: string[]; abfrage: string; gelaufen: string | null };
type Stand = { v: 1; schritt: string; entwurf: string; lagen: Record<string, Teil>; offen: string[] };
type Motor = { art: "laedt" } | { art: "da"; sqlite: Sqlite } | { art: "fehler"; text: string };

const SYMBOLE = [Table2, GitBranch, History, Database];

function leseStand(roh: unknown, inhalt: DatenbankInhalt): Stand {
  const o = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : {};
  const labor = inhalt as Labor;
  const schritte = inhalt.schritte.map((s) => s.id);
  const gespeichert = o.lagen && typeof o.lagen === "object" ? (o.lagen as Record<string, unknown>) : {};
  const lagen: Record<string, Teil> = {};
  for (const e of labor.entwuerfe) {
    // Jeder Entwurf beginnt mit seinem ersten vorbereiteten Stand — oder mit dem, was gespeichert ist.
    const anfang = labor.szenarien.find((v) => v.entwurf === e.id);
    const alt = gespeichert[e.id] && typeof gespeichert[e.id] === "object" ? (gespeichert[e.id] as Record<string, unknown>) : null;
    const lage = leseLage(labor, alt ? { entwurf: e.id, ...alt } : { entwurf: e.id, angewandt: anfang?.angewandt ?? [], abfrage: anfang?.abfrage ?? "", gelaufen: anfang?.gelaufen ?? null });
    lagen[e.id] = { angewandt: lage.angewandt, abfrage: lage.abfrage, gelaufen: lage.gelaufen };
  }
  const schritt = schritte.includes(o.schritt as string) ? (o.schritt as string) : schritte[0];
  return {
    v: 1,
    schritt,
    entwurf: labor.entwuerfe.some((e) => e.id === o.entwurf) ? (o.entwurf as string) : labor.szenarien[0].entwurf,
    lagen,
    offen: Array.isArray(o.offen) ? o.offen.filter((x): x is string => typeof x === "string" && schritte.includes(x)) : [],
  };
}

/** Eine Tabelle mit Zeilen aus der Datenbank. Ein leerer Wert steht als ∅ da — er ist etwas anderes als ein leerer Text. */
function Raster({ spalten, zeilen, name, marke }: { spalten: string[]; zeilen: Wert[][]; name: string; marke: Record<string, string | number> }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-[#12203a] focus-visible:border-[#00b8ff]/70 focus-visible:outline-none" role="region" aria-label={name} tabIndex={0}>
      <table className="w-full border-collapse text-left text-[12.5px]" {...marke}>
        <thead>
          <tr className="border-b border-[#1a2840] bg-[#080c14] font-mono text-[11px] text-[#8ad8ff]">
            {spalten.map((s, i) => (
              <th key={`${s}-${i}`} scope="col" className="whitespace-nowrap px-3 py-1.5 font-normal">
                {s}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {zeilen.map((z, i) => (
            <tr key={i} className="border-b border-[#12203a] last:border-b-0">
              {z.map((w, j) => (
                <td key={j} className={`whitespace-nowrap px-3 py-1.5 ${w === null ? "text-[#7b8da5]" : "text-[#e6eef8]"}`}>
                  {w === null ? <abbr title="leer (NULL)">∅</abbr> : alsZelle(w)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {zeilen.length === 0 && <p className="px-3 py-2 text-[12.5px] text-[#8a9bb0]">Keine Zeile.</p>}
    </div>
  );
}

/** Das Ergebnis einer Abfrage: die Zeilen — oder der Satz, warum es keine gibt. */
function Ergebnisbild({ e }: { e: Ergebnis }) {
  if (!e.ok)
    return (
      <p data-fehler className="flex items-start gap-2 text-[12.5px] leading-relaxed text-[#ff9c9c]">
        <CircleAlert size={14} className="mt-0.5 shrink-0" />
        <span>{e.fehler}</span>
      </p>
    );
  return (
    <>
      <Raster spalten={e.spalten} zeilen={e.zeilen} name="Das Ergebnis der Abfrage" marke={{ "data-ergebnis": "", "data-zeilen": e.zeilen.length }} />
      <p className="mt-2 font-mono text-[10.5px] text-[#8a9bb0]">
        {e.zeilen.length === 1 ? "1 Zeile" : `${e.zeilen.length} Zeilen`}
        {e.mehr && ` — gezeigt sind die ersten ${ZEILEN_MAX}`}
      </p>
    </>
  );
}

/**
 * Das Datenbank-Labor: links das Schema, die Tabellen mit ihrem Inhalt und die
 * vorbereiteten Änderungen; rechts das Abfragefeld, das Ergebnis und die Aufgabe.
 * SQLite wird einmal vom eigenen Server geladen; die Datenbank einer Lage entsteht
 * danach jedes Mal neu aus der Lektionsdatei.
 */
export function Datenbank({ inhalt, gespeichert, onStand, titel }: { inhalt: DatenbankInhalt; gespeichert: unknown; onStand: (daten: unknown) => void; titel: string }) {
  const [stand, setStand] = useState<Stand>(() => leseStand(gespeichert, inhalt));
  const erster = useRef(true);
  useEffect(() => {
    if (erster.current) {
      erster.current = false;
      return;
    }
    onStand(stand);
  }, [stand, onStand]);

  const [motor, setMotor] = useState<Motor>({ art: "laedt" });
  const [versuch, setVersuch] = useState(0);
  useEffect(() => {
    let weg = false;
    ladeSqlite().then(
      (sqlite) => {
        if (!weg) setMotor({ art: "da", sqlite });
      },
      (e: unknown) => {
        if (!weg) setMotor({ art: "fehler", text: e instanceof Error ? e.message : "SQLite ließ sich nicht laden." });
      }
    );
    return () => {
      weg = true;
    };
  }, [versuch]);

  const labor = inhalt as Labor;
  const band: Schritt[] = inhalt.schritte.map((s, i) => ({ key: s.id, name: s.titel, kurz: s.kurz, Symbol: SYMBOLE[i % SYMBOLE.length] }));
  const index = Math.max(0, inhalt.schritte.findIndex((s) => s.id === stand.schritt));
  const schritt = inhalt.schritte[index];
  const offen = stand.offen.includes(schritt.id);
  const entwurf = entwurfVon(labor, stand.entwurf);
  const teil = stand.lagen[entwurf.id];
  const lage: Lage = useMemo(() => ({ entwurf: entwurf.id, angewandt: teil.angewandt, abfrage: teil.abfrage, gelaufen: teil.gelaufen }), [entwurf.id, teil.angewandt, teil.abfrage, teil.gelaufen]);
  const geladen = erkenne(labor, lage);
  // Die Aufgabe eines Schritts gilt an seinem Entwurf; wer den Entwurf wechselt, sieht sie nicht an der falschen Datenbank gemessen.
  const aufgabe = schritt.aufgabe && schritt.entwurf === entwurf.id ? schritt.aufgabe : null;

  // Das Bild der Lage: Die Datenbank wird aufgebaut, befragt und wieder geschlossen. Was im Feld steht, ändert es nicht — erst das Ausführen.
  const sqlite = motor.art === "da" ? motor.sqlite : null;
  const bild = useMemo<{ bild: Bild } | { fehler: string } | null>(() => {
    if (!sqlite) return null;
    try {
      return { bild: berechne(() => new sqlite.Database(), labor, { entwurf: entwurf.id, angewandt: teil.angewandt, abfrage: "", gelaufen: teil.gelaufen }, aufgabe) };
    } catch (e) {
      return { fehler: e instanceof Error ? e.message : String(e) };
    }
  }, [sqlite, labor, entwurf.id, teil.angewandt, teil.gelaufen, aufgabe]);
  const b = bild && "bild" in bild ? bild.bild : null;

  /** Wechselt den Schritt — und mit ihm den Entwurf, an dem er arbeitet. Die Lage jedes Entwurfs bleibt stehen. */
  const zuSchritt = (key: string) =>
    setStand((s) => {
      const ziel = inhalt.schritte.find((x) => x.id === key);
      return { ...s, schritt: key, entwurf: ziel && labor.entwuerfe.some((e) => e.id === ziel.entwurf) ? ziel.entwurf : s.entwurf };
    });
  const setze = (aendere: (alt: Teil) => Teil) => setStand((s) => ({ ...s, lagen: { ...s.lagen, [s.entwurf]: aendere(s.lagen[s.entwurf]) } }));
  const lade = (id: string) => {
    const v = labor.szenarien.find((x) => x.id === id);
    if (!v) return;
    const l = lageVon(v);
    setStand((s) => ({ ...s, entwurf: l.entwurf, lagen: { ...s.lagen, [l.entwurf]: { angewandt: l.angewandt, abfrage: l.abfrage, gelaufen: l.gelaufen } } }));
  };
  const fuehreAus = () => setze((alt) => (alt.abfrage.trim() === "" ? alt : { ...alt, gelaufen: alt.abfrage }));
  const veraltet = teil.gelaufen !== null && teil.abfrage !== teil.gelaufen;

  return (
    <div aria-label={`Datenbank-Labor: ${titel}`} data-sqlite={motor.art}>
      <p className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#f5a524]/35 bg-[#f5a524]/[0.05] px-4 py-3 text-[12.5px] leading-relaxed text-[#f5c46b]">
        <Info size={15} className="mt-0.5 shrink-0" />
        <span>{inhalt.hinweis}</span>
      </p>

      {band.length > 1 && <Schrittband schritte={band} aktiv={schritt.id} onWahl={zuSchritt} label="Schritte im Datenbank-Labor" />}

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
            <button type="button" className={knopf} onClick={() => lade((labor.szenarien.find((v) => v.entwurf === entwurf.id) ?? labor.szenarien[0]).id)} title="Den ersten vorbereiteten Stand dieses Entwurfs laden">
              <RotateCcw size={12} /> Zurücksetzen
            </button>
          </div>
          <p className="mt-2.5 text-[12.5px] leading-snug text-[#a8b6c8]" data-geladen={geladen?.id ?? ""}>
            {geladen ? geladen.beschreibung : "Ein eigener Stand — keiner der vorbereiteten."}
          </p>
          {labor.entwuerfe.length > 1 && (
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-[#12203a] pt-3 text-[12.5px] text-[#c9d4e4]">
              <span className="text-[#8a9bb0]">Entwurf</span>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Entwurf wählen">
                {labor.entwuerfe.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    aria-pressed={e.id === entwurf.id}
                    onClick={() => setStand((s) => ({ ...s, entwurf: e.id }))}
                    className={`rounded-lg border px-3 py-1 text-[12px] transition-colors motion-reduce:transition-none ${e.id === entwurf.id ? "border-[#00b8ff] bg-[#00b8ff]/10 text-[#f0f0f0]" : "border-[#1a2840] text-[#c9d4e4] hover:border-[#33496b]"}`}
                  >
                    {e.titel}
                  </button>
                ))}
              </div>
              <span className="basis-full text-[12px] leading-snug text-[#a8b6c8] sm:basis-0 sm:flex-1">{entwurf.beschreibung}</span>
            </div>
          )}
        </section>

        {motor.art !== "da" && (
          <div className={`mb-4 rounded-xl border px-5 py-4 text-[12.5px] leading-relaxed ${motor.art === "fehler" ? "border-[#ff6b6b]/40 bg-[#ff6b6b]/[0.04] text-[#ff9c9c]" : "border-[#1a2840] bg-[#0c1520] text-[#a8b6c8]"}`} role="status">
            {motor.art === "laedt" ? (
              "Die Datenbank wird geladen — einmal, vom Server der Academy."
            ) : (
              <>
                <p>Die Datenbank ließ sich in diesem Browser nicht starten ({motor.text}). Die Textfassung dieser Lektion enthält alle Tabellen und Abfragen mit ihren Ergebnissen.</p>
                <button
                  type="button"
                  className={`${knopf} mt-3`}
                  onClick={() => {
                    setMotor({ art: "laedt" });
                    setVersuch((n) => n + 1);
                  }}
                >
                  <RotateCcw size={12} /> Noch einmal versuchen
                </button>
              </>
            )}
          </div>
        )}
        {bild && "fehler" in bild && (
          <p className="mb-4 rounded-xl border border-[#ff6b6b]/40 bg-[#ff6b6b]/[0.04] px-5 py-4 text-[12.5px] leading-relaxed text-[#ff9c9c]" role="alert">
            Die Datenbank dieses Entwurfs ließ sich nicht aufbauen: {bild.fehler}
          </p>
        )}

        <div className="grid items-start gap-4 lg:grid-cols-[1fr_1.1fr]">
          {/* ——— Schema, Tabellen, Änderungen ——— */}
          <div className="min-w-0 space-y-4">
            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Schema">
              <h4 className="mb-1 text-[13px] font-semibold text-[#f0f0f0]">Schema und Inhalt</h4>
              <p className="mb-3 text-[12px] leading-snug text-[#a8b6c8]">So ist jede Tabelle angelegt — und das steht gerade in ihr.</p>
              <div className="space-y-5">
                {entwurf.tabellen.map((t) => {
                  const jetzt = b?.tabellen.find((x) => x.tabelle.name === t.name);
                  return (
                    <div key={t.name} data-tabelle={t.name}>
                      <p className="font-mono text-[13px] text-[#f0f0f0]">{t.name}</p>
                      {t.beschreibung && <p className="mt-0.5 text-[12px] leading-snug text-[#a8b6c8]">{t.beschreibung}</p>}
                      <ul className="mt-2 space-y-1">
                        {t.spalten.map((s) => (
                          <li key={s.name} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[12.5px]">
                            <code className="font-mono text-[#8ad8ff]">{s.name}</code>
                            <span className="font-mono text-[10.5px] text-[#8a9bb0]">{s.typ === "zahl" ? "Zahl" : "Text"}</span>
                            {s.schluessel && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#f5a524]/40 px-1.5 py-px text-[10.5px] text-[#f5c46b]">
                                <KeyRound size={10} /> Schlüssel
                              </span>
                            )}
                            {s.verweis && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#3ddc97]/40 px-1.5 py-px text-[10.5px] text-[#7be8b8]" data-verweis={`${t.name}.${s.name}>${s.verweis.tabelle}.${s.verweis.spalte}`}>
                                <Link2 size={10} /> verweist auf {s.verweis.tabelle}.{s.verweis.spalte}
                              </span>
                            )}
                            {s.leer && <span className="text-[10.5px] text-[#8a9bb0]">darf leer sein</span>}
                            {s.erklaerung && <span className="basis-full text-[11.5px] leading-snug text-[#8a9bb0]">{s.erklaerung}</span>}
                          </li>
                        ))}
                      </ul>
                      <pre data-schema={t.name} tabIndex={0} aria-label={`Die Anweisung, mit der ${t.name} angelegt ist`} className="mt-2.5 overflow-x-auto rounded-lg border border-[#12203a] bg-[#05080e] p-3 font-mono text-[12px] leading-relaxed text-[#c9e6ff] focus:border-[#00b8ff] focus:outline-none">
                        <code>{alsSchema(t)}</code>
                      </pre>
                      <div className="mt-2.5" aria-live="polite">
                        {jetzt ? <Raster spalten={t.spalten.map((s) => s.name)} zeilen={jetzt.zeilen} name={`Der Inhalt von ${t.name}`} marke={{ "data-inhalt": t.name, "data-zeilen": jetzt.zeilen.length }} /> : <p className="text-[12.5px] text-[#8a9bb0]">Der Inhalt erscheint, sobald die Datenbank geladen ist.</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {entwurf.aenderungen.length > 0 && (
              <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Änderungen">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <h4 className="text-[13px] font-semibold text-[#f0f0f0]">Vorbereitete Änderungen</h4>
                  <span className="flex-1" />
                  <button type="button" className={knopf} disabled={teil.angewandt.length === 0} onClick={() => setze((alt) => ({ ...alt, angewandt: alt.angewandt.slice(0, -1) }))}>
                    <Undo2 size={12} /> Letzte zurücknehmen
                  </button>
                </div>
                <p className="mb-3 text-[12px] leading-snug text-[#a8b6c8]">Geschrieben wird hier nur mit diesen Anweisungen. Die Datenbank wird danach aus dem Anfang und allen ausgeführten Änderungen neu aufgebaut.</p>
                <ul className="space-y-2.5">
                  {entwurf.aenderungen.map((a) => {
                    const stelle = teil.angewandt.indexOf(a.id);
                    const ausgang = b?.verlauf.find((s) => s.aenderung.id === a.id);
                    return (
                      <li key={a.id} data-aenderung={a.id} data-angewandt={stelle >= 0 ? 1 : 0} data-ok={ausgang ? (ausgang.ok ? 1 : 0) : ""} className={`rounded-lg border px-3.5 py-3 ${stelle < 0 ? "border-[#12203a] bg-[#080c14]" : ausgang && !ausgang.ok ? "border-[#ff6b6b]/45 bg-[#ff6b6b]/[0.04]" : "border-[#3ddc97]/40 bg-[#3ddc97]/[0.04]"}`}>
                        <div className="flex flex-wrap items-start gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-semibold text-[#f0f0f0]">{a.titel}</p>
                            <p className="text-[12px] leading-snug text-[#a8b6c8]">{a.beschreibung}</p>
                          </div>
                          <button type="button" className={knopf} disabled={stelle >= 0} aria-label={`${a.titel} ausführen`} onClick={() => setze((alt) => (alt.angewandt.includes(a.id) ? alt : { ...alt, angewandt: [...alt.angewandt, a.id] }))}>
                            <Play size={11} /> {stelle >= 0 ? `Ausgeführt (${stelle + 1}.)` : "Ausführen"}
                          </button>
                        </div>
                        <pre className="mt-2 whitespace-pre-wrap break-words rounded-md border border-[#12203a] bg-[#05080e] p-2.5 font-mono text-[11.5px] leading-relaxed text-[#c9e6ff]">
                          <code>{a.sql.join("\n")}</code>
                        </pre>
                        {ausgang && (
                          <p aria-live="polite" className={`mt-2 flex items-start gap-1.5 text-[12.5px] leading-snug ${ausgang.ok ? "text-[#7be8b8]" : "text-[#ff9c9c]"}`}>
                            {ausgang.ok ? <CheckCircle2 size={13} className="mt-0.5 shrink-0" /> : <CircleAlert size={13} className="mt-0.5 shrink-0" />}
                            <span>{ausgang.ok ? (ausgang.zeilen === 1 ? "Ausgeführt: eine Zeile berührt." : `Ausgeführt: ${ausgang.zeilen} Zeilen berührt.`) : `Abgelehnt, nichts hat sich geändert. ${ausgang.fehler}`}</span>
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </div>

          {/* ——— Abfrage, Ergebnis, Aufgabe ——— */}
          <div className="min-w-0 space-y-4">
            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Abfrage">
              <label htmlFor="db-abfrage" className="block text-[13px] font-semibold text-[#f0f0f0]">
                Abfrage
              </label>
              <p id="db-abfrage-hilfe" className="mb-2.5 mt-1 text-[12px] leading-snug text-[#a8b6c8]">
                Eine Anweisung, die mit SELECT beginnt. Ausführen mit dem Knopf oder mit Strg + Enter.
              </p>
              {entwurf.abfragen.length > 0 && (
                <div className="mb-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Vorbereitete Abfrage ins Feld laden">
                  {entwurf.abfragen.map((a) => (
                    <button key={a.id} type="button" data-vorbereitet={a.id} onClick={() => setze((alt) => ({ ...alt, abfrage: a.sql }))} className="rounded-full border border-[#1a2840] px-2.5 py-1 text-[11.5px] text-[#c9d4e4] transition-colors hover:border-[#33496b] motion-reduce:transition-none">
                      {a.titel}
                    </button>
                  ))}
                </div>
              )}
              <textarea
                id="db-abfrage"
                value={teil.abfrage}
                maxLength={ABFRAGE_MAX}
                rows={5}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                aria-describedby="db-abfrage-hilfe"
                onChange={(e) => setze((alt) => ({ ...alt, abfrage: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    fuehreAus();
                  }
                }}
                className="w-full resize-y rounded-lg border border-[#1a2840] bg-[#05080e] px-3 py-2.5 font-mono text-[12.5px] leading-relaxed text-[#e6eef8] placeholder:text-[#7b8da5] focus:border-[#00b8ff] focus:outline-none"
                placeholder="SELECT … FROM …;"
              />
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10.5px] text-[#8a9bb0]">
                  {teil.abfrage.length} von {ABFRAGE_MAX} Zeichen
                </span>
                <span className="flex-1" />
                <button
                  type="button"
                  data-ausfuehren
                  disabled={teil.abfrage.trim() === "" || motor.art !== "da"}
                  onClick={fuehreAus}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00b8ff] px-3.5 py-1.5 text-[12.5px] font-semibold text-black transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none"
                >
                  <Play size={12} /> Abfrage ausführen
                </button>
              </div>
            </section>

            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Ergebnis" aria-live="polite">
              <h4 className="mb-3 text-[13px] font-semibold text-[#f0f0f0]">Ergebnis</h4>
              {teil.gelaufen === null ? (
                <p className="text-[12.5px] leading-snug text-[#8a9bb0]" data-ergebnis-leer>
                  Noch keine Abfrage ausgeführt.
                </p>
              ) : !b || !b.ergebnis ? (
                <p className="text-[12.5px] leading-snug text-[#8a9bb0]">Das Ergebnis erscheint, sobald die Datenbank geladen ist.</p>
              ) : (
                <>
                  <pre data-gelaufen tabIndex={0} aria-label="Die Abfrage, zu der dieses Ergebnis gehört" className="mb-3 overflow-x-auto whitespace-pre-wrap rounded-md border border-[#12203a] bg-[#05080e] p-2.5 font-mono text-[11.5px] leading-relaxed text-[#8ad8ff] focus:border-[#00b8ff] focus:outline-none">
                    <code>{teil.gelaufen.trim()}</code>
                  </pre>
                  <Ergebnisbild e={b.ergebnis} />
                  {veraltet && <p className="mt-2 text-[12px] leading-snug text-[#f5c46b]">Im Feld steht inzwischen etwas anderes. Das Ergebnis gehört zur Abfrage darüber.</p>}
                </>
              )}
            </section>

            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Prüfung" aria-live="polite">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h4 className="text-[13px] font-semibold text-[#f0f0f0]">Aufgabe</h4>
                <span className="flex-1" />
                <button type="button" className={knopf} disabled={!b} title="Schema, Änderungen, Tabellen, die letzte Abfrage und ihr Ergebnis als Textdatei" onClick={() => b && ladeHerunter(inhalt.export.datei, alsProtokoll({ titel, bild: { ...b, lage }, hinweise: inhalt.grenzen, datum: new Date().toISOString().slice(0, 10) }), "text/markdown;charset=utf-8")}>
                  <Download size={12} /> {inhalt.export.knopf}
                </button>
              </div>
              {!aufgabe ? (
                <p className="text-[12.5px] leading-snug text-[#8a9bb0]" data-urteil="">
                  {schritt.aufgabe ? `Die Aufgabe dieses Schritts gehört zum Entwurf „${entwurfVon(labor, schritt.entwurf).titel}“.` : "Dieser Schritt stellt keine Aufgabe."}
                </p>
              ) : (
                <>
                  <p className="text-[13px] leading-relaxed text-[#e6eef8]">{aufgabe.frage}</p>
                  {aufgabe.reihenfolge && <p className="mt-1 text-[11.5px] text-[#8a9bb0]">Die Reihenfolge der Zeilen zählt.</p>}
                  {b?.aufgabe && (
                    <p data-urteil={b.aufgabe.urteil} className={`mt-3 flex items-start gap-2 text-[12.5px] leading-snug ${b.aufgabe.urteil === "richtig" ? "text-[#7be8b8]" : b.aufgabe.urteil === "anders" ? "text-[#f5c46b]" : "text-[#8a9bb0]"}`}>
                      {b.aufgabe.urteil === "richtig" ? <CheckCircle2 size={14} className="mt-0.5 shrink-0" /> : <CircleAlert size={14} className="mt-0.5 shrink-0" />}
                      <span>{b.aufgabe.urteil === "richtig" ? "Das Ergebnis deiner Abfrage ist das gefragte." : b.aufgabe.urteil === "offen" ? "Noch keine Abfrage ausgeführt." : `Noch nicht das gefragte Ergebnis. ${b.aufgabe.grund ?? ""}`}</span>
                    </p>
                  )}
                </>
              )}
              <p className="mt-3 border-t border-[#12203a] pt-3 text-[11.5px] leading-snug text-[#8a9bb0]">Verglichen wird das Ergebnis deiner Abfrage mit dem einer Musterabfrage auf derselben Datenbank — nicht der Wortlaut. Es läuft kein Modell, und es gibt keine Note.</p>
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
