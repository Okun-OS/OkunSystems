import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ExternalLink, MailCheck, Radar } from "lucide-react";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { formatCents } from "@/lib/money";
import { offeneVertonungen } from "@/lib/akademie/lernen/sprecherdienst";
import { RADAR_ART, alleAnalysen, radarKennzahlen } from "@/lib/radar/selbst-dienst";

import { legeRadarProduktAn } from "../actions";
import { Reiter } from "../Reiter";

export const dynamic = "force-dynamic";

const karte = "mb-6 rounded-xl border border-[#1a2840] bg-[#0c1520] p-6";
const tag = (d: Date) => d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

/**
 * Das Radar zur Selbstanalyse in der Verwaltung.
 *
 * Verkauft wird es wie ein Kurs: als Produkt in der Übersicht, mit Preis,
 * „sichtbar“ und „kaufbar“. Hier steht, was es darüber hinaus zu wissen gibt —
 * ob es angeboten wird, wie viele Zugänge es gibt und welche Analysen
 * entstanden sind.
 *
 * Wer angesprochen werden darf, steht ausdrücklich dabei. Ein Bericht ohne
 * diese Erlaubnis ist ein gekauftes Werkzeug und kein Vertriebskontakt.
 */
export default async function RadarVerwaltung() {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");

  const [produkte, kennzahlen, analysen, offeneAufgaben] = await Promise.all([
    db.akademieProdukt.findMany({
      where: { art: RADAR_ART },
      orderBy: { createdAt: "asc" },
      include: { _count: { select: { kaeufe: true, berechtigungen: true } } },
    }),
    radarKennzahlen(),
    alleAnalysen(),
    offeneVertonungen().catch(() => 0),
  ]);
  const sichtbare = produkte.filter((p) => p.sichtbar && !p.istTest);

  return (
    <div className="mx-auto max-w-[980px]">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#f0f0f0]">OKUN Radar — Selbstanalyse</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#8b9bb0]">
            Das Radar ohne Gespräch: Der Betrieb füllt es selbst aus und bekommt seinen Bericht. Verkauft wird es über
            dieselbe Kasse wie die Kurse. Das Radar im Closing-Gespräch bleibt davon unberührt.
          </p>
        </div>
        <Radar size={22} className="mt-1 shrink-0 text-[#00b8ff]" aria-hidden />
      </div>

      <Reiter aktiv="radar" offen={offeneAufgaben} />

      {/* Angebot */}
      <section className={karte} aria-labelledby="angebot" data-radar-angebot={sichtbare.length > 0 ? "sichtbar" : produkte.length > 0 ? "angelegt" : "fehlt"}>
        <h2 id="angebot" className="mb-4 text-sm font-semibold text-[#f0f0f0]">
          Angebot
        </h2>
        {produkte.length === 0 ? (
          <>
            <p className="mb-4 max-w-2xl text-[13px] leading-relaxed text-[#c9d4e4]">
              Es gibt noch kein Radar-Produkt. Mit einem Klick legen Sie eines an — zunächst unsichtbar und nicht kaufbar,
              mit einem Preis von {formatCents(4900)}. Name, Texte und Preis ändern Sie danach in der Übersicht.
            </p>
            <form action={legeRadarProduktAn}>
              <button type="submit" className="rounded-lg bg-[#00b8ff] px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-[#33c7ff]" data-anlegen>
                Radar-Produkt anlegen
              </button>
            </form>
          </>
        ) : (
          <>
            <ul className="space-y-3">
              {produkte.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-lg border border-[#12203a] px-4 py-3" data-produkt={p.schluessel}>
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium text-[#f0f0f0]">
                      {p.name}
                      {p.istTest && <span className="ml-2 text-[11px] font-normal text-[#f59e0b]">Testinhalt</span>}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#8b9bb0]">
                      {formatCents(p.preisCents, p.waehrung)} · {p._count.kaeufe} Käufe · {p._count.berechtigungen} Zugänge
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-[11.5px]">
                    <span className={`rounded-full border px-2.5 py-0.5 ${p.sichtbar ? "border-[#4ade80]/40 text-[#4ade80]" : "border-[#2a3a55] text-[#8b9bb0]"}`}>
                      {p.sichtbar ? "sichtbar" : "nicht sichtbar"}
                    </span>
                    <span className={`rounded-full border px-2.5 py-0.5 ${p.kaufbar ? "border-[#4ade80]/40 text-[#4ade80]" : "border-[#2a3a55] text-[#8b9bb0]"}`}>
                      {p.kaufbar ? "kaufbar" : "nicht kaufbar"}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-4 max-w-2xl text-[12.5px] leading-relaxed text-[#8b9bb0]">
              {sichtbare.length === 0
                ? "Solange kein Radar-Produkt sichtbar ist, gibt es die Seite /radar nicht und in der Kopfzeile der Website steht kein Punkt „Radar“."
                : sichtbare.length === 1
                  ? "Die Seite /radar zeigt dieses Produkt; in der Kopfzeile der Website steht der Punkt „Radar“."
                  : "Mehrere Radar-Produkte sind sichtbar. Die Seite /radar zeigt das zuerst angelegte."}
            </p>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
              <Link href="/admin/akademie" className="inline-flex items-center gap-1.5 text-[#00b8ff] hover:underline">
                Preis, Texte und Sichtbarkeit ändern <ArrowRight size={13} aria-hidden />
              </Link>
              {sichtbare.length > 0 && (
                <a href="/radar" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[#00b8ff] hover:underline">
                  Seite auf der Website <ExternalLink size={13} aria-hidden />
                </a>
              )}
              <Link href="/radar/analysen" className="inline-flex items-center gap-1.5 text-[#00b8ff] hover:underline" data-ausprobieren>
                Radar selbst ausprobieren <ArrowRight size={13} aria-hidden />
              </Link>
            </div>
          </>
        )}
      </section>

      {/* Kennzahlen */}
      <dl className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Zugänge", kennzahlen.zugaenge],
          ["Analysen laufen", kennzahlen.laufend],
          ["Abgeschlossen", kennzahlen.abgeschlossen],
          ["Kontakt erlaubt", kennzahlen.kontakt],
        ].map(([name, wert]) => (
          <div key={name} className="rounded-xl border border-[#1a2840] bg-[#0c1520] px-4 py-3.5">
            <dt className="text-[11.5px] text-[#8b9bb0]">{name}</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#f0f0f0]">{wert}</dd>
          </div>
        ))}
      </dl>

      {/* Analysen */}
      <section className={karte} aria-labelledby="analysen">
        <h2 id="analysen" className="mb-1 text-sm font-semibold text-[#f0f0f0]">
          Analysen
        </h2>
        <p className="mb-4 max-w-2xl text-[12.5px] leading-relaxed text-[#8b9bb0]">
          Einsehbar zur Unterstützung. Auf ein Ergebnis ansprechen dürfen Sie nur, wo „Kontakt erlaubt“ steht — der
          Betrieb hat dem im Bericht ausdrücklich zugestimmt und kann es dort widerrufen.
        </p>
        {analysen.length === 0 ? (
          <p className="text-[13px] text-[#8b9bb0]" data-leer>
            Noch keine Analyse.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[13px]" data-analysen>
              <thead>
                <tr className="text-[11px] uppercase tracking-[0.1em] text-[#8b9bb0]">
                  <th scope="col" className="py-2 pr-4 font-medium">Betrieb</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Konto</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Stand</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Gesamtbild</th>
                  <th scope="col" className="py-2 font-medium">Kontakt</th>
                </tr>
              </thead>
              <tbody className="text-[#c9d4e4]">
                {analysen.map((a) => (
                  <tr key={a.id} className="border-t border-[#12203a] align-top" data-analyse={a.id} data-kontakt={a.kontaktErlaubt ? 1 : 0}>
                    <td className="py-2.5 pr-4">
                      <Link href={`/admin/akademie/radar/${a.id}`} className="font-medium text-[#f0f0f0] hover:text-[#00b8ff] hover:underline">
                        {a.firma ?? "(noch ohne Namen)"}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-4">
                      {a.name ? `${a.name} · ` : ""}
                      <span className="text-[#8b9bb0]">{a.email}</span>
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-4">
                      {a.status === "abgeschlossen" && a.abgeschlossenAm ? `abgeschlossen ${tag(a.abgeschlossenAm)}` : `läuft seit ${tag(a.begonnenAm)}`}
                    </td>
                    <td className="py-2.5 pr-4">{a.gesamtbild ?? "—"}</td>
                    <td className="py-2.5">
                      {a.kontaktErlaubt ? (
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#4ade80]">
                          <MailCheck size={13} aria-hidden /> erlaubt{a.kontaktErlaubtAm ? ` (${tag(a.kontaktErlaubtAm)})` : ""}
                        </span>
                      ) : (
                        <span className="text-[#8b9bb0]">nicht erlaubt</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
