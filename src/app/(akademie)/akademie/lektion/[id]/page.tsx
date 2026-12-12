import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, Bot, CheckCircle2, FileText } from "lucide-react";

import { Dokument } from "@/components/akademie/dokument";
import { Lernraum } from "@/components/akademie/lernen/Lernraum";
import { Textinhalt } from "@/components/akademie/textinhalt";
import { db } from "@/lib/db";
import { istAktiv, istFreigabe } from "@/lib/akademie/freigaben";
import { ladeUmgebung } from "@/lib/akademie/lektionsdaten";
import { aktiverInhalt, meinLektionsstand } from "@/lib/akademie/lernen/dienst";
import { eingeschalteteAufnahme } from "@/lib/akademie/lernen/sprecherdienst";
import { ENGINEVERSION } from "@/lib/akademie/lernen/versionen";
import { aufgabenZurLektion, eigenerKontext } from "@/lib/akademie/uebung";
import { wache } from "@/lib/akademie/wache";
import { wasserzeichen } from "@/lib/akademie/zugang";
import { abgeschaltete, darfLektion, istFreigegeben } from "@/lib/akademie/zugriff";

import { schliesseLektionAb } from "./abschluss";
import { lektionsstandLoeschen, lektionsstandSpeichern, promptUebernehmen } from "./lernen-aktionen";
import { Lektionsraum } from "./Lektionsraum";
import { Uebung } from "./Uebung";

export const dynamic = "force-dynamic";

export default async function LektionSeite({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const { id } = await params;
  // Ein Merker oder ein Suchtreffer führt an eine Stelle, nicht an den Anfang.
  const t = Number((await searchParams).t);
  const startSekunde = Number.isFinite(t) && t >= 0 ? Math.floor(t) : null;
  const stand = await wache();

  if (stand.art === "anmelden") redirect(`/login?ziel=/akademie/lektion/${id}`);
  if (stand.art === "code_noetig") redirect("/akademie/bestaetigen");
  if (stand.art === "slots_voll" || stand.art === "gesperrt") redirect("/akademie/geraete");
  if (stand.art === "kennung_fehlt" || stand.art === "kein_zugang") redirect("/akademie");

  if (!(await darfLektion(stand.userId, id))) notFound();

  const [lektion, konto, fortschritt, uebungen, umgebung, mitWasserzeichen, mitXp, mitTutor] = await Promise.all([
    db.learningLesson.findUnique({
      where: { id },
      include: {
        chapter: {
          select: {
            id: true,
            title: true,
            lessons: {
              where: { isActive: true, status: "PUBLISHED" },
              orderBy: { order: "asc" },
              select: { id: true, title: true },
            },
          },
        },
      },
    }),
    db.user.findUnique({ where: { id: stand.userId }, select: { name: true, email: true } }),
    db.lessonProgress.findUnique({
      where: { userId_lessonId: { userId: stand.userId, lessonId: id } },
      select: { progressPct: true, status: true },
    }),
    aufgabenZurLektion(stand.userId, id),
    ladeUmgebung(stand.userId, id),
    istFreigegeben("wasserzeichen"),
    istFreigegeben("aktivitaets_xp"),
    istFreigegeben("ki_tutor"),
  ]);
  if (!lektion || !konto) notFound();

  // Für „Am eigenen Betrieb": seine größten Posten aus dem Blueprint, als
  // Gedächtnisstütze. Hat er keinen, schreibt er seinen Fall selbst.
  const kontext = uebungen.some((u) => u.art === "eigener_betrieb")
    ? await eigenerKontext(stand.userId)
    : null;

  const art = lektion.contentType === "pdf" ? "pdf" : lektion.contentType === "text" ? "text" : "video";

  /*
    Hängt an der Lektion ein programmierter Inhalt — eine Animation oder eine
    Lernumgebung —, tritt er an die Stelle von Video, PDF oder Text. Aber nur,
    wenn eine Fassung veröffentlicht ist und alle Schalter stehen, die sie
    nennt. Sonst zeigt die Lektion, was sie ohnehin hat; ist das nichts, steht
    dort die ausgeschriebene Erklärung aus der Fassung.
  */
  const [inhalt, aus] = await Promise.all([aktiverInhalt(id), abgeschaltete()]);
  const schalterAn =
    inhalt !== null &&
    istAktiv("interaktive_lektionen", aus) &&
    inhalt.lektion.featureFlags.every((f) => istFreigabe(f) && istAktiv(f, aus));
  const programm = schalterAn ? inhalt : null;
  const gespeichert = programm ? await meinLektionsstand(stand.userId, id, programm.lektion.template) : null;
  // Läuft zur Animation eine eigene Sprecheraufnahme, trägt die Adresse des Tons ihre Kennung:
  // Wer die Lektion nach einem Wechsel öffnet, bekommt nicht den Ton von vorher aus dem Zwischenspeicher.
  const eigenerTon = programm?.lektion.template === "motion" && programm.lektion.content.ton ? await eingeschalteteAufnahme(id, programm.lektion, programm.lektion.content.ton) : null;
  const ersatztext = !programm && inhalt && art === "text" && !umgebung.text ? inhalt.lektion.alternative : null;

  // Die Seite kennt nur die eigene Adresse des Videos. Was dahinter liegt,
  // gibt es erst nach einer Prüfung bei jedem Abruf — siehe /api/akademie/video.
  const video =
    art === "video" ? (lektion.r2Key ? `/api/akademie/video/${id}` : lektion.externalUrl) : null;

  const reihe = lektion.chapter.lessons;
  const stelle = reihe.findIndex((l) => l.id === id);
  const vorher = stelle > 0 ? reihe[stelle - 1] : null;
  const nachher = stelle >= 0 && stelle < reihe.length - 1 ? reihe[stelle + 1] : null;
  const abgeschlossen = fortschritt?.status === "completed";

  return (
    <div className={programm ? "max-w-[1180px]" : "max-w-[900px]"}>
      <Link
        href="/akademie"
        className="text-[#7b8da5] hover:text-[#c9d4e4] text-xs flex items-center gap-1 mb-4"
      >
        <ArrowLeft size={14} /> {lektion.chapter.title}
      </Link>

      <h1 className="text-xl sm:text-2xl font-bold text-[#f0f0f0] mb-2 tracking-tight">
        {lektion.title}
      </h1>

      {programm && (
        <div className="mt-4">
          <Lernraum
            lektion={programm.lektion}
            fassung={programm.fassung}
            gespeichert={gespeichert && gespeichert.engineVersion === ENGINEVERSION[programm.lektion.template] ? gespeichert.daten : null}
            selbstkontrolle={istAktiv("lektion_selbstkontrolle", aus)}
            merkschluessel={`${stand.userId}:${id}:${programm.fassung}`}
            assetBasis={`/api/akademie/lektionsasset/${id}`}
            assetAnhang={eigenerTon ? `?a=${encodeURIComponent(eigenerTon.id)}` : ""}
            sofortAdresse={`/api/akademie/lektionsstand/${encodeURIComponent(id)}`}
            vorschau={false}
            speichere={lektionsstandSpeichern.bind(null, id, programm.lektion.template)}
            loesche={lektionsstandLoeschen.bind(null, id)}
            inBibliothek={promptUebernehmen.bind(null, id)}
            wasserzeichen={mitWasserzeichen ? wasserzeichen(konto.name, konto.email) : null}
          />
        </div>
      )}

      {!programm && art === "video" && !video && (
        <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-8 text-center mt-4">
          <FileText size={20} className="text-[#7b8da5] mx-auto mb-3" />
          <p className="text-[#888] text-sm">Für diese Lektion liegt noch kein Video bereit.</p>
        </div>
      )}

      {!programm && art === "pdf" && lektion.r2Key && (
        <div className="mt-4">
          <Dokument quelle={`/api/akademie/lektion-datei/${id}`} titel={lektion.title} />
        </div>
      )}

      {ersatztext && (
        <div className="mt-5 bg-[#0c1520] border border-[#1a2840] rounded-xl p-6 sm:p-8">
          <Textinhalt text={ersatztext} />
        </div>
      )}

      {!programm && art === "text" && umgebung.text && (
        <div className="mt-5 bg-[#0c1520] border border-[#1a2840] rounded-xl p-6 sm:p-8">
          <Textinhalt text={umgebung.text} />
        </div>
      )}

      {(programm || art !== "video" || video) && (
        <Lektionsraum
          lektionId={id}
          titel={lektion.title}
          quelle={programm ? null : video}
          wasserzeichen={mitWasserzeichen ? wasserzeichen(konto.name, konto.email) : null}
          startBei={fortschritt?.progressPct ?? 0}
          startSekunde={startSekunde}
          umgebung={umgebung}
        />
      )}

      {lektion.description && (
        <div className="mt-6 bg-[#0c1520] border border-[#1a2840] rounded-xl p-6">
          <p className="text-[#c9d4e4] text-sm leading-relaxed whitespace-pre-wrap">
            {lektion.description}
          </p>
        </div>
      )}

      {/* Text und PDF haben kein Ende, das sich messen ließe — der Lernende
          sagt selbst, wann er fertig ist. */}
      {(programm || art !== "video") && (
        <div className="mt-6">
          {abgeschlossen ? (
            <p className="flex items-center gap-2 text-sm text-[#4ade80]">
              <CheckCircle2 size={15} /> Abgeschlossen
            </p>
          ) : (
            <form action={schliesseLektionAb}>
              <input type="hidden" name="lektionId" value={id} />
              <button
                type="submit"
                className="bg-[#00b8ff] text-black font-semibold text-sm rounded-lg px-5 py-2.5 hover:bg-[#33c7ff] transition-colors"
              >
                {programm ? "Lektion abschließen" : "Als gelesen abschließen"}
              </button>
            </form>
          )}
        </div>
      )}

      {mitTutor && (
        <Link
          href={`/akademie/tutor?lektion=${id}`}
          className="mt-8 flex items-center gap-3 rounded-xl border border-[#1a2840] bg-[#0c1520] px-5 py-4 text-sm text-[#c9d4e4] transition-colors hover:border-[#00b8ff]/50"
        >
          <Bot size={17} className="shrink-0 text-[#00b8ff]" />
          <span className="min-w-0 flex-1">
            Frage zu dieser Lektion?
            <span className="block text-[12px] text-[#7b8da5]">Der Tutor antwortet aus dem Kurs und zeigt die Stelle.</span>
          </span>
        </Link>
      )}

      {uebungen.length > 0 && (
        <div className="mt-10 space-y-5">
          <h2 className="text-[#f0f0f0] font-semibold text-sm">Üben</h2>
          {uebungen.map((u) => (
            <Uebung
              key={u.id}
              aufgabeId={u.id}
              art={u.art}
              schritte={u.schritte}
              eigenerKontext={u.art === "eigener_betrieb" ? kontext : null}
              titel={u.titel}
              auftrag={u.auftrag}
              xp={mitXp ? u.xp : null}
              schwelle={u.schwelle}
              bereitsBestanden={u.bestanden}
              spiel={u.spiel}
              loesung={u.loesung}
            />
          ))}
        </div>
      )}

      <div className="mt-10 flex items-center justify-between gap-4">
        {vorher ? (
          <Link
            href={`/akademie/lektion/${vorher.id}`}
            className="text-xs text-[#8b9bb0] hover:text-[#f0f0f0] flex items-center gap-1.5 min-w-0"
          >
            <ArrowLeft size={13} className="shrink-0" />
            <span className="truncate">{vorher.title}</span>
          </Link>
        ) : (
          <span />
        )}
        {nachher && (
          <Link
            href={`/akademie/lektion/${nachher.id}`}
            className="text-xs text-[#00b8ff] hover:underline flex items-center gap-1.5 min-w-0 text-right"
          >
            <span className="truncate">{nachher.title}</span>
            <ArrowRight size={13} className="shrink-0" />
          </Link>
        )}
      </div>
    </div>
  );
}
