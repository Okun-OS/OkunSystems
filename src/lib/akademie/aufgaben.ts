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
] as const;

export type Aufgabenart = (typeof ARTEN)[number]["schluessel"];

export function istArt(wert: string): wert is Aufgabenart {
  return ARTEN.some((a) => a.schluessel === wert);
}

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
