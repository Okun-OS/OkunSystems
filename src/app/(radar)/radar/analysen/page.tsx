import Link from "next/link";
import { ArrowRight, FileText, Pencil, Plus, RotateCcw } from "lucide-react";

import { auth } from "@/auth";
import { Passwort } from "@/components/akademie/Passwort";
import { meineAnalysen } from "@/lib/radar/selbst-dienst";

import { oeffneAnalyse, starteAnalyse } from "../aktionen";

export const dynamic = "force-dynamic";
export const metadata = { title: "Meine Analysen · OKUN Radar" };

const tag = (d: Date) => d.toLocaleDateString("de-DE", { day: "2-digit", month: "long", year: "numeric" });

/**
 * Der Einstieg nach der Anmeldung.
 *
 * Eine Analyse beginnen oder fortsetzen, frühere Berichte öffnen. Mehr gibt
 * es hier nicht — das Radar ist ein Werkzeug, kein Portal.
 */
export default async function AnalysenSeite({ searchParams }: { searchParams: Promise<{ hinweis?: string }> }) {
  const { hinweis } = await searchParams;
  const session = await auth();
  const userId = (session?.user as { id: string }).id;
  const analysen = await meineAnalysen(userId);
  const laufend = analysen.find((a) => a.status === "laeuft");
  const fertige = analysen.filter((a) => a.status === "abgeschlossen");

  return (
    <div className="mx-auto max-w-[860px]" data-analysen>
      <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#6f93bd]">OKUN Radar · Selbstanalyse</p>
      <h1 className="mt-2 text-[30px] font-bold leading-tight tracking-tight text-[#f4f8fd] sm:text-[36px]">
        {analysen.length === 0 ? "Wo steht Ihr Betrieb?" : "Ihre Analysen"}
      </h1>
      <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-[#9fb2c9]">
        {analysen.length === 0
          ? "In etwa 15 bis 20 Minuten beantworten Sie Fragen zu Abläufen, Programmen und Daten in Ihrem Betrieb. Daraus entsteht ein Bericht mit Ihrem Stand, Ihren wichtigsten Handlungsfeldern und ersten Schritten, die Sie selbst gehen können."
          : "Sie können die Analyse beliebig oft wiederholen. Jeder neue Bericht zeigt, was sich seit dem letzten verändert hat."}
      </p>

      {hinweis === "laeuft" && (
        <p role="status" className="mt-6 rounded-lg border border-[#3d2a0a] bg-[#1a1208] px-4 py-3 text-sm text-[#f5c26b]">
          Es läuft bereits eine Analyse. Schließen Sie die zuerst ab, bevor Sie eine frühere zum Ändern öffnen.
        </p>
      )}

      <div className="mt-8 rounded-2xl border border-[#17304d] bg-[linear-gradient(160deg,#0d1b2e_0%,#0a1524_100%)] px-6 py-6 sm:px-8">
        {laufend ? (
          <>
            <h2 className="text-lg font-semibold text-[#f4f8fd]">Sie haben eine Analyse begonnen</h2>
            <p className="mt-1.5 text-sm text-[#9fb2c9]">
              {laufend.firma ? `${laufend.firma} · ` : ""}zuletzt bearbeitet am {tag(laufend.geaendertAm)}. Ihr Stand ist
              gespeichert.
            </p>
            <Link
              href={`/radar/analyse/${laufend.id}`}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#00b8ff] px-5 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-[#33c7ff]"
              data-fortsetzen
            >
              Analyse fortsetzen <ArrowRight size={15} aria-hidden />
            </Link>
          </>
        ) : (
          <>
            <h2 className="text-lg font-semibold text-[#f4f8fd]">
              {fertige.length === 0 ? "Erste Analyse starten" : "Analyse wiederholen"}
            </h2>
            <p className="mt-1.5 text-sm text-[#9fb2c9]">
              {fertige.length === 0
                ? "Sie können jederzeit unterbrechen und später weitermachen."
                : "Ihre Eckdaten übernehmen wir, die Fragen beantworten Sie neu — so wird sichtbar, was sich bewegt hat."}
            </p>
            <form action={starteAnalyse}>
              <button
                type="submit"
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#00b8ff] px-5 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-[#33c7ff]"
                data-starten
              >
                {fertige.length === 0 ? <Plus size={15} aria-hidden /> : <RotateCcw size={15} aria-hidden />}
                {fertige.length === 0 ? "Analyse starten" : "Neue Analyse starten"}
              </button>
            </form>
          </>
        )}
      </div>

      {fertige.length > 0 && (
        <section aria-labelledby="berichte" className="mt-10">
          <h2 id="berichte" className="text-lg font-semibold text-[#f4f8fd]">
            Ihre Berichte
          </h2>
          <ul className="mt-4 space-y-3">
            {fertige.map((a) => (
              <li key={a.id} className="rounded-xl border border-[#16283d] bg-[#0b1424] px-5 py-4" data-bericht-zeile={a.id}>
                <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                  <div className="min-w-0">
                    <p className="text-[15px] font-medium text-[#eef2f7]">{a.gesamtbild ?? "Bericht"}</p>
                    <p className="mt-0.5 text-[13px] text-[#8b9bb0]">
                      {a.firma ? `${a.firma} · ` : ""}
                      {a.abgeschlossenAm ? tag(a.abgeschlossenAm) : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
                    <Link href={`/radar/analyse/${a.id}/bericht`} className="inline-flex items-center gap-1.5 font-medium text-[#5fd4ff] hover:text-[#9be5ff]">
                      Bericht öffnen <ArrowRight size={14} aria-hidden />
                    </Link>
                    <a href={`/api/radar/selbst/${a.id}/pdf`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[#c9d4e4] hover:text-[#f4f8fd]">
                      <FileText size={14} aria-hidden /> PDF
                    </a>
                    {!laufend && (
                      <form action={oeffneAnalyse}>
                        <input type="hidden" name="id" value={a.id} />
                        <button type="submit" className="inline-flex items-center gap-1.5 text-[#c9d4e4] hover:text-[#f4f8fd]">
                          <Pencil size={14} aria-hidden /> Angaben ändern
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <details className="mt-12 rounded-xl border border-[#16283d] bg-[#0b1424] px-5 py-4">
        <summary className="cursor-pointer text-[14px] font-medium text-[#dbe4f0]">Passwort ändern</summary>
        <p className="mt-3 text-[13px] leading-snug text-[#8b9bb0]">
          Wenn Ihr Passwort noch das aus der E-Mail ist, ersetzen Sie es hier durch ein eigenes.
        </p>
        <div className="mt-4 max-w-sm">
          <Passwort />
        </div>
      </details>
    </div>
  );
}
