import { createHash } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { renderHtmlToPdf } from "@/lib/blueprint/pdf-generator";
import { schlageZeugnisNach } from "@/lib/akademie/pruefung";
import { alsPdf } from "@/lib/akademie/pdf-platz";
import { zeugnisHtml } from "@/lib/akademie/zeugnis-html";
import { netzSchluessel } from "@/lib/anmeldung";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Fertige Zeugnisse, eine Viertelstunde lang. Je Serverprozess. */
const MERKEN_MS = 15 * 60 * 1000;
const MERKEN_HOECHSTENS = 40;
const fertige = new Map<string, { schluessel: string; pdf: Uint8Array | Buffer; bis: number }>();

/** Das Zeugnis als PDF — dieselbe Nummer, dieselbe Prüfbarkeit. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ nummer: string }> }
) {
  const { nummer } = await params;
  const zeugnis = await schlageZeugnisNach(nummer);
  if (!zeugnis || !zeugnis.gueltig) {
    return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
  }

  // Ein Zeugnis ändert sich nicht. Einmal gerendert, kommt es eine Weile
  // aus dem Speicher — sonst ließe jeder Aufruf dieser öffentlichen Adresse
  // den Server einen Browser anwerfen. Der Schlüssel enthält, was auf dem
  // Blatt steht: Wird etwas berichtigt, entsteht ein neues.
  const schluessel = createHash("sha256").update(JSON.stringify(zeugnis)).digest("hex");
  const jetzt = Date.now();
  const gemerkt = fertige.get(zeugnis.nummer);
  let pdf: Uint8Array | Buffer;
  if (gemerkt && gemerkt.schluessel === schluessel && gemerkt.bis > jetzt) {
    pdf = gemerkt.pdf;
  } else {
    const origin = process.env.NEXTAUTH_URL ?? new URL(req.url).origin;
    const neu = await alsPdf(`netz:${netzSchluessel(req.headers)}`, () =>
      renderHtmlToPdf(zeugnisHtml(zeugnis, `${origin}/zertifikat/${zeugnis.nummer}`), { quer: true })
    );
    if (neu instanceof NextResponse) return neu;
    pdf = neu;
    if (fertige.size >= MERKEN_HOECHSTENS) {
      const aeltester = fertige.keys().next().value;
      if (aeltester !== undefined) fertige.delete(aeltester);
    }
    fertige.set(zeugnis.nummer, { schluessel, pdf, bis: jetzt + MERKEN_MS });
  }

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="OKUN-Academy-${zeugnis.nummer}.pdf"`,
      "Cache-Control": "private, max-age=300",
    },
  });
}
