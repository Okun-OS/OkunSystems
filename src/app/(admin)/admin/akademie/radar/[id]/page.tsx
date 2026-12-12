import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";

import { auth } from "@/auth";
import { Selbstbericht } from "@/components/radar/selbst/Selbstbericht";
import { BOOKING_URL } from "@/lib/marketing/company";
import { interneEinordnung, selbstAnsicht } from "@/lib/radar/selbst";
import { analyseFuerVerwaltung } from "@/lib/radar/selbst-dienst";

export const dynamic = "force-dynamic";

const tag = (d: Date) => d.toLocaleDateString("de-DE", { day: "2-digit", month: "long", year: "numeric" });

/**
 * Eine Selbstanalyse aus Sicht der Verwaltung.
 *
 * Derselbe Bericht, den der Betrieb sieht — nur zum Lesen. Darüber steht, was
 * nur uns angeht: ob wir zu diesem Ergebnis ansprechen dürfen, und wie der
 * Fall im Gespräch eingeordnet würde. Diese Einordnung sieht der Käufer nie.
 */
export default async function RadarAnalyseVerwaltung({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");

  const a = await analyseFuerVerwaltung(id);
  if (!a) notFound();
  const intern = a.bericht ? interneEinordnung(a.stand) : null;
  const ansicht = selbstAnsicht(a.stand);

  return (
    <div className="mx-auto max-w-[1040px]">
      <Link href="/admin/akademie/radar" className="mb-6 inline-flex items-center gap-1.5 text-[13px] text-[#8b9bb0] hover:text-[#f0f0f0]">
        <ArrowLeft size={14} aria-hidden /> Alle Analysen
      </Link>

      <div className="mb-8 grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] px-5 py-4">
          <p className="text-[11.5px] text-[#8b9bb0]">Konto</p>
          <p className="mt-1 text-[14px] text-[#f0f0f0]">{a.name ?? "—"}</p>
          <p className="text-[13px] text-[#8b9bb0]">{a.email}</p>
        </div>
        <div className={`rounded-xl border px-5 py-4 ${a.kontaktErlaubt ? "border-[#1c4a3a] bg-[rgba(34,197,94,0.06)]" : "border-[#1a2840] bg-[#0c1520]"}`} data-kontakt={a.kontaktErlaubt ? 1 : 0}>
          <p className="text-[11.5px] text-[#8b9bb0]">Ansprache zu diesem Ergebnis</p>
          <p className={`mt-1 text-[14px] font-medium ${a.kontaktErlaubt ? "text-[#4ade80]" : "text-[#f0f0f0]"}`}>
            {a.kontaktErlaubt ? `erlaubt${a.kontaktErlaubtAm ? ` am ${tag(a.kontaktErlaubtAm)}` : ""}` : "nicht erlaubt"}
          </p>
          <p className="mt-0.5 text-[12.5px] leading-snug text-[#8b9bb0]">
            {a.kontaktErlaubt ? "Der Betrieb hat im Bericht zugestimmt. Er kann das dort widerrufen." : "Bitte nicht zu diesem Bericht ansprechen."}
          </p>
        </div>
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] px-5 py-4" data-intern={intern?.stufe ?? ""}>
          <p className="text-[11.5px] text-[#8b9bb0]">Einordnung wie im Gespräch (nur intern)</p>
          {intern ? (
            <>
              <p className="mt-1 text-[14px] font-medium text-[#f0f0f0]">
                Stufe {intern.stufe} · Passung {intern.passung} von 100
              </p>
              <p className="mt-0.5 text-[12.5px] leading-snug text-[#8b9bb0]">{intern.gruende[0]}</p>
            </>
          ) : (
            <p className="mt-1 text-[14px] text-[#f0f0f0]">erst nach dem Abschluss</p>
          )}
        </div>
      </div>

      {a.bericht ? (
        <>
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] text-[#8b9bb0]">
              {a.status === "laeuft" ? "Der Betrieb ändert gerade seine Angaben — dies ist der bisherige Bericht." : "So sieht der Betrieb seinen Bericht."}
            </p>
            <a href={`/api/radar/selbst/${a.id}/pdf`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3.5 py-2 text-[13px] text-[#dbe4f0] hover:border-[#2a4059]">
              <FileText size={14} aria-hidden /> Als PDF öffnen
            </a>
          </div>
          <Selbstbericht id={a.id} bericht={a.bericht} vergleich={null} erledigt={[]} kontaktErlaubt={a.kontaktErlaubt} buchung={BOOKING_URL} nurLesen />
        </>
      ) : (
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] px-5 py-5" data-laufend>
          <p className="text-[14px] font-medium text-[#f0f0f0]">Diese Analyse läuft noch.</p>
          <p className="mt-1.5 text-[13px] text-[#8b9bb0]">
            {ansicht.profil.firma ? `${ansicht.profil.firma} · ` : ""}
            {ansicht.fortschritt.beantwortet} von {ansicht.fortschritt.gesamt} Fragen bearbeitet. Einen Bericht gibt es erst
            nach dem Abschluss.
          </p>
        </div>
      )}
    </div>
  );
}
