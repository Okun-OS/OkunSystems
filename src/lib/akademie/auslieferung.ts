import { NextResponse } from "next/server";

import { getObjectStream } from "@/lib/storage";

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
