import { db } from "@/lib/db";

import {
  KI_ARTEN,
  SPIEL_ABSTAND_MS,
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
import {
  geheWeg,
  istSpielart,
  leseSpiel,
  loesungFuer,
  spielName,
  spielkarte,
  werteAus,
  zeigtLoesung,
  type Loesungspunkt,
  type Spielkarte,
  type Verlaufsschritt,
} from "./spiele";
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
  /**
   * Bei Spielen: die Bausteine, gemischt und ohne Lösung.
   *
   * Null bei den Arten, die ein Modell beurteilt — und bei einem Spiel, das
   * nicht vollständig eingerichtet ist.
   */
  spiel: Spielkarte | null;
  /** Die Musterlösung — nur, wenn sie schon gezeigt werden darf. */
  loesung: Musterloesung | null;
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

export type Musterloesung = { text: string | null; punkte: Loesungspunkt[] };

/** Mit diesem Schlüssel wird ein Spiel für ein Konto gemischt — und wieder entmischt. */
export function mischschluessel(aufgabeId: string, userId: string): string {
  return `${aufgabeId}:${userId}`;
}

function musterloesung(aufgabe: { art: string; konfig: string; musterloesung: string | null }): Musterloesung | null {
  const punkte = istSpielart(aufgabe.art) ? loesungFuer(aufgabe.art, aufgabe.konfig) : [];
  const text = aufgabe.musterloesung?.trim() || null;
  return text || punkte.length > 0 ? { text, punkte } : null;
}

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

type Aufgabenzeile = {
  id: string;
  art: string;
  titel: string;
  auftrag: string;
  xp: number;
  schwelle: number;
  konfig: string;
  musterloesung: string | null;
};

/**
 * Aufgaben als Karten für ein Konto: mit eigenem Stand, ohne Lösung.
 *
 * Bestanden und Fehlversuche werden über alle Versuche gezählt, nicht nur
 * über die letzten paar, die gezeigt werden — sonst gälte eine Übung nach
 * sechs Wiederholungen wieder als offen.
 */
async function alsKarten(userId: string, aufgaben: Aufgabenzeile[]): Promise<Aufgabenkarte[]> {
  if (aufgaben.length === 0) return [];
  const ids = aufgaben.map((a) => a.id);
  const [versuche, zaehlung, mitLoesung] = await Promise.all([
    db.akademieVersuch.findMany({
      where: { userId, aufgabeId: { in: ids } },
      orderBy: { createdAt: "desc" },
      take: 6 * ids.length,
    }),
    db.akademieVersuch.groupBy({
      by: ["aufgabeId", "bestanden"],
      where: { userId, aufgabeId: { in: ids }, laufId: null },
      _count: { _all: true },
    }),
    istFreigegeben("musterloesungen"),
  ]);
  const zahl = (id: string, bestanden: boolean) =>
    zaehlung.find((z) => z.aufgabeId === id && z.bestanden === bestanden)?._count._all ?? 0;

  return aufgaben.map((a) => {
    const bestanden = zahl(a.id, true) > 0;
    const zeigen = zeigtLoesung({
      schalterAn: mitLoesung,
      bestanden,
      fehlversuche: zahl(a.id, false),
      inPruefung: false,
    });
    return {
      id: a.id,
      art: a.art,
      titel: a.titel,
      auftrag: a.auftrag,
      xp: a.xp,
      schwelle: a.schwelle,
      runden: rundenFuer(a.art),
      schritte: a.art === "engpass" ? (leseEngpass(a.konfig)?.schritte ?? []) : [],
      spiel: istSpielart(a.art) ? spielkarte(a.art, a.konfig, mischschluessel(a.id, userId)) : null,
      loesung: zeigen ? musterloesung(a) : null,
      versuche: versuche
        .filter((v) => v.aufgabeId === a.id)
        .slice(0, 6)
        .map((v) => ({
          id: v.id,
          runde: v.runde,
          eingabe: v.eingabe,
          ergebnis: v.ergebnis,
          punkte: v.punkte,
          bestanden: v.bestanden,
          rueckmeldung: leseRueckmeldungFeld(v.rueckmeldung),
          createdAt: v.createdAt,
        })),
      bestanden,
    };
  });
}

/** Die Übungen einer Lektion samt eigenem Stand. */
export async function aufgabenZurLektion(
  userId: string,
  lektionId: string
): Promise<Aufgabenkarte[]> {
  if (!(await istFreigegeben("uebungen"))) return [];
  const [aufgaben, reserviert] = await Promise.all([
    db.akademieAufgabe.findMany({ where: { lektionId, aktiv: true }, orderBy: { position: "asc" } }),
    pruefungsaufgaben(),
  ]);
  return alsKarten(
    userId,
    aufgaben.filter((a) => !(istSpielart(a.art) && reserviert.has(a.id)))
  );
}

/** Bestimmte Aufgaben als Karten — für die Prüfung und die einzelne Challenge. */
export async function aufgabenkarten(userId: string, aufgabeIds: string[]): Promise<Aufgabenkarte[]> {
  if (aufgabeIds.length === 0) return [];
  const aufgaben = await db.akademieAufgabe.findMany({ where: { id: { in: aufgabeIds }, aktiv: true } });
  const karten = await alsKarten(userId, aufgaben);
  // In der Reihenfolge, in der sie verlangt wurden.
  return aufgabeIds.map((id) => karten.find((k) => k.id === id)).filter((k): k is Aufgabenkarte => Boolean(k));
}

/**
 * Welche Aufgaben zu einer aktiven Prüfung gehören.
 *
 * Spiele darunter lassen sich außerhalb der Prüfung nicht spielen: Eine
 * Aufgabe mit fester Lösung, die man vorher beliebig oft durchprobieren
 * kann, prüft nichts mehr.
 */
export async function pruefungsaufgaben(): Promise<Set<string>> {
  const pruefungen = await db.akademiePruefung.findMany({ where: { aktiv: true }, select: { aufgabeIds: true } });
  const ids = new Set<string>();
  for (const p of pruefungen) {
    try {
      const gelesen: unknown = JSON.parse(p.aufgabeIds);
      if (Array.isArray(gelesen)) for (const id of gelesen) if (typeof id === "string") ids.add(id);
    } catch {
      // Eine unlesbare Liste schützt nichts — sie sperrt aber auch nichts.
    }
  }
  return ids;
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
      /** Bei Spielen: welcher Baustein wie lag. */
      marken?: Record<string, "richtig" | "falsch">;
      /** Bei Entscheidungen: was Runde für Runde geschah. */
      verlauf?: Verlaufsschritt[];
      /** Die Musterlösung, sobald sie gezeigt werden darf. */
      loesung?: Musterloesung | null;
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
  antwort,
  laufId,
}: {
  userId: string;
  aufgabeId: string;
  eingabe: string;
  /** Bei „Wo klemmt's?": der gewählte Schritt. */
  wahl?: number;
  /** Bei Spielen: was gelegt, zugeordnet, markiert oder gewählt wurde. */
  antwort?: unknown;
  /** Gehört dieser Versuch zu einem Prüfungslauf? */
  laufId?: string | null;
}): Promise<Ergebnis> {
  if (!(await istFreigegeben("uebungen"))) return { art: "aus" };

  const aufgabe = await db.akademieAufgabe.findUnique({ where: { id: aufgabeId } });
  if (!aufgabe || !aufgabe.aktiv) return { art: "kein_zugang" };
  const spiel = istSpielart(aufgabe.art) ? aufgabe.art : null;

  const text = eingabe.trim();
  if (!spiel) {
    if (text.length < 10) {
      return { art: "fehler", text: "Schreiben Sie ein paar Sätze mehr." };
    }
    // Eine Obergrenze, damit niemand aus Versehen ein Buch durch das Modell
    // schickt.
    if (text.length > 6000) {
      return { art: "fehler", text: "Das ist zu lang — fassen Sie sich kürzer." };
    }
  }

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

  if (spiel) {
    // Ein Spiel, das zu einer Prüfung gehört, lässt sich außerhalb nicht
    // spielen: Seine Lösung steht fest, und wer sie vorher durchprobieren
    // kann, wird nicht mehr geprüft. Für die Arten mit Freitext gilt das
    // nicht — dort gibt es nichts auswendig zu lernen.
    if (!laufId && (await pruefungsaufgaben()).has(aufgabeId)) return { art: "kein_zugang" };
    return spieleZug({ userId, aufgabe: { ...aufgabe, art: spiel }, antwort, laufId: laufId ?? null });
  }

  // Die Tagesgrenze zählt nur, was einen Modellaufruf kostet. Wer am selben
  // Tag viel gespielt hat, hat damit keine Übung verbraucht.
  const seitMitternacht = new Date();
  seitMitternacht.setHours(0, 0, 0, 0);
  const heute = await db.akademieVersuch.findMany({
    where: { userId, createdAt: { gte: seitMitternacht }, aufgabe: { art: { in: [...KI_ARTEN] } } },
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
      loesung: await loesungNachVersuch(userId, aufgabe, Boolean(laufId)),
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

/** Die Musterlösung, falls sie nach diesem Versuch gezeigt werden darf. */
async function loesungNachVersuch(
  userId: string,
  aufgabe: { id: string; art: string; konfig: string; musterloesung: string | null },
  inPruefung: boolean
): Promise<Musterloesung | null> {
  if (inPruefung) return null;
  const [schalterAn, zaehlung] = await Promise.all([
    istFreigegeben("musterloesungen"),
    db.akademieVersuch.groupBy({
      by: ["bestanden"],
      where: { userId, aufgabeId: aufgabe.id, laufId: null },
      _count: { _all: true },
    }),
  ]);
  const zahl = (bestanden: boolean) => zaehlung.find((z) => z.bestanden === bestanden)?._count._all ?? 0;
  return zeigtLoesung({ schalterAn, bestanden: zahl(true) > 0, fehlversuche: zahl(false), inPruefung })
    ? musterloesung(aufgabe)
    : null;
}

/**
 * Ein Zug in einem Spiel.
 *
 * Kein Modell, kein Budget, keine Tagesgrenze: Ausgewertet wird gerechnet.
 * Nur ein kurzer Abstand zwischen zwei Zügen bleibt — wer im Sekundentakt
 * einreicht, probiert durch, statt zu überlegen.
 */
async function spieleZug({
  userId,
  aufgabe,
  antwort,
  laufId,
}: {
  userId: string;
  aufgabe: { id: string; art: Parameters<typeof werteAus>[0]; konfig: string; schwelle: number; musterloesung: string | null };
  antwort: unknown;
  laufId: string | null;
}): Promise<Ergebnis> {
  const letzter = await db.akademieVersuch.findFirst({
    where: { userId, aufgabeId: aufgabe.id },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  if (letzter) {
    const seit = Date.now() - letzter.createdAt.getTime();
    if (seit < SPIEL_ABSTAND_MS) return { art: "zu_schnell", wartenMs: SPIEL_ABSTAND_MS - seit };
  }

  const urteil = werteAus(aufgabe.art, aufgabe.konfig, antwort, mischschluessel(aufgabe.id, userId));
  if ("fehler" in urteil) return { art: "fehler", text: urteil.fehler };

  const bewertet = await istFreigegeben("bewertete_aufgaben");
  const bestanden = bewertet && istBestanden(urteil.punkte, aufgabe.schwelle);
  const versuch = await db.akademieVersuch.create({
    data: {
      aufgabeId: aufgabe.id,
      userId,
      runde: 1,
      eingabe: JSON.stringify({ text: "", antwort: urteil.antwort }),
      ergebnis: null,
      punkte: bewertet ? urteil.punkte : null,
      bestanden,
      rueckmeldung: JSON.stringify(urteil.rueckmeldung),
      laufId,
    },
  });

  // In der Prüfung erfährt man erst am Ende, was richtig war — sonst wäre
  // die erste Aufgabe die Probe für die zweite.
  const offen = laufId === null;
  return {
    art: "fertig",
    versuchId: versuch.id,
    runde: 1,
    letzteRunde: true,
    ergebnis: "",
    punkte: bewertet ? urteil.punkte : null,
    bestanden,
    rueckmeldung: offen ? urteil.rueckmeldung : { punkte: urteil.punkte, staerken: [], luecken: [], naechsterSchritt: "" },
    xp: await xpVon(userId),
    ...(offen ? { marken: urteil.marken, verlauf: urteil.verlauf } : {}),
    loesung: await loesungNachVersuch(userId, aufgabe, !offen),
  };
}

/**
 * Die Folge einer Entscheidung, bevor das Spiel zu Ende ist.
 *
 * Beim Üben sieht man nach jeder Runde, was die Wahl bewirkt hat — das ist
 * der Sinn eines Planspiels. Gespeichert wird dabei nichts; gezählt wird
 * erst der ganze Weg. In der Prüfung gibt es diese Auskunft nicht.
 */
export async function spielschritt({
  userId,
  aufgabeId,
  wahl,
}: {
  userId: string;
  aufgabeId: string;
  wahl: string[];
}): Promise<{ folge: string; kennzahlen: number[] } | null> {
  if (!(await istFreigegeben("uebungen"))) return null;
  const aufgabe = await db.akademieAufgabe.findUnique({ where: { id: aufgabeId } });
  if (!aufgabe || !aufgabe.aktiv || aufgabe.art !== "entscheidung") return null;
  const erlaubt = aufgabe.lektionId
    ? await darfLektion(userId, aufgabe.lektionId)
    : aufgabe.produktId
      ? (await meineBerechtigungen(userId)).some((b) => b.produktId === aufgabe.produktId)
      : false;
  if (!erlaubt || (await pruefungsaufgaben()).has(aufgabeId)) return null;

  const weg = geheWeg(leseSpiel("entscheidung", aufgabe.konfig), wahl.slice(0, 40), mischschluessel(aufgabeId, userId));
  const letzter = weg?.verlauf[weg.verlauf.length - 1];
  return letzter ? { folge: letzter.folge, kennzahlen: letzter.kennzahlen } : null;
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

  const [bestandene, reserviert] = await Promise.all([
    db.akademieVersuch.findMany({
      where: { userId, bestanden: true },
      select: { aufgabeId: true, aufgabe: { select: { xp: true } } },
    }),
    pruefungsaufgaben(),
  ]);
  const erledigt = new Set(bestandene.map((b) => b.aufgabeId));

  return {
    xp: xpAus(bestandene.map((b) => ({ aufgabeId: b.aufgabeId, xp: b.aufgabe.xp }))),
    aufgaben: aufgaben.map((a) => ({
      id: a.id,
      titel: a.titel,
      art: a.art,
      /** Bei Spielen: wie das Spiel heißt. Sonst null. */
      spiel: istSpielart(a.art) ? spielName(a.art, leseSpiel(a.art, a.konfig)) : null,
      /** Gehört zu einer Prüfung und ist darum außerhalb nicht zu spielen. */
      reserviert: reserviert.has(a.id),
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
 * Eine freie Challenge — eine Übung, die am Produkt hängt statt an einer Lektion.
 *
 * Null, wenn es sie nicht gibt, sie diesem Konto nicht zusteht oder sie zu
 * einer Prüfung gehört.
 */
export async function freieChallenge(userId: string, aufgabeId: string): Promise<Aufgabenkarte | null> {
  if (!(await istFreigegeben("uebungen"))) return null;
  const aufgabe = await db.akademieAufgabe.findUnique({ where: { id: aufgabeId } });
  if (!aufgabe || !aufgabe.aktiv || aufgabe.lektionId || !aufgabe.produktId) return null;
  const [rechte, reserviert] = await Promise.all([meineBerechtigungen(userId), pruefungsaufgaben()]);
  if (!rechte.some((r) => r.produktId === aufgabe.produktId) || reserviert.has(aufgabeId)) return null;
  return (await alsKarten(userId, [aufgabe]))[0] ?? null;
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
