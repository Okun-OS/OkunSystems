import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { uploadToR2 } from "@/lib/storage";
import { istMaterialart, sichereAdresse } from "@/lib/akademie/lektion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Größer soll ein Arbeitsblatt nicht sein; Videos gehören nicht hierher. */
const MAX_BYTES = 40 * 1024 * 1024;

/**
 * Ein Material anlegen — mit oder ohne Datei.
 *
 * Als eigene Schnittstelle und nicht als Server-Aktion: Aktionen haben eine
 * knappe Obergrenze für den Körper, an der schon ein Foliensatz scheitert.
 */
export async function POST(req: NextRequest) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Kein Zugriff" }, { status: 401 });
  }

  let formular: FormData;
  try {
    formular = await req.formData();
  } catch {
    return NextResponse.json({ error: "Ungültige Anfrage" }, { status: 400 });
  }

  const lektionId = String(formular.get("lektionId") ?? "");
  const art = String(formular.get("art") ?? "");
  const titel = String(formular.get("titel") ?? "").trim();
  if (!lektionId || !titel || !istMaterialart(art)) {
    return NextResponse.json({ error: "Lektion, Art und Titel werden gebraucht" }, { status: 400 });
  }
  const lektion = await db.learningLesson.findUnique({ where: { id: lektionId }, select: { id: true } });
  if (!lektion) return NextResponse.json({ error: "Lektion nicht gefunden" }, { status: 404 });

  const datei = formular.get("datei");
  const url = sichereAdresse(String(formular.get("url") ?? ""));
  const inhalt = String(formular.get("inhalt") ?? "").trim() || null;

  let r2Key: string | null = null;
  let dateiname: string | null = null;
  let mimeTyp: string | null = null;
  let groesse: number | null = null;

  if (datei instanceof File && datei.size > 0) {
    if (datei.size > MAX_BYTES) {
      return NextResponse.json({ error: "Die Datei ist größer als 40 MB" }, { status: 413 });
    }
    const sicher = datei.name.replace(/[^\w.\-]/g, "_").slice(-120);
    r2Key = `akademie/material/${lektionId}/${Date.now()}-${sicher}`;
    dateiname = datei.name.slice(-160);
    mimeTyp = datei.type || "application/octet-stream";
    groesse = datei.size;
    await uploadToR2(Buffer.from(await datei.arrayBuffer()), r2Key, mimeTyp);
  }

  // Jede Art braucht ihren Inhalt: eine Datei, eine Adresse oder einen Text.
  // Ein Material ohne das wäre eine Zeile, hinter der nichts ist.
  if (art === "prompt" && !inhalt) {
    return NextResponse.json({ error: "Ein Prompt braucht seinen Text" }, { status: 400 });
  }
  if ((art === "link" || art === "werkzeug") && !url) {
    return NextResponse.json({ error: "Bitte eine gültige Adresse (https://…) angeben" }, { status: 400 });
  }
  if (!["prompt", "link", "werkzeug"].includes(art) && !r2Key && !url) {
    return NextResponse.json({ error: "Bitte eine Datei wählen" }, { status: 400 });
  }

  const material = await db.akademieMaterial.create({
    data: {
      lektionId,
      art,
      titel,
      beschreibung: String(formular.get("beschreibung") ?? "").trim() || null,
      r2Key,
      dateiname,
      mimeTyp,
      groesse,
      url,
      inhalt,
      herunterladbar: formular.get("herunterladbar") !== "nein",
      position: await db.akademieMaterial.count({ where: { lektionId } }),
    },
  });

  return NextResponse.json({ id: material.id });
}
