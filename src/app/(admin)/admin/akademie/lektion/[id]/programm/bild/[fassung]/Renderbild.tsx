"use client";

import { useEffect } from "react";

import { Buehne } from "@/components/akademie/lernen/buehne/Buehne";
import type { MotionInhalt } from "@/lib/akademie/lernen/schema";

/** Die Bühne allein, über allem anderen, oben links im Fenster. */
export function Renderbild({
  inhalt,
  titel,
  kennung,
  mitUntertiteln,
  start,
}: {
  inhalt: MotionInhalt;
  titel: string;
  kennung: string;
  mitUntertiteln: boolean;
  start: number;
}) {
  // Für die Kontrolle von Hand: ?t=42 zeigt das Bild bei Sekunde 42.
  useEffect(() => {
    if (start > 0) window.__okunBuehne?.setze(start);
  }, [start]);

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 2147483000, background: "#05080f", overflow: "auto" }}>
      <Buehne inhalt={inhalt} titel={titel} kennung={kennung} wasserzeichen={null} nurBild mitUntertiteln={mitUntertiteln} />
    </div>
  );
}
