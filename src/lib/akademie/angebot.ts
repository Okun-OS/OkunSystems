import { db } from "@/lib/db";

import { istFreigegeben } from "./zugriff";

/**
 * Das Angebot der Academy, wie es die Website zeigt.
 *
 * Maßgeblich ist die Verwaltung: Ein Produkt steht auf der Website, sobald
 * es dort „sichtbar“ ist, und lässt sich kaufen, wenn es zusätzlich „kaufbar“
 * ist und der Verkauf offen steht. Testprodukte gehören nicht auf die Website.
 */
export type Angebot = {
  schluessel: string;
  name: string;
  untertitel: string | null;
  beschreibung: string | null;
  preisCents: number;
  waehrung: string;
  kaufbar: boolean;
  updatesMonate: number | null;
  kapitel: number;
  lektionen: number;
};

export async function sichtbareProdukte(): Promise<Angebot[]> {
  const [produkte, verkaufOffen] = await Promise.all([
    db.akademieProdukt.findMany({
      // Nur Kurse. Das Radar wird über dieselbe Kasse verkauft, hat aber seine
      // eigene Seite auf der Website.
      where: { sichtbar: true, istTest: false, art: "kurs" },
      orderBy: { createdAt: "asc" },
      include: { kategorie: { select: { chapters: { where: { isActive: true }, select: { _count: { select: { lessons: true } } } } } } },
    }),
    istFreigegeben("oeffentlicher_verkauf"),
  ]);
  return produkte.map((p) => ({
    schluessel: p.schluessel,
    name: p.name,
    untertitel: p.untertitel,
    beschreibung: p.beschreibung,
    preisCents: p.preisCents,
    waehrung: p.waehrung,
    kaufbar: p.kaufbar && verkaufOffen,
    updatesMonate: p.updatesMonate,
    kapitel: p.kategorie?.chapters.length ?? 0,
    lektionen: p.kategorie?.chapters.reduce((n, k) => n + k._count.lessons, 0) ?? 0,
  }));
}
