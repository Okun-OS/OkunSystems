"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRight, Download, Info, ListOrdered, Plus, RotateCcw, Scale, SlidersHorizontal, Target, Trash2 } from "lucide-react";

import {
  GEWICHT_MAX,
  NOTE_MAX,
  NOTE_MIN,
  alsGewicht,
  alsListe,
  anteile,
  leseGewichte,
  notenVon,
  rangfolge,
  satz,
  sensitivitaet,
  sichtbar,
  startgewichte,
  stufe,
  type Gewichte,
  type Kandidat,
  type Noten,
} from "@/lib/akademie/lernen/matrix";
import type { MatrixInhalt } from "@/lib/akademie/lernen/schema";

import { Aufloesung, Auftragskarten, Schrittband, feldKlasse, knopf, ladeHerunter, type Schritt } from "../teile/Schritte";

type Eigener = { id: string; titel: string; werte: Record<string, number> };
type Stand = { v: 1; schritt: string; gewichte: Gewichte; noten: Noten; eigene: Eigener[]; offen: string[] };

const SYMBOLE = [Target, Scale, SlidersHorizontal, ListOrdered];
const NOTEN = Array.from({ length: NOTE_MAX - NOTE_MIN + 1 }, (_, i) => NOTE_MIN + i);
const TITEL_MAX = 60;
const FARBEN = ["#00b8ff", "#3ddc97", "#f5a524", "#8ad8ff", "#c9a3ff", "#ff9c9c", "#9be28a", "#f0f0f0", "#5b7aa6"];

function startnoten(inhalt: MatrixInhalt): Noten {
  return Object.fromEntries(inhalt.kandidaten.map((k) => [k.id, notenVon(inhalt.kriterien, k.werte)]));
}

function leseStand(roh: unknown, inhalt: MatrixInhalt): Stand {
  const o = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : {};
  const schritte = inhalt.schritte.map((s) => s.id);
  const noten = o.noten && typeof o.noten === "object" ? (o.noten as Record<string, unknown>) : {};
  const eigene = Array.isArray(o.eigene) ? o.eigene : [];
  return {
    v: 1,
    schritt: schritte.includes(o.schritt as string) ? (o.schritt as string) : schritte[0],
    gewichte: o.gewichte ? leseGewichte(inhalt.kriterien, o.gewichte) : startgewichte(inhalt.kriterien),
    noten: Object.fromEntries(inhalt.kandidaten.map((k) => [k.id, notenVon(inhalt.kriterien, noten[k.id], k.werte)])),
    eigene: eigene
      .filter((e): e is Record<string, unknown> => Boolean(e) && typeof e === "object")
      .slice(0, inhalt.eigene)
      .map((e, i) => ({ id: `eigen-${i + 1}`, titel: typeof e.titel === "string" ? e.titel.slice(0, TITEL_MAX) : "", werte: notenVon(inhalt.kriterien, e.werte) })),
    offen: Array.isArray(o.offen) ? o.offen.filter((x): x is string => typeof x === "string" && schritte.includes(x)) : [],
  };
}

const gleicheNoten = (a: Noten, b: Noten) => Object.keys(b).every((id) => Object.keys(b[id]).every((k) => a[id]?.[k] === b[id][k]));
const gleicheGewichte = (a: Gewichte, b: Gewichte) => Object.keys(b).every((k) => a[k] === b[k]);

/**
 * Die Bewertungsmatrix einer Lektion.
 *
 * Links die Gewichte, rechts die Rangfolge mit ihrer Begründung und der
 * Probe, wie fest die Spitze steht. Darunter je Eintrag eine Karte mit den
 * Noten — jede mit dem Satz, auf den sie sich stützt, oder als Annahme
 * gekennzeichnet. Wer eine Note ändert, sieht sofort, was das mit der
 * Rangfolge macht. Die Liste lässt sich als Textdatei mitnehmen.
 */
export function Bewertungsmatrix({ inhalt, gespeichert, onStand, titel }: { inhalt: MatrixInhalt; gespeichert: unknown; onStand: (daten: unknown) => void; titel: string }) {
  const [stand, setStand] = useState<Stand>(() => leseStand(gespeichert, inhalt));
  const erster = useRef(true);
  useEffect(() => {
    if (erster.current) {
      erster.current = false;
      return;
    }
    onStand(stand);
  }, [stand, onStand]);

  const { kriterien } = inhalt;
  const band: Schritt[] = inhalt.schritte.map((s, i) => ({ key: s.id, name: s.titel, kurz: s.kurz, Symbol: SYMBOLE[i % SYMBOLE.length] }));
  const index = Math.max(0, inhalt.schritte.findIndex((s) => s.id === stand.schritt));
  const schritt = inhalt.schritte[index];
  const offen = stand.offen.includes(schritt.id);
  const fokus = new Set(schritt.fokus);

  const anfangGewichte = startgewichte(kriterien);
  const anfangNoten = startnoten(inhalt);
  const lage = (sz: MatrixInhalt["szenarien"][number]) => ({
    gewichte: leseGewichte(kriterien, { ...anfangGewichte, ...sz.gewichte }),
    noten: Object.fromEntries(inhalt.kandidaten.map((k) => [k.id, notenVon(kriterien, { ...anfangNoten[k.id], ...sz.werte[k.id] })])) as Noten,
  });
  const geladen =
    inhalt.szenarien.find((sz) => {
      const l = lage(sz);
      return gleicheGewichte(stand.gewichte, l.gewichte) && gleicheNoten(stand.noten, l.noten);
    })?.id ?? null;

  // Die Einträge, wie sie jetzt bewertet sind: die der Lektion mit den Noten von jetzt, dahinter die eigenen.
  const kandidaten: Kandidat[] = [
    ...inhalt.kandidaten.map((k) => ({ ...k, werte: stand.noten[k.id], geaendert: kriterien.filter((c) => stand.noten[k.id][c.key] !== k.werte[c.key]).map((c) => c.key) })),
    ...stand.eigene.map((e, i) => ({ id: e.id, titel: e.titel.trim() || `Eigener Eintrag ${i + 1}`, werte: e.werte, eigen: true })),
  ];
  const farbe = (id: string) => FARBEN[Math.max(0, kandidaten.findIndex((k) => k.id === id)) % FARBEN.length];
  const plaetze = rangfolge(kriterien, stand.gewichte, kandidaten);
  const ohneGewicht = plaetze.some((p) => p.punkte === null);
  const proben = sensitivitaet(kriterien, stand.gewichte, kandidaten);
  const a = anteile(kriterien, stand.gewichte);
  const von = (id: string) => kandidaten.find((k) => k.id === id)!;
  const namen = (ids: string[]) => (ids.length ? ids.map((id) => von(id).titel).join(" und ") : "niemand — kein Gewicht übrig");
  const vorn = plaetze.filter((p) => p.rang === 1).map((p) => p.id);

  const setzeGewicht = (key: string, roh: unknown) => setStand((s) => ({ ...s, gewichte: { ...s.gewichte, [key]: alsGewicht(roh, 0) } }));
  const setzeNote = (id: string, key: string, n: number) =>
    setStand((s) =>
      id.startsWith("eigen-")
        ? { ...s, eigene: s.eigene.map((e) => (e.id === id ? { ...e, werte: { ...e.werte, [key]: n } } : e)) }
        : { ...s, noten: { ...s.noten, [id]: { ...s.noten[id], [key]: n } } }
    );

  const x = inhalt.bild ? kriterien.find((k) => k.key === inhalt.bild!.x) : undefined;
  const y = inhalt.bild ? kriterien.find((k) => k.key === inhalt.bild!.y) : undefined;

  return (
    <div aria-label={`Bewertungsmatrix: ${titel}`}>
      <p className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#f5a524]/35 bg-[#f5a524]/[0.05] px-4 py-3 text-[12.5px] leading-relaxed text-[#f5c46b]">
        <Info size={15} className="mt-0.5 shrink-0" />
        <span>{inhalt.hinweis}</span>
      </p>

      {band.length > 1 && <Schrittband schritte={band} aktiv={schritt.id} onWahl={(key) => setStand((s) => ({ ...s, schritt: key }))} label="Schritte in der Bewertungsmatrix" />}

      <div key={schritt.id} className="ak-auf" role={band.length > 1 ? "tabpanel" : undefined}>
        <Auftragskarten zeile={`Schritt ${index + 1} von ${band.length}`} titel={schritt.titel} einfuehrung={schritt.einfuehrung} auftrag={schritt.auftrag} tipp={schritt.tipp} />

        <div className="grid items-start gap-4 lg:grid-cols-[1fr_1.15fr]">
          {/* ——— Gewichtung ——— */}
          <section className="min-w-0 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Gewichtung">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h4 className="text-[13px] font-semibold text-[#f0f0f0]">Gewichtung</h4>
              <span className="flex-1" />
              <button type="button" className={knopf} title="Gewichte und Noten der Beispiele auf den Anfang; eigene Einträge bleiben" onClick={() => setStand((s) => ({ ...s, gewichte: anfangGewichte, noten: anfangNoten }))}>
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
                  onClick={() => setStand((s) => ({ ...s, ...lage(sz) }))}
                  className={`rounded-full border px-3 py-1 text-[12px] transition-colors motion-reduce:transition-none ${geladen === sz.id ? "border-[#00b8ff] bg-[#00b8ff]/10 text-[#f0f0f0]" : "border-[#1a2840] text-[#8a9bb0] hover:border-[#33496b]"}`}
                >
                  {sz.titel}
                </button>
              ))}
            </div>
            {geladen && <p className="mb-4 text-[12px] leading-snug text-[#8a9bb0]">{inhalt.szenarien.find((sz) => sz.id === geladen)?.beschreibung}</p>}
            <div className="space-y-3.5">
              {kriterien.map((k) => {
                const id = `mx-g-${k.key}`;
                const g = stand.gewichte[k.key] ?? 0;
                return (
                  <div key={k.key} className={fokus.has(k.key) ? "-mx-2 rounded-lg border border-[#00b8ff]/35 bg-[#00b8ff]/[0.04] px-2 py-2" : ""}>
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <label htmlFor={id} className="text-[12.5px] font-semibold text-[#f0f0f0]">
                        {k.label}
                      </label>
                      <span className="text-[11px] text-[#8a9bb0]">gut ist: {k.richtung === "hoch" ? "eine hohe Note" : "eine niedrige Note"}</span>
                      <span className="flex-1" />
                      <span className="font-mono text-[12px] text-[#00b8ff]" data-gewicht={k.key}>
                        {g} · {Math.round(a[k.key])} %
                      </span>
                    </div>
                    <input
                      id={id}
                      type="range"
                      min={0}
                      max={GEWICHT_MAX}
                      step={1}
                      value={g}
                      aria-valuetext={`Gewicht ${g} von ${GEWICHT_MAX} — ${Math.round(a[k.key])} Prozent der Bewertung`}
                      onChange={(ev) => setzeGewicht(k.key, Number(ev.target.value))}
                      className="mt-1 w-full accent-[#00b8ff]"
                    />
                    <p className="text-[11.5px] leading-snug text-[#8a9bb0]">{k.frage}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* ——— Rangfolge, darunter die Probe ——— */}
          {/* min-w-0: Ein abgeschnittener Titel darf die Spalte nicht breiter machen als das Fenster. */}
          <div className="min-w-0 space-y-4 lg:row-span-2">
            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Rangfolge" aria-live="polite">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h4 className="text-[13px] font-semibold text-[#f0f0f0]">Rangfolge</h4>
                <span className="flex-1" />
                <button
                  type="button"
                  className={knopf}
                  onClick={() => ladeHerunter("priorisierte-liste.md", alsListe(titel, kriterien, stand.gewichte, kandidaten, inhalt.grenzen, new Date().toISOString().slice(0, 10)), "text/markdown;charset=utf-8")}
                  title="Gewichtung, Rangfolge mit Begründung, Probe und Annahmen als Textdatei"
                >
                  <Download size={12} /> Liste
                </button>
              </div>
              {ohneGewicht ? (
                <p className="text-[13.5px] leading-snug text-[#f5c46b]">Kein Kriterium hat Gewicht — ohne Gewichtung gibt es keine Rangfolge.</p>
              ) : (
                <ol className="space-y-2.5">
                  {plaetze.map((p) => {
                    const k = von(p.id);
                    const erster = p.rang === 1;
                    const annahmen = k.eigen ? kriterien.length : new Set([...(k.annahmen ?? []), ...(k.geaendert ?? [])]).size;
                    return (
                      <li key={p.id} data-platz={p.id} data-rang={p.rang ?? ""} className={`rounded-lg border px-3.5 py-3 ${erster ? "border-[#00b8ff]/40 bg-[#00b8ff]/[0.05]" : fokus.has(p.id) ? "border-[#00b8ff]/35 bg-[#080c14]" : "border-[#12203a] bg-[#080c14]"}`}>
                        <div className="flex items-center gap-3">
                          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-[12px] ${erster ? "bg-[#00b8ff] text-black" : "border border-[#1f3252] text-[#c9d4e4]"}`} aria-label={`Rang ${p.rang}`}>
                            {p.rang}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2 text-[13.5px] font-semibold text-[#f0f0f0]">
                              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: farbe(p.id) }} aria-hidden />
                              <span className="truncate">{k.titel}</span>
                            </span>
                          </span>
                          <span className="whitespace-nowrap font-mono text-[15px] text-[#f0f0f0]">
                            {sichtbar(p.punkte!)} <span className="text-[11px] text-[#8a9bb0]">Punkte</span>
                          </span>
                        </div>
                        <span className="relative mt-2 block h-[10px] rounded-full bg-[#101b2c]" aria-hidden>
                          <span className="absolute left-0 top-0 h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${Math.max(0, Math.min(100, p.punkte!))}%`, background: erster ? "#00b8ff" : "#5b7aa6" }} />
                        </span>
                        <p className="mt-2 text-[12px] leading-snug text-[#c9d4e4]">{satz(kriterien, stand.gewichte, k)}</p>
                        {(p.geteilt || annahmen > 0) && (
                          <p className="mt-1 flex flex-wrap gap-1.5 text-[11px]">
                            {p.geteilt && <span className="rounded-full border border-[#33496b] px-2 py-0.5 text-[#c9d4e4]">geteilter Rang</span>}
                            {annahmen > 0 && (
                              <span className="rounded-full border border-[#f5a524]/40 px-2 py-0.5 text-[#f5c46b]">
                                {k.eigen ? "eigene Einschätzung" : `${annahmen} ${annahmen === 1 ? "Note" : "Noten"} nicht belegt`}
                              </span>
                            )}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>

            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Sensitivität" aria-live="polite">
              <h4 className="mb-1 text-[13px] font-semibold text-[#f0f0f0]">Wie fest steht die Spitze?</h4>
              {ohneGewicht ? (
                <p className="text-[12.5px] text-[#8a9bb0]">Ohne Gewichtung lässt sich das nicht sagen.</p>
              ) : (
                <>
                  <p className="mb-3 text-[12px] leading-snug text-[#8a9bb0]">
                    Vorn {vorn.length > 1 ? "liegen gleichauf" : "liegt"}: <span className="text-[#f0f0f0]">{namen(vorn)}</span>. Die Probe nimmt je Kriterium das Gewicht einmal weg und zählt es einmal doppelt.
                  </p>
                  <ul className="space-y-1.5">
                    {proben.map((p) => (
                      <li key={p.key} data-probe={p.key} data-kippt={p.kippt ? "ja" : "nein"} className={`rounded-lg border px-3 py-2 text-[12px] leading-snug ${p.kippt ? "border-[#f5a524]/40 bg-[#f5a524]/[0.05] text-[#f5c46b]" : "border-[#12203a] bg-[#080c14] text-[#c9d4e4]"}`}>
                        <span className="font-semibold">{p.label}</span>
                        {p.kippt ? " — daran hängt die Spitze. " : " — ändert die Spitze nicht. "}
                        <span className={p.kippt ? "text-[#f5c46b]" : "text-[#8a9bb0]"}>
                          Ohne: {namen(p.ohne)}. Doppelt: {namen(p.doppelt)}.
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          </div>
          {/* ——— Das Bild: zwei Kriterien als Achsen. Am Schreibtisch unter der Gewichtung, am Telefon nach der Rangfolge. ——— */}
          {inhalt.bild && x && y && (
            <section className="min-w-0 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Bild der Matrix">
              <h4 className="mb-3 text-[13px] font-semibold text-[#f0f0f0]">{inhalt.bild.titel}</h4>
              <div className="space-y-4">
                <svg viewBox="0 0 420 320" className="w-full max-w-[460px]" role="img" aria-label={`${y.label} gegen ${x.label}: ${kandidaten.map((k) => `${k.titel} ${y.label} ${k.werte[y.key]}, ${x.label} ${k.werte[x.key]}`).join("; ")}`}>
                  <rect x="56" y="16" width="348" height="252" rx="10" fill="#080c14" stroke="#1a2840" />
                  <line x1="230" y1="16" x2="230" y2="268" stroke="#1a2840" strokeDasharray="4 6" />
                  <line x1="56" y1="142" x2="404" y2="142" stroke="#1a2840" strokeDasharray="4 6" />
                  {NOTEN.map((n) => (
                    <g key={n}>
                      <text x={56 + 34 + (n - 1) * 70} y="286" textAnchor="middle" fontSize="11" fill="#7b8da5" fontFamily="var(--font-geist-mono), monospace">
                        {n}
                      </text>
                      <text x="44" y={268 - 26 - (n - 1) * 50 + 4} textAnchor="end" fontSize="11" fill="#7b8da5" fontFamily="var(--font-geist-mono), monospace">
                        {n}
                      </text>
                    </g>
                  ))}
                  <text x="230" y="310" textAnchor="middle" fontSize="12" fill="#c9d4e4">
                    {x.label} →
                  </text>
                  <text transform="translate(16 142) rotate(-90)" textAnchor="middle" fontSize="12" fill="#c9d4e4">
                    {y.label} →
                  </text>
                  {kandidaten.map((k, i) => {
                    // Einträge auf demselben Feld rücken nebeneinander, damit keiner den anderen verdeckt.
                    const gleiche = kandidaten.filter((o) => o.werte[x.key] === k.werte[x.key] && o.werte[y.key] === k.werte[y.key]);
                    const platz = gleiche.findIndex((o) => o.id === k.id);
                    const cx = 56 + 34 + (k.werte[x.key] - 1) * 70 + (platz - (gleiche.length - 1) / 2) * 20;
                    const cy = 268 - 26 - (k.werte[y.key] - 1) * 50;
                    const rang = plaetze.find((p) => p.id === k.id)?.rang;
                    return (
                      <g key={k.id} className="transition-transform duration-300 motion-reduce:transition-none" style={{ transform: `translate(${cx}px, ${cy}px)` }}>
                        <circle r="13" fill={FARBEN[i % FARBEN.length]} opacity="0.22" />
                        <circle r="9" fill={FARBEN[i % FARBEN.length]} />
                        <text y="3.5" textAnchor="middle" fontSize="10" fontWeight="700" fill="#04121c" fontFamily="var(--font-geist-mono), monospace">
                          {rang ?? "–"}
                        </text>
                      </g>
                    );
                  })}
                </svg>
                <ul className="space-y-1.5 text-[12.5px] text-[#c9d4e4]">
                  {kandidaten.map((k, i) => (
                    <li key={k.id} className="flex items-baseline gap-2">
                      <span className="h-2.5 w-2.5 shrink-0 translate-y-[1px] rounded-full" style={{ background: FARBEN[i % FARBEN.length] }} aria-hidden />
                      <span>
                        <span className="text-[#f0f0f0]">{k.titel}</span> — {y.label} {k.werte[y.key]}, {x.label} {k.werte[x.key]}
                      </span>
                    </li>
                  ))}
                  <li className="pt-1 text-[11.5px] text-[#8a9bb0]">Die Zahl im Punkt ist der Rang nach der Gewichtung von jetzt. Das Bild zeigt nur zwei der {kriterien.length} Kriterien.</li>
                </ul>
              </div>
            </section>
          )}
        </div>

        {/* ——— Die Bewertungen ——— */}
        <section className="mt-4 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Bewertungen">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h4 className="text-[13px] font-semibold text-[#f0f0f0]">Bewertungen — Note 1 bis 5 je Kriterium</h4>
            <span className="flex-1" />
            {stand.eigene.length < inhalt.eigene && (
              <button type="button" className={knopf} onClick={() => setStand((s) => ({ ...s, eigene: [...s.eigene, { id: `eigen-${s.eigene.length + 1}`, titel: "", werte: notenVon(kriterien, {}) }] }))}>
                <Plus size={12} /> Eigenen Eintrag bewerten
              </button>
            )}
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {kandidaten.map((k) => {
              const eigener = stand.eigene.find((e) => e.id === k.id);
              return (
                <article key={k.id} data-eintrag={k.id} className={`rounded-lg border p-4 ${fokus.has(k.id) ? "border-[#00b8ff]/40 bg-[#00b8ff]/[0.04]" : "border-[#12203a] bg-[#080c14]"}`}>
                  {eigener ? (
                    <div className="mb-3 flex items-end gap-2">
                      <div className="min-w-0 flex-1">
                        <label htmlFor={`mx-t-${k.id}`} className="mb-1 block text-[11px] text-[#8a9bb0]">
                          Eigener Eintrag — Bezeichnung
                        </label>
                        <input
                          id={`mx-t-${k.id}`}
                          type="text"
                          maxLength={TITEL_MAX}
                          autoComplete="off"
                          placeholder="z. B. Angebote nachfassen"
                          className={feldKlasse}
                          value={eigener.titel}
                          onChange={(ev) => setStand((s) => ({ ...s, eigene: s.eigene.map((e) => (e.id === k.id ? { ...e, titel: ev.target.value.slice(0, TITEL_MAX) } : e)) }))}
                        />
                      </div>
                      <button
                        type="button"
                        className={knopf}
                        aria-label={`${k.titel} entfernen`}
                        title="Eintrag entfernen"
                        onClick={() => setStand((s) => ({ ...s, eigene: s.eigene.filter((e) => e.id !== k.id).map((e, i) => ({ ...e, id: `eigen-${i + 1}` })) }))}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <h5 className="flex items-center gap-2 text-[13.5px] font-semibold text-[#f0f0f0]">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: farbe(k.id) }} aria-hidden />
                        {k.titel}
                      </h5>
                      {k.beschreibung && <p className="mb-3 mt-1 text-[12px] leading-snug text-[#8a9bb0]">{k.beschreibung}</p>}
                    </>
                  )}
                  <div className="space-y-3">
                    {kriterien.map((c) => {
                      const n = k.werte[c.key];
                      const anders = k.geaendert?.includes(c.key);
                      const annahme = !anders && !k.eigen && k.annahmen?.includes(c.key);
                      return (
                        <fieldset key={c.key} className={fokus.has(c.key) ? "-mx-1.5 rounded-md border border-[#00b8ff]/25 px-1.5 py-1.5" : ""}>
                          <legend className="mb-1 flex w-full flex-wrap items-baseline gap-x-2 text-[11.5px] text-[#c9d4e4]">
                            <span>
                              {c.label}
                              <span className="sr-only"> von {k.titel}</span>
                            </span>
                            {annahme && <span className="rounded-full border border-[#f5a524]/40 px-1.5 text-[10.5px] text-[#f5c46b]">Annahme</span>}
                            {anders && <span className="rounded-full border border-[#00b8ff]/40 px-1.5 text-[10.5px] text-[#8ad8ff]">geändert</span>}
                          </legend>
                          <div className="flex gap-1">
                            {NOTEN.map((wert) => (
                              <label key={wert} className="relative flex-1">
                                <input type="radio" className="peer sr-only" name={`mx-${k.id}-${c.key}`} value={wert} checked={n === wert} onChange={() => setzeNote(k.id, c.key, wert)} aria-label={`${wert}${stufe(c, wert) ? ` — ${stufe(c, wert)}` : ""}`} />
                                <span className="block cursor-pointer rounded-md border border-[#1a2840] py-1 text-center font-mono text-[12.5px] text-[#8a9bb0] transition-colors hover:border-[#33496b] peer-checked:border-[#00b8ff] peer-checked:bg-[#00b8ff]/15 peer-checked:text-[#f0f0f0] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#00b8ff] motion-reduce:transition-none">
                                  {wert}
                                </span>
                              </label>
                            ))}
                          </div>
                          <p className="mt-1 text-[11.5px] leading-snug text-[#8a9bb0]">
                            {stufe(c, n) && <span className="text-[#c9d4e4]">{stufe(c, n)}</span>}
                            {!anders && !k.eigen && k.belege?.[c.key] ? `${stufe(c, n) ? " · " : ""}${k.belege[c.key]}` : ""}
                            {anders ? `${stufe(c, n) ? " · " : ""}deine Einschätzung — der Beleg der Vorlage gilt dafür nicht mehr.` : ""}
                          </p>
                        </fieldset>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="mt-4 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Grenzen">
          <h4 className="mb-2 text-[13px] font-semibold text-[#f0f0f0]">Was diese Bewertung nicht kann</h4>
          <ul className="list-disc space-y-1 pl-5 text-[12.5px] leading-relaxed text-[#c9d4e4] marker:text-[#33496b]">
            {inhalt.grenzen.map((g, i) => (
              <li key={i}>{g}</li>
            ))}
          </ul>
        </section>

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
