"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { db } from "@/lib/db";
import {
  legePromptAn,
  loeschePrompt,
  schalteEintragMerker,
  speicherePrompt,
  stellePromptWiederHer,
} from "@/lib/akademie/bibliothek-dienst";
import { speichereAntworten } from "@/lib/akademie/arbeitsbuch-dienst";
import { mitgliedOderNull } from "@/lib/akademie/mitglied";

/** Einen Eintrag merken oder vergessen. Liefert den neuen Stand. */
export async function eintragMerken(id: string): Promise<boolean | null> {
  const kreis = await mitgliedOderNull();
  if (!kreis || !id) return null;
  const stand = await schalteEintragMerker(kreis, id);
  revalidatePath("/akademie/gemerkt");
  return stand;
}

export async function promptAnlegen(eingabe: {
  titel: string;
  kategorie?: string | null;
  text: string;
  vorlageId?: string | null;
}): Promise<{ id: string } | { fehler: string }> {
  const kreis = await mitgliedOderNull();
  if (!kreis) return { fehler: "Bitte melden Sie sich neu an." };
  const ergebnis = await legePromptAn(kreis.userId, eingabe);
  revalidatePath("/akademie/prompts");
  return ergebnis;
}

export async function promptSpeichern(
  id: string,
  eingabe: { titel: string; kategorie?: string | null; text: string; notiz?: string | null }
): Promise<{ neueVersion: number | null } | { fehler: string }> {
  const kreis = await mitgliedOderNull();
  if (!kreis) return { fehler: "Bitte melden Sie sich neu an." };
  const ergebnis = await speicherePrompt(kreis.userId, id, eingabe);
  revalidatePath(`/akademie/prompts/eigene/${id}`);
  revalidatePath("/akademie/prompts");
  return ergebnis;
}

export async function promptWiederherstellen(formData: FormData) {
  const kreis = await mitgliedOderNull();
  const id = String(formData.get("id") ?? "");
  const nummer = Number(formData.get("nummer"));
  if (!kreis || !id || !Number.isInteger(nummer)) return;
  const ergebnis = await stellePromptWiederHer(kreis.userId, id, nummer);
  revalidatePath(`/akademie/prompts/eigene/${id}`);
  // Mit dem neuen Stand in der Adresse: Die Seite setzt den Editor dann neu
  // auf, statt den alten Wortlaut im Feld stehen zu lassen.
  if ("neueVersion" in ergebnis && ergebnis.neueVersion !== null) {
    redirect(`/akademie/prompts/eigene/${id}?stand=${ergebnis.neueVersion}`);
  }
}

export async function promptLoeschen(formData: FormData) {
  const kreis = await mitgliedOderNull();
  const id = String(formData.get("id") ?? "");
  if (!kreis || !id) return;
  await loeschePrompt(kreis.userId, id);
  revalidatePath("/akademie/prompts");
  redirect("/akademie/prompts?ansicht=eigene");
}

/** Antworten in einem Arbeitsbuch sichern. Läuft beim Tippen mit — darum ohne neu zu zeichnen. */
export async function arbeitsbuchSpeichern(
  eintragId: string,
  antworten: Record<string, string | string[]>,
  fertig?: boolean
): Promise<{ gespeichertAm: string; fertig: boolean } | { fehler: string }> {
  const kreis = await mitgliedOderNull();
  if (!kreis) return { fehler: "Bitte melden Sie sich neu an — Ihre Eingaben stehen noch im Feld." };
  const ergebnis = await speichereAntworten(kreis, eintragId, antworten, fertig);
  if (!ergebnis) return { fehler: "Dieses Arbeitsbuch gibt es nicht mehr." };
  return { gespeichertAm: ergebnis.gespeichertAm.toISOString(), fertig: ergebnis.fertig };
}

/** Die Neuigkeiten gelten als gelesen — „neu" zählt ab jetzt. */
export async function neuigkeitenGesehen(): Promise<void> {
  const kreis = await mitgliedOderNull();
  if (!kreis) return;
  const jetzt = new Date();
  await db.akademieEinstellung.upsert({
    where: { userId: kreis.userId },
    update: { neuigkeitenGesehenAm: jetzt },
    create: { userId: kreis.userId, neuigkeitenGesehenAm: jetzt },
  });
}
