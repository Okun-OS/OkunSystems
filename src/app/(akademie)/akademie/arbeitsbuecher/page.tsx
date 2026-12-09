import { NotebookText } from "lucide-react";

import { meineStaende } from "@/lib/akademie/arbeitsbuch-dienst";
import { kartenFuer } from "@/lib/akademie/bibliothek-dienst";
import { alsMitglied } from "@/lib/akademie/mitglied";
import { Katalog } from "@/components/akademie/katalog";

import { eintragMerken } from "../bibliothek-aktionen";

export const dynamic = "force-dynamic";

/** Die Arbeitsbücher: im Portal ausfüllen, als PDF mitnehmen. */
export default async function ArbeitsbuecherSeite() {
  const kreis = await alsMitglied("/akademie/arbeitsbuecher");
  const [karten, staende] = await Promise.all([kartenFuer(kreis, "arbeitsbuch"), meineStaende(kreis.userId)]);

  // Der eigene Stand als Kennzeichen an der Karte.
  const mitStand = karten.map((k) => {
    const s = staende.get(k.id);
    return s?.fertig
      ? { ...k, marken: [{ text: "Fertig", ton: "betont" as const }, ...k.marken] }
      : s?.angefangen
        ? { ...k, marken: [{ text: "Angefangen", ton: "warn" as const }, ...k.marken] }
        : k;
  });

  return (
    <div>
      <div className="mb-2 flex items-center gap-2.5">
        <NotebookText size={18} className="text-[#00b8ff]" />
        <h1 className="text-2xl font-bold text-[#f0f0f0]">Arbeitsbücher</h1>
      </div>
      <p className="mb-7 max-w-[640px] text-sm leading-relaxed text-[#8a9bb0]">
        Fragen, die aus einer Lektion ein Ergebnis für Ihren Betrieb machen. Sie füllen sie hier aus, es wird von
        selbst gespeichert, und am Ende nehmen Sie ein PDF mit.
      </p>
      {mitStand.length === 0 ? (
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-6 text-sm text-[#888]">
          Es ist noch kein Arbeitsbuch eingestellt.
        </div>
      ) : (
        <Katalog karten={mitStand} basis="/akademie/arbeitsbuecher" einheit="Arbeitsbücher" merken={eintragMerken} />
      )}
    </div>
  );
}
