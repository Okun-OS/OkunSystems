import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { liefereAus, liefereExemplar } from "@/lib/akademie/auslieferung";
import { nochFrei } from "@/lib/akademie/drossel";
import { darfLektion, istFreigegeben } from "@/lib/akademie/zugriff";

export const dynamic = "force-dynamic";

/** Mehr braucht niemand, der lernt — wer mehr lädt, sammelt. */
const DOWNLOADS_JE_ZEHN_MINUTEN = 30;
const DOWNLOADS_JE_TAG = 150;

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

  if (laden && !verwaltet) {
    // Zwei Grenzen: eine gegen das Abgrasen in einem Zug, eine für den Tag.
    const heute = new Date(Date.now() - 24 * 60 * 60 * 1000);
    if (
      !nochFrei(`material:${user.id}`, DOWNLOADS_JE_ZEHN_MINUTEN, 10 * 60 * 1000) ||
      (await db.akademieDownload.count({ where: { userId: user.id, createdAt: { gt: heute } } })) >= DOWNLOADS_JE_TAG
    ) {
      return NextResponse.json(
        { error: "Sie haben in kurzer Zeit sehr viele Unterlagen geladen. Bitte versuchen Sie es später noch einmal." },
        { status: 429 }
      );
    }

    const istPdf = (material.mimeTyp ?? "").includes("pdf") || /\.pdf$/i.test(material.dateiname ?? "");
    if (istPdf && (await istFreigegeben("personalisierte_downloads"))) {
      const konto = await db.user.findUnique({ where: { id: user.id }, select: { name: true, email: true } });
      if (konto) {
        const { antwort, personalisiert } = await liefereExemplar({
          r2Key: material.r2Key,
          dateiname: material.dateiname,
          groesse: material.groesse,
          konto,
        });
        if (antwort.ok) await db.akademieDownload.create({ data: { userId: user.id, materialId: material.id, personalisiert } });
        return antwort;
      }
    }
    await db.akademieDownload.create({ data: { userId: user.id, materialId: material.id } });
  }

  return liefereAus({
    r2Key: material.r2Key,
    dateiname: material.dateiname,
    mimeTyp: material.mimeTyp,
    alsDownload: laden,
  });
}
