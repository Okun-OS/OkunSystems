import { createReadStream } from "node:fs";
import { Readable } from "node:stream";

import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { aktiverInhalt, assetDatei, inhaltDerFassung } from "@/lib/akademie/lernen/dienst";
import { aufnahmeDerLektion, eingeschalteteAufnahme, type Tonquelle } from "@/lib/akademie/lernen/sprecherdienst";
import { bytebereich } from "@/lib/akademie/medien";
import { getObjectRange } from "@/lib/storage";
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
 *
 * Zur Tonspur einer Animation kann es eine eigene Aufnahme geben. Ist sie
 * eingeschaltet und passt sie zum Sprechertext, wird sie ausgeliefert; sonst
 * die Datei aus dem Repository. Verwaltende können mit `?stimme=datei` die
 * Datei und mit `?aufnahme=` eine bestimmte Aufnahme abrufen (mit
 * `&art=arbeitskopie` deren verlustfreie Fassung).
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

  const frage = new URL(req.url).searchParams;
  const fassung = Number(frage.get("fassung"));
  const inhalt = verwaltet && Number.isInteger(fassung) && fassung > 0 ? await inhaltDerFassung(lektionId, fassung) : await aktiverInhalt(lektionId);
  const datei = inhalt ? await assetDatei(inhalt.lektion, asset) : null;
  if (!inhalt || !datei) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });

  const wunsch = req.headers.get("range");
  const fest = {
    "Accept-Ranges": "bytes",
    // Privat: Die Datei gehört zu einem Zugang, nicht in einen gemeinsamen Zwischenspeicher.
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  };

  // Eine eigene Aufnahme geht vor — außer die Verwaltung will ausdrücklich die Datei hören.
  const bestimmte = verwaltet ? frage.get("aufnahme") : null;
  let eigene: Tonquelle | null = null;
  if (bestimmte) {
    eigene = await aufnahmeDerLektion(lektionId, bestimmte, frage.get("art") === "arbeitskopie" ? "arbeitskopie" : "ton");
    if (!eigene) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
  } else if (!(verwaltet && frage.get("stimme") === "datei")) {
    eigene = await eingeschalteteAufnahme(lektionId, inhalt.lektion, asset);
  }
  if (eigene) {
    try {
      const stueck = await getObjectRange(eigene.schluessel, wunsch);
      if (stueck?.art === "bereich_ungueltig") return new NextResponse(null, { status: 416, headers: fest });
      if (stueck?.art === "ok") {
        const kopfEigene: Record<string, string> = { ...fest, "Content-Type": eigene.typ, "X-Okun-Tonquelle": "aufnahme" };
        if (stueck.contentLength !== null) kopfEigene["Content-Length"] = String(stueck.contentLength);
        if (stueck.contentRange) kopfEigene["Content-Range"] = stueck.contentRange;
        // Eine bestimmte Aufnahme wird nicht zwischengespeichert: Die Verwaltung hört, was jetzt gespeichert ist.
        if (bestimmte) kopfEigene["Cache-Control"] = "private, no-store";
        return new NextResponse(stueck.body, { status: stueck.contentRange ? 206 : 200, headers: kopfEigene });
      }
    } catch (fehler) {
      console.warn(`[akademie] Aufnahme ${eigene.id} ließ sich nicht aus dem Speicher lesen:`, fehler);
    }
    // Eine ausdrücklich verlangte Aufnahme wird nicht stillschweigend ersetzt.
    if (bestimmte) return NextResponse.json({ error: "Die Aufnahme ist im Speicher nicht zu finden" }, { status: 502 });
    // Sonst gilt: Die Lektion wird nicht stumm, weil der Speicher gerade nicht antwortet.
  }

  const kopf: Record<string, string> = { ...fest, "Content-Type": datei.typ, "X-Okun-Tonquelle": "datei" };
  // Als Ersatz für eine Aufnahme wird die Datei nicht zwischengespeichert: Beim nächsten Abruf soll wieder die Aufnahme kommen.
  if (eigene) kopf["Cache-Control"] = "private, no-store";

  // Ein Ton wird in Stücken geholt — erst der Anfang, beim Spulen die Stelle.
  if (wunsch) {
    const b = bytebereich(wunsch, datei.groesse);
    if (!b) return new NextResponse(null, { status: 416, headers: { ...kopf, "Content-Range": `bytes */${datei.groesse}` } });
    const strom = Readable.toWeb(createReadStream(datei.pfad, { start: b.von, end: b.bis })) as ReadableStream;
    return new NextResponse(strom, { status: 206, headers: { ...kopf, "Content-Range": `bytes ${b.von}-${b.bis}/${datei.groesse}`, "Content-Length": String(b.bis - b.von + 1) } });
  }
  const strom = Readable.toWeb(createReadStream(datei.pfad)) as ReadableStream;
  return new NextResponse(strom, { headers: { ...kopf, "Content-Length": String(datei.groesse) } });
}
