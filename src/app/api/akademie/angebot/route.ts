import { NextResponse } from "next/server";

import { sichtbareProdukte } from "@/lib/akademie/angebot";
import { radarAngebot } from "@/lib/radar/selbst-dienst";

export const dynamic = "force-dynamic";

/**
 * Gibt es in der Academy gerade etwas zu sehen — und wird das Radar angeboten?
 *
 * Öffentlich und ohne Inhalt: nur die Zahl der sichtbar geschalteten Kurse
 * und ob ein Radar-Produkt sichtbar ist. Die Kopfzeile der Website fragt
 * danach, ob sie die Punkte „Academy“ und „Radar“ zeigen soll.
 */
export async function GET() {
  try {
    const [kurse, radar] = await Promise.all([sichtbareProdukte(), radarAngebot(true)]);
    return NextResponse.json({ produkte: kurse.length, radar: Boolean(radar) }, { headers: { "Cache-Control": "public, max-age=60" } });
  } catch (fehler) {
    console.warn("[akademie] Angebot ließ sich nicht lesen:", fehler);
    return NextResponse.json({ produkte: 0, radar: false }, { headers: { "Cache-Control": "no-store" } });
  }
}
