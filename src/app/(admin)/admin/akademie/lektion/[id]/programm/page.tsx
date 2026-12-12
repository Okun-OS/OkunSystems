import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Check, CircleDashed, Download, Eye, Film, Mic, RotateCcw, Rocket } from "lucide-react";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { istAktiv, istFreigabe } from "@/lib/akademie/freigaben";
import {
  PRUEFUNGEN,
  PRUEFUNGSNAME,
  dateienImRepository,
  fassungenVon,
  fehlendePruefungen,
  leseKatalog,
} from "@/lib/akademie/lernen/dienst";
import { VORLAGENNAME } from "@/lib/akademie/lernen/schema";
import { abgeschaltete } from "@/lib/akademie/zugriff";

import { nimmVeroeffentlichungZurueck, setzePruefung, speichereNotiz, veroeffentlicheFassung } from "./actions";
import { Import } from "./Import";

export const dynamic = "force-dynamic";

const karte = "bg-[#0c1520] border border-[#1a2840] rounded-xl p-6 mb-6";
const knopf =
  "inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3 py-1.5 text-xs text-[#c9d4e4] hover:border-[#00b8ff]/50 hover:text-white transition-colors";

const ZUSTAND: Record<string, { name: string; farbe: string }> = {
  entwurf: { name: "Entwurf", farbe: "text-[#f59e0b] border-[#f59e0b]/40" },
  veroeffentlicht: { name: "veröffentlicht", farbe: "text-[#4ade80] border-[#4ade80]/40" },
  abgeloest: { name: "abgelöst", farbe: "text-[#5b6b7f] border-[#1f3252]" },
};

function datum(d: Date | string): string {
  return new Date(d).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
}

/**
 * Der programmierte Inhalt einer Lektion: aufnehmen, prüfen, veröffentlichen.
 *
 * Der Weg ist immer derselbe. Eine Datei wird als Entwurf aufgenommen,
 * jemand sieht sie sich in der Vorschau an, drei Prüfungen werden
 * abgehakt — erst dann lässt sie sich veröffentlichen. Ältere Fassungen
 * bleiben stehen: Der Rückweg ist ein Knopf, kein Wiederherstellen.
 */
export default async function ProgrammSeite({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; fehler?: string }>;
}) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");

  const { id } = await params;
  const { ok, fehler } = await searchParams;
  const [lektion, fassungen, dateien, katalog, aus, zusatz] = await Promise.all([
    db.learningLesson.findUnique({ where: { id }, select: { id: true, title: true, contentType: true, r2Key: true, externalUrl: true, chapter: { select: { title: true } } } }),
    fassungenVon(id),
    dateienImRepository(),
    leseKatalog(),
    abgeschaltete(),
    db.akademieLektionZusatz.findUnique({ where: { lektionId: id }, select: { text: true } }),
  ]);
  if (!lektion) notFound();

  const aktiv = fassungen.find((f) => f.zustand === "veroeffentlicht") ?? null;
  const kennung = fassungen[0]?.kennung ?? null;
  const schalterAn = istAktiv("interaktive_lektionen", aus);
  const titelVon = new Map(katalog.lektionen.map((k) => [k.id, k.titel]));

  // Was Lernende sehen, wenn die programmierte Fassung nicht läuft.
  const art = lektion.contentType === "pdf" ? "pdf" : lektion.contentType === "text" ? "text" : "video";
  const ohneProgramm =
    art === "text"
      ? zusatz?.text?.trim()
        ? "den Text der Lektion"
        : aktiv
          ? "die Textfassung aus der Lektionsdatei"
          : "nichts — die Lektion hat noch keinen Text"
      : art === "pdf"
        ? lektion.r2Key
          ? "das PDF der Lektion"
          : "nichts — die Lektion hat noch kein PDF"
        : lektion.r2Key || lektion.externalUrl
          ? "das Video der Lektion"
          : "nichts — die Lektion hat noch kein Video";

  return (
    <div className="max-w-[860px] mx-auto">
      <Link href={`/admin/akademie/lektion/${id}`} className="text-[#5b6b7f] hover:text-[#c9d4e4] text-xs flex items-center gap-1 mb-6">
        <ArrowLeft size={14} /> {lektion.title}
      </Link>

      <div className="mb-8">
        <p className="text-[11px] text-[#5b6b7f] mb-1">{lektion.chapter.title}</p>
        <h1 className="text-2xl font-bold text-[#f0f0f0]">Programmierte Lektion</h1>
        <p className="text-[#888] text-sm mt-1">
          Animation oder Lernumgebung an dieser Lektion — als Datei aufgenommen, geprüft und veröffentlicht. Alle Kennungen im{" "}
          <Link href="/admin/akademie/lektionsinhalte" className="text-[#00b8ff] hover:underline">
            Katalog
          </Link>
          .
        </p>
      </div>

      {ok && <p className="mb-6 rounded-lg border border-[#14532d] bg-[#0c1f14] px-4 py-3 text-sm text-[#4ade80]">{ok}</p>}
      {fehler && <p className="mb-6 rounded-lg border border-[#4a1a1a] bg-[#1f0e0e] px-4 py-3 text-sm text-[#ff6b6b]">{fehler}</p>}

      <div className={karte}>
        <h2 className="text-[#f0f0f0] font-semibold text-sm mb-3">Was Lernende gerade sehen</h2>
        {aktiv && schalterAn ? (
          <p className="text-sm text-[#c9d4e4]">
            Fassung {aktiv.fassung} — {VORLAGENNAME[aktiv.vorlage]} „{aktiv.titel}“.
          </p>
        ) : (
          <p className="text-sm text-[#c9d4e4]">
            {aktiv ? "Die programmierte Fassung ist veröffentlicht, aber der Schalter ist aus. Zu sehen ist " : "Keine programmierte Fassung. Zu sehen ist "}
            {ohneProgramm}.
          </p>
        )}
        <p className="text-[11px] text-[#5b6b7f] mt-2">
          Schalter „Programmierte Lektionen“: {schalterAn ? "an" : "aus"} · „Selbstkontrolle in Lektionen“:{" "}
          {istFreigabe("lektion_selbstkontrolle") && istAktiv("lektion_selbstkontrolle", aus) ? "an" : "aus"} · umstellen unter{" "}
          <Link href="/admin/akademie" className="text-[#00b8ff] hover:underline">
            OKUN Academy
          </Link>
          . Ist der Schalter aus oder die Veröffentlichung zurückgenommen, sehen Lernende {ohneProgramm}.
        </p>
        {aktiv && (
          <form action={nimmVeroeffentlichungZurueck} className="mt-4">
            <input type="hidden" name="lektionId" value={id} />
            <button type="submit" className={knopf}>
              <RotateCcw size={12} /> Veröffentlichung zurücknehmen
            </button>
          </form>
        )}
      </div>

      <div className={karte}>
        <h2 className="text-[#f0f0f0] font-semibold text-sm mb-1">Neue Fassung aufnehmen</h2>
        <p className="text-[#888] text-xs mb-5">
          Geprüft wird das Schema, jede Querverbindung in der Datei, die genannten Schalter und Assets und ob die Kennung schon vergeben ist.
        </p>
        <Import lektionId={id} dateien={dateien.map((d) => ({ kennung: d.kennung, titel: titelVon.get(d.kennung) ?? null }))} vorauswahl={kennung && dateien.some((d) => d.kennung === kennung) ? kennung : null} />
      </div>

      <div className={karte}>
        <h2 className="text-[#f0f0f0] font-semibold text-sm mb-1">Fassungen</h2>
        <p className="text-[#888] text-xs mb-5">
          Veröffentlichen lässt sich nur, was Redaktion, Technik und Recht abgehakt haben. Wer abhakt, steht mit Datum dabei — das ist das Freigabeprotokoll.
        </p>
        {fassungen.length === 0 && <p className="text-[#888] text-xs">Noch keine Fassung.</p>}

        <div className="space-y-4">
          {fassungen.map((f) => {
            const offen = fehlendePruefungen(f.pruefung);
            const z = ZUSTAND[f.zustand] ?? ZUSTAND.entwurf;
            const fest = f.zustand === "veroeffentlicht";
            return (
              <section key={f.id} className="rounded-lg border border-[#12203a] bg-[#080c14] p-4" aria-label={`Fassung ${f.fassung}`}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-3">
                  <span className="font-mono text-sm text-[#f0f0f0]">Fassung {f.fassung}</span>
                  <span className={`rounded-md border px-2 py-0.5 text-[10.5px] ${z.farbe}`}>{z.name}</span>
                  <span className="text-xs text-[#8b9bb0]">
                    {f.kennung} · {VORLAGENNAME[f.vorlage] ?? f.vorlage}
                    {f.dateiversion != null && ` · Dateiversion ${f.dateiversion}`}
                  </span>
                  <span className="ml-auto text-[11px] text-[#5b6b7f]">
                    aufgenommen {datum(f.createdAt)}
                    {f.veroeffentlichtAm && ` · veröffentlicht ${datum(f.veroeffentlichtAm)}`}
                  </span>
                </div>
                <p className="text-sm text-[#c9d4e4] mb-3">{f.titel}</p>
                {!f.lesbar && (
                  <p className="mb-3 text-xs text-[#ff6b6b]">Diese Fassung passt nicht mehr zum heutigen Schema. Sie lässt sich nicht anzeigen und nicht veröffentlichen — bitte die Datei neu aufnehmen.</p>
                )}

                <div className="flex flex-wrap gap-2 mb-4">
                  {PRUEFUNGEN.map((p) => {
                    const e = f.pruefung[p];
                    return (
                      <form key={p} action={setzePruefung}>
                        <input type="hidden" name="id" value={f.id} />
                        <input type="hidden" name="art" value={p} />
                        <input type="hidden" name="an" value={e ? "0" : "1"} />
                        <button
                          type="submit"
                          disabled={fest}
                          aria-pressed={Boolean(e)}
                          title={fest ? "An einer veröffentlichten Fassung wird nichts mehr geändert." : e ? "Häkchen zurücknehmen" : "Als geprüft abhaken"}
                          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-left text-xs transition-colors disabled:cursor-not-allowed ${
                            e ? "border-[#4ade80]/40 bg-[#0c1f14] text-[#4ade80]" : "border-[#1a2840] text-[#8b9bb0] hover:border-[#00b8ff]/50 hover:text-white"
                          }`}
                        >
                          {e ? <Check size={13} /> : <CircleDashed size={13} />}
                          <span>
                            {PRUEFUNGSNAME[p]}
                            {e && (
                              <span className="block text-[10px] text-[#7fb894]">
                                {e.von} · {datum(e.am)}
                              </span>
                            )}
                          </span>
                        </button>
                      </form>
                    );
                  })}
                </div>

                <form action={speichereNotiz} className="mb-4">
                  <input type="hidden" name="id" value={f.id} />
                  <label className="block text-[11px] uppercase tracking-wide text-[#5b6b7f] mb-1.5" htmlFor={`notiz-${f.id}`}>
                    Offene Mängel und Notizen
                  </label>
                  <div className="flex gap-2">
                    <textarea
                      id={`notiz-${f.id}`}
                      name="notiz"
                      rows={2}
                      defaultValue={f.notiz ?? ""}
                      className="flex-1 bg-[#0c1520] border border-[#1a2840] rounded-lg px-3 py-2 text-xs text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none"
                      placeholder="Was vor der Veröffentlichung noch zu klären ist."
                    />
                    <button type="submit" className={`${knopf} self-start`}>
                      Festhalten
                    </button>
                  </div>
                </form>

                <div className="flex flex-wrap items-center gap-2">
                  {f.lesbar && (
                    <Link href={`/admin/akademie/lektion/${id}/programm/vorschau/${f.fassung}`} className={knopf}>
                      <Eye size={12} /> Vorschau
                    </Link>
                  )}
                  {f.lesbar && f.vorlage === "motion" && (
                    <>
                      <Link href={`/admin/akademie/lektion/${id}/programm/vertonen?fassung=${f.fassung}`} className={knopf} title="Den Sprechertext selbst einsprechen — am Teleprompter, im Takt der Animation.">
                        <Mic size={12} /> Vertonen
                      </Link>
                      <Link href={`/admin/akademie/lektion/${id}/programm/bild/${f.fassung}`} className={knopf} title="Das reine Bild in 1920 × 1080 — daraus rendert das Skript das Video.">
                        <Film size={12} /> Renderansicht
                      </Link>
                      <a href={`/admin/akademie/lektion/${id}/programm/datei/${f.fassung}?art=vtt`} className={knopf}>
                        <Download size={12} /> Untertitel (VTT)
                      </a>
                      <a href={`/admin/akademie/lektion/${id}/programm/datei/${f.fassung}?art=transkript`} className={knopf}>
                        <Download size={12} /> Sprechertext
                      </a>
                    </>
                  )}
                  {f.lesbar && (
                    <a href={`/admin/akademie/lektion/${id}/programm/datei/${f.fassung}?art=json`} className={knopf}>
                      <Download size={12} /> Lektionsdatei
                    </a>
                  )}
                  {!fest && f.lesbar && (
                    <form action={veroeffentlicheFassung} className="ml-auto flex items-center gap-3">
                      <input type="hidden" name="id" value={f.id} />
                      {offen.length > 0 && <span className="text-[11px] text-[#5b6b7f]">Es fehlt: {offen.map((p) => PRUEFUNGSNAME[p]).join(", ")}</span>}
                      <button
                        type="submit"
                        disabled={offen.length > 0}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#00b8ff] px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-[#33c7ff] transition-colors disabled:cursor-not-allowed disabled:bg-[#12203a] disabled:text-[#5b6b7f]"
                      >
                        <Rocket size={12} /> {f.zustand === "abgeloest" ? "Wieder veröffentlichen" : "Veröffentlichen"}
                      </button>
                    </form>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
