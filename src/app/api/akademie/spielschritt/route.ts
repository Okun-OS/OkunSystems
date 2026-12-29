import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { spielschritt } from "@/lib/akademie/uebung";

export const dynamic = "force-dynamic";

/**
 * Was eine Entscheidung im Planspiel bewirkt hat.
 *
 * Nur zum Üben: gezählt wird hier nichts, und Aufgaben einer Prüfung geben
 * auf diesem Weg keine Auskunft.
 */
export async function POST(req: NextRequest) {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  let körper: { aufgabeId?: unknown; wahl?: unknown };
  try {
    körper = await req.json();
  } catch {
    return NextResponse.json({ error: "Ungültige Anfrage" }, { status: 400 });
  }
  const wahl = Array.isArray(körper.wahl) ? körper.wahl.filter((w): w is string => typeof w === "string") : [];
  if (typeof körper.aufgabeId !== "string" || wahl.length === 0) {
    return NextResponse.json({ error: "Ungültige Anfrage" }, { status: 400 });
  }

  const ergebnis = await spielschritt({ userId: user.id, aufgabeId: körper.aufgabeId, wahl });
  if (!ergebnis) return NextResponse.json({ error: "Dazu gibt es keine Auskunft." }, { status: 403 });
  return NextResponse.json(ergebnis);
}
