import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { liefereAus } from "@/lib/akademie/auslieferung";
import { darfLektion } from "@/lib/akademie/zugriff";

export const dynamic = "force-dynamic";

/**
 * Die Datei einer PDF-Lektion — zum Ansehen im Portal, nicht als Download.
 *
 * Videos laufen nicht hier durch; nur Dokumente, die der Betrachter im
 * Browser zeichnet und die deshalb von derselben Herkunft kommen müssen.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const { id } = await params;
  const lektion = await db.learningLesson.findUnique({
    where: { id },
    select: { r2Key: true, contentType: true, title: true },
  });
  if (!lektion?.r2Key || lektion.contentType !== "pdf") {
    return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
  }
  if (user.role !== "ADMIN" && !(await darfLektion(user.id, id))) {
    return NextResponse.json({ error: "Kein Zugang" }, { status: 403 });
  }

  return liefereAus({
    r2Key: lektion.r2Key,
    dateiname: `${lektion.title}.pdf`,
    mimeTyp: "application/pdf",
    alsDownload: false,
  });
}
