"use server";

import { auth } from "@/auth";
import { legePromptAn } from "@/lib/akademie/bibliothek-dienst";
import { loescheLektionsstand, speichereLektionsstand } from "@/lib/akademie/lernen/dienst";
import { VORLAGEN } from "@/lib/akademie/lernen/schema";
import { darfLektion, istFreigegeben } from "@/lib/akademie/zugriff";

async function wer(lektionId: string): Promise<string | null> {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId || typeof lektionId !== "string") return null;
  if (!(await istFreigegeben("interaktive_lektionen"))) return null;
  return (await darfLektion(userId, lektionId)) ? userId : null;
}

/** Was jemand in einer Lektion gebaut hat, im eigenen Konto ablegen. */
export async function lektionsstandSpeichern(lektionId: string, vorlage: string, inhaltFassung: number, engineVersion: number, daten: unknown): Promise<boolean> {
  const userId = await wer(lektionId);
  if (!userId || !(VORLAGEN as readonly string[]).includes(vorlage)) return false;
  if (!Number.isInteger(inhaltFassung) || !Number.isInteger(engineVersion)) return false;
  return speichereLektionsstand({ userId, lektionId, vorlage, engineVersion, inhaltFassung, daten });
}

/** Den eigenen Stand einer Lektion löschen — die Lektion beginnt wieder im Ausgangszustand. */
export async function lektionsstandLoeschen(lektionId: string): Promise<boolean> {
  const userId = await wer(lektionId);
  if (!userId) return false;
  await loescheLektionsstand(userId, lektionId);
  return true;
}

/** Einen im Studio gebauten Prompt in die eigene Prompt Library übernehmen. */
export async function promptUebernehmen(lektionId: string, titel: string, text: string): Promise<{ ok: boolean; hinweis: string }> {
  const userId = await wer(lektionId);
  if (!userId) return { ok: false, hinweis: "Das ist gerade nicht möglich." };
  if (typeof titel !== "string" || typeof text !== "string") return { ok: false, hinweis: "Der Prompt ist leer." };
  const ergebnis = await legePromptAn(userId, { titel, kategorie: "Aus dem Prompt Studio", text });
  return "id" in ergebnis
    ? { ok: true, hinweis: "Liegt jetzt in deiner Prompt Library unter „Meine Prompts“." }
    : { ok: false, hinweis: "Der Prompt ließ sich nicht ablegen — vermutlich ist die Library voll oder der Text leer." };
}
