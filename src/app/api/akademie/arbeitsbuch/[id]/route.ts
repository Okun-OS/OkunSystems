import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { renderHtmlToPdf } from "@/lib/blueprint/pdf-generator";
import { abschnitteAus, arbeitsbuchHtml } from "@/lib/akademie/arbeitsbuch";
import { meinStand } from "@/lib/akademie/arbeitsbuch-dienst";
import { leseDaten } from "@/lib/akademie/bibliothek";
import { alsPdf } from "@/lib/akademie/pdf-platz";
import { sichtkreis, woSichtbar } from "@/lib/akademie/bibliothek-dienst";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Das ausgefüllte Arbeitsbuch als PDF.
 *
 * Für genau das Konto, das fragt: Es bekommt seine eigenen Antworten, mit
 * seinem Namen in der Fußzeile.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const kreis = await sichtkreis(userId);
  if (!kreis) return NextResponse.json({ error: "Kein Zugang" }, { status: 403 });

  const { id } = await params;
  const [eintrag, konto, stand] = await Promise.all([
    db.akademieEintrag.findFirst({ where: { id, art: "arbeitsbuch", ...woSichtbar(kreis) } }),
    db.user.findUnique({ where: { id: userId }, select: { name: true, email: true } }),
    meinStand(userId, id),
  ]);
  if (!eintrag || !konto) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });

  const name = konto.name?.trim() || konto.email;
  const pdf = await alsPdf(userId, () =>
    renderHtmlToPdf(
      arbeitsbuchHtml({
        titel: eintrag.titel,
        kurz: eintrag.kurz,
        abschnitte: abschnitteAus(leseDaten("arbeitsbuch", eintrag.daten)),
        antworten: stand.antworten,
        name,
        datum: new Date(),
        istTest: eintrag.istTest,
      }),
      { fuss: { links: `Ausgefüllt von ${name}`, rechts: "OKUN Academy · persönliches Arbeitsergebnis" } }
    )
  );
  if (pdf instanceof NextResponse) return pdf;
  const dateiname = eintrag.titel.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "Arbeitsbuch";
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      // Der Name mit Umlauten nach RFC 5987; davor eine Fassung für Programme, die das nicht lesen.
      "Content-Disposition": `inline; filename="Arbeitsbuch.pdf"; filename*=UTF-8''${encodeURIComponent(dateiname)}.pdf`,
      "Cache-Control": "private, no-store",
    },
  });
}
