import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, FileText, Pencil } from "lucide-react";

import { auth } from "@/auth";
import { Selbstbericht } from "@/components/radar/selbst/Selbstbericht";
import { BOOKING_URL } from "@/lib/marketing/company";
import { vergleiche } from "@/lib/radar/selbst";
import { ladeAnalyse, vorherigerBericht } from "@/lib/radar/selbst-dienst";

import { oeffneAnalyse } from "../../../aktionen";

export const dynamic = "force-dynamic";
export const metadata = { title: "Bericht · OKUN Radar" };

/**
 * Der Bericht einer abgeschlossenen Analyse.
 *
 * Gezeigt wird, was beim Abschluss eingefroren wurde — nicht neu gerechnet.
 * Wird eine Analyse zum Ändern geöffnet, bleibt ihr bisheriger Bericht hier
 * lesbar, bis der neue steht.
 */
export default async function BerichtSeite({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  const userId = (session?.user as { id: string }).id;

  const analyse = await ladeAnalyse(userId, id);
  if (!analyse) notFound();
  if (!analyse.bericht) redirect(`/radar/analyse/${id}`);

  const vorher = await vorherigerBericht(userId, analyse);
  const inArbeit = analyse.status === "laeuft";

  return (
    <div className="mx-auto max-w-[1040px]">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <Link href="/radar/analysen" className="inline-flex items-center gap-1.5 text-[13px] text-[#8b9bb0] hover:text-[#f4f8fd]">
          <ArrowLeft size={14} aria-hidden /> Meine Analysen
        </Link>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
          <a href={`/api/radar/selbst/${id}/pdf`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3.5 py-2 text-[#dbe4f0] transition-colors hover:border-[#2a4059]" data-pdf>
            <FileText size={14} aria-hidden /> Als PDF öffnen
          </a>
          {!inArbeit && (
            <form action={oeffneAnalyse}>
              <input type="hidden" name="id" value={id} />
              <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3.5 py-2 text-[#dbe4f0] transition-colors hover:border-[#2a4059]" data-aendern>
                <Pencil size={14} aria-hidden /> Angaben ändern
              </button>
            </form>
          )}
        </div>
      </div>

      {inArbeit && (
        <div role="status" className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#3d2a0a] bg-[#1a1208] px-5 py-3.5">
          <p className="text-sm text-[#f5c26b]">
            Sie ändern gerade Ihre Angaben. Unten steht noch der bisherige Bericht — der neue entsteht beim Abschluss.
          </p>
          <Link href={`/radar/analyse/${id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-[#f5c26b] underline underline-offset-4">
            Weiter ändern <ArrowRight size={14} aria-hidden />
          </Link>
        </div>
      )}

      <Selbstbericht
        id={id}
        bericht={analyse.bericht}
        vergleich={vorher ? vergleiche(vorher, analyse.bericht) : null}
        erledigt={analyse.erledigt}
        kontaktErlaubt={analyse.kontaktErlaubt}
        buchung={BOOKING_URL}
      />
    </div>
  );
}
