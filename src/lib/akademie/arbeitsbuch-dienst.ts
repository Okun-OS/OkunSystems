import { db } from "@/lib/db";

import { abschnitteAus, bereinigeAntworten, leseAntworten, type Antworten } from "./arbeitsbuch";
import { leseDaten } from "./bibliothek";
import { woSichtbar, type Sichtkreis } from "./bibliothek-dienst";

/** Die eigenen Antworten zu einem Arbeitsbuch. */
export async function meinStand(
  userId: string,
  eintragId: string
): Promise<{ antworten: Antworten; fertigAm: Date | null; geaendert: Date | null }> {
  const zeile = await db.akademieArbeitsbuchStand.findUnique({
    where: { userId_eintragId: { userId, eintragId } },
  });
  return {
    antworten: leseAntworten(zeile?.antworten),
    fertigAm: zeile?.fertigAm ?? null,
    geaendert: zeile?.updatedAt ?? null,
  };
}

/**
 * Antworten speichern.
 *
 * Gegen die Fragen des Arbeitsbuchs geprüft, wie es jetzt ist — und nur,
 * wenn dieses Konto es sehen darf. Was zu keiner Frage gehört, wird nicht
 * abgelegt.
 */
export async function speichereAntworten(
  kreis: Sichtkreis,
  eintragId: string,
  eingabe: unknown,
  fertig: boolean | undefined
): Promise<{ gespeichertAm: Date; fertig: boolean } | null> {
  const eintrag = await db.akademieEintrag.findFirst({
    where: { id: eintragId, art: "arbeitsbuch", ...woSichtbar(kreis) },
    select: { daten: true },
  });
  if (!eintrag) return null;
  const antworten = bereinigeAntworten(abschnitteAus(leseDaten("arbeitsbuch", eintrag.daten)), eingabe);
  const fertigAm = fertig === undefined ? undefined : fertig ? new Date() : null;
  const zeile = await db.akademieArbeitsbuchStand.upsert({
    where: { userId_eintragId: { userId: kreis.userId, eintragId } },
    update: { antworten: JSON.stringify(antworten), ...(fertigAm === undefined ? {} : { fertigAm }) },
    create: { userId: kreis.userId, eintragId, antworten: JSON.stringify(antworten), fertigAm: fertigAm ?? null },
  });
  return { gespeichertAm: zeile.updatedAt, fertig: zeile.fertigAm !== null };
}

/** Wie weit die eigenen Arbeitsbücher sind — für die Übersicht. */
export async function meineStaende(userId: string): Promise<Map<string, { fertig: boolean; angefangen: boolean }>> {
  const zeilen = await db.akademieArbeitsbuchStand.findMany({
    where: { userId },
    select: { eintragId: true, fertigAm: true, antworten: true },
  });
  return new Map(
    zeilen.map((z) => [z.eintragId, { fertig: z.fertigAm !== null, angefangen: Object.keys(leseAntworten(z.antworten)).length > 0 }])
  );
}
