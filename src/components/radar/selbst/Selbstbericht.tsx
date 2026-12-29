"use client";

import { useEffect, useState, useTransition } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  CircleAlert,
  CircleHelp,
  Minus,
  Star,
} from "lucide-react";

import { erlaubeKontakt, hakeSchritt } from "@/app/(radar)/radar/aktionen";
import { RadarChart } from "@/components/radar/radar-chart";
// Nur Typen: Katalog und Bewertung bleiben auf dem Server.
import type { Richtung, SelbstBericht, Vergleich } from "@/lib/radar/selbst";

/**
 * Der Bericht der Selbstanalyse.
 *
 * Reine Darstellung dessen, was `erstelleBericht` gerechnet hat. Zwei Dinge
 * lassen sich hier tun: Schritte abhaken und die Erlaubnis zur Ansprache
 * geben oder zurücknehmen. Alles andere steht fest, seit die Analyse
 * abgeschlossen wurde.
 *
 * In der Verwaltung läuft derselbe Bericht mit `nurLesen` — ohne Haken, die
 * sich setzen lassen, und ohne die Abschnitte, die nur den Käufer angehen.
 */

const BILD_FARBE: Record<SelbstBericht["gesamtbild"]["art"], { rand: string; flaeche: string; schrift: string }> = {
  gut: { rand: "border-[#22c55e]/40", flaeche: "bg-[rgba(34,197,94,0.09)]", schrift: "text-[#4ade80]" },
  ansatz: { rand: "border-[#00b8ff]/40", flaeche: "bg-[rgba(0,184,255,0.08)]", schrift: "text-[#5fd4ff]" },
  deutlich: { rand: "border-[#f59e0b]/40", flaeche: "bg-[rgba(245,158,11,0.09)]", schrift: "text-[#fbbf24]" },
  offen: { rand: "border-[#8899b4]/40", flaeche: "bg-[rgba(136,153,180,0.08)]", schrift: "text-[#c9d4e4]" },
};

const BAND_FARBE: Record<string, string> = { gering: "#8899b4", mittel: "#f59e0b", hoch: "#00b8ff" };
const REIBUNG_FARBE: Record<string, string> = { gering: "text-[#4ade80]", mittel: "text-[#fbbf24]", hoch: "text-[#fb923c]" };

const karte = "rounded-2xl border border-[#16283d] bg-[linear-gradient(165deg,#0b1424,#080f1b)]";
const zwischentitel = "font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#6f93bd]";

function datum(iso: string): string {
  return new Date(iso).toLocaleDateString("de-DE", { day: "2-digit", month: "long", year: "numeric" });
}

function zahl(w: number): string {
  return w.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function Selbstbericht({
  id,
  bericht: b,
  vergleich,
  erledigt: erledigtStart,
  kontaktErlaubt: kontaktStart,
  buchung,
  nurLesen = false,
}: {
  id: string;
  bericht: SelbstBericht;
  vergleich: Vergleich | null;
  erledigt: string[];
  kontaktErlaubt: boolean;
  /** Adresse der Terminbuchung. */
  buchung: string;
  nurLesen?: boolean;
}) {
  const farbe = BILD_FARBE[b.gesamtbild.art];
  const [erledigt, setErledigt] = useState(() => new Set(erledigtStart));
  const [kontakt, setKontakt] = useState(kontaktStart);
  const [, starte] = useTransition();

  // Die Balken laufen einmal von null hoch. Die Werte stehen längst fest;
  // die Bewegung erfindet nichts, sie lenkt nur den Blick.
  const [aufgebaut, setAufgebaut] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setAufgebaut(true), 120);
    return () => clearTimeout(t);
  }, []);

  function hake(schritt: string, an: boolean) {
    setErledigt((alt) => {
      const neu = new Set(alt);
      if (an) neu.add(schritt);
      else neu.delete(schritt);
      return neu;
    });
    starte(async () => {
      const r = await hakeSchritt(id, schritt, an);
      // Hat das Speichern nicht geklappt, zeigt der Haken wieder den alten Stand.
      if (!r.ok) {
        setErledigt((alt) => {
          const neu = new Set(alt);
          if (an) neu.delete(schritt);
          else neu.add(schritt);
          return neu;
        });
      }
    });
  }

  const alleSchritte = b.felder.reduce((n, f) => n + f.empfehlung.schritte.length, 0);
  const felderImBericht = new Set(b.felder.map((f) => f.key));

  return (
    <article className="space-y-10" data-bericht data-gesamtbild={b.gesamtbild.art}>
      {/* Kopf */}
      <header>
        <p className={zwischentitel}>OKUN Radar · Selbstanalyse</p>
        <h1 className="mt-2 text-[30px] font-bold leading-tight tracking-tight text-[#f4f8fd] sm:text-[38px]">{b.firma}</h1>
        <p className="mt-1.5 text-sm text-[#8b9bb0]">
          {b.eckdaten ? `${b.eckdaten} · ` : ""}Analyse vom {datum(b.erstelltAm)}
        </p>
      </header>

      {/* Gesamtbild */}
      <section aria-labelledby="b-gesamtbild" className={`rounded-2xl border px-5 py-5 sm:px-7 sm:py-6 ${farbe.rand} ${farbe.flaeche}`}>
        <p className={zwischentitel}>Gesamtbild</p>
        <h2 id="b-gesamtbild" className={`mt-2 text-xl font-bold leading-snug sm:text-2xl ${farbe.schrift}`}>
          {b.gesamtbild.titel}
        </h2>
        <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-[#dbe4f0]">{b.gesamtbild.text}</p>
      </section>

      {/* Eigene Worte */}
      {(b.herausforderung || b.ziel) && (
        <section aria-label="Ihre Ausgangslage in Ihren Worten" className="grid gap-4 sm:grid-cols-2">
          {b.herausforderung && (
            <figure className={`${karte} px-5 py-4`}>
              <figcaption className={zwischentitel}>Ihre größte Baustelle</figcaption>
              <blockquote className="mt-2 text-[14.5px] leading-relaxed text-[#dbe4f0]">„{b.herausforderung}“</blockquote>
            </figure>
          )}
          {b.ziel && (
            <figure className={`${karte} px-5 py-4`}>
              <figcaption className={zwischentitel}>Was sich ändern soll</figcaption>
              <blockquote className="mt-2 text-[14.5px] leading-relaxed text-[#dbe4f0]">„{b.ziel}“</blockquote>
            </figure>
          )}
        </section>
      )}

      {/* Werte und Dimensionen */}
      <section aria-labelledby="b-werte" className="space-y-5">
        <h2 id="b-werte" className="text-lg font-semibold text-[#f4f8fd]">
          Wo Ihr Betrieb steht
        </h2>
        <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className={`${karte} space-y-6 px-5 py-5`}>
            {b.achsen.map((a, i) => (
              <div key={a.key} data-achse={a.key}>
                <div className="mb-2 flex items-baseline justify-between gap-3">
                  <span className="text-[14px] font-medium text-[#dbe4f0]">{a.label}</span>
                  {a.wert === null ? (
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: BAND_FARBE[a.band] ?? "#8899b4" }}>
                      {a.band}
                    </span>
                  ) : (
                    <span className="font-mono text-[18px] font-bold tabular-nums tracking-tight text-[#eef2f7]">
                      {a.wert}
                      <span className="text-[11px] font-normal text-[#8b9bb0]"> / 100</span>
                    </span>
                  )}
                </div>
                {a.wert === null ? (
                  // Ohne belastbare Zahl keine Balkenlänge, die eine vorgaukelt.
                  <div className="flex gap-1" aria-hidden>
                    {["gering", "mittel", "hoch"].map((stufe, n) => (
                      <span
                        key={stufe}
                        className="h-[6px] flex-1 rounded-full"
                        style={{ background: n <= ["gering", "mittel", "hoch"].indexOf(a.band) ? (BAND_FARBE[a.band] ?? "#8899b4") : "#101b2c" }}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="h-[6px] overflow-hidden rounded-full bg-[#0d1b2c]" aria-hidden>
                    <div
                      className="h-full rounded-full motion-safe:transition-[width] motion-safe:duration-[900ms] motion-safe:ease-out"
                      style={{
                        width: `${aufgebaut ? a.wert : 0}%`,
                        background: `linear-gradient(90deg,${BAND_FARBE[a.band] ?? "#8899b4"},#2ee6c5)`,
                        transitionDelay: `${i * 140}ms`,
                      }}
                    />
                  </div>
                )}
                <p className="mt-2 text-[12.5px] leading-snug text-[#8b9bb0]">
                  {a.frage}
                  {a.key === "potenzial" && " Ein hoher Wert heißt: viel offen — nicht: gut."}
                </p>
              </div>
            ))}
            <p className="border-t border-[#12203a] pt-4 text-[12.5px] leading-relaxed text-[#8b9bb0]" data-aussagekraft={b.aussagekraft}>
              Aussagekraft: {b.aussagekraft} % der Kernfragen sind verwertbar beantwortet.
              {!b.zahlenBelastbar && " Das reicht für eine Einordnung, aber nicht für Zahlen — deshalb stehen oben keine."}
            </p>
          </div>

          <div className={`${karte} flex items-center justify-center px-5 py-5`}>
            <RadarChart dimensionen={b.dimensionen} groesse={270} sweep={false} />
          </div>
        </div>

        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {b.dimensionen.map((d) => (
            <li key={d.key} className={`${karte} px-4 py-3.5`} data-dimension={d.key}>
              <p className="text-[13.5px] font-medium text-[#dbe4f0]">{d.label}</p>
              <p className="mt-1 font-mono text-[12.5px] tabular-nums text-[#eef2f7]">
                {d.wert === null ? "nicht erfasst" : `${zahl(d.wert)} / 5,0`}
                {d.lageText && <span className="text-[#8fb6dd]"> · {d.lageText}</span>}
              </p>
              <p className="mt-2 text-[12.5px] leading-snug text-[#9fb2c9]">{d.lesart}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Stärken und Hinweise */}
      {(b.staerken.length > 0 || b.hinweise.length > 0) && (
        <section aria-labelledby="b-beobachtungen" className="space-y-5">
          <h2 id="b-beobachtungen" className="text-lg font-semibold text-[#f4f8fd]">
            Was gut läuft — und was auffällt
          </h2>
          <div className="grid items-start gap-5 md:grid-cols-2">
            <Beobachtungen titel="Stärken" leer="Aus Ihren Angaben ergibt sich keine ausdrückliche Stärke — das heißt nicht, dass es keine gibt." eintraege={b.staerken} art="staerke" />
            <Beobachtungen titel="Hinweise" leer="Nichts, was besonders auffällt. Das ist für sich genommen schon eine Information." eintraege={b.hinweise} art="hinweis" />
          </div>
        </section>
      )}

      {/* Handlungsfelder */}
      <section aria-labelledby="b-felder" className="space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="b-felder" className="text-lg font-semibold text-[#f4f8fd]">
            {b.felder.length === 1 ? "Ihr wichtigstes Handlungsfeld" : "Ihre wichtigsten Handlungsfelder"}
          </h2>
          {alleSchritte > 0 && (
            <span className="font-mono text-[11.5px] tabular-nums text-[#8b9bb0]" data-erledigt={erledigt.size}>
              {erledigt.size} von {alleSchritte} Schritten erledigt
            </span>
          )}
        </div>

        {b.felder.length === 0 ? (
          <p className={`${karte} px-5 py-4 text-sm leading-relaxed text-[#c9d4e4]`} data-keine-felder>
            {b.gesamtbild.art === "offen"
              ? "Ein Handlungsfeld nennen wir erst, wenn mindestens zwei Ihrer Angaben es stützen. Dafür fehlen noch Antworten."
              : "Kein Feld wird von mindestens zwei Ihrer Angaben gestützt. Eine einzelne Antwort ist ein Hinweis, kein Befund — deshalb steht hier keines."}
          </p>
        ) : (
          <div className="space-y-5">
            {b.felder.map((f, n) => (
              <div key={f.key} className={`${karte} px-5 py-5 sm:px-6`} data-feld={f.key}>
                <div className="flex items-start gap-3.5">
                  <span aria-hidden className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-[#1d3a5c] bg-[#0b1a2e] font-mono text-[13px] font-bold text-[#5fd4ff]">
                    {n + 1}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[17px] font-semibold text-[#f4f8fd]">{f.label}</h3>
                    <p className="mt-0.5 text-[13.5px] text-[#9fb2c9]">{f.beschreibung}</p>
                  </div>
                </div>
                <p className="mt-4 text-[14px] leading-relaxed text-[#dbe4f0]">{f.empfehlung.worum}</p>

                <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
                  <div>
                    <p className={zwischentitel}>Das haben Sie angegeben</p>
                    <ul className="mt-2.5 space-y-1.5">
                      {f.belege.map((beleg, i) => (
                        <li key={i} className="flex gap-2 text-[13px] leading-snug text-[#c9d4e4]">
                          <Minus size={12} className="mt-1 flex-shrink-0 text-[#5b6b7f]" aria-hidden />
                          <span>{beleg}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className={zwischentitel}>Erste Schritte, die Sie selbst gehen können</p>
                    <ol className="mt-2.5 space-y-2">
                      {f.empfehlung.schritte.map((s, i) => {
                        const sid = `${f.key}:${i}`;
                        const an = erledigt.has(sid);
                        return (
                          <li key={sid}>
                            <label className={`flex gap-3 rounded-lg border px-3.5 py-2.5 text-[13.5px] leading-snug transition-colors ${nurLesen ? "" : "cursor-pointer"} ${an ? "border-[#1c4a3a] bg-[rgba(34,197,94,0.06)] text-[#9fb2c9]" : "border-[#16283d] text-[#dbe4f0]"}`}>
                              <input
                                type="checkbox"
                                checked={an}
                                disabled={nurLesen}
                                onChange={(e) => hake(sid, e.target.checked)}
                                className="mt-0.5 h-4 w-4 flex-shrink-0 accent-[#22c55e]"
                                data-schritt={sid}
                              />
                              <span className={an ? "line-through decoration-[#3f5572]" : ""}>{s}</span>
                            </label>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                </div>

                <dl className="mt-5 grid gap-4 border-t border-[#12203a] pt-4 sm:grid-cols-2">
                  <div>
                    <dt className={zwischentitel}>Daran erkennen Sie Fortschritt</dt>
                    <dd className="mt-1.5 text-[13.5px] leading-snug text-[#c9d4e4]">{f.empfehlung.woran}</dd>
                  </div>
                  <div>
                    <dt className={zwischentitel}>Wann sich Hilfe lohnt</dt>
                    <dd className="mt-1.5 text-[13.5px] leading-snug text-[#c9d4e4]">{f.empfehlung.hilfe}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Abläufe */}
      {b.ablaeufe.length > 0 && (
        <section aria-labelledby="b-ablaeufe" className="space-y-5">
          <h2 id="b-ablaeufe" className="text-lg font-semibold text-[#f4f8fd]">
            {b.ablaeufe.length === 1 ? "Ihr Ablauf im Detail" : "Ihre Abläufe im Detail"}
          </h2>
          <div className={`grid items-start gap-5 ${b.ablaeufe.length > 1 ? "lg:grid-cols-2" : ""}`}>
            {b.ablaeufe.map((a) => (
              <div key={a.key} className={`${karte} px-5 py-5`} data-ablauf={a.key} data-reibung={a.reibung ?? "offen"}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-[16px] font-semibold text-[#f4f8fd]">{a.label}</h3>
                  {a.haupt && b.ablaeufe.length > 1 && <span className="rounded-full border border-[#17304d] px-2.5 py-0.5 text-[10.5px] text-[#8fb6dd]">Hauptablauf</span>}
                </div>
                <p className="mt-2 text-[13.5px] leading-snug text-[#c9d4e4]">
                  {a.reibung && (
                    <span className={`mr-1.5 font-semibold ${REIBUNG_FARBE[a.reibung]}`}>
                      Reibung {a.reibung}.
                    </span>
                  )}
                  {a.lesart}
                </p>
                {a.aussagen.length > 0 && (
                  <ul className="mt-3.5 space-y-1.5">
                    {a.aussagen.map((s, i) => (
                      <li key={i} className="flex gap-2 text-[13px] leading-snug text-[#c9d4e4]">
                        <Minus size={12} className="mt-1 flex-shrink-0 text-[#5b6b7f]" aria-hidden />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {a.feld &&
                  (felderImBericht.has(a.feld.key) ? (
                    <p className="mt-4 border-t border-[#12203a] pt-3.5 text-[13px] leading-snug text-[#9fb2c9]">
                      Die passenden Schritte stehen oben unter „{a.feld.label}“.
                    </p>
                  ) : (
                    <div className="mt-4 border-t border-[#12203a] pt-3.5">
                      <p className={zwischentitel}>Womit Sie hier anfangen können</p>
                      <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[13px] leading-snug text-[#c9d4e4]">
                        {a.feld.schritte.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ol>
                    </div>
                  ))}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Zum Nachprüfen */}
      {(b.pruefen.length > 0 || b.offen.length > 0) && (
        <section aria-labelledby="b-pruefen" className="space-y-5">
          <h2 id="b-pruefen" className="text-lg font-semibold text-[#f4f8fd]">
            Zum Nachprüfen
          </h2>
          <div className="grid items-start gap-5 md:grid-cols-2">
            {b.pruefen.length > 0 && (
              <div className={`${karte} px-5 py-4`} data-pruefen={b.pruefen.length}>
                <p className="flex items-center gap-2 text-[14px] font-semibold text-[#fbbf24]">
                  <CircleAlert size={15} aria-hidden /> Diese Angaben passen nicht zusammen
                </p>
                <ul className="mt-3 space-y-2.5">
                  {b.pruefen.map((p, i) => (
                    <li key={i} className="text-[13px] leading-snug text-[#c9d4e4]">
                      {p}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[12.5px] leading-snug text-[#8b9bb0]">
                  Das ist kein Vorwurf — solche Stellen sind oft die interessantesten. Sehen Sie im Betrieb nach, welche der
                  beiden Angaben stimmt, und ändern Sie sie gegebenenfalls.
                </p>
              </div>
            )}
            {b.offen.length > 0 && (
              <div className={`${karte} px-5 py-4`} data-offen={b.offen.length}>
                <p className="flex items-center gap-2 text-[14px] font-semibold text-[#c9d4e4]">
                  <CircleHelp size={15} aria-hidden /> Dazu fehlt noch eine Antwort
                </p>
                <ul className="mt-3 space-y-1.5">
                  {b.offen.map((o, i) => (
                    <li key={i} className="flex gap-2 text-[13px] leading-snug text-[#c9d4e4]">
                      <Minus size={12} className="mt-1 flex-shrink-0 text-[#5b6b7f]" aria-hidden />
                      <span>{o}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Vergleich */}
      {vergleich && (
        <section aria-labelledby="b-vergleich" className="space-y-5" data-vergleich={vergleich.vergleichbar ? "ja" : "nein"}>
          <h2 id="b-vergleich" className="text-lg font-semibold text-[#f4f8fd]">
            Seit der Analyse vom {datum(vergleich.vom)}
          </h2>
          {!vergleich.vergleichbar ? (
            <p className={`${karte} px-5 py-4 text-sm leading-relaxed text-[#c9d4e4]`}>{vergleich.grund}</p>
          ) : (
            <div className={`${karte} overflow-x-auto px-5 py-4`}>
              <table className="w-full min-w-[26rem] text-left text-[13.5px]">
                <caption className="sr-only">Vergleich mit der früheren Analyse</caption>
                <thead>
                  <tr className="text-[11px] uppercase tracking-[0.12em] text-[#8b9bb0]">
                    <th scope="col" className="py-2 pr-3 font-medium">Wert</th>
                    <th scope="col" className="py-2 pr-3 font-medium">Damals</th>
                    <th scope="col" className="py-2 pr-3 font-medium">Jetzt</th>
                    <th scope="col" className="py-2 font-medium">Veränderung</th>
                  </tr>
                </thead>
                <tbody className="text-[#dbe4f0]">
                  {vergleich.achsen.map((a) => (
                    <tr key={a.label} className="border-t border-[#12203a]">
                      <th scope="row" className="py-2.5 pr-3 font-medium">{a.label}</th>
                      <td className="py-2.5 pr-3 font-mono tabular-nums">{a.alt ?? a.altBand}</td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums">{a.neu ?? a.neuBand}</td>
                      <td className="py-2.5"><Veraenderung richtung={a.richtung} /></td>
                    </tr>
                  ))}
                  {vergleich.dimensionen.map((d) => (
                    <tr key={d.key} className="border-t border-[#12203a]">
                      <th scope="row" className="py-2.5 pr-3 font-normal text-[#c9d4e4]">{d.label}</th>
                      <td className="py-2.5 pr-3 font-mono tabular-nums">{d.alt === null ? "—" : zahl(d.alt)}</td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums">{d.neu === null ? "—" : zahl(d.neu)}</td>
                      <td className="py-2.5"><Veraenderung richtung={d.richtung} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {(vergleich.felderWeg.length > 0 || vergleich.felderNeu.length > 0) && (
                <p className="mt-4 border-t border-[#12203a] pt-3.5 text-[13px] leading-relaxed text-[#c9d4e4]">
                  {vergleich.felderWeg.length > 0 && <>Nicht mehr unter den Handlungsfeldern: {vergleich.felderWeg.join(", ")}. </>}
                  {vergleich.felderNeu.length > 0 && <>Neu dazugekommen: {vergleich.felderNeu.join(", ")}.</>}
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* Alle Angaben */}
      <section aria-labelledby="b-angaben" className="space-y-4">
        <h2 id="b-angaben" className="text-lg font-semibold text-[#f4f8fd]">
          Ihre Angaben im Überblick
        </h2>
        {b.angaben.map((g) => (
          <details key={g.gruppe} className={`${karte} group px-5 py-3.5`}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[14px] font-medium text-[#dbe4f0]">
              <span>
                {g.gruppe} <span className="font-normal text-[#8b9bb0]">· {g.zeilen.length} Fragen</span>
              </span>
              <ArrowRight size={15} className="flex-shrink-0 text-[#8b9bb0] transition-transform group-open:rotate-90" aria-hidden />
            </summary>
            <dl className="mt-3.5 space-y-3 border-t border-[#12203a] pt-3.5">
              {g.zeilen.map((z, i) => (
                <div key={i}>
                  <dt className="text-[13px] leading-snug text-[#9fb2c9]">{z.frage}</dt>
                  <dd className="mt-0.5 text-[13.5px] leading-snug text-[#eef2f7]">{z.antwort.join(" · ")}</dd>
                </div>
              ))}
            </dl>
          </details>
        ))}
      </section>

      {/* Wie weiter */}
      {!nurLesen && (
        <section aria-labelledby="b-weiter" className={`${karte} px-5 py-5 sm:px-7`}>
          <h2 id="b-weiter" className="text-lg font-semibold text-[#f4f8fd]">
            Wie es weitergeht
          </h2>
          {b.gespraechPasst ? (
            <>
              <p className="mt-2.5 max-w-3xl text-[14px] leading-relaxed text-[#c9d4e4]">
                Beginnen Sie mit dem ersten Schritt Ihres ersten Handlungsfelds und haken Sie ab, was erledigt ist. Wiederholen
                Sie die Analyse, wenn sich etwas bewegt hat — der Bericht zeigt Ihnen dann, was sich verändert hat. Wenn Sie
                die Umsetzung nicht allein angehen möchten, sehen wir uns Ihr Ergebnis in einem kostenlosen
                Strategiegespräch gemeinsam an.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-4">
                <a href={buchung} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-[#00b8ff]/50 px-4 py-2.5 text-sm font-medium text-[#5fd4ff] transition-colors hover:bg-[rgba(0,184,255,0.08)]">
                  Strategiegespräch vereinbaren <ArrowUpRight size={15} aria-hidden />
                </a>
              </div>
              <label className="mt-5 flex max-w-3xl cursor-pointer items-start gap-3 border-t border-[#12203a] pt-4 text-[13.5px] leading-snug text-[#c9d4e4]">
                <input
                  type="checkbox"
                  checked={kontakt}
                  onChange={(e) => {
                    const an = e.target.checked;
                    setKontakt(an);
                    starte(async () => {
                      const r = await erlaubeKontakt(id, an);
                      if (!r.ok) setKontakt(!an);
                    });
                  }}
                  className="mt-0.5 h-4 w-4 flex-shrink-0 accent-[#00b8ff]"
                  data-kontakt
                />
                <span>
                  OKUN Systems darf mich zu diesem Ergebnis per E-Mail ansprechen.
                  <span className="mt-1 block text-[12.5px] text-[#8b9bb0]">
                    Freiwillig und jederzeit hier widerrufbar. Ohne diesen Haken nutzen wir Ihren Bericht nicht, um Sie
                    anzusprechen.
                  </span>
                </span>
              </label>
            </>
          ) : b.gesamtbild.art === "gut" ? (
            <p className="mt-2.5 max-w-3xl text-[14px] leading-relaxed text-[#c9d4e4]">
              Aus diesem Ergebnis folgt kein nächster Schritt mit uns — und das ist ernst gemeint. Wiederholen Sie die Analyse,
              wenn sich im Betrieb etwas Größeres ändert: neue Programme, mehr Personal, neue Geschäftsfelder.
            </p>
          ) : (
            <p className="mt-2.5 max-w-3xl text-[14px] leading-relaxed text-[#c9d4e4]">
              Klären Sie die offenen Fragen im Betrieb und ergänzen Sie Ihre Angaben. Der Bericht wird dann neu erstellt —
              mit Zahlen, sobald die Antworten sie tragen.
            </p>
          )}
        </section>
      )}

      {/* Grenzen */}
      <footer className="text-[12.5px] leading-relaxed text-[#8b9bb0]" data-grenzen>
        Dieser Bericht stützt sich ausschließlich auf Ihre eigenen Angaben
        {b.ablaeufe.length > 0 && ` und auf ${b.ablaeufe.length === 1 ? "einen im Detail betrachteten Ablauf" : `${b.ablaeufe.length} im Detail betrachtete Abläufe`}`}.
        Er ist eine Standortbestimmung, keine Analyse vor Ort, und enthält bewusst keine Einspar- oder Kostenzusagen. In die
        Gesamtwerte geht der Hauptablauf ein. Fragenkatalog {b.katalogVersion}.
      </footer>
    </article>
  );
}

function Beobachtungen({
  titel,
  leer,
  eintraege,
  art,
}: {
  titel: string;
  leer: string;
  eintraege: Array<{ titel: string; text: string; dimension: string }>;
  art: "staerke" | "hinweis";
}) {
  const farbe = art === "staerke" ? "#22c55e" : "#f59e0b";
  const Symbol = art === "staerke" ? Star : CircleAlert;
  return (
    <div className={`${karte} px-5 py-4`} data-beobachtungen={art}>
      <p className="flex items-center gap-2 text-[14px] font-semibold" style={{ color: art === "staerke" ? "#4ade80" : "#fbbf24" }}>
        <Symbol size={15} aria-hidden /> {titel}
      </p>
      {eintraege.length === 0 ? (
        <p className="mt-3 text-[13px] leading-snug text-[#9fb2c9]">{leer}</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {eintraege.map((e) => (
            <li key={e.titel} className="border-l-2 pl-3" style={{ borderColor: farbe }}>
              <p className="text-[13.5px] font-medium text-[#eef2f7]">
                {e.titel} <span className="font-normal text-[#8b9bb0]">· {e.dimension}</span>
              </p>
              <p className="mt-0.5 text-[13px] leading-snug text-[#c9d4e4]">{e.text}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Veraenderung({ richtung }: { richtung: Richtung }) {
  if (richtung === "besser") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[#4ade80]">
        <ArrowUpRight size={14} aria-hidden /> besser
      </span>
    );
  }
  if (richtung === "schlechter") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[#fb923c]">
        <ArrowDownRight size={14} aria-hidden /> schlechter
      </span>
    );
  }
  if (richtung === "gleich") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[#c9d4e4]">
        <Check size={14} aria-hidden /> unverändert
      </span>
    );
  }
  return <span className="text-[#8b9bb0]">nicht vergleichbar</span>;
}
