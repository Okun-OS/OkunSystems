import { notFound } from "next/navigation";
import { CheckCircle2, Clock, Wrench } from "lucide-react";

import { liste, stufenLabel, zeichen, zeilen } from "@/lib/akademie/bibliothek";
import { oeffneEintrag } from "@/lib/akademie/bibliothek-dienst";
import { alsMitglied } from "@/lib/akademie/mitglied";
import { Eintragskopf, Gebremst } from "@/components/akademie/eintragskopf";
import { Kopierknopf } from "@/components/akademie/kopierknopf";
import { Textinhalt } from "@/components/akademie/textinhalt";

import { eintragMerken } from "../../bibliothek-aktionen";

export const dynamic = "force-dynamic";

/** Ein Ablauf: was man braucht, die Schritte der Reihe nach, woran man das Ergebnis erkennt. */
export default async function AblaufEinzelseite({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const kreis = await alsMitglied(`/akademie/ablaeufe/${id}`);
  const oeffnung = await oeffneEintrag(kreis, "ablauf", id);
  if (oeffnung.status === "fehlt") notFound();
  if (oeffnung.status === "gebremst") return <Gebremst grenze={oeffnung.grenze} zurueck="/akademie/ablaeufe" />;

  const e = oeffnung.eintrag;
  const schritte = zeilen(e.daten, "schritte").map((s) => ({
    titel: String(s.titel ?? ""),
    text: String(s.text ?? ""),
    prompt: String(s.prompt ?? ""),
  }));
  const werkzeuge = liste(e.daten, "werkzeuge");
  const dauer = zeichen(e.daten, "dauer");
  const stufe = stufenLabel(zeichen(e.daten, "stufe"));
  const ergebnis = zeichen(e.daten, "ergebnis");

  return (
    <div className="max-w-[820px]">
      <Eintragskopf
        zurueck="/akademie/ablaeufe"
        zurueckLabel="Workflow Library"
        id={e.id}
        titel={e.titel}
        kurz={e.kurz}
        kategorie={e.kategorie}
        istTest={e.istTest}
        gemerkt={e.gemerkt}
        merken={eintragMerken}
      >
        {(dauer || stufe) && (
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#8a9bb0]">
            {dauer && (
              <span className="inline-flex items-center gap-1.5">
                <Clock size={13} /> {dauer}
              </span>
            )}
            {stufe && <span>{stufe}</span>}
            <span>
              {schritte.length} {schritte.length === 1 ? "Schritt" : "Schritte"}
            </span>
          </p>
        )}
      </Eintragskopf>

      {e.inhalt && (
        <div className="mb-6">
          <Textinhalt text={e.inhalt} />
        </div>
      )}

      {werkzeuge.length > 0 && (
        <section className="mb-6 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#f0f0f0]">
            <Wrench size={15} className="text-[#00b8ff]" /> Was Sie brauchen
          </h2>
          <ul className="flex flex-wrap gap-2">
            {werkzeuge.map((w) => (
              <li key={w} className="rounded-full border border-[#1a2840] px-3 py-1.5 text-xs text-[#c9d4e4]">
                {w}
              </li>
            ))}
          </ul>
        </section>
      )}

      <ol className="space-y-3">
        {schritte.map((s, i) => (
          <li key={i} className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
            <div className="flex gap-4">
              <span
                aria-hidden
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#00b8ff]/40 font-mono text-xs text-[#00b8ff]"
              >
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="mb-1.5 text-[15px] font-semibold text-[#f0f0f0]">
                  <span className="sr-only">Schritt {i + 1}: </span>
                  {s.titel || `Schritt ${i + 1}`}
                </h2>
                {s.text && <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[#8a9bb0]">{s.text}</p>}
                {s.prompt && (
                  <div className="mt-3 rounded-lg border border-[#12203a] bg-[#080c14]">
                    <div className="flex items-center justify-between gap-3 border-b border-[#12203a] px-3.5 py-2">
                      <span className="text-[11px] text-[#5b6b7f]">Prompt zu diesem Schritt</span>
                      <Kopierknopf text={s.prompt} klein />
                    </div>
                    <pre className="max-h-[280px] overflow-auto whitespace-pre-wrap break-words p-3.5 font-mono text-[12px] leading-relaxed text-[#c9d4e4]">
                      {s.prompt}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>

      {ergebnis && (
        <section className="mt-6 rounded-xl border border-[#3ddc97]/25 bg-[#0c1520] p-5">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#f0f0f0]">
            <CheckCircle2 size={15} className="text-[#3ddc97]" /> Woran Sie merken, dass es geklappt hat
          </h2>
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[#8a9bb0]">{ergebnis}</p>
        </section>
      )}
    </div>
  );
}
