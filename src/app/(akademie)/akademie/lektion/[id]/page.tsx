import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, FileText } from "lucide-react";

import { db } from "@/lib/db";
import { getPresignedReadUrl } from "@/lib/storage";
import { wasserzeichen } from "@/lib/akademie/zugang";
import { wache } from "@/lib/akademie/wache";
import { darfLektion } from "@/lib/akademie/zugriff";

import { aufgabenZurLektion, eigenerKontext } from "@/lib/akademie/uebung";

import { Spieler } from "./Spieler";
import { Uebung } from "./Uebung";

export const dynamic = "force-dynamic";

export default async function LektionSeite({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const stand = await wache();

  if (stand.art === "anmelden") redirect(`/login?ziel=/akademie/lektion/${id}`);
  if (stand.art === "code_noetig") redirect("/akademie/bestaetigen");
  if (stand.art === "slots_voll" || stand.art === "gesperrt") redirect("/akademie/geraete");
  if (stand.art === "kennung_fehlt" || stand.art === "kein_zugang") redirect("/akademie");

  if (!(await darfLektion(stand.userId, id))) notFound();

  const [lektion, konto] = await Promise.all([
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
  ]);
  if (!lektion || !konto) notFound();

  const [fortschritt, uebungen] = await Promise.all([
    db.lessonProgress.findUnique({
      where: { userId_lessonId: { userId: stand.userId, lessonId: id } },
      select: { progressPct: true },
    }),
    aufgabenZurLektion(stand.userId, id),
  ]);

  // Für „Am eigenen Betrieb": seine größten Posten aus dem Blueprint, als
  // Gedächtnisstütze. Hat er keinen, schreibt er seinen Fall selbst.
  const kontext = uebungen.some((u) => u.art === "eigener_betrieb")
    ? await eigenerKontext(stand.userId)
    : null;

  // Die Adresse ist kurzlebig und wird je Aufruf neu gezeichnet: Ein
  // weitergegebener Link ist nach einer Stunde wertlos.
  const quelle = lektion.r2Key
    ? await getPresignedReadUrl(lektion.r2Key, 3600)
    : lektion.externalUrl;

  const reihe = lektion.chapter.lessons;
  const stelle = reihe.findIndex((l) => l.id === id);
  const vorher = stelle > 0 ? reihe[stelle - 1] : null;
  const nachher = stelle >= 0 && stelle < reihe.length - 1 ? reihe[stelle + 1] : null;

  return (
    <div className="max-w-[860px] mx-auto">
      <Link
        href="/akademie"
        className="text-[#5b6b7f] hover:text-[#c9d4e4] text-xs flex items-center gap-1 mb-5"
      >
        <ArrowLeft size={14} /> {lektion.chapter.title}
      </Link>

      <h1 className="text-xl font-bold text-[#f0f0f0] mb-5">{lektion.title}</h1>

      {quelle ? (
        <Spieler
          lektionId={id}
          quelle={quelle}
          wasserzeichen={wasserzeichen(konto.name, konto.email)}
          startBei={fortschritt?.progressPct ?? 0}
        />
      ) : (
        <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-8 text-center">
          <FileText size={20} className="text-[#5b6b7f] mx-auto mb-3" />
          <p className="text-[#888] text-sm">Für diese Lektion liegt noch kein Video bereit.</p>
        </div>
      )}

      {lektion.description && (
        <div className="mt-6 bg-[#0c1520] border border-[#1a2840] rounded-xl p-6">
          <p className="text-[#c9d4e4] text-sm leading-relaxed whitespace-pre-wrap">
            {lektion.description}
          </p>
        </div>
      )}

      {uebungen.length > 0 && (
        <div className="mt-8 space-y-5">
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
              xp={u.xp}
              schwelle={u.schwelle}
              bereitsBestanden={u.bestanden}
            />
          ))}
        </div>
      )}

      <div className="mt-8 flex items-center justify-between gap-4">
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
