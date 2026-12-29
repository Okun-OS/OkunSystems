import { notFound } from "next/navigation";

import { abschnitteAus } from "@/lib/akademie/arbeitsbuch";
import { meinStand } from "@/lib/akademie/arbeitsbuch-dienst";
import { oeffneEintrag } from "@/lib/akademie/bibliothek-dienst";
import { alsMitglied } from "@/lib/akademie/mitglied";
import { Eintragskopf, Gebremst } from "@/components/akademie/eintragskopf";
import { Textinhalt } from "@/components/akademie/textinhalt";

import { arbeitsbuchSpeichern, eintragMerken } from "../../bibliothek-aktionen";
import { Arbeitsbuch } from "./Arbeitsbuch";

export const dynamic = "force-dynamic";

/** Ein Arbeitsbuch: lesen, ausfüllen, als PDF mitnehmen. */
export default async function ArbeitsbuchSeite({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const kreis = await alsMitglied(`/akademie/arbeitsbuecher/${id}`);
  const oeffnung = await oeffneEintrag(kreis, "arbeitsbuch", id);
  if (oeffnung.status === "fehlt") notFound();
  if (oeffnung.status === "gebremst") return <Gebremst grenze={oeffnung.grenze} zurueck="/akademie/arbeitsbuecher" />;

  const e = oeffnung.eintrag;
  const abschnitte = abschnitteAus(e.daten);
  const stand = await meinStand(kreis.userId, id);

  return (
    <div className="max-w-[820px]">
      <Eintragskopf
        zurueck="/akademie/arbeitsbuecher"
        zurueckLabel="Arbeitsbücher"
        id={e.id}
        titel={e.titel}
        kurz={e.kurz}
        kategorie={e.kategorie}
        istTest={e.istTest}
        gemerkt={e.gemerkt}
        merken={eintragMerken}
      />
      {e.inhalt && (
        <div className="mb-6">
          <Textinhalt text={e.inhalt} />
        </div>
      )}
      <Arbeitsbuch
        eintragId={e.id}
        abschnitte={abschnitte}
        anfang={stand.antworten}
        fertigAmAnfang={stand.fertigAm !== null}
        speichern={arbeitsbuchSpeichern}
      />
      <p className="mt-8 text-[11px] leading-relaxed text-[#5b6b7f]">
        Was Sie hier schreiben, gehört Ihnen und ist nur für Sie sichtbar. Das PDF trägt Ihren Namen und das Datum.
      </p>
    </div>
  );
}
