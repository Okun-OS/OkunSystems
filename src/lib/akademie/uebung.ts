import { db } from "@/lib/db";

import {
  aufwandJeSchritt,
  darfVersuchen,
  engpassPunkte,
  istBestanden,
  leseEingabe,
  leseEngpass,
  rundenFuer,
  xpAus,
  type EngpassKonfig,
  type Rueckmeldung,
} from "./aufgaben";
import type { Verbrauch } from "@/lib/strategy-guide/model";

import { kiBudget, protokolliereKi } from "./ki-budget";
import { beurteileBegruendung, bewerte, fuehreAus } from "./pruefer";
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
  /**
   * Bei „Wo klemmt's?": der Ablauf zur Auswahl.
   *
   * Ohne die Lösung. Sie steht in der Konfiguration und bleibt dort — was an
   * den Browser geht, kann gelesen werden.
   */
  schritte: { name: string; minuten: number; jeMonat: number; vonHand: boolean }[];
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

/** Der Ablauf als lesbare Zeilen — für das Modell und für die Anzeige. */
function ablaufZeilen(konfig: EngpassKonfig): string[] {
  const aufwand = aufwandJeSchritt(konfig);
  return konfig.schritte.map((s, i) => {
    const stunden = Math.round((aufwand[i] / 60) * 10) / 10;
    return `${s.name} — ${s.minuten} min × ${s.jeMonat} im Monat = ${stunden} h${
      s.vonHand ? "" : " (läuft schon automatisch)"
    }`;
  });
}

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
    schritte: a.art === "engpass" ? (leseEngpass(a.konfig)?.schritte ?? []) : [],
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
      /** Null, wenn Übungen gerade nicht bewertet werden. */
      punkte: number | null;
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
  wahl,
  laufId,
}: {
  userId: string;
  aufgabeId: string;
  eingabe: string;
  /** Bei „Wo klemmt's?": der gewählte Schritt. */
  wahl?: number;
  /** Gehört dieser Versuch zu einem Prüfungslauf? */
  laufId?: string | null;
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

  // In der Prüfung gilt eine eigene Ordnung: ein Versuch je Aufgabe, keine
  // zweite Runde, und nur in einem Lauf, der dem Einreichenden gehört und
  // noch offen ist.
  if (laufId) {
    const lauf = await db.akademiePruefungslauf.findFirst({
      where: { id: laufId, userId, beendetAm: null },
      include: { pruefung: { select: { aufgabeIds: true } } },
    });
    if (!lauf) return { art: "kein_zugang" };
    let gehoertDazu = false;
    try {
      const ids: unknown = JSON.parse(lauf.pruefung.aufgabeIds);
      gehoertDazu = Array.isArray(ids) && ids.includes(aufgabeId);
    } catch {
      gehoertDazu = false;
    }
    if (!gehoertDazu) return { art: "kein_zugang" };
    const schonDa = await db.akademieVersuch.count({ where: { laufId, aufgabeId } });
    if (schonDa > 0) {
      return { art: "fehler", text: "Diese Aufgabe ist in diesem Anlauf schon beantwortet." };
    }
  }

  const seitMitternacht = new Date();
  seitMitternacht.setHours(0, 0, 0, 0);
  const heute = await db.akademieVersuch.findMany({
    where: { userId, createdAt: { gte: seitMitternacht } },
    select: { createdAt: true },
  });
  const durchlass = darfVersuchen(heute);
  if (durchlass.art === "zu_schnell") return { art: "zu_schnell", wartenMs: durchlass.wartenMs };
  if (durchlass.art === "tagesgrenze") return { art: "tagesgrenze", grenze: durchlass.grenze };

  const letzter = laufId
    ? null
    : await db.akademieVersuch.findFirst({
        where: { userId, aufgabeId, laufId: null },
        orderBy: { createdAt: "desc" },
        select: { runde: true, bestanden: true, eingabe: true, rueckmeldung: true },
      });
  const runden = rundenFuer(aufgabe.art);
  const runde = laufId ? 1 : naechsteRunde(letzter ?? undefined, runden);

  let kriterien: string[] = [];
  try {
    const gelesen: unknown = JSON.parse(aufgabe.kriterien);
    if (Array.isArray(gelesen)) kriterien = gelesen.filter((k): k is string => typeof k === "string");
  } catch {
    kriterien = [];
  }

  // Alle drei textbasierten Arten lassen ein Modell urteilen. Ist die
  // KI-Verarbeitung abgeschaltet, gibt es sie nicht — lieber keine Übung als
  // eine, die stillschweigend Daten an ein Modell schickt.
  if (!(await istFreigegeben("externe_ki"))) return { art: "aus" };
  const budget = await kiBudget(userId, "uebung");
  if (!budget.erlaubt) return { art: "tagesgrenze", grenze: budget.grenze };

  // Ohne Bewertung gibt es Rückmeldung, aber keine Punkte und kein Bestehen.
  const bewertet = await istFreigegeben("bewertete_aufgaben");
  const sammler: Verbrauch[] = [];

  try {
    let ergebnis = "";
    let rueckmeldung: Rueckmeldung;
    let punkte: number;

    if (aufgabe.art === "engpass") {
      const konfig = leseEngpass(aufgabe.konfig);
      if (!konfig) return { art: "fehler", text: "Diese Übung ist nicht vollständig eingerichtet." };
      if (typeof wahl !== "number" || wahl < 0 || wahl >= konfig.schritte.length) {
        return { art: "fehler", text: "Bitte wählen Sie zuerst einen Schritt." };
      }

      // Die Wahl zählt die Software aus; das Modell liest nur die Begründung.
      // Wer richtig rät und nichts erklären kann, kommt nicht über die
      // Schwelle.
      const richtig = wahl === konfig.loesung;
      const urteil = await beurteileBegruendung(
        {
          auftrag: aufgabe.auftrag,
          ablauf: ablaufZeilen(konfig),
          gewaehlt: konfig.schritte[wahl].name,
          richtig,
          begruendung: text,
        },
        sammler
      );
      punkte = engpassPunkte(richtig, urteil.punkte);
      rueckmeldung = {
        ...urteil,
        punkte,
        staerken: richtig
          ? [`Der Schritt stimmt: ${konfig.schritte[konfig.loesung].name}.`, ...urteil.staerken]
          : urteil.staerken,
        luecken: richtig
          ? urteil.luecken
          : [
              `Den größten Posten macht ein anderer Schritt aus.${
                konfig.hinweis ? ` ${konfig.hinweis}` : ""
              }`,
              ...urteil.luecken,
            ],
      };
      ergebnis = ablaufZeilen(konfig).join("\n");
    } else {
      ergebnis = await fuehreAus(text, sammler);
      const vorher = runde > 1 && letzter ? letzter : null;
      const urteil = await bewerte({
        auftrag: aufgabe.auftrag,
        // „Am eigenen Betrieb" misst zusätzlich, ob es wirklich sein Betrieb
        // ist: Ohne Zahlen und Namen ist es eine Übung über niemanden.
        kriterien:
          aufgabe.art === "eigener_betrieb"
            ? [
                ...kriterien,
                "Es geht um einen erkennbar eigenen Fall: Zahlen, Namen von Programmen, Beteiligte",
                "Das Ergebnis wäre am Montag im Betrieb benutzbar",
              ]
            : kriterien,
        prompt: text,
        ergebnis,
        runde,
        vorherigerPrompt: vorher ? leseEingabe(vorher.eingabe).text : null,
        vorherigeLuecken: leseRueckmeldungFeld(vorher?.rueckmeldung ?? null)?.luecken ?? [],
      }, sammler);
      rueckmeldung = urteil;
      punkte = urteil.punkte;
    }

    await protokolliereKi(userId, "uebung", sammler);

    const bestanden = bewertet && istBestanden(punkte, aufgabe.schwelle);
    const versuch = await db.akademieVersuch.create({
      data: {
        aufgabeId,
        userId,
        runde,
        eingabe: JSON.stringify({ text, ...(typeof wahl === "number" ? { wahl } : {}) }),
        ergebnis,
        punkte: bewertet ? punkte : null,
        bestanden,
        rueckmeldung: JSON.stringify(rueckmeldung),
        laufId: laufId ?? null,
      },
    });

    return {
      art: "fertig",
      versuchId: versuch.id,
      runde,
      letzteRunde: runde >= runden,
      ergebnis,
      punkte: bewertet ? punkte : null,
      bestanden,
      rueckmeldung,
      xp: await xpVon(userId),
    };
  } catch (fehler) {
    // Auch der gescheiterte Aufruf zählt gegen die Grenze — sonst ließe sie
    // sich mit Fehlern umgehen.
    await protokolliereKi(userId, "uebung", sammler).catch(() => {});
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


/**
 * Die größten Zeitposten seines eigenen Betriebs.
 *
 * Nur für Kunden, deren Blueprint wir haben — ein Käufer von der Website hat
 * keinen, und dann schreibt er seinen Fall eben selbst. Das ist kein Mangel:
 * Wer ihn selbst formuliert, hat schon die halbe Übung gemacht.
 */
export async function eigenerKontext(userId: string): Promise<string[] | null> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { companyId: true } });
  if (!user?.companyId) return null;

  const sitzung = await db.analysisSession.findFirst({
    where: { companyId: user.companyId },
    orderBy: [{ completedAt: "desc" }, { startedAt: "desc" }],
    select: { id: true },
  });
  if (!sitzung) return null;

  const aufgaben = await db.blueprintTask.findMany({
    where: { sessionId: sitzung.id, minutesPerMonth: { gt: 0 } },
    orderBy: { minutesPerMonth: "desc" },
    take: 5,
    select: { label: true, minutesPerMonth: true, area: true },
  });
  if (aufgaben.length === 0) return null;

  return aufgaben.map(
    (a) => `${a.label} (${a.area}): ${Math.round((a.minutesPerMonth / 60) * 10) / 10} h im Monat`
  );
}
