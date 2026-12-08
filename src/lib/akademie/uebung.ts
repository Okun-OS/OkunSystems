import { db } from "@/lib/db";

import {
  darfVersuchen,
  istBestanden,
  rundenFuer,
  xpAus,
  type Rueckmeldung,
} from "./aufgaben";
import { bewerte, fuehreAus } from "./pruefer";
import { darfLektion, istFreigegeben, meineBerechtigungen } from "./zugriff";

/**
 * Eine Übung durchführen.
 *
 * Hier trifft die Regel auf die Welt: Berechtigung, Grenze, Modell,
 * Speicherung. Gerechnet wird nichts — das steht in `aufgaben.ts` und ist
 * dort geprüft.
 */

export type Aufgabenkarte = {
  id: string;
  art: string;
  titel: string;
  auftrag: string;
  xp: number;
  schwelle: number;
  runden: number;
  /** Der eigene Stand: die Versuche, neueste zuerst. */
  versuche: {
    id: string;
    runde: number;
    eingabe: string;
    ergebnis: string | null;
    punkte: number | null;
    bestanden: boolean;
    rueckmeldung: Rueckmeldung | null;
    createdAt: Date;
  }[];
  bestanden: boolean;
};

function leseRueckmeldungFeld(roh: string | null): Rueckmeldung | null {
  if (!roh) return null;
  try {
    return JSON.parse(roh) as Rueckmeldung;
  } catch {
    return null;
  }
}

/** Die Übungen einer Lektion samt eigenem Stand. */
export async function aufgabenZurLektion(
  userId: string,
  lektionId: string
): Promise<Aufgabenkarte[]> {
  if (!(await istFreigegeben("uebungen"))) return [];
  const aufgaben = await db.akademieAufgabe.findMany({
    where: { lektionId, aktiv: true },
    orderBy: { position: "asc" },
    include: {
      versuche: {
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 6,
      },
    },
  });

  return aufgaben.map((a) => ({
    id: a.id,
    art: a.art,
    titel: a.titel,
    auftrag: a.auftrag,
    xp: a.xp,
    schwelle: a.schwelle,
    runden: rundenFuer(a.art),
    versuche: a.versuche.map((v) => ({
      id: v.id,
      runde: v.runde,
      eingabe: v.eingabe,
      ergebnis: v.ergebnis,
      punkte: v.punkte,
      bestanden: v.bestanden,
      rueckmeldung: leseRueckmeldungFeld(v.rueckmeldung),
      createdAt: v.createdAt,
    })),
    bestanden: a.versuche.some((v) => v.bestanden),
  }));
}

export type Ergebnis =
  | {
      art: "fertig";
      versuchId: string;
      runde: number;
      letzteRunde: boolean;
      ergebnis: string;
      punkte: number;
      bestanden: boolean;
      rueckmeldung: Rueckmeldung;
      xp: number;
    }
  | { art: "kein_zugang" }
  | { art: "aus" }
  | { art: "zu_schnell"; wartenMs: number }
  | { art: "tagesgrenze"; grenze: number }
  | { art: "fehler"; text: string };

/**
 * Welche Runde als Nächstes dran ist.
 *
 * Nach einem misslungenen ersten Anlauf kommt die Überarbeitung; danach
 * fängt die Übung von vorn an. Wer bestanden hat und sie noch einmal macht,
 * fängt ebenfalls von vorn an — sonst übt er die Überarbeitung von etwas,
 * das er nicht mehr vor sich hat.
 */
export function naechsteRunde(
  letzter: { runde: number; bestanden: boolean } | undefined,
  runden: number
): number {
  if (!letzter) return 1;
  if (letzter.bestanden) return 1;
  if (letzter.runde >= runden) return 1;
  return letzter.runde + 1;
}

export async function reicheEin({
  userId,
  aufgabeId,
  eingabe,
}: {
  userId: string;
  aufgabeId: string;
  eingabe: string;
}): Promise<Ergebnis> {
  if (!(await istFreigegeben("uebungen"))) return { art: "aus" };

  const text = eingabe.trim();
  if (text.length < 10) {
    return { art: "fehler", text: "Schreiben Sie ein paar Sätze mehr." };
  }
  // Eine Obergrenze, damit niemand aus Versehen ein Buch durch das Modell
  // schickt.
  if (text.length > 6000) {
    return { art: "fehler", text: "Das ist zu lang — fassen Sie sich kürzer." };
  }

  const aufgabe = await db.akademieAufgabe.findUnique({ where: { id: aufgabeId } });
  if (!aufgabe || !aufgabe.aktiv) return { art: "kein_zugang" };

  // Berechtigt ist, wer die Lektion sehen darf — oder, hängt die Übung am
  // Produkt, wer das Produkt hat.
  const erlaubt = aufgabe.lektionId
    ? await darfLektion(userId, aufgabe.lektionId)
    : aufgabe.produktId
      ? (await meineBerechtigungen(userId)).some((b) => b.produktId === aufgabe.produktId)
      : false;
  if (!erlaubt) return { art: "kein_zugang" };

  const seitMitternacht = new Date();
  seitMitternacht.setHours(0, 0, 0, 0);
  const heute = await db.akademieVersuch.findMany({
    where: { userId, createdAt: { gte: seitMitternacht } },
    select: { createdAt: true },
  });
  const durchlass = darfVersuchen(heute);
  if (durchlass.art === "zu_schnell") return { art: "zu_schnell", wartenMs: durchlass.wartenMs };
  if (durchlass.art === "tagesgrenze") return { art: "tagesgrenze", grenze: durchlass.grenze };

  const letzter = await db.akademieVersuch.findFirst({
    where: { userId, aufgabeId },
    orderBy: { createdAt: "desc" },
    select: { runde: true, bestanden: true, eingabe: true, rueckmeldung: true },
  });
  const runden = rundenFuer(aufgabe.art);
  const runde = naechsteRunde(letzter ?? undefined, runden);

  let kriterien: string[] = [];
  try {
    const gelesen: unknown = JSON.parse(aufgabe.kriterien);
    if (Array.isArray(gelesen)) kriterien = gelesen.filter((k): k is string => typeof k === "string");
  } catch {
    kriterien = [];
  }

  try {
    const ergebnis = await fuehreAus(text);
    const vorher = runde > 1 && letzter ? letzter : null;
    const rueckmeldung = await bewerte({
      auftrag: aufgabe.auftrag,
      kriterien,
      prompt: text,
      ergebnis,
      runde,
      vorherigerPrompt: vorher?.eingabe ?? null,
      vorherigeLuecken: leseRueckmeldungFeld(vorher?.rueckmeldung ?? null)?.luecken ?? [],
    });

    const bestanden = istBestanden(rueckmeldung.punkte, aufgabe.schwelle);
    const versuch = await db.akademieVersuch.create({
      data: {
        aufgabeId,
        userId,
        runde,
        eingabe: text,
        ergebnis,
        punkte: rueckmeldung.punkte,
        bestanden,
        rueckmeldung: JSON.stringify(rueckmeldung),
      },
    });

    return {
      art: "fertig",
      versuchId: versuch.id,
      runde,
      letzteRunde: runde >= runden,
      ergebnis,
      punkte: rueckmeldung.punkte,
      bestanden,
      rueckmeldung,
      xp: await xpVon(userId),
    };
  } catch (fehler) {
    console.error("[akademie] Übung fehlgeschlagen:", fehler);
    return {
      art: "fehler",
      text: "Die Auswertung hat nicht geklappt. Versuchen Sie es gleich noch einmal — Ihr Text ist nicht verloren.",
    };
  }
}

/**
 * Die Erfahrung dieses Kontos.
 *
 * Aus den bestandenen Übungen gerechnet, nicht hochgezählt: Dieselbe Übung
 * zweimal zu bestehen bringt nichts zusätzlich, und zwei gleichzeitige
 * Anfragen können nichts doppelt gutschreiben.
 */
export async function xpVon(userId: string): Promise<number> {
  const bestandene = await db.akademieVersuch.findMany({
    where: { userId, bestanden: true },
    select: { aufgabeId: true, aufgabe: { select: { xp: true } } },
  });
  return xpAus(bestandene.map((b) => ({ aufgabeId: b.aufgabeId, xp: b.aufgabe.xp })));
}

/** Was jemand kann — Übung für Übung, für die Übersicht. */
export async function koennenstand(userId: string) {
  const rechte = await meineBerechtigungen(userId);
  const kategorien = rechte.map((r) => r.kategorieId).filter((k): k is string => Boolean(k));
  const aufgaben = await db.akademieAufgabe.findMany({
    where: {
      aktiv: true,
      OR: [
        { lektion: { chapter: { categoryId: { in: kategorien } } } },
        { produktId: { in: rechte.map((r) => r.produktId) } },
      ],
    },
    orderBy: [{ position: "asc" }, { titel: "asc" }],
    include: {
      lektion: { select: { id: true, title: true, chapter: { select: { title: true } } } },
      versuche: {
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { punkte: true, bestanden: true, createdAt: true },
      },
    },
  });

  const bestandene = await db.akademieVersuch.findMany({
    where: { userId, bestanden: true },
    select: { aufgabeId: true, aufgabe: { select: { xp: true } } },
  });
  const erledigt = new Set(bestandene.map((b) => b.aufgabeId));

  return {
    xp: xpAus(bestandene.map((b) => ({ aufgabeId: b.aufgabeId, xp: b.aufgabe.xp }))),
    aufgaben: aufgaben.map((a) => ({
      id: a.id,
      titel: a.titel,
      xp: a.xp,
      lektionId: a.lektion?.id ?? null,
      lektionTitel: a.lektion?.title ?? null,
      kapitel: a.lektion?.chapter.title ?? null,
      bestanden: erledigt.has(a.id),
      letztePunkte: a.versuche[0]?.punkte ?? null,
      zuletzt: a.versuche[0]?.createdAt ?? null,
    })),
  };
}
