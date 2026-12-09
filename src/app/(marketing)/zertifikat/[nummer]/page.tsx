import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, Download, ShieldCheck, ShieldX } from "lucide-react";

import { schlageZeugnisNach } from "@/lib/akademie/pruefung";

export const dynamic = "force-dynamic";

/**
 * Die öffentliche Prüfung eines Nachweises.
 *
 * Zeigt nur, was auf dem Blatt steht. Wer die Nummer hat, soll sehen können,
 * ob sie echt ist — und sonst nichts über den Inhaber erfahren.
 */
export default async function ZertifikatSeite({
  params,
}: {
  params: Promise<{ nummer: string }>;
}) {
  const { nummer } = await params;
  const zeugnis = await schlageZeugnisNach(nummer);
  if (!zeugnis) notFound();

  return (
    <div className="min-h-screen bg-[#080c14] flex items-center justify-center px-6 py-16">
      <div className="w-full max-w-[520px]">
        <div className="bg-[#0c1520] border border-[#1a2840] rounded-2xl p-8">
          <div className="flex items-center gap-2.5 mb-6">
            {zeugnis.gueltig ? (
              <ShieldCheck size={18} className="text-[#4ade80]" />
            ) : (
              <ShieldX size={18} className="text-[#ff6b6b]" />
            )}
            <span
              className={`text-xs font-semibold ${
                zeugnis.gueltig ? "text-[#4ade80]" : "text-[#ff6b6b]"
              }`}
            >
              {zeugnis.gueltig ? "Gültiger Nachweis" : "Zurückgezogen"}
            </span>
          </div>

          <Award size={22} className="text-[#00b8ff] mb-4" />
          <h1 className="text-2xl font-bold text-[#f0f0f0] mb-1">{zeugnis.name ?? "—"}</h1>
          <p className="text-[#a8b5c6] text-sm leading-relaxed">
            hat die Abschlussprüfung zum Kurs{" "}
            <strong className="text-[#f0f0f0]">{zeugnis.produkt}</strong> bestanden.
          </p>

          <div className="flex gap-8 mt-6 pt-6 border-t border-[#12203a]">
            <div>
              <p className="text-xl font-bold text-[#f0f0f0]">{zeugnis.punkte}</p>
              <p className="text-[10px] uppercase tracking-wide text-[#5b6b7f]">von 100 Punkten</p>
            </div>
            <div>
              <p className="text-xl font-bold text-[#f0f0f0]">
                {zeugnis.ausgestelltAm.toLocaleDateString("de-DE")}
              </p>
              <p className="text-[10px] uppercase tracking-wide text-[#5b6b7f]">ausgestellt</p>
            </div>
          </div>

          {!zeugnis.gueltig && zeugnis.widerrufenGrund && (
            <p className="text-[#ff6b6b] text-xs mt-5">{zeugnis.widerrufenGrund}</p>
          )}

          <p className="font-mono text-[11px] text-[#5b6b7f] mt-6">{zeugnis.nummer}</p>

          {zeugnis.gueltig && (
            <a
              href={`/api/akademie/zeugnis/${zeugnis.nummer}`}
              className="inline-flex items-center gap-2 mt-6 bg-[#00b8ff] text-black font-semibold text-sm rounded-lg px-5 py-2.5 hover:bg-[#33c7ff] transition-colors"
            >
              <Download size={15} /> Als PDF
            </a>
          )}
        </div>

        <p className="text-[11px] text-[#5b6b7f] leading-relaxed mt-5">
          Dieser Nachweis bescheinigt eine in der OKUN Academy erbrachte Leistung. Er ist kein
          staatlich anerkannter Abschluss und keine Zulassung.
        </p>
        <Link href="/" className="inline-block mt-4 text-xs text-[#00b8ff] hover:underline">
          OKUN Systems
        </Link>
      </div>
    </div>
  );
}
