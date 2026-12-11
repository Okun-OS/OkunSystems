import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Award, CheckCircle2 } from "lucide-react";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { leseEngpass } from "@/lib/akademie/aufgaben";
import { istFreigegeben } from "@/lib/akademie/zugriff";
import { istSpielart, spielkarte } from "@/lib/akademie/spiele";
import { eigenerKontext, mischschluessel } from "@/lib/akademie/uebung";

import { Uebung } from "../../lektion/[id]/Uebung";
import { schliesseAb } from "../aktionen";

export const dynamic = "force-dynamic";

/**
 * Ein Prüfungslauf.
 *
 * Alle Aufgaben stehen untereinander; erledigte klappen zusammen. Kein
 * Zeitdruck und kein Wegklicken: Wer unterbricht, findet den Lauf wieder.
 */
export default async function LaufSeite({ params }: { params: Promise<{ laufId: string }> }) {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) redirect("/login?ziel=/akademie/pruefung");
  if (!(await istFreigegeben("abschlusspruefung"))) redirect("/akademie");

  const { laufId } = await params;
  const lauf = await db.akademiePruefungslauf.findFirst({
    where: { id: laufId, userId: user.id },
    include: {
      pruefung: true,
      versuche: { select: { aufgabeId: true, punkte: true } },
      zertifikat: { select: { nummer: true, widerrufenAm: true } },
    },
  });
  if (!lauf) notFound();

  let ids: string[] = [];
  try {
    const gelesen: unknown = JSON.parse(lauf.pruefung.aufgabeIds);
    if (Array.isArray(gelesen)) ids = gelesen.filter((x): x is string => typeof x === "string");
  } catch {
    ids = [];
  }

  const aufgaben = await db.akademieAufgabe.findMany({ where: { id: { in: ids } } });
  const inReihenfolge = ids
    .map((id) => aufgaben.find((a) => a.id === id))
    .filter((a): a is (typeof aufgaben)[number] => Boolean(a));

  const erledigt = new Set(lauf.versuche.map((v) => v.aufgabeId));
  const offen = inReihenfolge.filter((a) => !erledigt.has(a.id));
  const kontext = inReihenfolge.some((a) => a.art === "eigener_betrieb")
    ? await eigenerKontext(user.id)
    : null;

  if (lauf.beendetAm) {
    return (
      <div className="ak-auf max-w-[560px] mx-auto bg-[#0c1520] border border-[#1a2840] rounded-xl p-8 text-center">
        {lauf.bestanden ? (
          <div className="relative mx-auto mb-5 h-20 w-20">
            <span className="ak-glimmen absolute inset-2 rounded-full bg-[#4ade80]/20 blur-lg" aria-hidden />
            <svg viewBox="0 0 80 80" className="absolute inset-0 -rotate-90" aria-hidden>
              <circle cx="40" cy="40" r="36" fill="none" stroke="#12203a" strokeWidth="2" />
              <circle
                cx="40"
                cy="40"
                r="36"
                fill="none"
                stroke="#4ade80"
                strokeWidth="2"
                strokeLinecap="round"
                pathLength={1}
                className="ak-zeichnen"
              />
            </svg>
            <Award size={30} className="absolute inset-0 m-auto text-[#4ade80]" aria-hidden />
          </div>
        ) : (
          <Award size={24} className="mx-auto mb-4 text-[#7b8da5]" aria-hidden />
        )}
        <h1 className="text-xl font-bold text-[#f0f0f0] mb-2">
          {lauf.bestanden ? "Bestanden" : "Diesmal nicht"}
        </h1>
        <p className="text-[#a8b5c6] text-sm mb-6">
          {lauf.punkte} von 100 Punkten — nötig waren {lauf.pruefung.bestehenAb}.
        </p>
        {lauf.bestanden && lauf.zertifikat && !lauf.zertifikat.widerrufenAm && (
          <Link
            href={`/zertifikat/${lauf.zertifikat.nummer}`}
            className="inline-block bg-[#00b8ff] text-black font-semibold text-sm rounded-lg px-5 py-2.5 hover:bg-[#33c7ff] transition-colors"
          >
            Zeugnis ansehen
          </Link>
        )}
        {!lauf.bestanden && (
          <p className="text-[11px] text-[#7b8da5]">
            Ein neuer Anlauf ist morgen möglich. Bis dahin lohnt sich das Üben.
          </p>
        )}
        <div className="mt-6">
          <Link href="/akademie/pruefung" className="text-xs text-[#00b8ff] hover:underline">
            Zurück zur Übersicht
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[720px] mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-[#f0f0f0]">{lauf.pruefung.titel}</h1>
        <p className="text-[#888] text-sm mt-1.5">
          {erledigt.size} von {inReihenfolge.length} Aufgaben beantwortet · keine zweite Runde
        </p>
        <div className="h-1.5 bg-[#12203a] rounded-full mt-4 max-w-[320px] overflow-hidden">
          <div
            className="h-full bg-[#00b8ff] rounded-full transition-all"
            style={{
              width: `${inReihenfolge.length === 0 ? 0 : Math.round((erledigt.size / inReihenfolge.length) * 100)}%`,
            }}
          />
        </div>
      </div>

      <div className="space-y-5">
        {inReihenfolge.map((a, i) =>
          erledigt.has(a.id) ? (
            <div
              key={a.id}
              className="flex items-center gap-3 bg-[#0c1520] border border-[#1a2840] rounded-xl px-5 py-4"
            >
              <CheckCircle2 size={15} className="text-[#00b8ff] shrink-0" />
              <span className="text-sm text-[#8b9bb0] flex-1 min-w-0 truncate">
                {i + 1}. {a.titel}
              </span>
              <span className="text-[11px] text-[#7b8da5] shrink-0">beantwortet</span>
            </div>
          ) : (
            <Uebung
              key={a.id}
              aufgabeId={a.id}
              art={a.art}
              titel={`${i + 1}. ${a.titel}`}
              auftrag={a.auftrag}
              xp={null}
              schwelle={a.schwelle}
              bereitsBestanden={false}
              schritte={a.art === "engpass" ? (leseEngpass(a.konfig)?.schritte ?? []) : []}
              eigenerKontext={a.art === "eigener_betrieb" ? kontext : null}
              laufId={lauf.id}
              spiel={istSpielart(a.art) ? spielkarte(a.art, a.konfig, mischschluessel(a.id, user.id as string)) : null}
            />
          )
        )}
      </div>

      <form action={schliesseAb} className="mt-8">
        <input type="hidden" name="laufId" value={lauf.id} />
        <button
          type="submit"
          disabled={offen.length > 0}
          className="bg-[#00b8ff] text-black font-semibold text-sm rounded-lg px-5 py-2.5
            hover:bg-[#33c7ff] transition-colors disabled:bg-[#1a2840] disabled:text-[#7b8da5]"
        >
          {offen.length > 0
            ? `Noch ${offen.length} ${offen.length === 1 ? "Aufgabe" : "Aufgaben"} offen`
            : "Prüfung abgeben"}
        </button>
      </form>
    </div>
  );
}
