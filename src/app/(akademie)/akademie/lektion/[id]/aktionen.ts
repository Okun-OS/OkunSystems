"use server";

import { auth } from "@/auth";
import {
  loescheMerker,
  loescheNotiz,
  schalteMerker,
  speichereNotiz,
  type NotizKarte,
} from "@/lib/akademie/lektionsdaten";
import { darfLektion } from "@/lib/akademie/zugriff";

async function werBinIch(): Promise<string | null> {
  const session = await auth();
  return (session?.user as { id?: string } | undefined)?.id ?? null;
}

/**
 * Notizen und Merker einer Lektion.
 *
 * Jede Aktion prüft die Berechtigung neu: Eine Notiz zu einer Lektion
 * anzulegen, die man nicht sehen darf, wäre harmlos — aber es ist dieselbe
 * Tür, durch die sich prüfen ließe, welche Lektionen es gibt.
 */
export async function notizSpeichern(eingabe: {
  lektionId: string;
  notizId?: string | null;
  text: string;
  sekunde?: number | null;
}): Promise<NotizKarte | null> {
  const userId = await werBinIch();
  if (!userId || !(await darfLektion(userId, eingabe.lektionId))) return null;
  return speichereNotiz({ userId, ...eingabe });
}

export async function notizLoeschen(notizId: string): Promise<boolean> {
  const userId = await werBinIch();
  if (!userId) return false;
  return loescheNotiz(userId, notizId);
}

export async function lektionMerken(eingabe: {
  lektionId: string;
  titel: string;
  sekunde?: number | null;
}): Promise<{ gemerkt: boolean; id: string | null } | null> {
  const userId = await werBinIch();
  if (!userId || !(await darfLektion(userId, eingabe.lektionId))) return null;
  return schalteMerker({
    userId,
    art: typeof eingabe.sekunde === "number" ? "stelle" : "lektion",
    zielId: eingabe.lektionId,
    sekunde: eingabe.sekunde ?? null,
    titel: eingabe.titel,
  });
}

export async function merkerLoeschen(merkerId: string): Promise<boolean> {
  const userId = await werBinIch();
  if (!userId) return false;
  return loescheMerker(userId, merkerId);
}
