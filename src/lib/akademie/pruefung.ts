import { randomInt } from "node:crypto";

import { db } from "@/lib/db";

import { PUNKTE_MAX } from "./aufgaben";
import { istFreigegeben, meineBerechtigungen } from "./zugriff";

/**
 * Die Abschlussprüfung.
 *
 * Der Unterschied zum Üben ist nicht die Schwierigkeit, sondern die zweite
 * Runde: Hier gibt es keine. Wer eine Aufgabe eingereicht hat, bekommt seine
 * Punkte und geht weiter.
 */

/** Nach einem misslungenen Anlauf muss ein Tag vergehen. */
export const SPERRE_STUNDEN = 24;

// ——— Rechnen ———

/** Die Note: der Schnitt über alle Aufgaben der Prüfung. */
export function note(punkte: readonly number[], aufgaben: number): number {
  if (aufgaben <= 0) return 0;
  // Nicht bearbeitete Aufgaben zählen als null — sonst würde, wer zwei von
  // zehn Aufgaben gut löst und abbricht, mit Bestnote dastehen.
  const summe = punkte.reduce((s, p) => s + Math.max(0, Math.min(PUNKTE_MAX, p)), 0);
  return Math.round(summe / aufgaben);
}

export function bestanden(ergebnis: number, bestehenAb: number): boolean {
  return ergebnis >= bestehenAb;
}

export type Antritt =
  | { art: "ok" }
  | { art: "gesperrt"; frei_ab: Date }
  | { art: "schon_bestanden" };

/**
 * Darf jemand antreten?
 *
 * Wer bestanden hat, braucht es nicht noch einmal; wer durchgefallen ist,
 * wartet einen Tag. Das ist keine Strafe: Eine Prüfung, die man im Minutentakt
 * wiederholen kann, misst Ausdauer statt Können.
 */
export function darfAntreten(
  laeufe: readonly { bestanden: boolean; beendetAm: Date | null; begonnenAm: Date }[],
  jetzt: Date = new Date()
): Antritt {
  if (laeufe.some((l) => l.bestanden)) return { art: "schon_bestanden" };
  const letzter = laeufe
    .filter((l) => l.beendetAm)
    .sort((a, b) => (b.beendetAm as Date).getTime() - (a.beendetAm as Date).getTime())[0];
  if (!letzter?.beendetAm) return { art: "ok" };
  const frei = new Date(letzter.beendetAm.getTime() + SPERRE_STUNDEN * 3_600_000);
  return frei > jetzt ? { art: "gesperrt", frei_ab: frei } : { art: "ok" };
}

/**
 * Eine Nummer, die man vorlesen kann.
 *
 * Ohne I, O, 0 und 1 und in Blöcken: Wer sie am Telefon durchgibt oder
 * abtippt, soll sich nicht vertun.
 */
const ZEICHEN = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function zertifikatsnummer(jahr = new Date().getFullYear()): string {
  const block = () =>
    Array.from({ length: 4 }, () => ZEICHEN[randomInt(0, ZEICHEN.length)]).join("");
  return `OKUN-${jahr}-${block()}-${block()}`;
}

// ——— Mit der Datenbank ———

export type Pruefungsstand = {
  pruefungId: string;
  titel: string;
  beschreibung: string | null;
  bestehenAb: number;
  aufgaben: { id: string; titel: string; art: string }[];
  antritt: Antritt;
  laufendeId: string | null;
  /** Welche Aufgaben im laufenden Anlauf schon erledigt sind. */
  erledigt: string[];
  bestandenAm: Date | null;
  zertifikatNummer: string | null;
};

function leseIds(roh: string): string[] {
  try {
    const gelesen: unknown = JSON.parse(roh);
    return Array.isArray(gelesen) ? gelesen.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Was es für dieses Konto an Prüfungen gibt und wie es darum steht. */
export async function pruefungsstand(userId: string): Promise<Pruefungsstand[]> {
  if (!(await istFreigegeben("abschlusspruefung"))) return [];
  const rechte = await meineBerechtigungen(userId);
  if (rechte.length === 0) return [];

  const pruefungen = await db.akademiePruefung.findMany({
    where: { aktiv: true, produktId: { in: rechte.map((r) => r.produktId) } },
    include: {
      laeufe: {
        where: { userId },
        orderBy: { begonnenAm: "desc" },
        include: {
          versuche: { select: { aufgabeId: true } },
          zertifikat: { select: { nummer: true, widerrufenAm: true } },
        },
      },
    },
  });

  const alleIds = [...new Set(pruefungen.flatMap((p) => leseIds(p.aufgabeIds)))];
  const aufgaben = await db.akademieAufgabe.findMany({
    where: { id: { in: alleIds } },
    select: { id: true, titel: true, art: true },
  });
  const jeId = new Map(aufgaben.map((a) => [a.id, a]));

  return pruefungen.map((p) => {
    const ids = leseIds(p.aufgabeIds);
    const laufend = p.laeufe.find((l) => !l.beendetAm) ?? null;
    const gewonnen = p.laeufe.find((l) => l.bestanden) ?? null;
    return {
      pruefungId: p.id,
      titel: p.titel,
      beschreibung: p.beschreibung,
      bestehenAb: p.bestehenAb,
      aufgaben: ids
        .map((id) => jeId.get(id))
        .filter((a): a is { id: string; titel: string; art: string } => Boolean(a)),
      antritt: darfAntreten(p.laeufe),
      laufendeId: laufend?.id ?? null,
      erledigt: laufend ? [...new Set(laufend.versuche.map((v) => v.aufgabeId))] : [],
      bestandenAm: gewonnen?.beendetAm ?? null,
      zertifikatNummer:
        gewonnen?.zertifikat && !gewonnen.zertifikat.widerrufenAm
          ? gewonnen.zertifikat.nummer
          : null,
    };
  });
}

export type Start =
  | { art: "ok"; laufId: string }
  | { art: "gesperrt"; frei_ab: Date }
  | { art: "schon_bestanden" }
  | { art: "aus" }
  | { art: "kein_zugang" }
  | { art: "leer" };

export async function starteLauf(userId: string, pruefungId: string): Promise<Start> {
  if (!(await istFreigegeben("abschlusspruefung"))) return { art: "aus" };

  const pruefung = await db.akademiePruefung.findUnique({
    where: { id: pruefungId },
    include: { laeufe: { where: { userId } } },
  });
  if (!pruefung || !pruefung.aktiv) return { art: "kein_zugang" };

  const rechte = await meineBerechtigungen(userId);
  if (!rechte.some((r) => r.produktId === pruefung.produktId)) return { art: "kein_zugang" };
  if (leseIds(pruefung.aufgabeIds).length === 0) return { art: "leer" };

  // Ein noch offener Anlauf wird fortgesetzt, nicht verdoppelt.
  const offen = pruefung.laeufe.find((l) => !l.beendetAm);
  if (offen) return { art: "ok", laufId: offen.id };

  const antritt = darfAntreten(pruefung.laeufe);
  if (antritt.art === "gesperrt") return { art: "gesperrt", frei_ab: antritt.frei_ab };
  if (antritt.art === "schon_bestanden") return { art: "schon_bestanden" };

  const lauf = await db.akademiePruefungslauf.create({ data: { pruefungId, userId } });
  return { art: "ok", laufId: lauf.id };
}

export type Abschluss = {
  punkte: number;
  bestanden: boolean;
  zertifikatNummer: string | null;
  offen: number;
};

/**
 * Den Lauf abschließen und — wenn er trägt — das Zeugnis ausstellen.
 *
 * Die Nummer entsteht genau einmal: Ein zweiter Aufruf findet das vorhandene
 * Zertifikat und stellt kein weiteres aus.
 */
export async function beendeLauf(userId: string, laufId: string): Promise<Abschluss | null> {
  const lauf = await db.akademiePruefungslauf.findFirst({
    where: { id: laufId, userId },
    include: {
      pruefung: true,
      versuche: { select: { aufgabeId: true, punkte: true } },
      zertifikat: { select: { nummer: true, widerrufenAm: true } },
    },
  });
  if (!lauf) return null;

  const ids = leseIds(lauf.pruefung.aufgabeIds);
  // Je Aufgabe zählt der erste Versuch — in der Prüfung gibt es keine zweite
  // Runde, und ein zweiter Eintrag wäre ein Fehler, kein Ergebnis.
  const jeAufgabe = new Map<string, number>();
  for (const v of lauf.versuche) {
    if (!jeAufgabe.has(v.aufgabeId)) jeAufgabe.set(v.aufgabeId, v.punkte ?? 0);
  }
  const punkte = note([...jeAufgabe.values()], ids.length);
  const geschafft = bestanden(punkte, lauf.pruefung.bestehenAb);
  const offen = ids.filter((id) => !jeAufgabe.has(id)).length;

  if (lauf.beendetAm) {
    return {
      punkte: lauf.punkte ?? punkte,
      bestanden: lauf.bestanden,
      zertifikatNummer: lauf.zertifikat?.widerrufenAm ? null : (lauf.zertifikat?.nummer ?? null),
      offen,
    };
  }

  await db.akademiePruefungslauf.update({
    where: { id: laufId },
    data: { beendetAm: new Date(), punkte, bestanden: geschafft },
  });

  let nummer: string | null = lauf.zertifikat?.nummer ?? null;
  if (geschafft && !nummer && (await istFreigegeben("zertifikat"))) {
    for (let versuch = 0; versuch < 5 && !nummer; versuch++) {
      const kandidat = zertifikatsnummer();
      try {
        const z = await db.akademieZertifikat.create({
          data: {
            nummer: kandidat,
            userId,
            produktId: lauf.pruefung.produktId,
            laufId,
            punkte,
          },
        });
        nummer = z.nummer;
      } catch (fehler) {
        // Zwei gleiche Nummern sind unwahrscheinlich, aber nicht unmöglich.
        // Dann wird gewürfelt, nicht aufgegeben.
        if ((fehler as { code?: string }).code !== "P2002") throw fehler;
      }
    }
  }

  return { punkte, bestanden: geschafft, zertifikatNummer: nummer, offen };
}

export type Zeugnis = {
  nummer: string;
  name: string | null;
  produkt: string;
  punkte: number;
  ausgestelltAm: Date;
  gueltig: boolean;
  widerrufenGrund: string | null;
};

/**
 * Ein Zeugnis nachschlagen — öffentlich.
 *
 * Zeigt nur, was auf dem Blatt steht: Name, Kurs, Datum, Gültigkeit. Keine
 * E-Mail, keine Firma, keine Punkteverläufe. Wer die Nummer hat, soll prüfen
 * können, ob sie echt ist, und sonst nichts erfahren.
 */
export async function schlageZeugnisNach(nummer: string): Promise<Zeugnis | null> {
  if (!(await istFreigegeben("zertifikat_verifikation"))) return null;
  const z = await db.akademieZertifikat.findUnique({
    where: { nummer: nummer.trim().toUpperCase() },
    include: { user: { select: { name: true } }, produkt: { select: { name: true } } },
  });
  if (!z) return null;
  return {
    nummer: z.nummer,
    name: z.user.name,
    produkt: z.produkt.name,
    punkte: z.punkte,
    ausgestelltAm: z.ausgestelltAm,
    gueltig: !z.widerrufenAm,
    widerrufenGrund: z.widerrufenGrund,
  };
}
