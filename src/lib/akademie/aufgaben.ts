/**
 * Die Regeln der Übungen.
 *
 * Reine Rechnung, keine Datenbank und kein Modell: Was hier steht, lässt sich
 * prüfen, ohne dass jemand bezahlt oder etwas antwortet.
 */

/** Die Arten von Übungen, die es gibt. */
export const ARTEN = [
  {
    schluessel: "zwei_prompts",
    name: "Zwei Prompts, ein Ergebnis",
    /**
     * Der Lernende schreibt einen Prompt, sieht, was dabei herauskommt,
     * bekommt eine Rückmeldung — und schreibt ihn noch einmal.
     *
     * Der Lerneffekt steckt nicht im Urteil, sondern im Unterschied zwischen
     * den beiden Ergebnissen. Wer einmal gesehen hat, was ein präziser
     * Auftrag ändert, braucht keine Regelliste mehr.
     */
    beschreibung:
      "Aufgabe stellen, Prompt schreiben lassen, Ergebnis zeigen, verbessern lassen.",
    runden: 2,
  },
  {
    schluessel: "engpass",
    name: "Wo klemmt's?",
    /**
     * Ein Ablauf mit Zeiten, und die Frage: Welchen Schritt zuerst?
     *
     * Die Antwort steckt in den Zahlen, ist also nachprüfbar — und das
     * Urteil darüber, ob jemand sie gefunden hat, braucht kein Modell. Das
     * Modell liest nur die Begründung, und die ist das Eigentliche: Wer den
     * richtigen Schritt aus dem Bauch trifft, hat nichts gelernt.
     */
    beschreibung: "Einen Ablauf mit Zeiten vorlegen und nach dem Engpass fragen.",
    runden: 1,
  },
  {
    schluessel: "eigener_betrieb",
    name: "Am eigenen Betrieb",
    /**
     * Dieselbe Übung, aber auf seinen Zahlen.
     *
     * Was dabei entsteht, kann er am Montag benutzen — und genau deshalb
     * gibt niemand den Zugang weiter: Wer teilt, teilt seine eigenen
     * Betriebsinterna mit.
     */
    beschreibung: "Den Stoff auf den eigenen Betrieb anwenden; das Ergebnis bleibt brauchbar.",
    runden: 2,
  },
] as const;

export type Aufgabenart = (typeof ARTEN)[number]["schluessel"];

/** Eine der Arten, bei denen ein Modell urteilt. */
export function istArt(wert: string): wert is Aufgabenart {
  return ARTEN.some((a) => a.schluessel === wert);
}

/** Die Schlüssel der Arten, die einen Modellaufruf kosten. */
export const KI_ARTEN: readonly string[] = ARTEN.map((a) => a.schluessel);

export function rundenFuer(art: string): number {
  return ARTEN.find((a) => a.schluessel === art)?.runden ?? 1;
}

// ——— Punkte ———

export const PUNKTE_MAX = 100;

export function istBestanden(punkte: number | null, schwelle: number): boolean {
  if (punkte === null) return false;
  return punkte >= schwelle;
}

/**
 * Punkte aus einer Modellantwort — notfalls zurechtgebogen.
 *
 * Ein Modell, das 120 oder "85 von 100" schickt, hat nicht falsch geurteilt,
 * sondern falsch formatiert. Das darf keinen Versuch kosten.
 */
export function lesePunkte(wert: unknown): number | null {
  if (typeof wert === "number" && Number.isFinite(wert)) {
    return Math.max(0, Math.min(PUNKTE_MAX, Math.round(wert)));
  }
  if (typeof wert === "string") {
    const treffer = wert.match(/-?\d+/);
    if (treffer) return lesePunkte(Number(treffer[0]));
  }
  return null;
}

// ——— XP ———

/**
 * Was jemand an Erfahrung hat.
 *
 * Gerechnet, nicht gezählt: XP ergibt sich aus den bestandenen Übungen und
 * wird nirgends hochgezählt. Ein Zähler kann doppelt zählen, wenn zwei
 * Anfragen gleichzeitig ankommen oder eine Übung erneut bestanden wird — eine
 * Summe über eine Menge kann das nicht.
 */
export function xpAus(bestandene: readonly { aufgabeId: string; xp: number }[]): number {
  const je = new Map<string, number>();
  for (const b of bestandene) je.set(b.aufgabeId, Math.max(0, b.xp));
  return [...je.values()].reduce((s, x) => s + x, 0);
}

/**
 * Die Stufen.
 *
 * Abstände, die wachsen: Die ersten Stufen kommen schnell, damit der Anfang
 * trägt; die späteren langsam, damit sie etwas heißen.
 */
export const STUFEN = [
  { ab: 0, name: "Neugierig" },
  { ab: 50, name: "Eingestiegen" },
  { ab: 150, name: "Geübt" },
  { ab: 350, name: "Sicher" },
  { ab: 700, name: "Souverän" },
  { ab: 1200, name: "Vorbild" },
] as const;

export function stufeVon(xp: number): { nummer: number; name: string; ab: number; bis: number | null } {
  let i = 0;
  for (let k = 0; k < STUFEN.length; k++) if (xp >= STUFEN[k].ab) i = k;
  return {
    nummer: i + 1,
    name: STUFEN[i].name,
    ab: STUFEN[i].ab,
    bis: i + 1 < STUFEN.length ? STUFEN[i + 1].ab : null,
  };
}

/** Wie weit es bis zur nächsten Stufe ist, in Prozent. */
export function stufenFortschritt(xp: number): number {
  const s = stufeVon(xp);
  if (s.bis === null) return 100;
  return Math.round(((xp - s.ab) / (s.bis - s.ab)) * 100);
}

// ——— Versuche begrenzen ———

/**
 * Wie oft am Tag jemand eine Übung laufen lassen darf.
 *
 * Jeder Versuch kostet einen Modellaufruf. Die Grenze schützt nicht vor dem
 * Lernenden, sondern vor der versehentlichen Endlosschleife — großzügig
 * genug, dass niemand sie im ehrlichen Üben erreicht.
 */
export const VERSUCHE_JE_TAG = 40;
/** Und nicht schneller als alle paar Sekunden. */
export const ABSTAND_MS = 3000;

export type Durchlass =
  | { art: "ok" }
  | { art: "zu_schnell"; wartenMs: number }
  | { art: "tagesgrenze"; grenze: number };

export function darfVersuchen(
  heute: readonly { createdAt: Date }[],
  jetzt: Date = new Date()
): Durchlass {
  if (heute.length >= VERSUCHE_JE_TAG) {
    return { art: "tagesgrenze", grenze: VERSUCHE_JE_TAG };
  }
  const letzter = heute.reduce<Date | null>(
    (m, v) => (m === null || v.createdAt > m ? v.createdAt : m),
    null
  );
  if (letzter) {
    const seit = jetzt.getTime() - letzter.getTime();
    if (seit < ABSTAND_MS) return { art: "zu_schnell", wartenMs: ABSTAND_MS - seit };
  }
  return { art: "ok" };
}

// ——— Rückmeldung ———

export type Rueckmeldung = {
  punkte: number;
  staerken: string[];
  luecken: string[];
  naechsterSchritt: string;
};

const liste = (v: unknown, max: number): string[] =>
  Array.isArray(v)
    ? v
        .filter((x): x is string => typeof x === "string")
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, max)
    : [];

/**
 * Was der Prüfer geantwortet hat, in eine brauchbare Form gebracht.
 *
 * Fehlt die Zahl, gibt es keine Punkte — aber die Rückmeldung bleibt. Ein
 * Lernender, der etwas geschrieben hat, soll nie vor einer leeren Seite
 * stehen, nur weil ein Feld fehlte.
 */
export function leseRueckmeldung(roh: unknown): Rueckmeldung | null {
  if (!roh || typeof roh !== "object") return null;
  const q = roh as Record<string, unknown>;
  const punkte = lesePunkte(q.punkte);
  const staerken = liste(q.staerken, 4);
  const luecken = liste(q.luecken, 4);
  const schritt = typeof q.naechsterSchritt === "string" ? q.naechsterSchritt.trim() : "";
  if (punkte === null && staerken.length === 0 && luecken.length === 0 && !schritt) return null;
  return {
    punkte: punkte ?? 0,
    staerken,
    luecken,
    naechsterSchritt: schritt,
  };
}


// ——— Eingaben ———

/**
 * Was der Lernende geschickt hat.
 *
 * Abgelegt wird JSON, damit auch Übungen mit mehreren Feldern hineinpassen.
 * Ältere Zeilen enthalten blanken Text — der wird gelesen, als stünde er im
 * Feld `text`, statt einen Versuch verschwinden zu lassen.
 */
export type Eingabe = {
  text: string;
  /** Bei "engpass": der gewählte Schritt. */
  wahl?: number;
};

/** Zwischen zwei Zügen in einem Spiel — gegen das blinde Durchprobieren. */
export const SPIEL_ABSTAND_MS = 1500;

export function leseEingabe(roh: string): Eingabe {
  try {
    const gelesen: unknown = JSON.parse(roh);
    if (gelesen && typeof gelesen === "object") {
      const q = gelesen as Record<string, unknown>;
      return {
        text: typeof q.text === "string" ? q.text : "",
        wahl: typeof q.wahl === "number" ? q.wahl : undefined,
      };
    }
  } catch {
    // Kein JSON: dann ist es der blanke Text von früher.
  }
  return { text: roh };
}

// ——— „Wo klemmt's?" ———

export type Ablaufschritt = {
  name: string;
  /** Minuten je Vorgang. */
  minuten: number;
  /** Wie oft im Monat. */
  jeMonat: number;
  /** Läuft der Schritt heute von Hand? */
  vonHand: boolean;
};

export type EngpassKonfig = {
  schritte: Ablaufschritt[];
  /** Welcher Schritt der richtige ist — Index in `schritte`. */
  loesung: number;
  /** Warum, für die Rückmeldung. Der Lernende sieht es erst danach. */
  hinweis?: string;
};

export function leseEngpass(roh: string): EngpassKonfig | null {
  try {
    const q = JSON.parse(roh) as Record<string, unknown>;
    const schritte = Array.isArray(q.schritte)
      ? q.schritte
          .filter((s): s is Record<string, unknown> => !!s && typeof s === "object")
          .map((s) => ({
            name: typeof s.name === "string" ? s.name : "",
            minuten: typeof s.minuten === "number" ? s.minuten : 0,
            jeMonat: typeof s.jeMonat === "number" ? s.jeMonat : 0,
            vonHand: s.vonHand !== false,
          }))
          .filter((s) => s.name)
      : [];
    if (schritte.length < 2) return null;
    const loesung = typeof q.loesung === "number" ? q.loesung : -1;
    if (loesung < 0 || loesung >= schritte.length) return null;
    return { schritte, loesung, hinweis: typeof q.hinweis === "string" ? q.hinweis : undefined };
  } catch {
    return null;
  }
}

/** Was ein Schritt den Betrieb im Monat kostet, in Minuten. */
export function aufwandJeSchritt(konfig: EngpassKonfig): number[] {
  return konfig.schritte.map((s) => Math.max(0, s.minuten) * Math.max(0, s.jeMonat));
}

/**
 * Welcher Schritt nach den Zahlen der dickste ist.
 *
 * Nur Schritte, die heute von Hand laufen: Was schon automatisch läuft, ist
 * kein Engpass, auch wenn viel Zeit darauf entfällt.
 */
export function dickstesEnde(konfig: EngpassKonfig): number {
  const aufwand = aufwandJeSchritt(konfig);
  let beste = -1;
  let bester = -1;
  konfig.schritte.forEach((s, i) => {
    if (!s.vonHand) return;
    if (aufwand[i] > beste) {
      beste = aufwand[i];
      bester = i;
    }
  });
  return bester;
}

/** Wie viel die richtige Wahl allein zählt. */
export const PUNKTE_WAHL = 60;

/**
 * Die Punkte einer Engpass-Übung.
 *
 * Die Wahl zählt mehr als die Begründung, aber nicht alles: Wer richtig rät
 * und nichts erklären kann, kommt über die Schwelle von 70 nicht hinaus.
 */
export function engpassPunkte(richtig: boolean, begruendung: number): number {
  const anteil = Math.max(0, Math.min(PUNKTE_MAX, begruendung));
  return Math.round((richtig ? PUNKTE_WAHL : 0) + ((PUNKTE_MAX - PUNKTE_WAHL) / PUNKTE_MAX) * anteil);
}
