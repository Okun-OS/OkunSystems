import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { renderHtmlToPdf } from "@/lib/blueprint/pdf-generator";
import { vergleiche } from "@/lib/radar/selbst";
import { renderSelbstberichtHtml } from "@/lib/radar/selbst-html";
import { analyseFuerVerwaltung, ladeAnalyse, vorherigerBericht } from "@/lib/radar/selbst-dienst";

export const dynamic = "force-dynamic";

/**
 * Der Bericht der Selbstanalyse als PDF.
 *
 * Für das Konto, dem die Analyse gehört — und für die Verwaltung, die ihn
 * zur Unterstützung öffnen kann. Für alle anderen gibt es diese Analyse
 * nicht: Die Antwort verrät nicht, ob die Kennung existiert.
 *
 * Gerendert wird aus dem eingefrorenen Bericht, mit derselben Strecke wie
 * alle Druckbögen im Haus. Kein Netz, keine KI.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  let bericht = null;
  let vergleich = null;
  let erledigt: string[] = [];

  const eigene = await ladeAnalyse(user.id, id);
  if (eigene?.bericht) {
    bericht = eigene.bericht;
    erledigt = eigene.erledigt;
    const vorher = await vorherigerBericht(user.id, eigene);
    vergleich = vorher ? vergleiche(vorher, eigene.bericht) : null;
  } else if (!eigene && user.role === "ADMIN") {
    bericht = (await analyseFuerVerwaltung(id))?.bericht ?? null;
  }
  if (!bericht) return NextResponse.json({ error: "Kein Bericht gefunden" }, { status: 404 });

  const pdf = await renderHtmlToPdf(renderSelbstberichtHtml({ bericht, vergleich, erledigt }), {
    fuss: { links: "OKUN Radar · Selbstanalyse", rechts: bericht.firma },
  });
  const name = `OKUN-Radar_${bericht.firma.replace(/[^\w\-]+/g, "-").replace(/^-+|-+$/g, "") || "Bericht"}.pdf`;

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
