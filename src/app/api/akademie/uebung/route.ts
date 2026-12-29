import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { reicheEin } from "@/lib/akademie/uebung";

export const dynamic = "force-dynamic";
/** Das Modell braucht Zeit; die Standardfrist wäre knapp. */
export const maxDuration = 120;

/**
 * Eine Übungsantwort einreichen.
 *
 * Alles Weitere entscheidet die Bibliothek: Berechtigung, Runde, Grenze.
 * Hier wird nur zugehört und zurückgegeben.
 */
export async function POST(req: NextRequest) {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  let körper: { aufgabeId?: string; eingabe?: string; wahl?: number; laufId?: string; antwort?: unknown };
  try {
    körper = await req.json();
  } catch {
    return NextResponse.json({ error: "Ungültige Anfrage" }, { status: 400 });
  }
  // Spiele schicken keine Zeile Text, sondern was gelegt oder gewählt wurde.
  const istSpiel = körper.antwort !== undefined && körper.antwort !== null;
  if (!körper.aufgabeId || (!istSpiel && typeof körper.eingabe !== "string")) {
    return NextResponse.json({ error: "Ungültige Anfrage" }, { status: 400 });
  }

  const ergebnis = await reicheEin({
    userId: user.id,
    aufgabeId: körper.aufgabeId,
    eingabe: typeof körper.eingabe === "string" ? körper.eingabe : "",
    wahl: typeof körper.wahl === "number" ? körper.wahl : undefined,
    antwort: istSpiel ? körper.antwort : undefined,
    laufId: typeof körper.laufId === "string" ? körper.laufId : null,
  });

  if (ergebnis.art === "fertig") return NextResponse.json(ergebnis);
  if (ergebnis.art === "kein_zugang") {
    return NextResponse.json({ error: "Kein Zugang zu dieser Übung" }, { status: 403 });
  }
  if (ergebnis.art === "aus") {
    return NextResponse.json({ error: "Übungen sind derzeit abgeschaltet" }, { status: 503 });
  }
  if (ergebnis.art === "zu_schnell") {
    return NextResponse.json(
      { error: "Einen Moment noch.", wartenMs: ergebnis.wartenMs },
      { status: 429 }
    );
  }
  if (ergebnis.art === "tagesgrenze") {
    return NextResponse.json(
      { error: `Für heute sind ${ergebnis.grenze} Versuche genug. Morgen geht es weiter.` },
      { status: 429 }
    );
  }
  return NextResponse.json({ error: ergebnis.text }, { status: 422 });
}
