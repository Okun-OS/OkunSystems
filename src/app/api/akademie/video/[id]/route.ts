import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

import { auth } from "@/auth";
import { bereich, groesseAus, gueltigkeitSekunden } from "@/lib/akademie/medien";
import { GERAET_COOKIE, pruefeVideoabruf, zaehleAbruf } from "@/lib/akademie/medien-dienst";
import { getObjectRange, getPresignedReadUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

/**
 * Das Video einer Lektion.
 *
 * Die Seite kennt nur diese Adresse — nicht mehr die des Speichers. Jeder
 * Abruf prüft Anmeldung, Berechtigung, Gerät und den Platz zum Abspielen.
 *
 * Danach gibt es zwei Wege, je nach Schalter:
 *  - über den eigenen Server: Die Bytes laufen hier durch. Es gibt keine
 *    Adresse, die sich weiterreichen ließe; dafür kostet jeder Abruf
 *    Datenverkehr.
 *  - direkt aus dem Speicher: eine Weiterleitung auf eine signierte Adresse,
 *    die eine begrenzte Zeit gilt. Kostet nichts, aber wer sie aus dem
 *    Netzwerkprotokoll des Browsers kopiert, kann sie so lange weitergeben.
 *
 * Mit `?pruefe=1` antwortet die Adresse nur, ob der Abruf erlaubt wäre —
 * damit der Abspieler nach einem Fehler sagen kann, woran es lag.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const { id } = await params;
  const abruf = await pruefeVideoabruf({
    userId: user.id,
    verwaltet: user.role === "ADMIN",
    lektionId: id,
    kennung: (await cookies()).get(GERAET_COOKIE)?.value,
  });
  if (abruf.art === "nein") {
    return NextResponse.json({ error: abruf.text, ...(abruf.seit ? { seit: abruf.seit } : {}) }, { status: abruf.status, headers: { "Cache-Control": "no-store" } });
  }
  if (new URL(req.url).searchParams.get("pruefe") === "1") {
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  }

  const userId = user.id;

  if (!abruf.strikt) {
    if (abruf.zaehlen) void zaehleAbruf(userId, id, 0, null);
    const adresse = await getPresignedReadUrl(abruf.r2Key, gueltigkeitSekunden(abruf.minuten));
    // Die Weiterleitung selbst darf nicht gemerkt werden — sonst führte sie
    // später auf eine abgelaufene Adresse, ohne dass hier noch geprüft würde.
    return new NextResponse(null, { status: 302, headers: { Location: adresse, "Cache-Control": "no-store" } });
  }

  const objekt = await getObjectRange(abruf.r2Key, bereich(req.headers.get("range"))).catch((fehler) => {
    console.error("[akademie] Video nicht lesbar:", fehler);
    return null;
  });
  if (!objekt) return NextResponse.json({ error: "Das Video ist gerade nicht erreichbar" }, { status: 502 });
  if (objekt.art === "bereich_ungueltig") return new NextResponse(null, { status: 416 });

  const groesse = groesseAus(objekt.contentRange, objekt.contentLength);
  const kopf = new Headers({
    "Content-Type": objekt.contentType ?? "video/mp4",
    "Accept-Ranges": "bytes",
    "Content-Disposition": "inline",
    // Persönlich: weder Zwischenspeicher noch fremde Seiten sollen es halten oder einbetten.
    "Cache-Control": "private, no-store",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff",
  });
  if (objekt.contentLength !== null) kopf.set("Content-Length", String(objekt.contentLength));
  if (objekt.contentRange) kopf.set("Content-Range", objekt.contentRange);

  // Gezählt wird, was wirklich hinausgeht — auch wenn der Browser mittendrin abbricht.
  const leser = objekt.body.getReader();
  let geliefert = 0;
  let gezaehlt = false;
  const schliesseAb = () => {
    if (gezaehlt) return;
    gezaehlt = true;
    if (abruf.zaehlen) void zaehleAbruf(userId, id, geliefert, groesse);
  };
  const strom = new ReadableStream<Uint8Array>({
    async pull(steuerung) {
      try {
        const { done, value } = await leser.read();
        if (done) {
          steuerung.close();
          schliesseAb();
          return;
        }
        geliefert += value.byteLength;
        steuerung.enqueue(value);
      } catch (fehler) {
        schliesseAb();
        steuerung.error(fehler);
      }
    },
    cancel(grund) {
      schliesseAb();
      return leser.cancel(grund);
    },
  });

  return new NextResponse(strom as unknown as BodyInit, { status: objekt.contentRange ? 206 : 200, headers: kopf });
}
