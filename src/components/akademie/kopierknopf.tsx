"use client";

import { useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

/**
 * In die Zwischenablage.
 *
 * Mit Rückmeldung am Knopf selbst und — für Vorleseprogramme — in einer
 * Zeile, die angesagt wird. Wo der Browser die Zwischenablage verweigert,
 * steht das da, statt dass der Knopf so tut, als hätte es geklappt.
 */
export function Kopierknopf({
  text,
  label = "Kopieren",
  klein = false,
  betont = false,
}: {
  text: string | (() => string);
  label?: string;
  klein?: boolean;
  betont?: boolean;
}) {
  const [stand, setStand] = useState<"bereit" | "kopiert" | "fehler">("bereit");
  const zeit = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function kopiere() {
    const inhalt = typeof text === "function" ? text() : text;
    let ok = false;
    try {
      await navigator.clipboard.writeText(inhalt);
      ok = true;
    } catch {
      ok = false;
    }
    setStand(ok ? "kopiert" : "fehler");
    if (zeit.current) clearTimeout(zeit.current);
    zeit.current = setTimeout(() => setStand("bereit"), 2200);
  }

  const farbe = betont
    ? "bg-[#00b8ff] text-black hover:bg-[#33c7ff] font-semibold"
    : "border border-[#1a2840] text-[#c9d4e4] hover:border-[#00b8ff]/60 hover:text-[#f0f0f0]";

  return (
    <button
      type="button"
      onClick={kopiere}
      className={`inline-flex items-center gap-1.5 rounded-lg transition-colors ${farbe} ${
        klein ? "px-2.5 py-1.5 text-[11px]" : "px-3.5 py-2 text-xs"
      }`}
    >
      {stand === "kopiert" ? <Check size={klein ? 12 : 14} /> : <Copy size={klein ? 12 : 14} />}
      <span aria-live="polite">
        {stand === "kopiert" ? "Kopiert" : stand === "fehler" ? "Bitte von Hand markieren" : label}
      </span>
    </button>
  );
}
