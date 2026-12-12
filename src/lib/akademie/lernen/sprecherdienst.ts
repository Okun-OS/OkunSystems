import { db } from "@/lib/db";
import { deleteFromR2, uploadToR2 } from "@/lib/storage";

import { dateienImRepository, leseDatei } from "./dienst";
import { leseLektion, type Lektionsinhalt } from "./schema";
import { leseAngaben, sprechzeilen, textstand, vertonung, zeilenbilanz, type Aufnahmeangaben, type Sprechzeile, type Vertonung } from "./sprecher";

/**
 * Eigene Sprecheraufnahmen: speichern, einschalten, ausliefern — und die
 * Liste dessen, was noch vertont werden muss.
 *
 * Eine Aufnahme gehört zur Animation (ihrer Kennung), nicht zu einem Platz im
 * Kurs. Sie ersetzt die Tondatei der Lektionsdatei nur, solange sie
 * eingeschaltet ist und zum Sprechertext passt. In jedem anderen Fall läuft
 * die Datei aus dem Repository — die Lektion wird nie stumm, weil eine
 * Aufnahme fehlt oder veraltet ist.
 */

export type Animation = Extract<Lektionsinhalt, { template: "motion" }>;

export type Aufnahme = {
  id: string;
  kennung: string;
  asset: string;
  dateiversion: number;
  sekunden: number;
  groesse: number;
  hatArbeitskopie: boolean;
  aktiv: boolean;
  /** Passt sie zum Sprechertext, mit dem verglichen wurde? */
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

/** Die Animation mit dieser Kennung, wie sie als Datei im Repository liegt — mit Tonspur, sonst nichts. */
export async function animationAusDatei(kennung: string): Promise<Animation | null> {
  const text = await leseDatei(kennung);
  if (!text) return null;
  let roh: unknown;
  try {
    roh = JSON.parse(text);
  } catch {
    return null;
  }
  const gelesen = leseLektion(roh);
  if (!gelesen.ok || gelesen.lektion.template !== "motion") return null;
  const animation = gelesen.lektion;
  const ton = animation.content.ton;
  return ton && animation.assets.some((a) => a.id === ton) ? animation : null;
}

/** Alle Aufnahmen einer Animation, die jüngste zuerst; `passt` bezieht sich auf den genannten Sprechertext. */
export async function aufnahmenVon(kennung: string, stand: string): Promise<Aufnahme[]> {
  const zeilen = await db.akademieSprecheraufnahme.findMany({ where: { kennung }, orderBy: { createdAt: "desc" } });
  return zeilen.map((z) => ({
    id: z.id,
    kennung: z.kennung,
    asset: z.asset,
    dateiversion: z.dateiversion,
    sekunden: z.sekunden,
    groesse: z.groesse,
    hatArbeitskopie: Boolean(z.rohKey),
    aktiv: z.aktiv,
    passt: z.textstand === stand,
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
export async function eingeschalteteAufnahme(lektion: Lektionsinhalt, asset: string): Promise<Tonquelle | null> {
  const stand = textstandVon(lektion);
  if (!stand || lektion.template !== "motion" || lektion.content.ton !== asset) return null;
  const z = await db.akademieSprecheraufnahme.findFirst({ where: { kennung: lektion.id, asset, aktiv: true, textstand: stand }, orderBy: { aktiviertAm: "desc" }, select: { id: true, r2Key: true } });
  return z ? { id: z.id, schluessel: z.r2Key, typ: "audio/mpeg" } : null;
}

/** Eine bestimmte Aufnahme — für die Verwaltung, auch wenn sie nicht eingeschaltet ist. */
export async function aufnahmeMitId(id: string, art: "ton" | "arbeitskopie"): Promise<Tonquelle | null> {
  const z = await db.akademieSprecheraufnahme.findUnique({ where: { id }, select: { id: true, r2Key: true, rohKey: true } });
  if (!z) return null;
  if (art === "arbeitskopie") return z.rohKey ? { id: z.id, schluessel: z.rohKey, typ: "audio/wav" } : null;
  return { id: z.id, schluessel: z.r2Key, typ: "audio/mpeg" };
}

export async function speichereAufnahme(a: {
  kennung: string;
  asset: string;
  dateiversion: number;
  textstand: string;
  sekunden: number;
  angaben: Aufnahmeangaben;
  ton: Buffer;
  arbeitskopie: Buffer | null;
  wer: { id: string; name: string | null };
}): Promise<string> {
  const marke = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const r2Key = `akademie/sprecher/${a.kennung}/${marke}.mp3`;
  const rohKey = a.arbeitskopie ? `akademie/sprecher/${a.kennung}/${marke}.wav` : null;
  await uploadToR2(a.ton, r2Key, "audio/mpeg");
  try {
    if (a.arbeitskopie && rohKey) await uploadToR2(a.arbeitskopie, rohKey, "audio/wav");
    const zeile = await db.akademieSprecheraufnahme.create({
      data: {
        kennung: a.kennung,
        asset: a.asset,
        textstand: a.textstand,
        dateiversion: a.dateiversion,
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
 * Schaltet eine Aufnahme ein oder aus. Eingeschaltet ist je Animation und
 * Asset höchstens eine; die anderen gehen dabei aus.
 */
export async function schalteAufnahme(kennung: string, id: string, an: boolean): Promise<boolean> {
  const z = await db.akademieSprecheraufnahme.findFirst({ where: { id, kennung }, select: { id: true, asset: true } });
  if (!z) return false;
  await db.$transaction([
    db.akademieSprecheraufnahme.updateMany({ where: { kennung, asset: z.asset, aktiv: true, NOT: { id } }, data: { aktiv: false } }),
    db.akademieSprecheraufnahme.update({ where: { id }, data: an ? { aktiv: true, aktiviertAm: new Date() } : { aktiv: false } }),
  ]);
  return true;
}

/** Löscht eine Aufnahme samt ihrer Dateien. Eine eingeschaltete wird nicht gelöscht — erst ausschalten. */
export async function loescheAufnahme(kennung: string, id: string): Promise<"ok" | "aktiv" | "fehlt"> {
  const z = await db.akademieSprecheraufnahme.findFirst({ where: { id, kennung }, select: { id: true, aktiv: true, r2Key: true, rohKey: true } });
  if (!z) return "fehlt";
  if (z.aktiv) return "aktiv";
  await db.akademieSprecheraufnahme.delete({ where: { id } });
  await deleteFromR2(z.r2Key).catch((f) => console.warn(`[akademie] Tonspur ${z.r2Key} ließ sich nicht löschen:`, f));
  if (z.rohKey) await deleteFromR2(z.rohKey).catch((f) => console.warn(`[akademie] Arbeitskopie ${z.rohKey} ließ sich nicht löschen:`, f));
  return "ok";
}

// ——— Offene Aufgaben ———

export type Vertonungsaufgabe = Vertonung & {
  kennung: string;
  titel: string;
  dateiversion: number;
  zeilen: Sprechzeile[];
  sekunden: number;
  woerter: number;
  /** Wie viele Aufnahmen gespeichert sind — auch solche, die nicht mehr passen. */
  aufnahmen: number;
  /** Wann zuletzt gespeichert wurde. */
  zuletzt: Date | null;
};

/**
 * Alles, was vertont werden muss: jede Animation aus dem Repository mit ihrem
 * Sprechertext und dem Stand ihrer Aufnahmen.
 *
 * Gelesen werden die Lektionsdateien, nicht der Kurs — die Liste steht also
 * auch, bevor eine Animation an einer Lektion aufgenommen ist.
 */
export async function vertonungsaufgaben(): Promise<Vertonungsaufgabe[]> {
  const dateien = await dateienImRepository();
  const animationen = (await Promise.all(dateien.map((d) => animationAusDatei(d.kennung)))).filter((a): a is Animation => a !== null);
  const gespeichert = await db.akademieSprecheraufnahme.findMany({ where: { kennung: { in: animationen.map((a) => a.id) } }, select: { kennung: true, textstand: true, aktiv: true, angaben: true, createdAt: true } });
  return animationen
    .map((a) => {
      const { zeilen, gesamt } = sprechzeilen(a.content.szenen);
      const stand = textstand(a.content.szenen);
      const eigene = gespeichert.filter((g) => g.kennung === a.id);
      const v = vertonung(
        zeilen.length,
        eigene.map((g) => {
          const b = zeilenbilanz(leseAngaben(g.angaben), zeilen.length);
          return { aktiv: g.aktiv, passt: g.textstand === stand, gesprochen: b.gesprochen, ueberlauf: b.ueberlauf };
        })
      );
      return {
        ...v,
        kennung: a.id,
        titel: a.title,
        dateiversion: a.version,
        zeilen,
        sekunden: gesamt,
        woerter: zeilen.reduce((n, z) => n + z.woerter, 0),
        aufnahmen: eigene.length,
        zuletzt: eigene.reduce<Date | null>((d, g) => (!d || g.createdAt > d ? g.createdAt : d), null),
      };
    })
    .sort((x, y) => x.kennung.localeCompare(y.kennung));
}

/** Wie viele Vertonungen noch nicht erledigt sind — für die Zahl am Reiter. */
export async function offeneVertonungen(): Promise<number> {
  return (await vertonungsaufgaben()).filter((a) => a.stand !== "erledigt").length;
}

/** Zu welchen Animationen eine eigene Aufnahme eingeschaltet ist — für den Katalog der Verwaltung. */
export async function eingeschalteteKennungen(): Promise<Set<string>> {
  const zeilen = await db.akademieSprecheraufnahme.findMany({ where: { aktiv: true }, select: { kennung: true } });
  return new Set(zeilen.map((z) => z.kennung));
}

/**
 * Wo eine Animation im Kurs hängt — und ob dort der Sprechertext gilt, zu dem
 * gerade aufgenommen wird. Eine Lektion mit älterem Text spielt die Tondatei,
 * bis ihre Fassung neu aufgenommen ist.
 */
export async function kursplaetze(kennung: string, stand: string): Promise<{ lektionId: string; titel: string; fassung: number; passt: boolean }[]> {
  const zeilen = await db.akademieLektionsinhalt.findMany({ where: { kennung, zustand: "veroeffentlicht" }, select: { lektionId: true, fassung: true, daten: true, lektion: { select: { title: true } } }, orderBy: { veroeffentlichtAm: "desc" } });
  return zeilen.map((z) => {
    const gelesen = leseLektion(z.daten);
    return { lektionId: z.lektionId, titel: z.lektion.title, fassung: z.fassung, passt: gelesen.ok && textstandVon(gelesen.lektion) === stand };
  });
}
