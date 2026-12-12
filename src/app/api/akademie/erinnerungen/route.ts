import { timingSafeEqual } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { verschickeErinnerungen } from "@/lib/akademie/wiederholung-dienst";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Die Lernerinnerungen anstoßen.
 *
 * Gedacht für einen Zeitplan, der diese Adresse einmal am Tag aufruft — mit
 * dem Geheimnis aus `CRON_SECRET` im Kopf `x-cron-secret`. Ohne gesetztes
 * Geheimnis nimmt die Adresse von außen nichts an. Die Verwaltung kann sie
 * angemeldet aufrufen; mit `?probe=1` zeigt sie, wer eine Erinnerung bekäme,
 * ohne etwas zu verschicken.
 */
export async function POST(req: NextRequest) {
  const erwartet = process.env.CRON_SECRET ?? "";
  const geschickt = req.headers.get("x-cron-secret") ?? "";
  const perGeheimnis =
    erwartet.length >= 16 &&
    geschickt.length === erwartet.length &&
    timingSafeEqual(Buffer.from(geschickt), Buffer.from(erwartet));

  let alsVerwaltung = false;
  if (!perGeheimnis) {
    const session = await auth();
    alsVerwaltung = (session?.user as { role?: string } | undefined)?.role === "ADMIN";
  }
  if (!perGeheimnis && !alsVerwaltung) return NextResponse.json({ error: "Kein Zugriff" }, { status: 401 });

  const probe = new URL(req.url).searchParams.get("probe") === "1";
  const lauf = await verschickeErinnerungen({ probe });
  // Nach außen nur Zahlen; wen es betrifft, sieht allein die angemeldete Verwaltung.
  return NextResponse.json(alsVerwaltung ? { ...lauf, probe } : { geprueft: lauf.geprueft, faellig: lauf.faellig.length, gesendet: lauf.gesendet, hinweis: lauf.hinweis, probe });
}
