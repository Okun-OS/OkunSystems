import { Wand2 } from "lucide-react";

import { rahmenfelder, zeichen } from "@/lib/akademie/bibliothek";
import { eintraegeFuer } from "@/lib/akademie/bibliothek-dienst";
import { alsMitglied } from "@/lib/akademie/mitglied";
import { Studio, type StudioRahmen } from "@/components/akademie/studio";

import { promptAnlegen } from "../bibliothek-aktionen";

export const dynamic = "force-dynamic";

/** Das Prompt Studio: einen Rahmen wählen, Felder füllen, Prompt mitnehmen. */
export default async function StudioSeite() {
  const kreis = await alsMitglied("/akademie/studio");
  const eintraege = await eintraegeFuer(kreis, "rahmen");

  const rahmen: StudioRahmen[] = eintraege
    .map((e) => ({
      id: e.id,
      titel: e.titel,
      kurz: e.kurz,
      kategorie: e.kategorie,
      istTest: e.istTest,
      erklaerung: e.inhalt,
      felder: rahmenfelder(e.daten),
      vorlage: zeichen(e.daten, "vorlage"),
    }))
    // Ein Rahmen ohne Felder oder ohne Vorlage hätte nichts zu bauen.
    .filter((r) => r.felder.length > 0 && r.vorlage);

  return (
    <div>
      <div className="mb-2 flex items-center gap-2.5">
        <Wand2 size={18} className="text-[#00b8ff]" />
        <h1 className="text-2xl font-bold text-[#f0f0f0]">Prompt Studio</h1>
      </div>
      <p className="mb-7 max-w-[640px] text-sm leading-relaxed text-[#8a9bb0]">
        Ein guter Prompt beantwortet ein paar Fragen, bevor die KI sie stellen müsste. Wählen Sie einen
        Rahmen, füllen Sie die Felder — rechts entsteht der fertige Prompt.
      </p>

      {rahmen.length === 0 ? (
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-6 text-sm text-[#888]">
          Es ist noch kein Rahmen eingerichtet.
        </div>
      ) : (
        <Studio rahmen={rahmen} anlegen={promptAnlegen} />
      )}
    </div>
  );
}
