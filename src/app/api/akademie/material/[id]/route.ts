import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { liefereAus } from "@/lib/akademie/auslieferung";
import { darfLektion } from "@/lib/akademie/zugriff";

export const dynamic = "force-dynamic";

/**
 * Ein Material einer Lektion: Folien, Arbeitsblatt, Download.
 *
 * Bei jedem Abruf wird die Berechtigung geprüft. Verwaltende sehen alles —
 * sie müssen prüfen können, was sie hochgeladen haben.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const { id } = await params;
  const material = await db.akademieMaterial.findUnique({ where: { id } });
  if (!material?.r2Key) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });

  const verwaltet = user.role === "ADMIN";
  if (!verwaltet) {
    if (!material.sichtbar || !(await darfLektion(user.id, material.lektionId))) {
      return NextResponse.json({ error: "Kein Zugang" }, { status: 403 });
    }
  }

  const laden = new URL(req.url).searchParams.get("laden") === "1";
  if (laden && !material.herunterladbar && !verwaltet) {
    return NextResponse.json({ error: "Dieses Material ist nur zum Ansehen" }, { status: 403 });
  }

  return liefereAus({
    r2Key: material.r2Key,
    dateiname: material.dateiname,
    mimeTyp: material.mimeTyp,
    alsDownload: laden,
  });
}
