"use client";

import { useEffect, useRef, useState } from "react";
import { BookCopy, Check, ChevronRight, CircleAlert, Copy, Download, FileStack, GitCompareArrows, IdCard, Library, Plus, Trash2 } from "lucide-react";

import type { Teil } from "@/lib/akademie/vorlage";
import type { VorlagenInhalt, Vorlagenkarte } from "@/lib/akademie/lernen/schema";
import {
  KARTEN_MAX,
  aenderungsumfang,
  aktuell,
  alsJson,
  alsMarkdown,
  beginneVersion,
  beispielwerte,
  istFertig,
  leereKarte,
  leseKarten,
  mitText,
  naechsteKennung,
  pruefeKarte,
  unterschied,
  vorschau,
  type Karte,
  type Stueck,
} from "@/lib/akademie/lernen/vorlagenwerk";

import { Aufloesung, Auftragskarten, Schrittband, beschriftung, feldKlasse, knopf, kopiere, ladeHerunter, type Schritt } from "../teile/Schritte";

type Schrittname = "fassungen" | "karte" | "aenderung" | "bibliothek";
type Entscheidung = "uebernommen" | "abgelehnt" | null;
type Stand = {
  v: 1;
  schritt: Schrittname;
  /** Schritt 2: welche Werte gerade in der Musterkarte stehen. */
  ansicht: "beispiel" | "abnahme";
  aenderung: { verglichen: boolean; getestet: boolean; entscheidung: Entscheidung };
  karten: Karte[];
  gewaehlt: string | null;
  filter: string;
  offen: string[];
};

const SCHRITTE: Schrittname[] = ["fassungen", "karte", "aenderung", "bibliothek"];
const BAND: Schritt[] = [
  { key: "fassungen", name: "Drei Fassungen", kurz: "Welche gilt?", Symbol: FileStack },
  { key: "karte", name: "Die Karte", kurz: "Kennung, Variablen, Test", Symbol: IdCard },
  { key: "aenderung", name: "Eine Änderung", kurz: "Erst vergleichen", Symbol: GitCompareArrows },
  { key: "bibliothek", name: "Deine Bibliothek", kurz: "Eigene Vorlagen", Symbol: Library },
];
const TITEL: Record<Schrittname, string> = { fassungen: "Drei Fassungen derselben Vorlage", karte: "Die Vorlagenkarte", aenderung: "Eine Änderung prüfen", bibliothek: "Deine Bibliothek" };

function leseStand(roh: unknown): Stand {
  const o = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : {};
  const a = o.aenderung && typeof o.aenderung === "object" ? (o.aenderung as Record<string, unknown>) : {};
  const karten = leseKarten(o.karten);
  return {
    v: 1,
    schritt: SCHRITTE.includes(o.schritt as Schrittname) ? (o.schritt as Schrittname) : "fassungen",
    ansicht: o.ansicht === "abnahme" ? "abnahme" : "beispiel",
    aenderung: { verglichen: a.verglichen === true, getestet: a.getestet === true, entscheidung: a.entscheidung === "uebernommen" || a.entscheidung === "abgelehnt" ? a.entscheidung : null },
    karten,
    gewaehlt: karten.some((k) => k.id === o.gewaehlt) ? (o.gewaehlt as string) : (karten[0]?.id ?? null),
    filter: typeof o.filter === "string" ? o.filter.slice(0, 40) : "",
    offen: Array.isArray(o.offen) ? o.offen.filter((x): x is string => typeof x === "string" && SCHRITTE.includes(x as Schrittname)) : [],
  };
}

function ausMuster(m: Vorlagenkarte, id: string, kennung: string, am: string): Karte {
  return { id, kennung, titel: m.titel, kategorie: m.kategorie, zweck: m.zweck, variablen: m.variablen.map((v) => ({ ...v })), abnahme: { titel: m.abnahme.titel, werte: { ...m.abnahme.werte }, erwartung: m.abnahme.erwartung }, versionen: [{ nr: 1, text: m.text, notiz: "Erste Fassung", am }] };
}

/** Ein Prompt mit eingesetzten Werten — was eingesetzt ist, blau; was fehlt, als Lücke. */
function Gefuellt({ teile }: { teile: Teil[] }) {
  return (
    <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#e6eef8]">
      {teile.map((t, i) =>
        t.art === "wert" ? (
          <span key={i} className="rounded bg-[#00b8ff]/[0.12] px-1 text-[#8ad8ff]">
            {t.text}
          </span>
        ) : t.art === "luecke" ? (
          <span key={i} className="rounded border border-dashed border-[#f5a524]/60 px-1 text-[#f5a524]">
            {t.text}
          </span>
        ) : (
          <span key={i}>{t.text}</span>
        )
      )}
    </p>
  );
}

/** Ein Prompt im Rohzustand: Die {{Platzhalter}} sind hervorgehoben. */
function Roh({ text }: { text: string }) {
  const stuecke = text.split(/(\{\{[#/]?\s*[\p{L}\p{N}_-]+\s*\}\})/gu);
  return (
    <p className="whitespace-pre-wrap font-mono text-[12px] leading-relaxed text-[#c9d4e4]">
      {stuecke.map((s, i) =>
        s.startsWith("{{") ? (
          <span key={i} className="rounded bg-[#00b8ff]/[0.12] px-0.5 text-[#8ad8ff]">
            {s}
          </span>
        ) : (
          <span key={i}>{s}</span>
        )
      )}
    </p>
  );
}

/** Zwei Fassungen ineinander: Entferntes durchgestrichen, Neues unterlegt. */
function Vergleichstext({ stuecke }: { stuecke: Stueck[] }) {
  return (
    <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#c9d4e4]">
      {stuecke.map((s, i) =>
        s.art === "neu" ? (
          <ins key={i} className="rounded bg-[#3ddc97]/[0.14] text-[#9be8c6] no-underline">
            {s.text}
          </ins>
        ) : s.art === "weg" ? (
          <del key={i} className="rounded bg-[#ff6b6b]/[0.1] text-[#ff9c9c] decoration-[#ff6b6b]/70">
            {s.text}
          </del>
        ) : (
          <span key={i}>{s.text}</span>
        )
      )}
    </p>
  );
}

const zeile = "grid grid-cols-[96px_1fr] gap-x-3 gap-y-0.5 text-[12.5px] leading-relaxed sm:grid-cols-[120px_1fr]";

/**
 * Die Vorlagenbibliothek einer Lektion.
 *
 * Von drei Fassungen, bei denen niemand weiß, welche gilt, zu einer Karte
 * mit Kennung, Variablen, Version und Abnahmetest — und von dort zu einer
 * eigenen kleinen Bibliothek. Geprüft wird, ob einer Karte etwas fehlt;
 * ausgeführt wird keine Vorlage.
 */
export function Vorlagenwerk({
  inhalt,
  gespeichert,
  onStand,
  titel,
  inBibliothek,
}: {
  inhalt: VorlagenInhalt;
  gespeichert: unknown;
  onStand: (daten: unknown) => void;
  titel: string;
  inBibliothek?: (titel: string, text: string) => Promise<{ ok: boolean; hinweis: string }>;
}) {
  const [stand, setStand] = useState<Stand>(() => leseStand(gespeichert));
  const [meldung, setMeldung] = useState<string | null>(null);
  const [notiz, setNotiz] = useState("");
  const erster = useRef(true);
  useEffect(() => {
    if (erster.current) {
      erster.current = false;
      return;
    }
    onStand(stand);
  }, [stand, onStand]);

  const index = SCHRITTE.indexOf(stand.schritt);
  const texte = inhalt.schritte[stand.schritt];
  const offen = stand.offen.includes(stand.schritt);
  const m = inhalt.muster;
  const setze = (teil: Partial<Stand>) => setStand((s) => ({ ...s, ...teil }));
  const aendereKarte = (id: string, fn: (k: Karte) => Karte) => setStand((s) => ({ ...s, karten: s.karten.map((k) => (k.id === id ? fn(k) : k)) }));

  const musterwerte = stand.ansicht === "abnahme" ? m.abnahme.werte : Object.fromEntries(m.variablen.map((x) => [x.name, x.beispiel]));
  const karte = stand.karten.find((k) => k.id === stand.gewaehlt) ?? null;
  const sichtbar = stand.filter ? stand.karten.filter((k) => k.kategorie === stand.filter) : stand.karten;
  const fertige = stand.karten.filter((k) => istFertig(k, stand.karten)).length;
  const kategorien = [...new Set([...inhalt.kategorien, ...stand.karten.map((k) => k.kategorie).filter(Boolean)])];
  const vorschlag = unterschied(m.text, inhalt.aenderung.text);
  const umfang = aenderungsumfang(vorschlag);

  function neueKarte(vonMuster: boolean) {
    if (stand.karten.length >= KARTEN_MAX) return;
    const id = `k${Date.now().toString(36)}`;
    const am = new Date().toISOString();
    const kennung = naechsteKennung(stand.karten, "P");
    const neu = vonMuster ? ausMuster(m, id, kennung, am) : leereKarte(id, kennung, stand.filter || inhalt.kategorien[0], am);
    setStand((s) => ({ ...s, karten: [...s.karten, neu], gewaehlt: id }));
    setMeldung(null);
  }

  return (
    <div aria-label={`Vorlagenbibliothek: ${titel}`}>
      <Schrittband schritte={BAND} aktiv={stand.schritt} onWahl={(key) => { setze({ schritt: key as Schrittname }); setMeldung(null); }} label="Schritte der Vorlagenbibliothek" />

      <div key={stand.schritt} className="ak-auf" role="tabpanel">
        <Auftragskarten zeile={`Schritt ${index + 1} von ${SCHRITTE.length}`} titel={TITEL[stand.schritt]} einfuehrung={texte.einfuehrung} auftrag={texte.auftrag} tipp={texte.tipp} />

        {/* ——— 1 · Drei Fassungen ——— */}
        {stand.schritt === "fassungen" && (
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))" }}>
            {inhalt.fassungen.map((f, i) => (
              <section key={i} className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-4" aria-label={`Fassung von ${f.von}`}>
                <p className="text-[13px] font-semibold text-[#f0f0f0]">{f.von}</p>
                <p className="mb-3 font-mono text-[10px] text-[#8a9bb0]">liegt in: {f.ort}</p>
                {i === 0 ? <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#c9d4e4]">{f.text}</p> : <Vergleichstext stuecke={unterschied(inhalt.fassungen[0].text, f.text)} />}
                {i > 0 && <p className="mt-2 text-[11px] text-[#7b8da5]">Markiert ist, was von der Fassung von {inhalt.fassungen[0].von} abweicht.</p>}
                {offen && <p className="ak-auf mt-3 border-t border-[#12203a] pt-2.5 text-[12px] leading-snug text-[#f5c46b]">{f.auffaellig}</p>}
              </section>
            ))}
          </div>
        )}

        {/* ——— 2 · Die Karte ——— */}
        {stand.schritt === "karte" && (
          <section className="rounded-xl border border-[#00b8ff]/30 bg-[#0c1520] p-5 sm:p-6" aria-label={`Vorlagenkarte ${m.kennung}`}>
            <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="rounded border border-[#00b8ff]/50 px-2 py-0.5 font-mono text-[12px] text-[#00b8ff]">{m.kennung}</span>
              <h4 className="text-[17px] font-semibold text-[#f0f0f0]">{m.titel}</h4>
              <span className="font-mono text-[11px] text-[#8a9bb0]">v1 · {m.kategorie}</span>
            </div>
            <dl className={`${zeile} mb-4`}>
              <dt className="text-[#8a9bb0]">Zweck</dt>
              <dd className="text-[#c9d4e4]">{m.zweck}</dd>
            </dl>
            <div className="grid gap-4 lg:grid-cols-2">
              <div>
                <p className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.22em] text-[#7b8da5]">Prompt mit Platzhaltern</p>
                <div className="rounded-lg border border-[#12203a] bg-[#080c14] p-3.5">
                  <Roh text={m.text} />
                </div>
                <p className="mb-1.5 mt-4 font-mono text-[9px] uppercase tracking-[0.22em] text-[#7b8da5]">Variablen</p>
                <ul className="space-y-1.5">
                  {m.variablen.map((x) => (
                    <li key={x.name} className="rounded-lg border border-[#12203a] bg-[#080c14] px-3 py-2 text-[12.5px] leading-snug">
                      <span className="font-mono text-[#8ad8ff]">{`{{${x.name}}}`}</span> <span className="text-[#c9d4e4]">— {x.beschreibung}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                  <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#7b8da5]">Eingesetzt</p>
                  <div className="flex rounded-lg border border-[#1a2840] p-0.5" role="group" aria-label="Welche Werte eingesetzt sind">
                    {(
                      [
                        ["beispiel", "Beispiel"],
                        ["abnahme", "Abnahmetest"],
                      ] as const
                    ).map(([wert, name]) => (
                      <button key={wert} type="button" aria-pressed={stand.ansicht === wert} onClick={() => setze({ ansicht: wert })} className={`rounded-md px-2.5 py-1 text-[12px] ${stand.ansicht === wert ? "bg-[#12203a] text-[#f0f0f0]" : "text-[#8a9bb0] hover:text-[#c9d4e4]"}`}>
                        {name}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg border border-[#12203a] bg-[#080c14] p-3.5">
                  <Gefuellt teile={vorschau(m.text, musterwerte).teile} />
                </div>
                <div className={`mt-3 rounded-lg border px-3.5 py-3 ${stand.ansicht === "abnahme" ? "border-[#3ddc97]/40 bg-[#3ddc97]/[0.05]" : "border-[#12203a] bg-[#080c14]"}`}>
                  <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.22em] text-[#3ddc97]">Abnahmetest · {m.abnahme.titel}</p>
                  <p className="text-[12.5px] leading-snug text-[#c9d4e4]">
                    <span className="text-[#8a9bb0]">Bestanden, wenn:</span> {m.abnahme.erwartung}
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ——— 3 · Eine Änderung ——— */}
        {stand.schritt === "aenderung" && (
          <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Vorschlag im Vergleich mit Version 1">
              <p className="mb-1 text-[13px] font-semibold text-[#f0f0f0]">
                Vorschlag von {inhalt.aenderung.von} für {m.kennung}
              </p>
              <p className="mb-3 text-[12.5px] leading-snug text-[#8a9bb0]">„{inhalt.aenderung.begruendung}“</p>
              <div className="rounded-lg border border-[#12203a] bg-[#080c14] p-3.5">
                <Vergleichstext stuecke={vorschlag} />
              </div>
              <p className="mt-2 font-mono text-[10.5px] text-[#8a9bb0]">
                Gegenüber v1: <span className="text-[#9be8c6]">{umfang.neu} Wörter neu</span> · <span className="text-[#ff9c9c]">{umfang.weg} entfernt</span>
              </p>
            </section>
            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Entscheidung">
              <div className="mb-3 rounded-lg border border-[#3ddc97]/40 bg-[#3ddc97]/[0.05] px-3.5 py-3">
                <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.22em] text-[#3ddc97]">Abnahmetest · {m.abnahme.titel}</p>
                <p className="text-[12.5px] leading-snug text-[#c9d4e4]">
                  <span className="text-[#8a9bb0]">Bestanden, wenn:</span> {m.abnahme.erwartung}
                </p>
              </div>
              <div className="space-y-2">
                {(
                  [
                    ["verglichen", "Ich habe den Vorschlag Wort für Wort mit v1 verglichen."],
                    ["getestet", "Ich habe den Abnahmetest gegen die neue Fassung gelesen."],
                  ] as const
                ).map(([feld, name]) => (
                  <label key={feld} className="flex cursor-pointer items-start gap-2.5 text-[13px] leading-snug text-[#c9d4e4]">
                    <input type="checkbox" checked={stand.aenderung[feld]} onChange={(e) => setze({ aenderung: { ...stand.aenderung, [feld]: e.target.checked } })} className="mt-0.5 h-4 w-4 accent-[#00b8ff]" />
                    {name}
                  </label>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Deine Entscheidung">
                {(
                  [
                    ["uebernommen", "Als v2 übernehmen"],
                    ["abgelehnt", "So nicht übernehmen"],
                  ] as const
                ).map(([wert, name]) => (
                  <button
                    key={wert}
                    type="button"
                    disabled={!stand.aenderung.verglichen || !stand.aenderung.getestet}
                    aria-pressed={stand.aenderung.entscheidung === wert}
                    onClick={() => setze({ aenderung: { ...stand.aenderung, entscheidung: stand.aenderung.entscheidung === wert ? null : wert } })}
                    className={`${knopf} ${stand.aenderung.entscheidung === wert ? "border-[#00b8ff] bg-[#00b8ff]/[0.1] text-[#f0f0f0]" : ""}`}
                  >
                    {stand.aenderung.entscheidung === wert && <Check size={12} />} {name}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-[12px] leading-relaxed text-[#8a9bb0]">
                {!stand.aenderung.verglichen || !stand.aenderung.getestet
                  ? "Entscheiden kannst du, sobald beides abgehakt ist — das ist die Regel, um die es hier geht."
                  : stand.aenderung.entscheidung
                    ? "Deine Entscheidung ist notiert. Die Auflösung zeigt, wie die Redaktion sie begründet."
                    : "Jetzt entscheide."}
              </p>
            </section>
          </div>
        )}

        {/* ——— 4 · Die eigene Bibliothek ——— */}
        {stand.schritt === "bibliothek" && (
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-1.5">
              <button type="button" className={knopf} disabled={stand.karten.length >= KARTEN_MAX} onClick={() => neueKarte(false)}>
                <Plus size={12} /> Neue Karte
              </button>
              <button type="button" className={knopf} disabled={stand.karten.length >= KARTEN_MAX} onClick={() => neueKarte(true)} title={`Eine Kopie von ${m.kennung} als Ausgangspunkt`}>
                <BookCopy size={12} /> Musterkarte kopieren
              </button>
              <span className={`ml-1 font-mono text-[11px] ${fertige >= inhalt.ziel ? "text-[#3ddc97]" : "text-[#8a9bb0]"}`} aria-live="polite">
                {fertige} von {inhalt.ziel} Karten vollständig
              </span>
              <span className="flex-1" />
              <label htmlFor="vw-filter" className="sr-only">
                Nach Kategorie filtern
              </label>
              <select id="vw-filter" className="rounded-lg border border-[#1a2840] bg-[#080c14] px-2.5 py-1.5 text-[12px] text-[#c9d4e4]" value={stand.filter} onChange={(e) => setze({ filter: e.target.value })}>
                <option value="">Alle Kategorien</option>
                {kategorien.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
              <button type="button" className={knopf} disabled={stand.karten.length === 0} onClick={() => ladeHerunter("vorlagen.md", alsMarkdown(stand.karten, "Meine Vorlagenbibliothek"), "text/markdown;charset=utf-8")}>
                <Download size={12} /> Markdown
              </button>
              <button type="button" className={knopf} disabled={stand.karten.length === 0} onClick={() => ladeHerunter("vorlagen.json", alsJson(stand.karten, "Meine Vorlagenbibliothek"), "application/json")}>
                <Download size={12} /> JSON
              </button>
            </div>

            {stand.karten.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#1f3252] px-5 py-8 text-center text-[13px] leading-relaxed text-[#8a9bb0]">
                Noch keine eigene Karte. Beginne mit einer leeren Karte — oder kopiere die Musterkarte und baue sie für deinen Fall um.
              </p>
            ) : (
              <div className="grid gap-4 lg:grid-cols-[250px_1fr]">
                <nav aria-label="Deine Karten">
                  <ul className="space-y-1.5">
                    {sichtbar.map((k) => {
                      const an = k.id === karte?.id;
                      const fertig = istFertig(k, stand.karten);
                      return (
                        <li key={k.id}>
                          <button
                            type="button"
                            aria-current={an ? "true" : undefined}
                            onClick={() => { setze({ gewaehlt: k.id }); setMeldung(null); setNotiz(""); }}
                            className={`flex w-full items-start gap-2 rounded-lg border px-3 py-2 text-left transition-colors motion-reduce:transition-none ${an ? "border-[#00b8ff]/60 bg-[#00b8ff]/[0.07]" : "border-[#1a2840] bg-[#0c1520] hover:border-[#33496b]"}`}
                          >
                            <span className="mt-0.5 font-mono text-[10.5px] text-[#00b8ff]">{k.kennung || "—"}</span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[12.5px] font-semibold text-[#f0f0f0]">{k.titel || "Ohne Titel"}</span>
                              <span className="block truncate text-[11px] text-[#8a9bb0]">
                                {k.kategorie || "ohne Kategorie"} · v{aktuell(k).nr}
                              </span>
                            </span>
                            {fertig ? <Check size={13} className="mt-0.5 shrink-0 text-[#3ddc97]" aria-label="vollständig" /> : <CircleAlert size={13} className="mt-0.5 shrink-0 text-[#f5a524]" aria-label="unvollständig" />}
                          </button>
                        </li>
                      );
                    })}
                    {sichtbar.length === 0 && <li className="text-[12px] text-[#8a9bb0]">In dieser Kategorie liegt noch keine Karte.</li>}
                  </ul>
                </nav>

                {karte &&
                  (() => {
                    const v = aktuell(karte);
                    const vorher = karte.versionen.length > 1 ? karte.versionen[karte.versionen.length - 2] : null;
                    const hinweise = pruefeKarte(karte, stand.karten);
                    const id = `vw-${karte.id}`;
                    const voll = vorschau(v.text, beispielwerte(karte));
                    const test = vorschau(v.text, karte.abnahme.werte);
                    return (
                      <section key={karte.id} className="space-y-4 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label={`Karte ${karte.kennung} bearbeiten`}>
                        <div className="grid gap-2.5 sm:grid-cols-[110px_1fr_170px]">
                          <div>
                            <label htmlFor={`${id}-kennung`} className={beschriftung}>
                              Kennung
                            </label>
                            <input id={`${id}-kennung`} className={`${feldKlasse} font-mono`} maxLength={8} value={karte.kennung} onChange={(e) => aendereKarte(karte.id, (k) => ({ ...k, kennung: e.target.value.toUpperCase() }))} />
                          </div>
                          <div>
                            <label htmlFor={`${id}-titel`} className={beschriftung}>
                              Titel
                            </label>
                            <input id={`${id}-titel`} className={feldKlasse} maxLength={80} value={karte.titel} onChange={(e) => aendereKarte(karte.id, (k) => ({ ...k, titel: e.target.value }))} />
                          </div>
                          <div>
                            <label htmlFor={`${id}-kategorie`} className={beschriftung}>
                              Kategorie
                            </label>
                            <select id={`${id}-kategorie`} className={feldKlasse} value={karte.kategorie} onChange={(e) => aendereKarte(karte.id, (k) => ({ ...k, kategorie: e.target.value }))}>
                              <option value="">wählen …</option>
                              {kategorien.map((k) => (
                                <option key={k} value={k}>
                                  {k}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <div>
                          <label htmlFor={`${id}-zweck`} className={beschriftung}>
                            Zweck — wann nimmt man diese Vorlage, und wann nicht?
                          </label>
                          <input id={`${id}-zweck`} className={feldKlasse} maxLength={300} value={karte.zweck} onChange={(e) => aendereKarte(karte.id, (k) => ({ ...k, zweck: e.target.value }))} />
                        </div>
                        <div>
                          <label htmlFor={`${id}-text`} className={beschriftung}>
                            Prompt · Version {v.nr} — was wechselt, als {"{{Platzhalter}}"} schreiben
                          </label>
                          <textarea id={`${id}-text`} rows={6} maxLength={2000} className={`${feldKlasse} font-mono text-[12.5px] leading-relaxed`} value={v.text} onChange={(e) => aendereKarte(karte.id, (k) => mitText(k, e.target.value))} />
                        </div>

                        {karte.variablen.length > 0 && (
                          <fieldset>
                            <legend className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.22em] text-[#7b8da5]">Variablen — aus dem Prompt gelesen</legend>
                            <ul className="space-y-2">
                              {karte.variablen.map((x) => {
                                const setzeVar = (teil: Partial<typeof x>) => aendereKarte(karte.id, (k) => ({ ...k, variablen: k.variablen.map((y) => (y.name === x.name ? { ...y, ...teil } : y)) }));
                                return (
                                  <li key={x.name} className="grid gap-1.5 rounded-lg border border-[#12203a] bg-[#080c14] p-2.5 sm:grid-cols-[130px_1fr_1fr_1fr] sm:items-center">
                                    <span className="truncate font-mono text-[11.5px] text-[#8ad8ff]">{`{{${x.name}}}`}</span>
                                    <input aria-label={`Beschreibung von ${x.name}`} placeholder="Was gehört hinein?" className={feldKlasse} maxLength={160} value={x.beschreibung} onChange={(e) => setzeVar({ beschreibung: e.target.value })} />
                                    <input aria-label={`Beispiel für ${x.name}`} placeholder="Beispiel" className={feldKlasse} maxLength={400} value={x.beispiel} onChange={(e) => setzeVar({ beispiel: e.target.value })} />
                                    <input
                                      aria-label={`Wert von ${x.name} im Abnahmetest`}
                                      placeholder="Wert im Abnahmetest"
                                      className={feldKlasse}
                                      maxLength={400}
                                      value={karte.abnahme.werte[x.name] ?? ""}
                                      onChange={(e) => aendereKarte(karte.id, (k) => ({ ...k, abnahme: { ...k.abnahme, werte: { ...k.abnahme.werte, [x.name]: e.target.value } } }))}
                                    />
                                  </li>
                                );
                              })}
                            </ul>
                          </fieldset>
                        )}

                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div>
                            <label htmlFor={`${id}-test`} className={beschriftung}>
                              Abnahmetest — welcher Fall?
                            </label>
                            <input id={`${id}-test`} className={feldKlasse} maxLength={80} placeholder="zum Beispiel: Anfrage ohne Preis" value={karte.abnahme.titel} onChange={(e) => aendereKarte(karte.id, (k) => ({ ...k, abnahme: { ...k.abnahme, titel: e.target.value } }))} />
                          </div>
                          <div>
                            <label htmlFor={`${id}-erwartung`} className={beschriftung}>
                              Bestanden, wenn …
                            </label>
                            <input id={`${id}-erwartung`} className={feldKlasse} maxLength={300} value={karte.abnahme.erwartung} onChange={(e) => aendereKarte(karte.id, (k) => ({ ...k, abnahme: { ...k.abnahme, erwartung: e.target.value } }))} />
                          </div>
                        </div>

                        {v.text.trim() && (
                          <div className="grid gap-2.5 lg:grid-cols-2">
                            <div>
                              <p className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.22em] text-[#7b8da5]">Mit den Beispielen</p>
                              <div className="rounded-lg border border-[#12203a] bg-[#080c14] p-3">
                                <Gefuellt teile={voll.teile} />
                              </div>
                            </div>
                            <div>
                              <p className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.22em] text-[#3ddc97]">Im Abnahmetest</p>
                              <div className="rounded-lg border border-[#12203a] bg-[#080c14] p-3">
                                <Gefuellt teile={test.teile} />
                              </div>
                            </div>
                          </div>
                        )}

                        {hinweise.length > 0 ? (
                          <ul className="space-y-1.5" aria-label="Was der Karte noch fehlt">
                            {hinweise.map((h, i) => (
                              <li key={i} className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-[12.5px] leading-snug ${h.art === "fehlt" ? "border-[#f5a524]/40 bg-[#f5a524]/[0.06] text-[#f5c46b]" : "border-[#12203a] text-[#8a9bb0]"}`}>
                                <CircleAlert size={13} className="mt-0.5 shrink-0" aria-hidden /> {h.text}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="inline-flex items-center gap-1.5 text-[12.5px] text-[#3ddc97]">
                            <Check size={13} /> Die Karte ist vollständig: Jemand anderes könnte sie benutzen.
                          </p>
                        )}

                        {/* ——— Versionen ——— */}
                        <div className="border-t border-[#12203a] pt-4">
                          <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.22em] text-[#7b8da5]">Versionen</p>
                          <ol className="mb-3 space-y-1">
                            {karte.versionen.map((x) => (
                              <li key={x.nr} className="text-[12px] text-[#8a9bb0]">
                                <span className={`font-mono ${x.nr === v.nr ? "text-[#f0f0f0]" : ""}`}>v{x.nr}</span> · {x.notiz || "—"}
                                {x.am ? ` · ${x.am.slice(0, 10).split("-").reverse().join(".")}` : ""}
                                {x.nr === v.nr ? " · in Arbeit" : " · festgehalten"}
                              </li>
                            ))}
                          </ol>
                          {vorher && (
                            <div className="mb-3">
                              <p className="mb-1.5 text-[12px] text-[#8a9bb0]">
                                Vergleich mit v{vorher.nr}
                                {v.text.trim() === vorher.text.trim() ? " — noch nichts geändert" : ""}
                              </p>
                              <div className="rounded-lg border border-[#12203a] bg-[#080c14] p-3">
                                <Vergleichstext stuecke={unterschied(vorher.text, v.text)} />
                              </div>
                            </div>
                          )}
                          <div className="flex flex-wrap items-end gap-1.5">
                            <div className="min-w-[200px] flex-1">
                              <label htmlFor={`${id}-notiz`} className={beschriftung}>
                                Was soll sich in der nächsten Version ändern?
                              </label>
                              <input id={`${id}-notiz`} className={feldKlasse} maxLength={200} value={notiz} onChange={(e) => setNotiz(e.target.value)} placeholder="zum Beispiel: kürzere Antwort" />
                            </div>
                            <button
                              type="button"
                              className={knopf}
                              disabled={!v.text.trim() || !notiz.trim()}
                              onClick={() => {
                                aendereKarte(karte.id, (k) => beginneVersion(k, notiz, new Date().toISOString()));
                                setNotiz("");
                                setMeldung(`v${v.nr} ist festgehalten. Du arbeitest jetzt an v${v.nr + 1} — der Vergleich zeigt jede Änderung.`);
                              }}
                            >
                              <GitCompareArrows size={12} /> v{v.nr} festhalten, v{v.nr + 1} beginnen
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#12203a] pt-4">
                          <button type="button" className={knopf} disabled={!v.text.trim()} onClick={async () => setMeldung((await kopiere(voll.text)) ? "Der Prompt mit den Beispielwerten liegt in der Zwischenablage." : "Kopieren ging nicht — markiere den Text von Hand.")}>
                            <Copy size={12} /> Mit Beispielen kopieren
                          </button>
                          {inBibliothek && (
                            <button
                              type="button"
                              className={knopf}
                              disabled={!v.text.trim() || !karte.titel.trim()}
                              onClick={async () => {
                                const erg = await inBibliothek(`${karte.kennung} · ${karte.titel} (v${v.nr})`, v.text);
                                setMeldung(erg.hinweis);
                              }}
                            >
                              <Library size={12} /> In die Prompt Library
                            </button>
                          )}
                          <span className="flex-1" />
                          <button
                            type="button"
                            className="inline-flex items-center gap-1.5 text-[12px] text-[#ff6b6b] hover:underline"
                            onClick={() => setStand((s) => ({ ...s, karten: s.karten.filter((k) => k.id !== karte.id), gewaehlt: s.karten.find((k) => k.id !== karte.id)?.id ?? null }))}
                          >
                            <Trash2 size={12} /> Karte löschen
                          </button>
                        </div>
                        {meldung && (
                          <p role="status" className="rounded-lg border border-[#1a2840] bg-[#080c14] px-3 py-2 text-[12.5px] text-[#c9d4e4]">
                            {meldung}
                          </p>
                        )}
                      </section>
                    );
                  })()}
              </div>
            )}
            <p className="mt-4 max-w-[80ch] text-[12px] leading-relaxed text-[#8a9bb0]">{inhalt.grenzen}</p>
          </div>
        )}

        <Aufloesung text={texte.aufloesung} offen={offen} onOffen={(an) => setStand((s) => ({ ...s, offen: an ? [...new Set([...s.offen, s.schritt])] : s.offen.filter((x) => x !== s.schritt) }))} />

        {index < SCHRITTE.length - 1 && (
          <div className="mt-4 flex justify-end">
            <button type="button" onClick={() => setze({ schritt: SCHRITTE[index + 1] })} className="inline-flex items-center gap-1.5 rounded-lg border border-[#00b8ff]/40 px-4 py-2 text-[13px] text-[#00b8ff] hover:bg-[#00b8ff]/[0.07]">
              Weiter: {BAND[index + 1].name} <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
