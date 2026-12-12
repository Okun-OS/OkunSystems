"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BarChart3, ChevronRight, Dices, Info, RotateCcw, ScanLine, Scissors } from "lucide-react";

import type { LlmExplorerInhalt } from "@/lib/akademie/lernen/schema";
import { LAENGE_MAX, alsSatz, baueModell, begruendung, erzeuge, mitTemperatur, tokenisiere, trenne, verteilung, type Kandidat } from "@/lib/akademie/lernen/sprachmodell";

import { Aufloesung, Auftragskarten, Schrittband, beschriftung, feldKlasse, knopf, type Schritt } from "../teile/Schritte";

type Abschnitt = "tokens" | "kontext" | "verteilung" | "sampling";
type Stand = { v: 1; abschnitt: Abschnitt; tokentext: string; text: string; zusatz: boolean; fenster: number; temperatur: number; seed: number; laenge: number; offen: string[] };

const ABSCHNITTE: Abschnitt[] = ["tokens", "kontext", "verteilung", "sampling"];
const BAND: Schritt[] = [
  { key: "tokens", name: "Tokens", kurz: "Text wird zu Stücken", Symbol: Scissors },
  { key: "kontext", name: "Kontext", kurz: "Was das Modell sieht", Symbol: ScanLine },
  { key: "verteilung", name: "Verteilung", kurz: "Kandidaten für das nächste Token", Symbol: BarChart3 },
  { key: "sampling", name: "Ziehen", kurz: "Temperatur und Zufall", Symbol: Dices },
];
const TITEL: Record<Abschnitt, string> = { tokens: "Text wird zu Tokens", kontext: "Das Kontextfenster", verteilung: "Die Verteilung über das nächste Token", sampling: "Aus der Verteilung ziehen" };

const zahl = (x: unknown, min: number, max: number, sonst: number) => (typeof x === "number" && Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : sonst);

function leseStand(roh: unknown, inhalt: LlmExplorerInhalt): Stand {
  const o = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : {};
  return {
    v: 1,
    abschnitt: ABSCHNITTE.includes(o.abschnitt as Abschnitt) ? (o.abschnitt as Abschnitt) : "tokens",
    tokentext: typeof o.tokentext === "string" ? o.tokentext.slice(0, 300) : inhalt.beispiel.tokenprobe,
    text: typeof o.text === "string" ? o.text.slice(0, 300) : inhalt.beispiel.text,
    zusatz: o.zusatz === true,
    fenster: Math.round(zahl(o.fenster, 1, inhalt.fenster.max, inhalt.fenster.start)),
    temperatur: Math.round(zahl(o.temperatur, 0, 2, 1) * 10) / 10,
    seed: Math.round(zahl(o.seed, 1, 999999, inhalt.seed)),
    laenge: Math.round(zahl(o.laenge, 1, LAENGE_MAX, 10)),
    offen: Array.isArray(o.offen) ? o.offen.filter((x): x is string => typeof x === "string" && ABSCHNITTE.includes(x as Abschnitt)) : [],
  };
}

const prozent = (p: number) => (p >= 0.0995 ? `${Math.round(p * 100)} %` : p >= 0.001 ? `${(p * 100).toFixed(1).replace(".", ",")} %` : p > 0 ? "< 0,1 %" : "0 %");

/** Die wahrscheinlichsten Kandidaten als Balken — mit dem Rest in einer Zeile, damit die Summe sichtbar 100 % bleibt. */
function Balken({ kandidaten, anzahl, gezogen, erklaere }: { kandidaten: Kandidat[]; anzahl: number; gezogen?: string; erklaere?: (token: string) => string[] }) {
  const oben = kandidaten.slice(0, anzahl);
  const rest = kandidaten.slice(anzahl).reduce((s, k) => s + k.p, 0);
  const groesste = Math.max(0.0001, oben[0]?.p ?? 0);
  return (
    <ol className="space-y-1.5">
      {oben.map((k, i) => {
        const an = gezogen === k.token;
        const gruende = erklaere?.(k.token) ?? [];
        return (
          <li key={k.token}>
            <div className="grid grid-cols-[minmax(84px,150px)_1fr_58px] items-center gap-2.5">
              <span className={`truncate text-[13.5px] ${an ? "font-semibold text-[#00b8ff]" : i === 0 ? "font-semibold text-[#f0f0f0]" : "text-[#c9d4e4]"}`}>
                {k.token}
                {an && <span className="sr-only"> — gezogen</span>}
              </span>
              <span className="h-[12px] overflow-hidden rounded-full bg-[#101b2c]" aria-hidden>
                <span className="block h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(k.p / groesste) * 100}%`, background: an ? "#00b8ff" : i === 0 ? "#3ddc97" : "#2c6f8f" }} />
              </span>
              <span className="text-right font-mono text-[11.5px] text-[#f0f0f0]">{prozent(k.p)}</span>
            </div>
            {gruende.length > 0 && <p className="ml-0 mt-0.5 text-[11px] leading-snug text-[#8a9bb0] sm:ml-[160px]">{gruende.join(" · ")}</p>}
          </li>
        );
      })}
      {kandidaten.length > anzahl && (
        <li className="grid grid-cols-[minmax(84px,150px)_1fr_58px] items-center gap-2.5 border-t border-[#12203a] pt-1.5">
          <span className="text-[12px] text-[#8a9bb0]">{kandidaten.length - anzahl} weitere Tokens</span>
          <span />
          <span className="text-right font-mono text-[11.5px] text-[#8a9bb0]">{prozent(rest)}</span>
        </li>
      )}
    </ol>
  );
}

/**
 * Der LLM Explorer: ein Sprachmodell zum Anfassen.
 *
 * Vier Stationen an einem Satz — Tokens, Kontext, Verteilung, Ziehen. Was
 * hier rechnet, ist ein Zählmodell über einem kleinen Übungstext, im
 * Browser und ohne Verbindung nach draußen. Das steht dauerhaft darüber:
 * Die Zahlen zeigen das Prinzip, nicht die Werte eines echten Modells.
 */
export function Explorer({ inhalt, gespeichert, onStand, titel }: { inhalt: LlmExplorerInhalt; gespeichert: unknown; onStand: (daten: unknown) => void; titel: string }) {
  const [stand, setStand] = useState<Stand>(() => leseStand(gespeichert, inhalt));
  const erster = useRef(true);
  useEffect(() => {
    if (erster.current) {
      erster.current = false;
      return;
    }
    onStand(stand);
  }, [stand, onStand]);

  const modell = useMemo(() => baueModell(inhalt.korpus, inhalt.teile, inhalt.fuellwoerter), [inhalt]);
  const texte = inhalt.abschnitte[stand.abschnitt];
  const index = ABSCHNITTE.indexOf(stand.abschnitt);
  const offen = stand.offen.includes(stand.abschnitt);
  const setze = (teil: Partial<Stand>) => setStand((s) => ({ ...s, ...teil }));

  // Der Kontext, wie das Modell ihn bekommt: der Zusatz (wenn gewählt) vor dem Satz.
  const voll = `${stand.zusatz ? `${inhalt.beispiel.zusatz} ` : ""}${stand.text}`;
  const kontext = useMemo(() => tokenisiere(voll, modell.vokabular), [voll, modell]);
  const kontexttexte = useMemo(() => kontext.map((t) => t.text), [kontext]);
  const v = useMemo(() => verteilung(modell, kontexttexte, stand.fenster), [modell, kontexttexte, stand.fenster]);
  const geformt = useMemo(() => mitTemperatur(v.kandidaten, stand.temperatur), [v, stand.temperatur]);
  const zuege = useMemo(
    () => erzeuge(modell, kontexttexte, { fenster: stand.fenster, temperatur: stand.temperatur, seed: stand.seed, laenge: stand.laenge }),
    [modell, kontexttexte, stand.fenster, stand.temperatur, stand.seed, stand.laenge]
  );
  const probe = useMemo(() => tokenisiere(stand.tokentext, modell.vokabular), [stand.tokentext, modell]);
  const zusatzlaenge = useMemo(() => tokenisiere(inhalt.beispiel.zusatz, modell.vokabular).length, [inhalt, modell]);
  const ausserhalb = Math.max(0, kontext.length - stand.fenster);

  // Keine eigenen Komponenten: Sie würden bei jedem Zeichnen neu entstehen und einem Regler mitten im Ziehen den Fokus nehmen.
  const kontextzeile = (gross?: boolean) => (
    <div>
      <p className={`flex flex-wrap gap-x-1 gap-y-1.5 ${gross ? "text-[15px]" : "text-[13.5px]"}`} aria-label={`Kontext: ${kontext.length} Tokens, davon ${Math.min(kontext.length, stand.fenster)} im Fenster`}>
        {kontext.map((t, i) => {
          const drin = i >= ausserhalb;
          const imZusatz = stand.zusatz && i < zusatzlaenge;
          return (
            <span
              key={i}
              className={`rounded px-1.5 py-0.5 transition-opacity motion-reduce:transition-none ${
                drin ? (imZusatz ? "border border-[#f5a524]/50 bg-[#f5a524]/[0.08] text-[#f5c46b]" : "border border-[#00b8ff]/40 bg-[#00b8ff]/[0.07] text-[#e6eef8]") : "border border-dashed border-[#1f3252] text-[#7b8da5] line-through decoration-[#33496b]"
              }`}
            >
              {t.text}
            </span>
          );
        })}
        <span className="rounded border border-dashed border-[#3ddc97]/60 px-2 py-0.5 text-[#3ddc97]" aria-label="hier kommt das nächste Token">
          ?
        </span>
      </p>
      <p className="mt-1.5 font-mono text-[10.5px] text-[#8a9bb0]">
        {kontext.length} Tokens · Fenster {stand.fenster}
        {ausserhalb > 0 ? ` · ${ausserhalb} davor sieht das Modell nicht` : " · alles sichtbar"}
      </p>
    </div>
  );

  const fensterregler = (

    <div>
      <label htmlFor="ex-fenster" className={beschriftung}>
        Kontextfenster: <span className="font-mono text-[#f0f0f0]">{stand.fenster}</span> Tokens
      </label>
      <input id="ex-fenster" type="range" min={1} max={inhalt.fenster.max} step={1} value={stand.fenster} onChange={(e) => setze({ fenster: Number(e.target.value) })} className="w-full accent-[#00b8ff]" />
    </div>
  );

  const zusatzschalter = (

    <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#1a2840] bg-[#080c14] px-3 py-2.5 text-[13px] text-[#c9d4e4]">
      <input type="checkbox" checked={stand.zusatz} onChange={(e) => setze({ zusatz: e.target.checked })} className="mt-0.5 h-4 w-4 accent-[#f5a524]" />
      <span>
        Davor steht: <span className="text-[#f5c46b]">„{inhalt.beispiel.zusatz}“</span>
      </span>
    </label>
  );

  return (
    <div aria-label={`LLM Explorer: ${titel}`}>
      <p className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#f5a524]/35 bg-[#f5a524]/[0.05] px-4 py-3 text-[12.5px] leading-relaxed text-[#f5c46b]">
        <Info size={15} className="mt-0.5 shrink-0" />
        <span>
          <strong className="font-semibold">Übungsmodell.</strong> {inhalt.hinweis} Gezählt wird in {modell.satzzahl} Übungssätzen mit {modell.eins.size} verschiedenen Tokens.
        </span>
      </p>

      <Schrittband schritte={BAND} aktiv={stand.abschnitt} onWahl={(key) => setze({ abschnitt: key as Abschnitt })} label="Stationen im Explorer" />

      <div key={stand.abschnitt} className="ak-auf" role="tabpanel">
        <Auftragskarten zeile={`Station ${index + 1} von ${ABSCHNITTE.length}`} titel={TITEL[stand.abschnitt]} einfuehrung={texte.einfuehrung} auftrag={texte.auftrag} tipp={texte.tipp} />

        {stand.abschnitt === "tokens" && (
          <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Tokenisierung">
            <label htmlFor="ex-tokentext" className={beschriftung}>
              Dein Text
            </label>
            <textarea id="ex-tokentext" rows={2} maxLength={300} className={feldKlasse} value={stand.tokentext} onChange={(e) => setze({ tokentext: e.target.value })} />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <button type="button" className={knopf} onClick={() => setze({ tokentext: inhalt.beispiel.tokenprobe })}>
                <RotateCcw size={12} /> Beispiel
              </button>
              <button type="button" className={knopf} onClick={() => setze({ tokentext: inhalt.beispiel.text })}>
                Satz aus dem Praxisfall
              </button>
            </div>

            <p className="mb-2 mt-5 font-mono text-[9px] uppercase tracking-[0.22em] text-[#7b8da5]">So zerlegt ihn dieser Tokenizer</p>
            {probe.length === 0 ? (
              <p className="text-[12.5px] text-[#8a9bb0]">Schreib etwas in das Feld.</p>
            ) : (
              <ol className="flex flex-wrap gap-x-1 gap-y-2" aria-label={`${probe.length} Tokens`}>
                {probe.map((t, i) => (
                  <li
                    key={i}
                    className={`flex flex-col items-center rounded-md border px-2 py-1 ${t.fortsetzung && t.art !== "zeichen" ? "-ml-0.5" : ""} ${
                      t.art === "wort" ? "border-[#00b8ff]/45 bg-[#00b8ff]/[0.07]" : t.art === "teil" ? "border-dashed border-[#f5a524]/60 bg-[#f5a524]/[0.06]" : "border-[#1f3252] bg-[#080c14]"
                    }`}
                  >
                    <span className={`text-[14px] ${t.art === "teil" ? "text-[#f5c46b]" : "text-[#f0f0f0]"}`}>
                      {t.fortsetzung && t.art === "teil" ? "·" : ""}
                      {t.text}
                    </span>
                    <span className="font-mono text-[9px] text-[#8a9bb0]">{t.nummer > 0 ? `#${t.nummer}` : "neu"}</span>
                  </li>
                ))}
              </ol>
            )}
            <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
              {(
                [
                  ["Zeichen", stand.tokentext.length],
                  ["Wörter und Satzzeichen", trenne(stand.tokentext).length],
                  ["Tokens", probe.length],
                ] as const
              ).map(([name, n]) => (
                <div key={name} className="rounded-lg border border-[#12203a] bg-[#080c14] px-2 py-2.5">
                  <dd className="font-mono text-[20px] text-[#f0f0f0]">{n}</dd>
                  <dt className="text-[11px] text-[#8a9bb0]">{name}</dt>
                </div>
              ))}
            </dl>
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-[#8a9bb0]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm border border-[#00b8ff]/60 bg-[#00b8ff]/20" aria-hidden /> ganzes Wort aus dem Übungstext
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-[#f5a524]/70 bg-[#f5a524]/15" aria-hidden /> Wortteil — das Wort kennt der Übungstext nicht
              </span>
              <span>Die Nummer ist die Stelle im Vokabular ({modell.vokabular.groesse} Einträge). Ein Modell rechnet mit diesen Nummern, nicht mit Buchstaben.</span>
            </p>
          </section>
        )}

        {stand.abschnitt === "kontext" && (
          <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
            <section className="space-y-4 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Kontext einstellen">
              <div>
                <label htmlFor="ex-text" className={beschriftung}>
                  Der Satzanfang
                </label>
                <input id="ex-text" maxLength={300} className={feldKlasse} value={stand.text} onChange={(e) => setze({ text: e.target.value })} />
                {stand.text !== inhalt.beispiel.text && (
                  <button type="button" className={`${knopf} mt-1.5`} onClick={() => setze({ text: inhalt.beispiel.text })}>
                    <RotateCcw size={12} /> Satz aus dem Praxisfall
                  </button>
                )}
              </div>
              {zusatzschalter}
              {fensterregler}
              {kontextzeile(true)}
            </section>
            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Wahrscheinlichste Fortsetzungen" aria-live="polite">
              <h4 className="mb-3 text-[13px] font-semibold text-[#f0f0f0]">Wahrscheinlichste Fortsetzungen</h4>
              {v.unbekannt && <p className="mb-3 rounded-lg border border-[#f5a524]/40 bg-[#f5a524]/[0.06] px-3 py-2 text-[12.5px] leading-snug text-[#f5c46b]">Nichts im Fenster kommt im Übungstext vor. Das Modell fällt auf das zurück, was dort überhaupt häufig ist.</p>}
              <Balken kandidaten={v.kandidaten} anzahl={5} />
              <p className="mt-3 text-[11.5px] leading-relaxed text-[#8a9bb0]">
                {v.stuetze === "drei" ? "Gestützt auf die letzten zwei Tokens" : v.stuetze === "zwei" ? "Gestützt nur auf das letzte Token" : "Ohne passende Vorgeschichte"}
                {v.themen.length > 0 ? ` — verschoben durch ${v.themen.map((t) => `„${t}“`).join(", ")} im Fenster.` : " — kein Inhaltswort im Fenster verschiebt die Zahlen."}
              </p>
            </section>
          </div>
        )}

        {stand.abschnitt === "verteilung" && (
          <div className="grid gap-4 lg:grid-cols-[1fr_1.35fr]">
            <section className="space-y-4 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Kontext">
              {kontextzeile()}
              {zusatzschalter}
              {fensterregler}
            </section>
            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Verteilung über das nächste Token" aria-live="polite">
              <h4 className="mb-1 text-[13px] font-semibold text-[#f0f0f0]">Verteilung über das nächste Token</h4>
              <p className="mb-3 text-[11.5px] text-[#8a9bb0]">{v.kandidaten.length} Tokens haben eine Wahrscheinlichkeit über null. Zusammen ergeben sie 100 %.</p>
              <Balken kandidaten={v.kandidaten} anzahl={8} erklaere={(token) => begruendung(modell, kontexttexte, stand.fenster, token)} />
              <p className="mt-3 text-[11.5px] leading-relaxed text-[#8a9bb0]">Unter jedem Kandidaten steht, woher seine Zahl kommt: aus Zählungen im Übungstext. Ein echtes Sprachmodell zählt nicht — es berechnet die Verteilung mit gelernten Parametern.</p>
            </section>
          </div>
        )}

        {stand.abschnitt === "sampling" && (
          <div className="grid gap-4 lg:grid-cols-[1fr_1.35fr]">
            <section className="space-y-4 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Einstellungen zum Ziehen">
              {kontextzeile()}
              <div>
                <label htmlFor="ex-temperatur" className={beschriftung}>
                  Temperatur: <span className="font-mono text-[#f0f0f0]">{stand.temperatur.toFixed(1).replace(".", ",")}</span>
                  {stand.temperatur === 0 ? " — immer das Wahrscheinlichste" : stand.temperatur < 1 ? " — das Wahrscheinliche gewinnt deutlicher" : stand.temperatur === 1 ? " — die Verteilung, wie sie ist" : " — die Kandidaten rücken zusammen"}
                </label>
                <input id="ex-temperatur" type="range" min={0} max={2} step={0.1} value={stand.temperatur} onChange={(e) => setze({ temperatur: Math.round(Number(e.target.value) * 10) / 10 })} className="w-full accent-[#00b8ff]" />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="ex-seed" className={beschriftung}>
                    Seed (Startwert des Zufalls)
                  </label>
                  <input id="ex-seed" type="number" inputMode="numeric" min={1} max={999999} className={feldKlasse} value={stand.seed} onChange={(e) => setze({ seed: Math.round(zahl(Number(e.target.value), 1, 999999, 1)) })} />
                </div>
                <div>
                  <label htmlFor="ex-laenge" className={beschriftung}>
                    Höchstens so viele Tokens
                  </label>
                  <input id="ex-laenge" type="number" inputMode="numeric" min={1} max={LAENGE_MAX} className={feldKlasse} value={stand.laenge} onChange={(e) => setze({ laenge: Math.round(zahl(Number(e.target.value), 1, LAENGE_MAX, 1)) })} />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => setze({ seed: ((stand.seed * 7919 + 104729) % 999983) + 1 })} className="inline-flex items-center gap-1.5 rounded-lg bg-[#00b8ff] px-4 py-1.5 text-[13px] font-semibold text-black hover:bg-[#33c7ff]">
                  <Dices size={14} /> Neu würfeln
                </button>
                <button type="button" className={knopf} onClick={() => setze({ seed: inhalt.seed, temperatur: 1 })}>
                  <RotateCcw size={12} /> Seed {inhalt.seed}, Temperatur 1
                </button>
              </div>
              <p className="text-[11.5px] leading-relaxed text-[#8a9bb0]">Derselbe Seed mit denselben Einstellungen ergibt immer dasselbe Ergebnis. „Neu würfeln“ wählt einen anderen Seed.</p>
            </section>

            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Ergebnis des Ziehens" aria-live="polite">
              <h4 className="mb-3 text-[13px] font-semibold text-[#f0f0f0]">Das nächste Token</h4>
              <Balken kandidaten={geformt} anzahl={6} gezogen={zuege[0]?.token} />
              {/* Der Streifen: Jedes Token bekommt ein Stück so breit wie seine Wahrscheinlichkeit; die Zufallszahl zeigt auf eines. */}
              <div className="relative mt-4 h-[26px]" aria-hidden>
                <div className="flex h-[14px] overflow-hidden rounded-full bg-[#101b2c]">
                  {geformt.slice(0, 12).map((k, i) => (
                    <span key={k.token} className="h-full border-r border-[#070b12]" style={{ width: `${k.p * 100}%`, background: k.token === zuege[0]?.token ? "#00b8ff" : i % 2 === 0 ? "#2c6f8f" : "#1f4f6b" }} />
                  ))}
                </div>
                <span className="absolute top-0 h-[20px] w-[2px] bg-[#f0f0f0]" style={{ left: `calc(${(zuege[0]?.u ?? 0) * 100}% - 1px)` }} />
              </div>
              <p className="text-[12px] leading-relaxed text-[#c9d4e4]">
                Zufallszahl <span className="font-mono text-[#f0f0f0]">{(zuege[0]?.u ?? 0).toFixed(3).replace(".", ",")}</span> fällt in den Abschnitt von <strong className="text-[#00b8ff]">„{zuege[0]?.token}“</strong> ({prozent(zuege[0]?.p ?? 0)}
                {zuege[0] && zuege[0].rang > 1 ? `, in der ursprünglichen Verteilung auf Platz ${zuege[0].rang}` : ""}).
              </p>

              <h4 className="mb-2 mt-5 text-[13px] font-semibold text-[#f0f0f0]">Weitergeschrieben</h4>
              <p className="rounded-lg border border-[#12203a] bg-[#080c14] px-3.5 py-3 text-[14.5px] leading-relaxed text-[#8a9bb0]">
                {stand.text} <span className="text-[#f0f0f0]">{alsSatz(zuege.map((z) => z.token))}</span>
              </p>
              <ol className="mt-2 flex flex-wrap gap-1" aria-label="Gezogene Tokens mit ihrer Wahrscheinlichkeit">
                {zuege.map((z, i) => (
                  <li key={i} className="rounded border border-[#12203a] px-1.5 py-0.5 font-mono text-[10px] text-[#8a9bb0]">
                    <span className={z.rang === 1 ? "text-[#9be8c6]" : z.rang > 3 ? "text-[#f5c46b]" : "text-[#c9d4e4]"}>{z.token}</span> {prozent(z.p)} · Platz {z.rang}
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-[11.5px] leading-relaxed text-[#8a9bb0]">Jedes gezogene Token wird Teil des Kontexts für das nächste. Ein unwahrscheinlicher Zug am Anfang verschiebt deshalb alles, was folgt.</p>
            </section>
          </div>
        )}

        <Aufloesung text={texte.aufloesung} offen={offen} onOffen={(an) => setStand((s) => ({ ...s, offen: an ? [...new Set([...s.offen, s.abschnitt])] : s.offen.filter((x) => x !== s.abschnitt) }))} />

        {index < ABSCHNITTE.length - 1 && (
          <div className="mt-4 flex justify-end">
            <button type="button" onClick={() => setze({ abschnitt: ABSCHNITTE[index + 1] })} className="inline-flex items-center gap-1.5 rounded-lg border border-[#00b8ff]/40 px-4 py-2 text-[13px] text-[#00b8ff] hover:bg-[#00b8ff]/[0.07]">
              Weiter: {BAND[index + 1].name} <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
