import { createReadStream } from "node:fs";
import { Readable } from "node:stream";

import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { assetDatei } from "@/lib/akademie/lernen/dienst";
import { ausWav } from "@/lib/akademie/lernen/klang";
import { LAENGE_TOLERANZ, MP3_KBIT, alsSprechskript, istMp3, istWav, leseAngaben, sprechzeilen } from "@/lib/akademie/lernen/sprecher";
import { animationAusDatei, aufnahmeMitId, speichereAufnahme, textstandVon, vertonungsaufgaben } from "@/lib/akademie/lernen/sprecherdienst";
import { bytebereich } from "@/lib/akademie/medien";
import { getObjectRange } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Eine Tonspur von zehn Minuten hat bei 96 kbit/s gut 7 MB. */
const TON_MAX = 24 * 1024 * 1024;
/** Die Arbeitskopie: mono, 16 Bit, 48 kHz — knapp 6 MB je Minute. */
const ARBEITSKOPIE_MAX = 96 * 1024 * 1024;

async function verwaltung(): Promise<{ id: string; name: string | null } | null> {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string; name?: string | null } | undefined;
  return user?.id && user.role === "ADMIN" ? { id: user.id, name: user.name ?? null } : null;
}

const fest = { "Accept-Ranges": "bytes", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

/**
 * Was das Studio der Verwaltung abruft — nur für Verwaltende.
 *
 * `?aufnahme=<id>` — eine gespeicherte Aufnahme (mit `&art=arbeitskopie` ihre
 * verlustfreie Fassung). `?kennung=03.03` — die Tondatei der Lektion aus dem
 * Repository, zum Vergleich. `?kennung=03.03&art=text` — der Sprechertext
 * als Textdatei; `?art=text` ohne Kennung: alle Sprechertexte in einer Datei.
 */
export async function GET(req: NextRequest) {
  if (!(await verwaltung())) return NextResponse.json({ error: "Kein Zugriff" }, { status: 401 });
  const frage = new URL(req.url).searchParams;
  const wunsch = req.headers.get("range");

  const id = frage.get("aufnahme");
  if (id) {
    const quelle = await aufnahmeMitId(id, frage.get("art") === "arbeitskopie" ? "arbeitskopie" : "ton");
    if (!quelle) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
    try {
      const stueck = await getObjectRange(quelle.schluessel, wunsch);
      if (stueck?.art === "bereich_ungueltig") return new NextResponse(null, { status: 416, headers: fest });
      if (stueck?.art === "ok") {
        const kopf: Record<string, string> = { ...fest, "Content-Type": quelle.typ };
        if (stueck.contentLength !== null) kopf["Content-Length"] = String(stueck.contentLength);
        if (stueck.contentRange) kopf["Content-Range"] = stueck.contentRange;
        return new NextResponse(stueck.body, { status: stueck.contentRange ? 206 : 200, headers: kopf });
      }
    } catch (fehler) {
      console.warn(`[akademie] Aufnahme ${quelle.id} ließ sich nicht aus dem Speicher lesen:`, fehler);
    }
    return NextResponse.json({ error: "Die Aufnahme ist im Speicher nicht zu finden" }, { status: 502 });
  }

  const kennung = frage.get("kennung");
  if (frage.get("art") === "text") {
    const kopf = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
    if (kennung) {
      const animation = await animationAusDatei(kennung);
      if (!animation) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
      return new NextResponse(alsSprechskript({ kennung: animation.id, titel: animation.title }, animation.content.szenen), { headers: { ...kopf, "Content-Disposition": `attachment; filename="sprechertext-${animation.id}.txt"` } });
    }
    const alle = await Promise.all((await vertonungsaufgaben()).map((a) => animationAusDatei(a.kennung)));
    const text = alle.flatMap((a) => (a ? [alsSprechskript({ kennung: a.id, titel: a.title }, a.content.szenen)] : [])).join("\n\n");
    return new NextResponse(text, { headers: { ...kopf, "Content-Disposition": 'attachment; filename="sprechertexte-alle-animationen.txt"' } });
  }

  if (!kennung) return NextResponse.json({ error: "Aufnahme oder Kennung wird gebraucht" }, { status: 400 });
  const animation = await animationAusDatei(kennung);
  const datei = animation ? await assetDatei(animation, animation.content.ton as string) : null;
  if (!datei) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
  const kopf: Record<string, string> = { ...fest, "Content-Type": datei.typ };
  if (wunsch) {
    const b = bytebereich(wunsch, datei.groesse);
    if (!b) return new NextResponse(null, { status: 416, headers: { ...kopf, "Content-Range": `bytes */${datei.groesse}` } });
    const strom = Readable.toWeb(createReadStream(datei.pfad, { start: b.von, end: b.bis })) as ReadableStream;
    return new NextResponse(strom, { status: 206, headers: { ...kopf, "Content-Range": `bytes ${b.von}-${b.bis}/${datei.groesse}`, "Content-Length": String(b.bis - b.von + 1) } });
  }
  return new NextResponse(Readable.toWeb(createReadStream(datei.pfad)) as ReadableStream, { headers: { ...kopf, "Content-Length": String(datei.groesse) } });
}

/**
 * Eine eigene Sprecheraufnahme speichern.
 *
 * Kommt aus dem Studio der Verwaltung: die fertige Tonspur (MP3) und die
 * verlustfreie Arbeitskopie (WAV). Gespeichert heißt nicht eingeschaltet —
 * Lernende hören sie erst, wenn jemand sie einschaltet.
 *
 * Als eigene Schnittstelle und nicht als Server-Aktion: Aktionen haben eine
 * knappe Obergrenze für den Körper.
 */
export async function POST(req: NextRequest) {
  const wer = await verwaltung();
  if (!wer) return NextResponse.json({ error: "Kein Zugriff" }, { status: 401 });

  let formular: FormData;
  try {
    formular = await req.formData();
  } catch {
    return NextResponse.json({ error: "Ungültige Anfrage" }, { status: 400 });
  }

  const kennung = String(formular.get("kennung") ?? "");
  const ton = formular.get("ton");
  const arbeitskopie = formular.get("arbeitskopie");
  if (!kennung || !(ton instanceof File) || ton.size === 0) return NextResponse.json({ error: "Kennung und Tonspur werden gebraucht" }, { status: 400 });
  if (ton.size > TON_MAX) return NextResponse.json({ error: "Die Tonspur ist größer als 24 MB" }, { status: 413 });
  if (arbeitskopie instanceof File && arbeitskopie.size > ARBEITSKOPIE_MAX) return NextResponse.json({ error: "Die Arbeitskopie ist größer als 96 MB" }, { status: 413 });

  const animation = await animationAusDatei(kennung);
  if (!animation) return NextResponse.json({ error: "Zu dieser Kennung gibt es keine Animation mit Tonspur" }, { status: 404 });

  // Zum Sprechertext von jetzt — nicht zu dem, der beim Öffnen des Studios galt.
  const stand = textstandVon(animation);
  if (!stand || String(formular.get("textstand") ?? "") !== stand) {
    return NextResponse.json({ error: "Der Sprechertext dieser Animation hat sich geändert. Bitte das Studio neu laden." }, { status: 409 });
  }

  let rohAngaben: unknown = null;
  try {
    rohAngaben = JSON.parse(String(formular.get("angaben") ?? ""));
  } catch {
    /* fällt unten auf */
  }
  const angaben = leseAngaben(rohAngaben);
  if (!angaben) return NextResponse.json({ error: "Die Angaben zur Aufnahme fehlen" }, { status: 400 });

  const { gesamt } = sprechzeilen(animation.content.szenen);
  const tonBytes = Buffer.from(await ton.arrayBuffer());
  if (!istMp3(tonBytes)) return NextResponse.json({ error: "Die Tonspur ist keine MP3-Datei" }, { status: 415 });
  // Fester Durchsatz: Aus der Größe folgt die Länge.
  const sekunden = (tonBytes.length * 8) / (MP3_KBIT * 1000);
  if (Math.abs(sekunden - gesamt) > LAENGE_TOLERANZ) {
    return NextResponse.json({ error: `Die Tonspur ist ${sekunden.toFixed(1)} s lang, die Animation ${gesamt.toFixed(1)} s` }, { status: 422 });
  }

  let kopieBytes: Buffer | null = null;
  if (arbeitskopie instanceof File && arbeitskopie.size > 0) {
    kopieBytes = Buffer.from(await arbeitskopie.arrayBuffer());
    const gelesen = istWav(kopieBytes) ? ausWav(kopieBytes) : null;
    if (!gelesen) return NextResponse.json({ error: "Die Arbeitskopie ist keine WAV-Datei (mono, 16 Bit)" }, { status: 415 });
    if (Math.abs(gelesen.ton.length / gelesen.rate - gesamt) > LAENGE_TOLERANZ) return NextResponse.json({ error: "Die Arbeitskopie ist nicht so lang wie die Animation" }, { status: 422 });
  }

  try {
    const id = await speichereAufnahme({ kennung: animation.id, asset: animation.content.ton as string, dateiversion: animation.version, textstand: stand, sekunden, angaben, ton: tonBytes, arbeitskopie: kopieBytes, wer });
    return NextResponse.json({ id });
  } catch (fehler) {
    console.error("[akademie] Sprecheraufnahme ließ sich nicht speichern:", fehler);
    return NextResponse.json({ error: "Der Speicher hat die Aufnahme nicht angenommen. Sie ist im Studio noch da — bitte erneut speichern oder die Arbeitskopie herunterladen." }, { status: 502 });
  }
}
