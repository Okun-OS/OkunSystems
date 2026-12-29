import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { renderHtmlToPdf } from "@/lib/blueprint/pdf-generator";
import { portfolioHtml } from "@/lib/akademie/projekte";
import { meineProjekte } from "@/lib/akademie/projekte-dienst";
import { hatAkademie, istFreigegeben } from "@/lib/akademie/zugriff";
import { alsPdf } from "@/lib/akademie/pdf-platz";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Das eigene Portfolio als PDF — alle Projekte oder, mit `id`, eines. */
export async function GET(req: NextRequest) {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  if (!(await hatAkademie(userId)) || !(await istFreigegeben("projekte_privat"))) {
    return NextResponse.json({ error: "Kein Zugang" }, { status: 403 });
  }

  const nur = new URL(req.url).searchParams.get("id");
  const [alle, konto] = await Promise.all([
    meineProjekte(userId),
    db.user.findUnique({ where: { id: userId }, select: { name: true, email: true } }),
  ]);
  // Die ältesten zuerst: Ein Portfolio liest sich als Weg.
  const projekte = (nur ? alle.filter((p) => p.id === nur) : alle).reverse();
  if (projekte.length === 0 || !konto) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });

  const name = konto.name?.trim() || konto.email;
  const pdf = await alsPdf(userId, () =>
    renderHtmlToPdf(portfolioHtml({ projekte, name, datum: new Date() }), {
      fuss: { links: name, rechts: "OKUN Academy · Portfolio" },
    })
  );
  if (pdf instanceof NextResponse) return pdf;
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="KI-Portfolio.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
