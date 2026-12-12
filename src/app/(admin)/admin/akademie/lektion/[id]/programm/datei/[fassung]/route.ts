import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { inhaltDerFassung } from "@/lib/akademie/lernen/dienst";
import { alsTranskripttext, alsVtt, untertitel } from "@/lib/akademie/lernen/motion";

/**
 * Was die Redaktion aus einer Fassung herausziehen will: die Lektionsdatei
 * selbst, die Untertitel und den Sprechertext. Alles aus der gespeicherten
 * Fassung errechnet — es gibt keine zweite Quelle, die abweichen könnte.
 */
export async function GET(anfrage: Request, { params }: { params: Promise<{ id: string; fassung: string }> }) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") return NextResponse.json({ error: "Kein Zugriff" }, { status: 401 });

  const { id, fassung } = await params;
  const nummer = Number(fassung);
  const inhalt = Number.isInteger(nummer) && nummer > 0 ? await inhaltDerFassung(id, nummer) : null;
  if (!inhalt) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });

  const art = new URL(anfrage.url).searchParams.get("art");
  const l = inhalt.lektion;
  const name = `okun-${l.id}-f${inhalt.fassung}`;
  const kopf = (typ: string, datei: string) => ({
    "Content-Type": typ,
    "Content-Disposition": `attachment; filename="${datei}"`,
    "Cache-Control": "private, no-store",
  });

  if (art === "json") return new NextResponse(JSON.stringify(l, null, 2), { headers: kopf("application/json; charset=utf-8", `${name}.json`) });
  if (l.template !== "motion") return NextResponse.json({ error: "Nur für Animationen" }, { status: 400 });
  if (art === "vtt") return new NextResponse(alsVtt(untertitel(l.content.szenen)), { headers: kopf("text/vtt; charset=utf-8", `${name}.vtt`) });
  if (art === "transkript") {
    return new NextResponse(`${l.id} — ${l.title}\n\n${alsTranskripttext(l.content.szenen)}\n`, { headers: kopf("text/plain; charset=utf-8", `${name}-sprechertext.txt`) });
  }
  return NextResponse.json({ error: "Unbekannte Art" }, { status: 400 });
}
