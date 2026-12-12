import { BookOpen } from "lucide-react";

import { liste, zeichen } from "@/lib/akademie/bibliothek";
import { eintraegeFuer } from "@/lib/akademie/bibliothek-dienst";
import { alsMitglied } from "@/lib/akademie/mitglied";
import { Lexikon } from "@/components/akademie/lexikon";

export const dynamic = "force-dynamic";

/** Das KI-Lexikon. */
export default async function LexikonSeite() {
  const kreis = await alsMitglied("/akademie/lexikon");
  const eintraege = await eintraegeFuer(kreis, "begriff");

  return (
    <div className="max-w-[820px]">
      <div className="mb-2 flex items-center gap-2.5">
        <BookOpen size={18} className="text-[#00b8ff]" />
        <h1 className="text-2xl font-bold text-[#f0f0f0]">KI-Lexikon</h1>
      </div>
      <p className="mb-7 text-sm leading-relaxed text-[#8a9bb0]">
        Die Begriffe, die in den Lektionen fallen — so erklärt, dass man sie weitererzählen kann.
      </p>

      {eintraege.length === 0 ? (
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-6 text-sm text-[#888]">
          Das Lexikon ist noch leer.
        </div>
      ) : (
        <Lexikon
          begriffe={eintraege.map((e) => ({
            id: e.id,
            titel: e.titel,
            kurz: e.kurz,
            inhalt: e.inhalt,
            beispiel: zeichen(e.daten, "beispiel"),
            verwandt: liste(e.daten, "verwandt"),
            istTest: e.istTest,
          }))}
        />
      )}
    </div>
  );
}
