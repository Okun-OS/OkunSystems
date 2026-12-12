import { NextResponse } from "next/server";

import { sichtbareProdukte } from "@/lib/akademie/angebot";

export const dynamic = "force-dynamic";

/**
 * Gibt es in der Academy gerade etwas zu sehen?
 *
 * Öffentlich und ohne Inhalt: nur die Zahl der sichtbar geschalteten
 * Produkte. Die Kopfzeile der Website fragt danach, ob sie den Punkt
 * „Academy“ zeigen soll.
 */
export async function GET() {
  try {
    return NextResponse.json({ produkte: (await sichtbareProdukte()).length }, { headers: { "Cache-Control": "public, max-age=60" } });
  } catch (fehler) {
    console.warn("[akademie] Angebot ließ sich nicht lesen:", fehler);
    return NextResponse.json({ produkte: 0 }, { headers: { "Cache-Control": "no-store" } });
  }
}
