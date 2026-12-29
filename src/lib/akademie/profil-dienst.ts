import { db } from "@/lib/db";

import { lageVon } from "./errungenschaften-dienst";
import { baumstand } from "./kompetenzbaum";
import {
  STANDARD_ZEIT,
  bereinigeEinstufung,
  inWochen,
  leseEinstufung,
  lernpfad,
  profil,
  type Einstufung,
  type Profilzeile,
  type Schritt,
} from "./profil";
import { istSpielart } from "./spiele";
import { pruefungsaufgaben } from "./uebung";
import { meineBerechtigungen } from "./zugriff";

export type Kursprofil = {
  produktId: string;
  produktName: string;
  /** Die Kompetenzen dieses Kurses — leer, wenn er keinen Baum hat. */
  kompetenzen: { id: string; titel: string }[];
  zeilen: Profilzeile[];
  erste: (Einstufung & { am: Date }) | null;
  neueste: (Einstufung & { am: Date }) | null;
  einstufungen: number;
  schritte: Schritt[];
  wochen: Schritt[][];
  minutenJeWoche: number;
};

/**
 * Profil und Lernpfad eines Kontos, je Kurs.
 *
 * Ein Kurs ohne Kompetenzbaum hat kein Profil, wohl aber einen Pfad: Dann
 * ist es die Reihenfolge der Lektionen mit ihren Übungen.
 */
export async function kursprofile(userId: string): Promise<Kursprofil[]> {
  const rechte = await meineBerechtigungen(userId);
  if (rechte.length === 0) return [];
  const kategorien = rechte.map((r) => r.kategorieId).filter((k): k is string => Boolean(k));
  const produktIds = rechte.map((r) => r.produktId);

  const [lage, kapitel, fortschritt, aufgaben, versuche, einstufungen, reserviert] = await Promise.all([
    lageVon(userId),
    db.learningChapter.findMany({
      where: { categoryId: { in: kategorien }, isActive: true, status: "PUBLISHED" },
      orderBy: { order: "asc" },
      select: {
        categoryId: true,
        lessons: {
          where: { isActive: true, status: "PUBLISHED" },
          orderBy: { order: "asc" },
          select: { id: true, title: true, estimatedMinutes: true },
        },
      },
    }),
    db.lessonProgress.findMany({ where: { userId, status: "completed" }, select: { lessonId: true } }),
    db.akademieAufgabe.findMany({
      where: {
        aktiv: true,
        OR: [{ produktId: { in: produktIds } }, { lektion: { chapter: { categoryId: { in: kategorien } } } }],
      },
      orderBy: [{ position: "asc" }, { titel: "asc" }],
      select: {
        id: true,
        titel: true,
        art: true,
        lektionId: true,
        produktId: true,
        kompetenzId: true,
        lektion: { select: { chapter: { select: { categoryId: true } } } },
      },
    }),
    db.akademieVersuch.findMany({ where: { userId }, distinct: ["aufgabeId"], select: { aufgabeId: true } }),
    db.akademieEinstufung.findMany({ where: { userId, produktId: { in: produktIds } }, orderBy: { createdAt: "asc" } }),
    pruefungsaufgaben(),
  ]);

  const fertig = new Set(fortschritt.map((f) => f.lessonId));
  const versucht = new Set(versuche.map((v) => v.aufgabeId));

  return rechte.map((r) => {
    const knoten = lage.knoten.filter((k) => k.produktId === r.produktId);
    const ids = knoten.map((k) => k.id);
    const stand = baumstand(knoten, lage.bestandeneIds);
    const eigene = einstufungen.filter((e) => e.produktId === r.produktId);
    const alsEinstufung = (e: (typeof eigene)[number]) => ({ ...leseEinstufung(e.antworten, ids), am: e.createdAt });
    const erste = eigene.length > 0 ? alsEinstufung(eigene[0]) : null;
    const neueste = eigene.length > 1 ? alsEinstufung(eigene[eigene.length - 1]) : erste;

    const lektionen = kapitel
      .filter((k) => k.categoryId === r.kategorieId)
      .flatMap((k) => k.lessons)
      .map((l) => ({ id: l.id, titel: l.title, minuten: l.estimatedMinutes, abgeschlossen: fertig.has(l.id) }));
    const kursaufgaben = aufgaben
      .filter((a) => a.produktId === r.produktId || (r.kategorieId !== null && a.lektion?.chapter.categoryId === r.kategorieId))
      .map((a) => ({
        id: a.id,
        titel: a.titel,
        lektionId: a.lektionId,
        kompetenzId: a.kompetenzId,
        bestanden: lage.bestandeneIds.has(a.id),
        // Was zu einer Prüfung gehört und außerhalb nicht zu haben ist, steht nicht im Pfad.
        erreichbar: !(reserviert.has(a.id) && (istSpielart(a.art) || !a.lektionId)),
      }));

    const minutenJeWoche = neueste?.zeit ?? STANDARD_ZEIT;
    const schritte = lernpfad({
      knoten,
      stand,
      einschaetzung: neueste?.kompetenzen ?? {},
      lektionen,
      aufgaben: kursaufgaben,
    });

    return {
      produktId: r.produktId,
      produktName: r.produktName,
      kompetenzen: knoten.map((k) => ({ id: k.id, titel: k.titel })),
      zeilen: profil(knoten, stand, erste, neueste, versucht),
      erste,
      neueste,
      einstufungen: eigene.length,
      schritte,
      wochen: inWochen(schritte, minutenJeWoche),
      minutenJeWoche,
    };
  });
}

/** So viele Einstufungen bleiben je Kurs erhalten. */
const EINSTUFUNGEN_MAX = 24;

/**
 * Eine Einstufung ablegen.
 *
 * Nur für einen Kurs, den dieses Konto hat, und nur zu Kompetenzen, die er
 * kennt. Die erste Einstufung bleibt immer stehen — sie ist das „vorher".
 */
export async function speichereEinstufung(userId: string, produktId: string, roh: unknown): Promise<boolean> {
  const rechte = await meineBerechtigungen(userId);
  if (!rechte.some((r) => r.produktId === produktId)) return false;
  const kompetenzen = await db.akademieKompetenz.findMany({ where: { produktId }, select: { id: true } });
  const sauber = bereinigeEinstufung(roh, kompetenzen.map((k) => k.id));
  await db.akademieEinstufung.create({ data: { userId, produktId, antworten: JSON.stringify(sauber) } });

  const alle = await db.akademieEinstufung.findMany({
    where: { userId, produktId },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (alle.length > EINSTUFUNGEN_MAX) {
    // Die erste bleibt; von den mittleren fallen die ältesten weg.
    const weg = alle.slice(1, alle.length - EINSTUFUNGEN_MAX + 1).map((e) => e.id);
    await db.akademieEinstufung.deleteMany({ where: { id: { in: weg } } });
  }
  return true;
}
