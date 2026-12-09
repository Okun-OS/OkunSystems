import { NextRequest, NextResponse } from "next/server";

import { renderHtmlToPdf } from "@/lib/blueprint/pdf-generator";
import { schlageZeugnisNach } from "@/lib/akademie/pruefung";
import { zeugnisHtml } from "@/lib/akademie/zeugnis-html";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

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

  const origin = process.env.NEXTAUTH_URL ?? new URL(req.url).origin;
  const pdf = await renderHtmlToPdf(
    zeugnisHtml(zeugnis, `${origin}/zertifikat/${zeugnis.nummer}`),
    { quer: true }
  );

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="OKUN-Academy-${zeugnis.nummer}.pdf"`,
      "Cache-Control": "private, max-age=300",
    },
  });
}
