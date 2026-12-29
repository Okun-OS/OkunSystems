"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { PdfPage } from "@/components/closing/pdf-page";

/**
 * Ein PDF zum Durchblättern — für PDF-Lektionen und für Folien.
 *
 * Seite für Seite statt eines eingebetteten Browser-Betrachters: Die Seite
 * ist immer ganz zu sehen, das Blättern funktioniert mit Tasten und auf dem
 * Telefon, und es gibt keinen Knopf zum Herunterladen, wo keiner sein soll.
 */
export function Dokument({ quelle, titel }: { quelle: string; titel: string }) {
  const [seite, setSeite] = useState(1);
  const [anzahl, setAnzahl] = useState<number | null>(null);

  const zurueck = () => setSeite((s) => Math.max(1, s - 1));
  const vor = () => setSeite((s) => Math.min(anzahl ?? s + 1, s + 1));

  return (
    <div
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") zurueck();
        if (e.key === "ArrowRight") vor();
      }}
      className="rounded-xl border border-[#1a2840] bg-[#0a111c] outline-none focus-visible:border-[#00b8ff]"
      aria-label={titel}
    >
      <div className="aspect-[4/3] w-full sm:aspect-[16/10]">
        <PdfPage src={quelle} page={seite} onDocumentLoad={setAnzahl} className="h-full w-full" />
      </div>
      <div className="flex items-center justify-between gap-4 border-t border-[#12203a] px-4 py-2.5">
        <button
          onClick={zurueck}
          disabled={seite <= 1}
          aria-label="Vorige Seite"
          className="rounded-md p-1.5 text-[#8b9bb0] hover:bg-white/5 hover:text-[#f0f0f0] disabled:opacity-30"
        >
          <ChevronLeft size={18} />
        </button>
        <span className="font-mono text-[11.5px] text-[#8b9bb0]">
          {seite} {anzahl ? `/ ${anzahl}` : ""}
        </span>
        <button
          onClick={vor}
          disabled={anzahl !== null && seite >= anzahl}
          aria-label="Nächste Seite"
          className="rounded-md p-1.5 text-[#8b9bb0] hover:bg-white/5 hover:text-[#f0f0f0] disabled:opacity-30"
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}
