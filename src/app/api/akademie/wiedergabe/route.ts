import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import {
  GERAET_COOKIE,
  beendeWiedergabe,
  pulsiere,
  starteWiedergabe,
} from "@/lib/akademie/geraete-dienst";
import { hashe } from "@/lib/akademie/zugang";
import { darfLektion } from "@/lib/akademie/zugriff";

export const dynamic = "force-dynamic";

/**
 * Der Platz zum Abspielen.
 *
 * Der Puls hält ihn, nicht die offene Seite: Ein zugeklappter Laptop gibt
 * ihn nach kurzer Zeit von selbst wieder her.
 */
export async function POST(req: NextRequest) {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  let körper: {
    aktion?: string;
    lektionId?: string;
    wiedergabeId?: string;
    fortschritt?: number;
    fertig?: boolean;
  };
  try {
    körper = await req.json();
  } catch {
    return NextResponse.json({ error: "Ungültige Anfrage" }, { status: 400 });
  }

  const kennung = (await cookies()).get(GERAET_COOKIE)?.value;
  const geraet = kennung
    ? await db.akademieGeraet.findUnique({
        where: { userId_kennungHash: { userId: user.id, kennungHash: hashe(kennung) } },
        select: { id: true, entferntAm: true, bestaetigtAm: true },
      })
    : null;
  if (!geraet || geraet.entferntAm) {
    return NextResponse.json({ error: "Gerät nicht angemeldet" }, { status: 403 });
  }

  if (körper.aktion === "start") {
    const lektionId = körper.lektionId;
    if (!lektionId || !(await darfLektion(user.id, lektionId))) {
      return NextResponse.json({ error: "Kein Zugang" }, { status: 403 });
    }
    const platz = await starteWiedergabe({
      userId: user.id,
      geraetId: geraet.id,
      lektionId,
      ip: req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip"),
    });
    if (platz.art === "besetzt") {
      return NextResponse.json(
        { besetzt: true, seit: platz.seit.toISOString() },
        { status: 409 }
      );
    }
    return NextResponse.json({ wiedergabeId: platz.wiedergabeId });
  }

  if (körper.aktion === "puls") {
    const id = körper.wiedergabeId;
    if (!id) return NextResponse.json({ error: "Ungültige Anfrage" }, { status: 400 });
    const lebt = await pulsiere(user.id, id);

    // Den Fortschritt im selben Zug: Der Puls läuft ohnehin, und eine
    // zweite Verbindung je Minute wäre nur Lärm.
    if (körper.lektionId && typeof körper.fortschritt === "number") {
      const prozent = Math.max(0, Math.min(100, Math.round(körper.fortschritt)));
      const fertig = körper.fertig === true || prozent >= 95;
      if (await darfLektion(user.id, körper.lektionId)) {
        const bisher = await db.lessonProgress.findUnique({
          where: { userId_lessonId: { userId: user.id, lessonId: körper.lektionId } },
          select: { progressPct: true, status: true },
        });
        // Nie zurückfallen: Wer zurückspult, hat das Gesehene nicht
        // ungesehen gemacht.
        const hoechster = Math.max(prozent, bisher?.progressPct ?? 0);
        const schonFertig = bisher?.status === "completed";
        await db.lessonProgress.upsert({
          where: { userId_lessonId: { userId: user.id, lessonId: körper.lektionId } },
          update: {
            progressPct: hoechster,
            status: schonFertig || fertig ? "completed" : "in_progress",
            ...(fertig && !schonFertig ? { completedAt: new Date() } : {}),
          },
          create: {
            userId: user.id,
            lessonId: körper.lektionId,
            progressPct: hoechster,
            status: fertig ? "completed" : "in_progress",
            startedAt: new Date(),
            ...(fertig ? { completedAt: new Date() } : {}),
          },
        });
      }
    }
    return NextResponse.json({ lebt });
  }

  if (körper.aktion === "ende") {
    if (körper.wiedergabeId) await beendeWiedergabe(user.id, körper.wiedergabeId);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unbekannte Aktion" }, { status: 400 });
}
