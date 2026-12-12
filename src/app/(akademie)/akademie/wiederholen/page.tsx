import Link from "next/link";
import { Repeat } from "lucide-react";

import { alsMitglied } from "@/lib/akademie/mitglied";
import { PAUSEN } from "@/lib/akademie/wiederholung";
import { wiederholungsstand } from "@/lib/akademie/wiederholung-dienst";

import { karteBeantworten } from "./aktionen";
import { Karten } from "./Karten";

export const dynamic = "force-dynamic";

/**
 * Wiederholen.
 *
 * Ein Karteikasten mit fünf Fächern: Was sitzt, kommt seltener; was nicht
 * sitzt, kommt bald wieder. Die Karten sind die Begriffe des Lexikons und
 * die Lernkarten zu den Lektionen, die jemand abgeschlossen hat.
 */
export default async function WiederholenSeite() {
  const kreis = await alsMitglied("/akademie/wiederholen");
  const stand = await wiederholungsstand(kreis);
  const meiste = Math.max(1, ...stand.faecher);

  return (
    <div className="max-w-[720px]">
      <div className="mb-2 flex items-center gap-2.5">
        <Repeat size={18} className="text-[#00b8ff]" />
        <h1 className="text-2xl font-bold text-[#f0f0f0]">Wiederholen</h1>
      </div>
      <p className="mb-7 text-sm leading-relaxed text-[#8a9bb0]">
        {stand.gesamt === 0
          ? "Karten entstehen aus dem Lexikon und aus den Lektionen, die Sie abgeschlossen haben."
          : stand.karten.length === 0
            ? "Gerade ist nichts dran."
            : `${stand.faellig} fällig${stand.neu > 0 ? `, ${stand.neu} neu` : ""} — ein paar Minuten.`}
      </p>

      {stand.karten.length > 0 ? (
        <Karten karten={stand.karten} beantworte={karteBeantworten} />
      ) : stand.gesamt > 0 ? (
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-6 text-sm leading-relaxed text-[#8a9bb0]">
          {stand.naechsteAm
            ? `Die nächste Karte ist am ${stand.naechsteAm.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })} dran.`
            : "Für heute sind genug neue Karten dazugekommen. Morgen geht es weiter."}
        </div>
      ) : (
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-6 text-sm leading-relaxed text-[#8a9bb0]">
          Noch gibt es keine Karten für Sie. Sobald Sie eine Lektion abgeschlossen haben oder das{" "}
          <Link href="/akademie/lexikon" className="text-[#00b8ff] hover:underline">
            Lexikon
          </Link>{" "}
          Begriffe enthält, erscheinen sie hier.
        </div>
      )}

      {stand.gesamt > 0 && (
        <section className="mt-9" aria-label="Der Karteikasten">
          <h2 className="mb-3 text-sm font-semibold text-[#f0f0f0]">Der Karteikasten</h2>
          <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {stand.faecher.map((n, i) => (
              <li key={i} className="rounded-lg border border-[#1a2840] bg-[#0c1520] p-2.5 text-center">
                <div className="mx-auto mb-2 flex h-14 w-full items-end justify-center">
                  <div
                    className={`ak-fuellen w-full max-w-[28px] rounded-t ${i === 0 ? "bg-[#2a3d5c]" : i === PAUSEN.length ? "bg-[#3ddc97]" : "bg-[#00b8ff]"}`}
                    style={{ height: `${n === 0 ? 2 : Math.max(8, Math.round((n / meiste) * 100))}%`, opacity: n === 0 ? 0.3 : 1 }}
                  />
                </div>
                <p className="font-mono text-sm text-[#f0f0f0]">{n}</p>
                <p className="text-[10px] leading-tight text-[#7b8da5]">{i === 0 ? "noch nicht gezeigt" : `Fach ${i} · ${PAUSEN[i - 1]} T.`}</p>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[11.5px] leading-relaxed text-[#7b8da5]">
            {stand.gelernt} von {stand.gesamt} Karten liegen im zweiten Fach oder weiter hinten. Die Zahl unter jedem
            Fach ist die Pause in Tagen, bis eine Karte daraus wiederkommt. Gewusst heißt ein Fach weiter, nicht
            gewusst zurück ins erste.
          </p>
        </section>
      )}
    </div>
  );
}
