import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { sichtkreis } from "@/lib/akademie/bibliothek-dienst";
import { ANFRAGE_MAX } from "@/lib/akademie/suche";
import { suche } from "@/lib/akademie/suche-dienst";

export const dynamic = "force-dynamic";

/** Die Suche der Academy — nur für Mitglieder, und nur über das, was ihnen zusteht. */
export async function GET(req: NextRequest) {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const kreis = await sichtkreis(userId);
  if (!kreis) return NextResponse.json({ error: "Kein Zugang" }, { status: 403 });

  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, ANFRAGE_MAX);
  const ergebnis = await suche(kreis, q);
  return NextResponse.json(ergebnis, { headers: { "Cache-Control": "private, no-store" } });
}
