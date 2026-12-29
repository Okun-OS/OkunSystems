import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { oeffneEintrag, type Volleintrag } from "@/lib/akademie/bibliothek-dienst";
import { alsMitglied } from "@/lib/akademie/mitglied";
import { alsWerkzeug, dreiwertLabel, type Werkzeug } from "@/lib/akademie/werkzeug";

export const dynamic = "force-dynamic";

type Spalte = { e: Volleintrag; w: Werkzeug };

function Liste({ punkte }: { punkte: string[] }) {
  if (punkte.length === 0) return <span className="text-[#5b6b7f]">—</span>;
  return (
    <ul className="space-y-1.5">
      {punkte.map((p) => (
        <li key={p}>{p}</li>
      ))}
    </ul>
  );
}

/**
 * Werkzeuge nebeneinander.
 *
 * Eine Tabelle, weil es eine ist: dieselben Fragen an zwei oder drei
 * Werkzeuge. Auf schmalen Bildschirmen lässt sie sich zur Seite schieben,
 * die Zeilenbeschriftung bleibt stehen.
 */
export default async function VergleichSeite({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  const kreis = await alsMitglied("/akademie/werkzeuge");
  const { ids } = await searchParams;
  const gewuenscht = [...new Set((ids ?? "").split(",").map((x) => x.trim()).filter(Boolean))].slice(0, 3);

  const spalten: Spalte[] = [];
  for (const id of gewuenscht) {
    const o = await oeffneEintrag(kreis, "werkzeug", id);
    // Partnerangebote gehören nicht in einen Vergleich.
    if (o.status === "ok") spalten.push({ e: o.eintrag, w: alsWerkzeug(o.eintrag.daten, false) });
  }

  const zurueck = (
    <Link href="/akademie/werkzeuge" className="mb-5 inline-flex items-center gap-1 text-xs text-[#5b6b7f] hover:text-[#c9d4e4]">
      <ArrowLeft size={14} /> AI Tool Directory
    </Link>
  );

  if (spalten.length < 2) {
    return (
      <div>
        {zurueck}
        <div className="max-w-[560px] rounded-xl border border-[#1a2840] bg-[#0c1520] p-6 text-sm leading-relaxed text-[#8a9bb0]">
          Für einen Vergleich braucht es mindestens zwei Werkzeuge. Wählen Sie sie im Verzeichnis über
          „Vergleichen“ aus.
        </div>
      </div>
    );
  }

  const zeilen: { label: string; zelle: (s: Spalte) => React.ReactNode }[] = [
    { label: "In einem Satz", zelle: (s) => s.e.kurz || "—" },
    { label: "Anbieter", zelle: (s) => s.w.anbieter || "—" },
    { label: "Preis", zelle: (s) => [s.w.preisLabel, s.w.preisHinweis].filter(Boolean).join(" · ") || "—" },
    { label: "Wofür es taugt", zelle: (s) => <Liste punkte={s.w.einsatz} /> },
    { label: "Stärken", zelle: (s) => <Liste punkte={s.w.staerken} /> },
    { label: "Schwächen", zelle: (s) => <Liste punkte={s.w.schwaechen} /> },
    { label: "Sitz des Anbieters", zelle: (s) => s.w.sitz || "Nicht bekannt" },
    { label: "Verarbeitung in der EU", zelle: (s) => dreiwertLabel(s.w.euHosting) },
    { label: "Auftragsverarbeitungsvertrag", zelle: (s) => dreiwertLabel(s.w.avv) },
    { label: "Empfehlung von OKUN", zelle: (s) => (s.w.empfohlen ? "Ja" : "—") },
    { label: "Stand der Angaben", zelle: (s) => s.w.stand || "—" },
  ];

  return (
    <div>
      {zurueck}
      <h1 className="mb-6 text-2xl font-bold text-[#f0f0f0]">Vergleich</h1>

      <div className="overflow-x-auto rounded-xl border border-[#1a2840]">
        <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
          <thead>
            <tr className="bg-[#0c1520]">
              <th scope="col" className="sticky left-0 z-10 w-[168px] bg-[#0c1520] p-4 align-bottom text-[11px] font-normal text-[#5b6b7f]">
                Werkzeug
              </th>
              {spalten.map((s) => (
                <th key={s.e.id} scope="col" className="p-4 align-bottom">
                  {s.e.kategorie && <span className="mb-1 block text-[11px] font-normal text-[#5b6b7f]">{s.e.kategorie}</span>}
                  <Link href={`/akademie/werkzeuge/${s.e.id}`} prefetch={false} className="text-[15px] font-semibold text-[#f0f0f0] hover:text-[#00b8ff]">
                    {s.e.titel}
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {zeilen.map((z) => (
              <tr key={z.label} className="border-t border-[#12203a]">
                <th scope="row" className="sticky left-0 z-10 bg-[#080c14] p-4 align-top text-[11px] font-normal text-[#8a9bb0]">
                  {z.label}
                </th>
                {spalten.map((s) => (
                  <td key={s.e.id} className="p-4 align-top leading-relaxed text-[#c9d4e4]">
                    {z.zelle(s)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 max-w-[640px] text-[11px] leading-relaxed text-[#5b6b7f]">
        Die Angaben zum Datenschutz geben wieder, was zum genannten Stand bekannt war. Sie ersetzen keine
        eigene Prüfung der aktuellen Unterlagen des Anbieters.
      </p>
    </div>
  );
}
