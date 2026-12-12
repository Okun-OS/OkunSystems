import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { STAND_MAX_ZEICHEN, speichereLektionsstand } from "@/lib/akademie/lernen/dienst";
import { VORLAGEN } from "@/lib/akademie/lernen/schema";
import { darfLektion, istFreigegeben } from "@/lib/akademie/zugriff";

export const dynamic = "force-dynamic";

/**
 * Den eigenen Stand einer Lektion sichern — für den Moment, in dem die Seite
 * verlassen wird.
 *
 * Im laufenden Betrieb speichert die Lektion über eine Serveraktion, mit
 * kurzer Wartezeit. Wer in dieser Wartezeit den Tab schließt oder neu lädt,
 * verlöre die letzte Änderung: Eine gewöhnliche Anfrage bricht der Browser
 * beim Verlassen ab. Diese Adresse nimmt denselben Stand als „Beacon“
 * entgegen — die eine Art Anfrage, die ein Browser auch dann noch zustellt.
 *
 * Es gelten dieselben Prüfungen wie für die Serveraktion: angemeldet,
 * Schalter an, Zugang zur Lektion, bekannte Vorlage, begrenzte Größe. Dazu
 * muss die Anfrage von dieser Seite selbst kommen.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ lektionId: string }> }) {
  // Nur von der eigenen Herkunft: Ein fremdes Formular soll keinen Lernstand überschreiben können.
  const herkunft = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let eigene = false;
  try {
    eigene = Boolean(herkunft && host && new URL(herkunft).host === host);
  } catch {
    eigene = false;
  }
  if (!eigene) return NextResponse.json({ error: "Nicht erlaubt" }, { status: 403 });

  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const { lektionId } = await params;
  if (!(await istFreigegeben("interaktive_lektionen")) || !(await darfLektion(userId, lektionId))) {
    return NextResponse.json({ error: "Kein Zugang" }, { status: 403 });
  }

  const roh = await req.text();
  if (roh.length > STAND_MAX_ZEICHEN + 400) return NextResponse.json({ error: "Zu groß" }, { status: 413 });
  let koerper: { vorlage?: unknown; fassung?: unknown; engine?: unknown; daten?: unknown };
  try {
    koerper = JSON.parse(roh);
  } catch {
    return NextResponse.json({ error: "Kein gültiger Stand" }, { status: 400 });
  }
  const { vorlage, fassung, engine, daten } = koerper ?? {};
  if (typeof vorlage !== "string" || !(VORLAGEN as readonly string[]).includes(vorlage) || !Number.isInteger(fassung) || !Number.isInteger(engine) || !daten || typeof daten !== "object") {
    return NextResponse.json({ error: "Kein gültiger Stand" }, { status: 400 });
  }
  const ok = await speichereLektionsstand({ userId, lektionId, vorlage, engineVersion: engine as number, inhaltFassung: fassung as number, daten });
  return ok ? new NextResponse(null, { status: 204 }) : NextResponse.json({ error: "Zu groß" }, { status: 413 });
}
