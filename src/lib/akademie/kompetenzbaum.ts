/**
 * Der Kompetenzbaum — die Rechnung dahinter.
 *
 * Knoten mit Voraussetzungen. Daraus ergibt sich, was auf welcher Ebene
 * steht, was offen ist und was noch wartet, und wo jeder Knoten auf der
 * Fläche liegt. Keine Datenbank, kein Bildschirm: Das hier lässt sich
 * prüfen, ohne dass etwas gezeichnet wird.
 */

export type Knoten = {
  id: string;
  titel: string;
  /** Kennungen der Knoten, die vorher sitzen sollen. */
  voraussetzungen: string[];
  /** Kennungen der Übungen, die diese Kompetenz belegen. */
  aufgaben: string[];
  position: number;
};

export function leseVoraussetzungen(roh: string | null | undefined): string[] {
  try {
    const gelesen: unknown = JSON.parse(roh ?? "[]");
    return Array.isArray(gelesen) ? [...new Set(gelesen.filter((x): x is string => typeof x === "string"))] : [];
  } catch {
    return [];
  }
}

/**
 * Die Voraussetzungen, die zählen.
 *
 * Verweise auf Knoten, die es nicht gibt, fallen weg — und Verweise, die
 * einen Kreis schlössen. Ein Kreis hieße: Nichts davon ließe sich je
 * beginnen. Lieber eine Kante weniger als ein Baum, der sich selbst sperrt.
 */
export function gueltigeKanten(knoten: readonly Knoten[]): Map<string, string[]> {
  const bekannt = new Set(knoten.map((k) => k.id));
  const kanten = new Map<string, string[]>();
  const erreicht = (von: string, ziel: string, gesehen = new Set<string>()): boolean => {
    if (von === ziel) return true;
    if (gesehen.has(von)) return false;
    gesehen.add(von);
    return (kanten.get(von) ?? []).some((v) => erreicht(v, ziel, gesehen));
  };
  for (const k of [...knoten].sort((a, b) => a.position - b.position)) {
    const erlaubt: string[] = [];
    kanten.set(k.id, erlaubt);
    for (const v of k.voraussetzungen) {
      if (v === k.id || !bekannt.has(v) || erlaubt.includes(v)) continue;
      // Führt von der Voraussetzung schon ein Weg hierher, schlösse die Kante einen Kreis.
      if (erreicht(v, k.id)) continue;
      erlaubt.push(v);
    }
  }
  return kanten;
}

/**
 * Schlösse diese Wahl von Voraussetzungen einen Kreis? Für die Verwaltung.
 *
 * Ein Kreis entsteht, wenn eine der gewählten Voraussetzungen ihrerseits —
 * über ihre eigenen Voraussetzungen — diesen Knoten braucht.
 */
export function schliesstKreis(knoten: readonly Knoten[], id: string, neue: readonly string[]): boolean {
  const verweise = new Map(knoten.filter((k) => k.id !== id).map((k) => [k.id, k.voraussetzungen]));
  const braucht = (von: string, gesehen = new Set<string>()): boolean => {
    if (von === id) return true;
    if (gesehen.has(von)) return false;
    gesehen.add(von);
    return (verweise.get(von) ?? []).some((v) => braucht(v, gesehen));
  };
  return neue.some((v) => braucht(v));
}

/** Auf welcher Ebene ein Knoten steht: eine unter seiner tiefsten Voraussetzung. */
export function ebenen(knoten: readonly Knoten[]): Map<string, number> {
  const kanten = gueltigeKanten(knoten);
  const ebene = new Map<string, number>();
  const bestimme = (id: string): number => {
    const schon = ebene.get(id);
    if (schon !== undefined) return schon;
    const vor = kanten.get(id) ?? [];
    const e = vor.length === 0 ? 0 : Math.max(...vor.map(bestimme)) + 1;
    ebene.set(id, e);
    return e;
  };
  for (const k of knoten) bestimme(k.id);
  return ebene;
}

export type Zustand = "gemeistert" | "in_arbeit" | "offen" | "wartet";

export type Knotenstand = {
  id: string;
  zustand: Zustand;
  bestanden: number;
  von: number;
  /** Was noch fehlt, bevor dieser Knoten dran ist — Titel der offenen Voraussetzungen. */
  wartetAuf: string[];
};

/**
 * Wo jemand im Baum steht.
 *
 * Gemeistert ist eine Kompetenz, wenn alle ihre Übungen bestanden sind.
 * Sie wartet, solange eine Voraussetzung nicht gemeistert ist. Das ist eine
 * Empfehlung für die Reihenfolge, keine Sperre — die Übungen bleiben unter
 * ihren Lektionen erreichbar.
 */
export function baumstand(knoten: readonly Knoten[], bestandene: ReadonlySet<string>): Map<string, Knotenstand> {
  const kanten = gueltigeKanten(knoten);
  const titel = new Map(knoten.map((k) => [k.id, k.titel]));
  const gemeistert = new Set(
    knoten.filter((k) => k.aufgaben.length > 0 && k.aufgaben.every((a) => bestandene.has(a))).map((k) => k.id)
  );
  const stand = new Map<string, Knotenstand>();
  for (const k of knoten) {
    const bestanden = k.aufgaben.filter((a) => bestandene.has(a)).length;
    const wartetAuf = (kanten.get(k.id) ?? []).filter((v) => !gemeistert.has(v)).map((v) => titel.get(v) ?? "");
    const zustand: Zustand = gemeistert.has(k.id)
      ? "gemeistert"
      : // Wer schon angefangen hat, ist dabei — auch wenn die Reihenfolge eine andere empfohlen hätte.
        bestanden > 0
        ? "in_arbeit"
        : wartetAuf.length > 0
          ? "wartet"
          : "offen";
    stand.set(k.id, { id: k.id, zustand, bestanden, von: k.aufgaben.length, wartetAuf: zustand === "gemeistert" ? [] : wartetAuf });
  }
  return stand;
}

// ——— Anordnung ———

export const SPALTE = 190;
/** Abstand zweier Ebenen — genug, dass unter dem Knoten sein Titel steht und die Linie erst darunter beginnt. */
export const ZEILE = 190;
export const RAND = 70;

export type Platz = { id: string; x: number; y: number; ebene: number };
export type Kante = { von: string; nach: string; x1: number; y1: number; x2: number; y2: number };
export type Anordnung = { plaetze: Platz[]; kanten: Kante[]; breite: number; hoehe: number };

/**
 * Wo jeder Knoten liegt.
 *
 * Ebenen von oben nach unten, in jeder Ebene nebeneinander. Innerhalb einer
 * Ebene steht ein Knoten möglichst unter seinen Voraussetzungen — das hält
 * die Linien kurz und lässt sie sich selten kreuzen.
 */
export function ordneAn(knoten: readonly Knoten[]): Anordnung {
  const kanten = gueltigeKanten(knoten);
  const ebene = ebenen(knoten);
  const tiefe = knoten.length === 0 ? 0 : Math.max(...ebene.values()) + 1;
  const reihen: Knoten[][] = Array.from({ length: tiefe }, () => []);
  for (const k of [...knoten].sort((a, b) => a.position - b.position)) reihen[ebene.get(k.id) ?? 0].push(k);

  const meiste = Math.max(1, ...reihen.map((r) => r.length));
  const breite = RAND * 2 + (meiste - 1) * SPALTE;
  const x = new Map<string, number>();

  reihen.forEach((reihe, e) => {
    // Unter die Mitte der Voraussetzungen; ohne welche bleibt die Reihenfolge der Verwaltung.
    const wunsch = new Map(
      reihe.map((k, i) => {
        const vor = (kanten.get(k.id) ?? []).map((v) => x.get(v)).filter((v): v is number => v !== undefined);
        return [k.id, vor.length > 0 ? vor.reduce((s, v) => s + v, 0) / vor.length : e === 0 ? i : Number.MAX_SAFE_INTEGER];
      })
    );
    const sortiert = e === 0 ? reihe : [...reihe].sort((a, b) => (wunsch.get(a.id) as number) - (wunsch.get(b.id) as number));
    const start = (breite - (sortiert.length - 1) * SPALTE) / 2;
    sortiert.forEach((k, i) => x.set(k.id, start + i * SPALTE));
  });

  const plaetze: Platz[] = knoten.map((k) => ({
    id: k.id,
    x: x.get(k.id) ?? RAND,
    y: RAND + (ebene.get(k.id) ?? 0) * ZEILE,
    ebene: ebene.get(k.id) ?? 0,
  }));
  const ort = new Map(plaetze.map((p) => [p.id, p]));
  const linien: Kante[] = [];
  for (const k of knoten) {
    for (const v of kanten.get(k.id) ?? []) {
      const a = ort.get(v);
      const b = ort.get(k.id);
      if (a && b) linien.push({ von: v, nach: k.id, x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    }
  }
  return { plaetze, kanten: linien, breite, hoehe: RAND * 2 + Math.max(0, tiefe - 1) * ZEILE + 40 };
}
