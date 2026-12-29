import { Boxes } from "lucide-react";

import { kartenFuer } from "@/lib/akademie/bibliothek-dienst";
import { alsMitglied } from "@/lib/akademie/mitglied";
import { Katalog } from "@/components/akademie/katalog";

import { eintragMerken } from "../bibliothek-aktionen";

export const dynamic = "force-dynamic";

/**
 * Das Werkzeugverzeichnis.
 *
 * Kein Verzeichnis von allem, was es gibt — eine Auswahl mit Einschätzung.
 * Der Finder fragt nach dem Zweck, nicht nach dem Namen: Wer das Werkzeug
 * schon kennt, braucht kein Verzeichnis.
 */
export default async function WerkzeugSeite() {
  const kreis = await alsMitglied("/akademie/werkzeuge");
  const karten = await kartenFuer(kreis, "werkzeug");

  return (
    <div>
      <div className="mb-2 flex items-center gap-2.5">
        <Boxes size={18} className="text-[#00b8ff]" />
        <h1 className="text-2xl font-bold text-[#f0f0f0]">AI Tool Directory</h1>
      </div>
      <p className="mb-7 max-w-[640px] text-sm leading-relaxed text-[#8a9bb0]">
        Werkzeuge, die wir kennen und einordnen können — mit Stärken, Schwächen und dem, was zum
        Datenschutz bekannt ist. Bis zu drei lassen sich nebeneinanderlegen.
      </p>

      {karten.length === 0 ? (
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-6 text-sm text-[#888]">
          Das Verzeichnis ist noch leer.
        </div>
      ) : (
        <Katalog
          karten={karten}
          basis="/akademie/werkzeuge"
          einheit="Werkzeuge"
          merken={eintragMerken}
          finderFrage="Wofür suchen Sie ein Werkzeug?"
          vergleichPfad="/akademie/werkzeuge/vergleich"
        />
      )}
    </div>
  );
}
