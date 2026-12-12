import { db } from "@/lib/db";
import { deleteFromR2, uploadToR2 } from "@/lib/storage";

import type { Lektionsinhalt } from "./schema";
import { leseAngaben, textstand, type Aufnahmeangaben } from "./sprecher";

/**
 * Eigene Sprecheraufnahmen: speichern, einschalten, ausliefern.
 *
 * Eine Aufnahme ersetzt die Tondatei der Lektionsdatei nur, solange sie
 * eingeschaltet ist und zum Sprechertext passt. In jedem anderen Fall läuft
 * die Datei aus dem Repository — die Lektion wird nie stumm, weil eine
 * Aufnahme fehlt oder veraltet ist.
 */

export type Aufnahme = {
  id: string;
  kennung: string;
  asset: string;
  fassung: number;
  sekunden: number;
  groesse: number;
  hatArbeitskopie: boolean;
  aktiv: boolean;
  /** Passt sie zum Sprechertext der Fassung, mit der verglichen wurde? */
  passt: boolean;
  angaben: Aufnahmeangaben | null;
  von: string | null;
  createdAt: Date;
  aktiviertAm: Date | null;
};

/** Der Sprechertext einer Animation als Kennung — nichts für andere Vorlagen. */
export function textstandVon(lektion: Lektionsinhalt): string | null {
  return lektion.template === "motion" ? textstand(lektion.content.szenen) : null;
}

/** Alle Aufnahmen einer Lektion, die jüngste zuerst; `passt` bezieht sich auf die genannte Fassung. */
export async function aufnahmenVon(lektionId: string, lektion: Lektionsinhalt): Promise<Aufnahme[]> {
  const stand = textstandVon(lektion);
  const zeilen = await db.akademieSprecheraufnahme.findMany({ where: { lektionId }, orderBy: { createdAt: "desc" } });
  return zeilen.map((z) => ({
    id: z.id,
    kennung: z.kennung,
    asset: z.asset,
    fassung: z.fassung,
    sekunden: z.sekunden,
    groesse: z.groesse,
    hatArbeitskopie: Boolean(z.rohKey),
    aktiv: z.aktiv,
    passt: stand !== null && z.textstand === stand,
    angaben: leseAngaben(z.angaben),
    von: z.erstelltVon,
    createdAt: z.createdAt,
    aktiviertAm: z.aktiviertAm,
  }));
}

export type Tonquelle = { id: string; schluessel: string; typ: string };

/**
 * Die eingeschaltete Aufnahme zu einem Asset — nur, wenn sie zum Sprechertext
 * dieser Fassung passt.
 */
export async function eingeschalteteAufnahme(lektionId: string, lektion: Lektionsinhalt, asset: string): Promise<Tonquelle | null> {
  const stand = textstandVon(lektion);
  if (!stand || lektion.template !== "motion" || lektion.content.ton !== asset) return null;
  const z = await db.akademieSprecheraufnahme.findFirst({ where: { lektionId, asset, aktiv: true, textstand: stand }, orderBy: { aktiviertAm: "desc" }, select: { id: true, r2Key: true } });
  return z ? { id: z.id, schluessel: z.r2Key, typ: "audio/mpeg" } : null;
}

/** Eine bestimmte Aufnahme der Lektion — für die Verwaltung, auch wenn sie nicht eingeschaltet ist. */
export async function aufnahmeDerLektion(lektionId: string, id: string, art: "ton" | "arbeitskopie"): Promise<Tonquelle | null> {
  const z = await db.akademieSprecheraufnahme.findFirst({ where: { id, lektionId }, select: { id: true, r2Key: true, rohKey: true } });
  if (!z) return null;
  if (art === "arbeitskopie") return z.rohKey ? { id: z.id, schluessel: z.rohKey, typ: "audio/wav" } : null;
  return { id: z.id, schluessel: z.r2Key, typ: "audio/mpeg" };
}

export async function speichereAufnahme(a: {
  lektionId: string;
  kennung: string;
  asset: string;
  fassung: number;
  textstand: string;
  sekunden: number;
  angaben: Aufnahmeangaben;
  ton: Buffer;
  arbeitskopie: Buffer | null;
  wer: { id: string; name: string | null };
}): Promise<string> {
  const marke = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const r2Key = `akademie/sprecher/${a.lektionId}/${marke}.mp3`;
  const rohKey = a.arbeitskopie ? `akademie/sprecher/${a.lektionId}/${marke}.wav` : null;
  await uploadToR2(a.ton, r2Key, "audio/mpeg");
  try {
    if (a.arbeitskopie && rohKey) await uploadToR2(a.arbeitskopie, rohKey, "audio/wav");
    const zeile = await db.akademieSprecheraufnahme.create({
      data: {
        lektionId: a.lektionId,
        kennung: a.kennung,
        asset: a.asset,
        textstand: a.textstand,
        fassung: a.fassung,
        r2Key,
        groesse: a.ton.length,
        sekunden: a.sekunden,
        rohKey,
        rohGroesse: a.arbeitskopie?.length ?? null,
        angaben: a.angaben,
        erstelltVonId: a.wer.id,
        erstelltVon: a.wer.name,
      },
      select: { id: true },
    });
    return zeile.id;
  } catch (fehler) {
    // Nichts Halbes im Speicher zurücklassen.
    await deleteFromR2(r2Key).catch(() => undefined);
    if (rohKey) await deleteFromR2(rohKey).catch(() => undefined);
    throw fehler;
  }
}

/**
 * Schaltet eine Aufnahme ein oder aus. Eingeschaltet ist je Lektion und Asset
 * höchstens eine; die anderen gehen dabei aus.
 */
export async function schalteAufnahme(lektionId: string, id: string, an: boolean): Promise<boolean> {
  const z = await db.akademieSprecheraufnahme.findFirst({ where: { id, lektionId }, select: { id: true, asset: true } });
  if (!z) return false;
  await db.$transaction([
    db.akademieSprecheraufnahme.updateMany({ where: { lektionId, asset: z.asset, aktiv: true, NOT: { id } }, data: { aktiv: false } }),
    db.akademieSprecheraufnahme.update({ where: { id }, data: an ? { aktiv: true, aktiviertAm: new Date() } : { aktiv: false } }),
  ]);
  return true;
}

/** Löscht eine Aufnahme samt ihrer Dateien. Eine eingeschaltete wird nicht gelöscht — erst ausschalten. */
export async function loescheAufnahme(lektionId: string, id: string): Promise<"ok" | "aktiv" | "fehlt"> {
  const z = await db.akademieSprecheraufnahme.findFirst({ where: { id, lektionId }, select: { id: true, aktiv: true, r2Key: true, rohKey: true } });
  if (!z) return "fehlt";
  if (z.aktiv) return "aktiv";
  await db.akademieSprecheraufnahme.delete({ where: { id } });
  await deleteFromR2(z.r2Key).catch((f) => console.warn(`[akademie] Tonspur ${z.r2Key} ließ sich nicht löschen:`, f));
  if (z.rohKey) await deleteFromR2(z.rohKey).catch((f) => console.warn(`[akademie] Arbeitskopie ${z.rohKey} ließ sich nicht löschen:`, f));
  return "ok";
}

/** Je Lektion: Gibt es eine eingeschaltete Aufnahme? Für die Übersicht der Verwaltung. */
export async function eingeschalteteJeLektion(lektionIds: string[]): Promise<Map<string, { id: string; textstand: string }>> {
  if (lektionIds.length === 0) return new Map();
  const zeilen = await db.akademieSprecheraufnahme.findMany({ where: { lektionId: { in: lektionIds }, aktiv: true }, select: { id: true, lektionId: true, textstand: true } });
  return new Map(zeilen.map((z) => [z.lektionId, { id: z.id, textstand: z.textstand }]));
}
