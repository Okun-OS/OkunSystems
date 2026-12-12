"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import {
  PRUEFUNGEN,
  haltNotizFest,
  haltePruefungFest,
  importiere,
  leseDatei,
  nimmZurueck,
  veroeffentliche,
  type Pruefungsart,
} from "@/lib/akademie/lernen/dienst";
import type { Schemafehler } from "@/lib/akademie/lernen/schema";

async function nurAdmin(): Promise<string> {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") throw new Error("Kein Zugriff");
  return user.id;
}

function pfad(lektionId: string) {
  return `/admin/akademie/lektion/${lektionId}/programm`;
}

function frisch(lektionId: string) {
  revalidatePath(pfad(lektionId));
  revalidatePath(`/akademie/lektion/${lektionId}`);
  revalidatePath("/admin/akademie/lektionsinhalte");
}

export type Importstand =
  | { art: "leer" }
  | { art: "fehler"; fehler: Schemafehler[] }
  | { art: "ok"; fassung: number; hinweise: string[] };

/** Größer ist keine Lektionsdatei; was darüber liegt, ist ein Versehen. */
const DATEI_MAX_ZEICHEN = 600_000;

/**
 * Eine Lektionsdatei als neuen Entwurf aufnehmen — aus dem Repository oder
 * aus dem Textfeld. Veröffentlicht wird hier nichts.
 */
export async function importiereFassung(_vorher: Importstand, formData: FormData): Promise<Importstand> {
  const userId = await nurAdmin();
  const lektionId = String(formData.get("lektionId") ?? "");
  const kennung = String(formData.get("datei") ?? "").trim();
  const eingefuegt = String(formData.get("json") ?? "").trim();
  if (!lektionId || !(await db.learningLesson.findUnique({ where: { id: lektionId }, select: { id: true } }))) {
    return { art: "fehler", fehler: [{ pfad: "(Lektion)", text: "Diese Lektion gibt es nicht." }] };
  }

  let text = eingefuegt;
  if (!text) {
    if (!kennung) return { art: "fehler", fehler: [{ pfad: "(Datei)", text: "Wähle eine Datei oder füge den Inhalt ein." }] };
    const gelesen = await leseDatei(kennung);
    if (gelesen === null) return { art: "fehler", fehler: [{ pfad: "(Datei)", text: `Die Datei ${kennung}.json gibt es im Repository nicht.` }] };
    text = gelesen;
  }
  if (text.length > DATEI_MAX_ZEICHEN) return { art: "fehler", fehler: [{ pfad: "(Datei)", text: "Die Datei ist zu groß." }] };

  const ergebnis = await importiere({ lektionId, text, userId });
  if (!ergebnis.ok) return { art: "fehler", fehler: ergebnis.fehler.slice(0, 40) };
  frisch(lektionId);
  return { art: "ok", fassung: ergebnis.fassung, hinweise: ergebnis.hinweise };
}

/** Ein Prüfhäkchen setzen oder zurücknehmen. Festgehalten wird, wer es war und wann. */
export async function setzePruefung(formData: FormData) {
  const userId = await nurAdmin();
  const id = String(formData.get("id") ?? "");
  const art = String(formData.get("art") ?? "") as Pruefungsart;
  const an = String(formData.get("an") ?? "") === "1";
  if (!PRUEFUNGEN.includes(art)) return;
  const [zeile, wer] = await Promise.all([
    db.akademieLektionsinhalt.findUnique({ where: { id }, select: { lektionId: true } }),
    db.user.findUnique({ where: { id: userId }, select: { name: true, email: true } }),
  ]);
  if (!zeile || !wer) return;
  await haltePruefungFest(id, art, an, wer);
  frisch(zeile.lektionId);
}

export async function speichereNotiz(formData: FormData) {
  await nurAdmin();
  const id = String(formData.get("id") ?? "");
  const zeile = await db.akademieLektionsinhalt.findUnique({ where: { id }, select: { lektionId: true } });
  if (!zeile) return;
  await haltNotizFest(id, String(formData.get("notiz") ?? ""));
  frisch(zeile.lektionId);
}

/** Veröffentlichen — auch der Rückweg: eine ältere Fassung wieder veröffentlichen. */
export async function veroeffentlicheFassung(formData: FormData) {
  await nurAdmin();
  const id = String(formData.get("id") ?? "");
  const zeile = await db.akademieLektionsinhalt.findUnique({ where: { id }, select: { lektionId: true, fassung: true } });
  if (!zeile) return;
  const ergebnis = await veroeffentliche(id);
  frisch(zeile.lektionId);
  const meldung = ergebnis.ok ? `Fassung ${zeile.fassung} ist veröffentlicht.` : ergebnis.grund;
  redirect(`${pfad(zeile.lektionId)}?${ergebnis.ok ? "ok" : "fehler"}=${encodeURIComponent(meldung)}`);
}

export async function nimmVeroeffentlichungZurueck(formData: FormData) {
  await nurAdmin();
  const lektionId = String(formData.get("lektionId") ?? "");
  if (!lektionId) return;
  await nimmZurueck(lektionId);
  frisch(lektionId);
  redirect(`${pfad(lektionId)}?ok=${encodeURIComponent("Die Veröffentlichung ist zurückgenommen. Die Lektion zeigt wieder ihre bisherige Fassung.")}`);
}
