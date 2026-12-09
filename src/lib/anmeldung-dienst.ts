import { db } from "@/lib/db";

import { AUFBEWAHRUNG_MS, FENSTER_MS, gesperrtBis } from "./anmeldung";

/** Ist dieses Konto aus diesem Netz gerade gesperrt — und bis wann? */
export async function anmeldesperre(kontoHash: string, netzHash: string, jetzt: Date = new Date()): Promise<Date | null> {
  const versuche = await db.anmeldeversuch.findMany({
    where: { kontoHash, netzHash, createdAt: { gt: new Date(jetzt.getTime() - FENSTER_MS) } },
    select: { createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return gesperrtBis(versuche.map((v) => v.createdAt), jetzt);
}

/** Einen Fehlversuch vermerken. Räumt bei der Gelegenheit auf, was älter als ein Tag ist. */
export async function vermerkeFehlversuch(kontoHash: string, netzHash: string): Promise<void> {
  await db.anmeldeversuch.create({ data: { kontoHash, netzHash } });
  await db.anmeldeversuch
    .deleteMany({ where: { createdAt: { lt: new Date(Date.now() - AUFBEWAHRUNG_MS) } } })
    .catch(() => {});
}

/** Nach einer gelungenen Anmeldung zählt nichts mehr gegen dieses Paar. */
export async function vergissFehlversuche(kontoHash: string, netzHash: string): Promise<void> {
  await db.anmeldeversuch.deleteMany({ where: { kontoHash, netzHash } }).catch(() => {});
}

/**
 * Das Konto zu einer Adresse.
 *
 * Groß- und Kleinschreibung darf über die Anmeldung nicht entscheiden:
 * Konten entstehen auch von selbst nach einem Kauf, und niemand tippt seine
 * Adresse zweimal gleich. Die genaue Schreibweise geht vor, damit zwei
 * Konten, die sich nur darin unterscheiden, nicht verwechselt werden.
 */
export async function findeKonto(email: string) {
  const eingabe = email.trim();
  return (
    (await db.user.findUnique({ where: { email: eingabe } })) ??
    (await db.user.findFirst({ where: { email: { equals: eingabe, mode: "insensitive" } } }))
  );
}
