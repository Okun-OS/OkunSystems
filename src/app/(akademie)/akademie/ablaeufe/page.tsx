import { Workflow } from "lucide-react";

import { kartenFuer } from "@/lib/akademie/bibliothek-dienst";
import { alsMitglied } from "@/lib/akademie/mitglied";
import { Katalog } from "@/components/akademie/katalog";

import { eintragMerken } from "../bibliothek-aktionen";

export const dynamic = "force-dynamic";

/** Die Workflow Library: Abläufe, die sich Schritt für Schritt nachmachen lassen. */
export default async function AblaufSeite() {
  const kreis = await alsMitglied("/akademie/ablaeufe");
  const karten = await kartenFuer(kreis, "ablauf");

  return (
    <div>
      <div className="mb-2 flex items-center gap-2.5">
        <Workflow size={18} className="text-[#00b8ff]" />
        <h1 className="text-2xl font-bold text-[#f0f0f0]">Workflow Library</h1>
      </div>
      <p className="mb-7 max-w-[640px] text-sm leading-relaxed text-[#8a9bb0]">
        Fertige Abläufe für wiederkehrende Aufgaben — mit den Prompts zu jedem Schritt.
      </p>

      {karten.length === 0 ? (
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-6 text-sm text-[#888]">
          Es ist noch kein Ablauf eingestellt.
        </div>
      ) : (
        <Katalog karten={karten} basis="/akademie/ablaeufe" einheit="Abläufe" merken={eintragMerken} />
      )}
    </div>
  );
}
