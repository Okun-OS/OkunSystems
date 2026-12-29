import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { Merkknopf } from "./merkknopf";

/** Der Kopf einer Einzelseite der Bibliothek: zurück, Kategorie, Titel, Merken. */
export function Eintragskopf({
  zurueck,
  zurueckLabel,
  id,
  titel,
  kurz,
  kategorie,
  istTest,
  gemerkt,
  merken,
  children,
}: {
  zurueck: string;
  zurueckLabel: string;
  id: string;
  titel: string;
  kurz: string | null;
  kategorie: string | null;
  istTest: boolean;
  gemerkt: boolean;
  merken: (id: string) => Promise<boolean | null>;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-7">
      <Link href={zurueck} className="mb-5 inline-flex items-center gap-1 text-xs text-[#5b6b7f] hover:text-[#c9d4e4]">
        <ArrowLeft size={14} /> {zurueckLabel}
      </Link>
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <p className="mb-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[#5b6b7f]">
            {kategorie && <span>{kategorie}</span>}
            {istTest && (
              <span className="rounded border border-[#f5a524]/40 px-1.5 py-0.5 text-[10px] text-[#f5a524]">Testinhalt</span>
            )}
          </p>
          <h1 className="text-2xl font-bold leading-tight text-[#f0f0f0]">{titel}</h1>
          {kurz && <p className="mt-2 max-w-[640px] text-sm leading-relaxed text-[#8a9bb0]">{kurz}</p>}
          {children}
        </div>
        <Merkknopf id={id} titel={titel} anfang={gemerkt} merken={merken} />
      </div>
    </header>
  );
}

/** Wenn jemand an einem Tag mehr öffnet, als sich lesen lässt. */
export function Gebremst({ grenze, zurueck }: { grenze: number; zurueck: string }) {
  return (
    <div className="max-w-[560px] rounded-xl border border-[#1a2840] bg-[#0c1520] p-6">
      <h1 className="mb-2 text-lg font-semibold text-[#f0f0f0]">Für heute ist die Grenze erreicht</h1>
      <p className="mb-4 text-sm leading-relaxed text-[#8a9bb0]">
        Sie haben in den letzten 24 Stunden {grenze} verschiedene Einträge geöffnet. Was Sie heute schon
        geöffnet haben, bleibt erreichbar — neue Einträge öffnen sich morgen wieder. Die Grenze schützt
        die Bibliothek davor, in einem Zug kopiert zu werden.
      </p>
      <Link href={zurueck} className="text-sm text-[#00b8ff] hover:underline">
        Zurück zur Übersicht
      </Link>
    </div>
  );
}
