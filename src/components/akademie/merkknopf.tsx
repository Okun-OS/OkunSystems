"use client";

import { useState, useTransition } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";

/** Merken auf der Einzelseite. Zeigt sofort, speichert dann, nimmt bei Fehler zurück. */
export function Merkknopf({
  id,
  titel,
  anfang,
  merken,
}: {
  id: string;
  titel: string;
  anfang: boolean;
  merken: (id: string) => Promise<boolean | null>;
}) {
  const [gemerkt, setGemerkt] = useState(anfang);
  const [, starte] = useTransition();

  function schalte() {
    const vorher = gemerkt;
    setGemerkt(!vorher);
    starte(async () => {
      const stand = await merken(id);
      setGemerkt(stand ?? vorher);
    });
  }

  return (
    <button
      type="button"
      onClick={schalte}
      aria-pressed={gemerkt}
      aria-label={gemerkt ? `${titel} nicht mehr merken` : `${titel} merken`}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs transition-colors ${
        gemerkt
          ? "border-[#00b8ff]/50 bg-[#00b8ff]/10 text-[#00b8ff]"
          : "border-[#1a2840] text-[#8a9bb0] hover:border-[#2a3d5c] hover:text-[#c9d4e4]"
      }`}
    >
      {gemerkt ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
      <span className="hidden sm:inline">{gemerkt ? "Gemerkt" : "Merken"}</span>
    </button>
  );
}
