import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Captions, FileText, ListVideo, Paperclip, Target, Video } from "lucide-react";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { kapitelAusJson } from "@/lib/akademie/lektion";
import { inhaltsuebersicht } from "@/lib/akademie/lernen/dienst";

export const dynamic = "force-dynamic";

/**
 * Was in jedem Kurs steckt — Lektion für Lektion.
 *
 * Auf einen Blick, wo noch etwas fehlt: ein Video ohne Kapitel, eine Lektion
 * ohne Untertitel, ein Modul ohne Übung. Wer zwanzig Lektionen pflegt, will
 * das nicht in zwanzig Masken nachsehen.
 */
export default async function InhalteSeite() {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");

  const produkte = await db.akademieProdukt.findMany({
    where: { kategorieId: { not: null } },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, istTest: true, kategorieId: true },
  });
  const kategorieIds = produkte.map((p) => p.kategorieId).filter((k): k is string => Boolean(k));

  const kapitel = await db.learningChapter.findMany({
    where: { categoryId: { in: kategorieIds } },
    orderBy: { order: "asc" },
    include: {
      lessons: {
        orderBy: { order: "asc" },
        include: {
          akademieZusatz: { select: { kapitel: true, untertitel: true, text: true } },
          _count: { select: { akademieMaterial: true, akademieAufgaben: true } },
        },
      },
    },
  });

  const programme = await inhaltsuebersicht(kapitel.flatMap((k) => k.lessons.map((l) => l.id)));

  const zeichen = "inline-flex items-center gap-1 text-[10.5px]";

  return (
    <div className="max-w-[900px] mx-auto">
      <Link
        href="/admin/akademie"
        className="text-[#5b6b7f] hover:text-[#c9d4e4] text-xs flex items-center gap-1 mb-6"
      >
        <ArrowLeft size={14} /> Academy
      </Link>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-[#f0f0f0]">Inhalte</h1>
        <p className="text-[#888] text-sm mt-1">
          Kapitel, Untertitel, Texte und Materialien je Lektion. Videos und PDFs lädst du in der{" "}
          <Link href="/admin/lernen" className="text-[#00b8ff] hover:underline">
            Learning Library
          </Link>{" "}
          hoch.
        </p>
      </div>

      {produkte.length === 0 && (
        <p className="text-[#888] text-sm">
          Noch kein Produkt mit einem Lernbereich. Lege unter &bdquo;OKUN Academy&ldquo; ein Produkt an und
          ordne ihm einen Lernbereich zu.
        </p>
      )}

      {produkte.map((p) => (
        <section key={p.id} className="mb-10">
          <h2 className="text-[#f0f0f0] font-semibold text-sm mb-4">
            {p.name}
            {p.istTest && <span className="ml-2 text-[11px] font-normal text-[#f59e0b]">Testinhalt</span>}
          </h2>
          {kapitel
            .filter((k) => k.categoryId === p.kategorieId)
            .map((k) => (
              <div key={k.id} className="mb-5">
                <p className="text-[11px] uppercase tracking-wide text-[#5b6b7f] mb-2">{k.title}</p>
                <div className="space-y-1">
                  {k.lessons.length === 0 && (
                    <p className="text-[11px] text-[#5b6b7f]">Keine Lektion.</p>
                  )}
                  {k.lessons.map((l) => {
                    const marken = kapitelAusJson(l.akademieZusatz?.kapitel).length;
                    const istVideo = l.contentType !== "pdf" && l.contentType !== "text";
                    const hatInhalt = istVideo || l.contentType === "pdf"
                      ? Boolean(l.r2Key || l.externalUrl)
                      : Boolean(l.akademieZusatz?.text?.trim());
                    return (
                      <Link
                        key={l.id}
                        href={`/admin/akademie/lektion/${l.id}`}
                        className="flex items-center gap-3 bg-[#0c1520] border border-[#1a2840] hover:border-[#00b8ff]/40 rounded-lg px-4 py-2.5 transition-colors"
                      >
                        {istVideo ? (
                          <Video size={14} className={hatInhalt ? "text-[#00b8ff]" : "text-[#5b6b7f]"} />
                        ) : (
                          <FileText size={14} className={hatInhalt ? "text-[#00b8ff]" : "text-[#5b6b7f]"} />
                        )}
                        <span className="text-sm text-[#c9d4e4] flex-1 min-w-0 truncate">
                          {l.title}
                          {l.status !== "PUBLISHED" && (
                            <span className="ml-2 text-[10.5px] text-[#5b6b7f]">Entwurf</span>
                          )}
                        </span>
                        {programme.has(l.id) && (
                          <span
                            className={`shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[10px] ${
                              programme.get(l.id)!.veroeffentlicht != null ? "border-[#4ade80]/40 text-[#4ade80]" : "border-[#f59e0b]/40 text-[#f59e0b]"
                            }`}
                            title={programme.get(l.id)!.veroeffentlicht != null ? "Programmierte Lektion, veröffentlicht" : "Programmierte Lektion, Entwurf"}
                          >
                            {programme.get(l.id)!.kennung}
                          </span>
                        )}
                        {!hatInhalt && !programme.get(l.id)?.veroeffentlicht && <span className="text-[10.5px] text-[#f59e0b] shrink-0">ohne Inhalt</span>}
                        <span className={`${zeichen} ${marken ? "text-[#8b9bb0]" : "text-[#3a4a5f]"}`} title="Videokapitel">
                          <ListVideo size={12} /> {marken}
                        </span>
                        <span
                          className={`${zeichen} ${l.akademieZusatz?.untertitel ? "text-[#8b9bb0]" : "text-[#3a4a5f]"}`}
                          title="Untertitel"
                        >
                          <Captions size={12} />
                        </span>
                        <span
                          className={`${zeichen} ${l._count.akademieMaterial ? "text-[#8b9bb0]" : "text-[#3a4a5f]"}`}
                          title="Materialien"
                        >
                          <Paperclip size={12} /> {l._count.akademieMaterial}
                        </span>
                        <span
                          className={`${zeichen} ${l._count.akademieAufgaben ? "text-[#8b9bb0]" : "text-[#3a4a5f]"}`}
                          title="Übungen"
                        >
                          <Target size={12} /> {l._count.akademieAufgaben}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
        </section>
      ))}
    </div>
  );
}
