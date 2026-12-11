import Link from "next/link";
import { redirect } from "next/navigation";
import { Award, Clock, FileCheck } from "lucide-react";

import { auth } from "@/auth";
import { pruefungsstand } from "@/lib/akademie/pruefung";
import { istFreigegeben } from "@/lib/akademie/zugriff";

import { beginne } from "./aktionen";

export const dynamic = "force-dynamic";

const GRUENDE: Record<string, string> = {
  gesperrt: "Nach einem Anlauf vergeht ein Tag, bevor es weitergeht.",
  schon_bestanden: "Sie haben diese Prüfung bereits bestanden.",
  aus: "Die Prüfung ist derzeit nicht geöffnet.",
  kein_zugang: "Diese Prüfung gehört nicht zu Ihrem Kurs.",
  leer: "Für diese Prüfung sind noch keine Aufgaben hinterlegt.",
};

export default async function PruefungsSeite({
  searchParams,
}: {
  searchParams: Promise<{ fehler?: string }>;
}) {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) redirect("/login?ziel=/akademie/pruefung");

  if (!(await istFreigegeben("abschlusspruefung"))) redirect("/akademie");

  const { fehler } = await searchParams;
  const stand = await pruefungsstand(user.id);

  return (
    <div className="max-w-[620px] mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-2.5 mb-1.5">
          <FileCheck size={18} className="text-[#00b8ff]" />
          <h1 className="text-2xl font-bold text-[#f0f0f0]">Abschlussprüfung</h1>
        </div>
        <p className="text-[#888] text-sm">
          Wie die Übungen — nur ohne zweite Runde. Jede Aufgabe zählt einmal.
        </p>
      </div>

      {fehler && GRUENDE[fehler] && (
        <p className="text-[#f59e0b] text-xs mb-5">{GRUENDE[fehler]}</p>
      )}

      {stand.length === 0 && (
        <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-6">
          <p className="text-[#888] text-sm">
            Für Ihren Kurs ist noch keine Prüfung eingerichtet.
          </p>
        </div>
      )}

      <div className="space-y-4">
        {stand.map((p) => (
          <div key={p.pruefungId} className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-6">
            <h2 className="text-[#f0f0f0] font-semibold text-sm mb-1">{p.titel}</h2>
            {p.beschreibung && (
              <p className="text-[#888] text-xs leading-relaxed mb-3">{p.beschreibung}</p>
            )}
            <p className="text-[11px] text-[#7b8da5] mb-5">
              {p.aufgaben.length} Aufgaben · bestanden ab {p.bestehenAb} Punkten im Schnitt
            </p>

            {p.bestandenAm ? (
              <div className="flex items-center gap-2.5">
                <Award size={16} className="text-[#4ade80]" />
                <div>
                  <p className="text-sm text-[#4ade80]">
                    Bestanden am {p.bestandenAm.toLocaleDateString("de-DE")}
                  </p>
                  {p.zertifikatNummer && (
                    <Link
                      href={`/zertifikat/${p.zertifikatNummer}`}
                      className="text-[11px] text-[#00b8ff] hover:underline"
                    >
                      Zeugnis ansehen ({p.zertifikatNummer})
                    </Link>
                  )}
                </div>
              </div>
            ) : p.laufendeId ? (
              <Link
                href={`/akademie/pruefung/${p.laufendeId}`}
                className="inline-block bg-[#00b8ff] text-black font-semibold text-sm rounded-lg px-5 py-2.5 hover:bg-[#33c7ff] transition-colors"
              >
                Weitermachen ({p.erledigt.length} von {p.aufgaben.length})
              </Link>
            ) : p.antritt.art === "gesperrt" ? (
              <p className="text-[12px] text-[#f59e0b] flex items-center gap-1.5">
                <Clock size={13} /> Wieder möglich ab{" "}
                {p.antritt.frei_ab.toLocaleString("de-DE")}
              </p>
            ) : (
              <form action={beginne}>
                <input type="hidden" name="pruefungId" value={p.pruefungId} />
                <button
                  type="submit"
                  className="bg-[#00b8ff] text-black font-semibold text-sm rounded-lg px-5 py-2.5 hover:bg-[#33c7ff] transition-colors"
                >
                  Prüfung beginnen
                </button>
              </form>
            )}
          </div>
        ))}
      </div>

      <Link href="/akademie" className="inline-block mt-8 text-xs text-[#00b8ff] hover:underline">
        Zurück zum Kurs
      </Link>
    </div>
  );
}
