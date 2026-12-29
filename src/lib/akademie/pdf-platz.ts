import { NextResponse } from "next/server";

import { Ueberlastet, mitPdfPlatz, nochFrei } from "./drossel";

/** So viele PDFs darf ein Konto in einer Minute und an einem Tag erstellen lassen. */
const JE_MINUTE = 6;
const JE_TAG = 80;

/**
 * Ein PDF erstellen — mit Maß.
 *
 * Jedes PDF entsteht in einem Browser auf dem Server. Ohne Grenze könnte ein
 * einziges Konto ihn mit einer Schleife beschäftigen, bis für niemanden mehr
 * etwas geht. `wer` ist das Konto oder, wo es keines gibt, das Netz.
 *
 * Gibt das PDF zurück — oder die Antwort, die stattdessen hinausgeht.
 */
export async function alsPdf(wer: string, erstelle: () => Promise<Uint8Array | Buffer>): Promise<Uint8Array | Buffer | NextResponse> {
  if (!nochFrei(`pdf-minute:${wer}`, JE_MINUTE, 60 * 1000) || !nochFrei(`pdf-tag:${wer}`, JE_TAG, 24 * 60 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Sie haben gerade sehr viele PDFs erstellt. Bitte versuchen Sie es in einer Minute noch einmal." },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }
  try {
    return await mitPdfPlatz(erstelle);
  } catch (fehler) {
    if (fehler instanceof Ueberlastet) {
      return NextResponse.json({ error: `${fehler.message} Bitte versuchen Sie es gleich noch einmal.` }, { status: 503, headers: { "Retry-After": "15" } });
    }
    throw fehler;
  }
}
