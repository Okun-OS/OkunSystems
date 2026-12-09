import { NextResponse } from "next/server";

import { getObjectStream } from "@/lib/storage";

import { STEMPEL_MAX_BYTES, personalisiere, stempeltext } from "./exemplar";

/**
 * Eine Datei aus dem Speicher ausliefern — über die eigene Adresse.
 *
 * Der Speicherschlüssel verlässt den Server nie, und es gibt keine signierte
 * Adresse, die sich weiterreichen ließe: Wer die Datei will, braucht bei
 * jedem Abruf eine Anmeldung und die Berechtigung. Das prüft der Aufrufer;
 * hier wird nur gestreamt.
 */
export async function liefereAus({
  r2Key,
  dateiname,
  mimeTyp,
  alsDownload,
}: {
  r2Key: string;
  dateiname: string | null;
  mimeTyp: string | null;
  alsDownload: boolean;
}): Promise<NextResponse> {
  const objekt = await getObjectStream(r2Key).catch(() => null);
  if (!objekt) return NextResponse.json({ error: "Datei nicht gefunden" }, { status: 404 });

  const name = (dateiname ?? "datei").replace(/[^\w.\- äöüÄÖÜß]/g, "_");
  const kopf = new Headers({
    "Content-Type": mimeTyp ?? objekt.contentType ?? "application/octet-stream",
    "Content-Disposition": `${alsDownload ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(name)}`,
    // Persönlich und nicht für Zwischenspeicher, die mehrere Menschen teilen.
    "Cache-Control": "private, max-age=300",
    "X-Content-Type-Options": "nosniff",
  });
  if (objekt.contentLength !== null) kopf.set("Content-Length", String(objekt.contentLength));

  return new NextResponse(objekt.body as unknown as BodyInit, { headers: kopf });
}

function kopfFuer(dateiname: string | null, mimeTyp: string, alsDownload: boolean): Headers {
  const name = (dateiname ?? "datei").replace(/[^\w.\- äöüÄÖÜß]/g, "_");
  return new Headers({
    "Content-Type": mimeTyp,
    "Content-Disposition": `${alsDownload ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(name)}`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
}

/**
 * Eine PDF als persönliches Exemplar ausliefern.
 *
 * Die Datei wird dafür ganz geladen und umgeschrieben. Ist sie zu groß oder
 * lässt sie sich nicht bearbeiten, geht das Original hinaus — der Download
 * soll nicht an der Fußzeile scheitern.
 */
export async function liefereExemplar({
  r2Key,
  dateiname,
  groesse,
  konto,
}: {
  r2Key: string;
  dateiname: string | null;
  groesse: number | null;
  konto: { name: string | null; email: string };
}): Promise<{ antwort: NextResponse; personalisiert: boolean }> {
  if (typeof groesse === "number" && groesse > STEMPEL_MAX_BYTES) {
    return { antwort: await liefereAus({ r2Key, dateiname, mimeTyp: "application/pdf", alsDownload: true }), personalisiert: false };
  }
  const objekt = await getObjectStream(r2Key).catch(() => null);
  if (!objekt) return { antwort: NextResponse.json({ error: "Datei nicht gefunden" }, { status: 404 }), personalisiert: false };

  const original = new Uint8Array(await new Response(objekt.body).arrayBuffer());
  const exemplar = await personalisiere(original, stempeltext({ name: konto.name, email: konto.email, datum: new Date() }));
  const bytes = exemplar ?? original;
  const kopf = kopfFuer(dateiname, "application/pdf", true);
  kopf.set("Content-Length", String(bytes.byteLength));
  return { antwort: new NextResponse(bytes as unknown as BodyInit, { headers: kopf }), personalisiert: exemplar !== null };
}
