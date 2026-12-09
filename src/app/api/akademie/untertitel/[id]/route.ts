import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { alsVtt, leseUntertitel } from "@/lib/akademie/lektion";
import { darfLektion } from "@/lib/akademie/zugriff";

export const dynamic = "force-dynamic";

/**
 * Die Untertitel einer Lektion als WebVTT.
 *
 * Von derselben Herkunft wie die Seite ausgeliefert: Ein Untertitel-Track
 * von fremder Herkunft wird vom Browser nur mit passender Freigabe geladen,
 * und eine eingebettete Daten-Adresse versteht nicht jeder Browser.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id) return new NextResponse("Nicht angemeldet", { status: 401 });

  const { id } = await params;
  if (user.role !== "ADMIN" && !(await darfLektion(user.id, id))) {
    return new NextResponse("Kein Zugang", { status: 403 });
  }

  const zusatz = await db.akademieLektionZusatz.findUnique({
    where: { lektionId: id },
    select: { untertitel: true },
  });
  const cues = zusatz?.untertitel ? leseUntertitel(zusatz.untertitel) : [];
  if (cues.length === 0) return new NextResponse("Keine Untertitel", { status: 404 });

  return new NextResponse(alsVtt(cues), {
    headers: {
      "Content-Type": "text/vtt; charset=utf-8",
      "Cache-Control": "private, max-age=300",
    },
  });
}
