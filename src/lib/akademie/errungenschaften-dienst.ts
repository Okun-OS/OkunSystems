import { db } from "@/lib/db";

import { xpAus } from "./aufgaben";
import { anstehend, auszeichnungen, errungenschaften, leseGefeiert, type Auszeichnung, type Errungenschaft, type Lage } from "./errungenschaften";
import { baumstand, leseVoraussetzungen, type Knoten } from "./kompetenzbaum";
import { istSpielart } from "./spiele";
import { istFreigegeben, meineBerechtigungen } from "./zugriff";

/**
 * Die Lage eines Kontos, aus der sich alles Erreichte ergibt.
 *
 * In einem Zug geladen: Diese Rechnung läuft bei jedem Seitenwechsel in der
 * Academy mit, damit eine Würdigung dort aufgeht, wo jemand gerade ist.
 */
export async function lageVon(userId: string): Promise<Lage & { knoten: (Knoten & { beschreibung: string | null; produktId: string })[]; bestandeneIds: Set<string> }> {
  const rechte = await meineBerechtigungen(userId);
  const produktIds = rechte.map((r) => r.produktId);
  const kategorien = rechte.map((r) => r.kategorieId).filter((k): k is string => Boolean(k));

  const [bestandene, aufgaben, kapitel, fortschritt, kompetenzen, zeugnisse, angenommen, mitReview] = await Promise.all([
    db.akademieVersuch.findMany({
      where: { userId, bestanden: true },
      select: { aufgabeId: true, aufgabe: { select: { xp: true, art: true } } },
    }),
    db.akademieAufgabe.findMany({
      where: {
        aktiv: true,
        OR: [{ produktId: { in: produktIds } }, { lektion: { chapter: { categoryId: { in: kategorien } } } }],
      },
      select: { id: true, art: true, kompetenzId: true },
    }),
    db.learningChapter.findMany({
      where: { categoryId: { in: kategorien }, isActive: true, status: "PUBLISHED" },
      select: {
        id: true,
        title: true,
        lessons: { where: { isActive: true, status: "PUBLISHED" }, select: { id: true } },
      },
    }),
    db.lessonProgress.findMany({ where: { userId, status: "completed" }, select: { lessonId: true } }),
    db.akademieKompetenz.findMany({
      where: { produktId: { in: produktIds } },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    }),
    db.akademieZertifikat.findMany({
      where: { userId, widerrufenAm: null },
      select: { nummer: true, produkt: { select: { name: true } } },
    }),
    db.akademieProjekt.count({ where: { userId, status: "angenommen" } }),
    istFreigegeben("projekt_review"),
  ]);

  const bestandeneIds = new Set(bestandene.map((b) => b.aufgabeId));
  const fertig = new Set(fortschritt.map((f) => f.lessonId));
  const aktiv = new Set(aufgaben.map((a) => a.id));

  const knoten = kompetenzen
    .map((k) => ({
      id: k.id,
      titel: k.titel,
      beschreibung: k.beschreibung,
      produktId: k.produktId,
      voraussetzungen: leseVoraussetzungen(k.voraussetzungen),
      aufgaben: aufgaben.filter((a) => a.kompetenzId === k.id).map((a) => a.id),
      position: k.position,
    }))
    // Eine Kompetenz ohne Übung ließe sich nie meistern — sie wird Lernenden nicht gezeigt.
    .filter((k) => k.aufgaben.length > 0);
  const stand = baumstand(knoten, bestandeneIds);

  return {
    xp: xpAus(bestandene.map((b) => ({ aufgabeId: b.aufgabeId, xp: b.aufgabe.xp }))),
    bestanden: bestandeneIds.size,
    gespielteMechaniken: [...new Set(bestandene.filter((b) => istSpielart(b.aufgabe.art) && aktiv.has(b.aufgabeId)).map((b) => b.aufgabe.art))],
    mechaniken: [...new Set(aufgaben.filter((a) => istSpielart(a.art)).map((a) => a.art))],
    module: kapitel.map((k) => ({
      id: k.id,
      titel: k.title,
      lektionen: k.lessons.length,
      abgeschlossen: k.lessons.filter((l) => fertig.has(l.id)).length,
    })),
    kompetenzen: knoten.map((k) => ({ id: k.id, titel: k.titel, gemeistert: stand.get(k.id)?.zustand === "gemeistert" })),
    zeugnisse: zeugnisse.map((z) => ({ nummer: z.nummer, titel: z.produkt.name })),
    // Ein angenommenes Projekt bleibt angenommen, auch wenn die Bewertung später abgeschaltet wird.
    angenommeneProjekte: mitReview || angenommen > 0 ? angenommen : null,
    knoten,
    bestandeneIds,
  };
}

export type Wuerdigungen = {
  zeigen: Errungenschaft[];
  /** Was als gewürdigt zu merken ist — oder null, wenn sich nichts geändert hat. */
  merken: string[] | null;
  xp: number;
};

/** Was jetzt zu würdigen ist. Schreibt nichts — das Merken stößt der Browser an, wenn er es gezeigt hat. */
export async function wuerdigungen(userId: string): Promise<Wuerdigungen> {
  const [lage, einstellung] = await Promise.all([
    lageVon(userId),
    db.akademieEinstellung.findUnique({ where: { userId }, select: { gefeiert: true } }),
  ]);
  const { zeigen, merken } = anstehend(errungenschaften(lage), leseGefeiert(einstellung?.gefeiert));
  return { zeigen, merken, xp: lage.xp };
}

export async function merkeGefeiert(userId: string, schluessel: string[]): Promise<void> {
  const sauber = [...new Set(schluessel.filter((s) => typeof s === "string" && s.length <= 80))].slice(0, 500);
  const vorher = leseGefeiert(
    (await db.akademieEinstellung.findUnique({ where: { userId }, select: { gefeiert: true } }))?.gefeiert
  );
  const gefeiert = JSON.stringify([...new Set([...(vorher ?? []), ...sauber])]);
  await db.akademieEinstellung.upsert({
    where: { userId },
    update: { gefeiert },
    create: { userId, gefeiert },
  });
}

export function auszeichnungenVon(lage: Lage): Auszeichnung[] {
  return auszeichnungen(lage);
}
