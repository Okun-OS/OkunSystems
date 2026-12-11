import { createReadStream } from "node:fs";
import { Readable } from "node:stream";

import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { aktiverInhalt, assetDatei, inhaltDerFassung } from "@/lib/akademie/lernen/dienst";
import { bytebereich } from "@/lib/akademie/medien";
import { darfLektion, istFreigegeben } from "@/lib/akademie/zugriff";

export const dynamic = "force-dynamic";

/**
 * Eine Datei, die zu einer programmierten Lektion gehört — zum Beispiel die
 * Sprecheraufnahme einer Animation.
 *
 * Ausgeliefert wird nur, was die veröffentlichte Fassung der Lektion nennt,
 * und nur an Konten, die die Lektion sehen dürfen. Die Dateien liegen nicht
 * öffentlich; es gibt keinen Weg an ihnen vorbei an dieser Prüfung.
 * Verwaltende dürfen mit `?fassung=` auch einen Entwurf abrufen.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ lektionId: string; asset: string }> }) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const { lektionId, asset } = await params;
  const verwaltet = user.role === "ADMIN";
  if (!verwaltet) {
    if (!(await istFreigegeben("interaktive_lektionen")) || !(await darfLektion(user.id, lektionId))) {
      return NextResponse.json({ error: "Kein Zugang" }, { status: 403 });
    }
  }

  const fassung = Number(new URL(req.url).searchParams.get("fassung"));
  const inhalt = verwaltet && Number.isInteger(fassung) && fassung > 0 ? await inhaltDerFassung(lektionId, fassung) : await aktiverInhalt(lektionId);
  const datei = inhalt ? await assetDatei(inhalt.lektion, asset) : null;
  if (!datei) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });

  const kopf: Record<string, string> = {
    "Content-Type": datei.typ,
    "Accept-Ranges": "bytes",
    // Privat: Die Datei gehört zu einem Zugang, nicht in einen gemeinsamen Zwischenspeicher.
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  };

  // Ein Ton wird in Stücken geholt — erst der Anfang, beim Spulen die Stelle.
  const wunsch = req.headers.get("range");
  if (wunsch) {
    const b = bytebereich(wunsch, datei.groesse);
    if (!b) return new NextResponse(null, { status: 416, headers: { ...kopf, "Content-Range": `bytes */${datei.groesse}` } });
    const strom = Readable.toWeb(createReadStream(datei.pfad, { start: b.von, end: b.bis })) as ReadableStream;
    return new NextResponse(strom, { status: 206, headers: { ...kopf, "Content-Range": `bytes ${b.von}-${b.bis}/${datei.groesse}`, "Content-Length": String(b.bis - b.von + 1) } });
  }
  const strom = Readable.toWeb(createReadStream(datei.pfad)) as ReadableStream;
  return new NextResponse(strom, { headers: { ...kopf, "Content-Length": String(datei.groesse) } });
}
