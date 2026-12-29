import type { Knoten, Knotenstand } from "./kompetenzbaum";

/**
 * Kompetenzprofil und Lernpfad — die Rechnung.
 *
 * Das Profil stellt zwei Dinge nebeneinander: wie jemand sich einschätzt
 * und was er nachweislich kann. Der Lernpfad macht daraus eine Reihenfolge.
 * Beides ist gerechnet, nicht von einem Modell erzeugt — dieselbe Lage gibt
 * denselben Pfad, und er kostet nichts.
 */

export const ROLLEN = [
  { wert: "inhaber", label: "Inhaber oder Geschäftsführung" },
  { wert: "buero", label: "Büro und Verwaltung" },
  { wert: "vertrieb", label: "Vertrieb und Kundenkontakt" },
  { wert: "fach", label: "Fachkraft im Betrieb" },
  { wert: "andere", label: "Etwas anderes" },
] as const;

export const ZIELE = [
  { wert: "zeit", label: "Zeit zurückgewinnen" },
  { wert: "qualitaet", label: "Weniger Fehler, bessere Ergebnisse" },
  { wert: "wissen", label: "Mitreden und einschätzen können" },
  { wert: "neues", label: "Neues anbieten" },
] as const;

/** Wie viel Zeit je Woche — in Minuten. */
export const ZEITEN = [
  { wert: 30, label: "etwa eine halbe Stunde" },
  { wert: 60, label: "etwa eine Stunde" },
  { wert: 120, label: "zwei Stunden oder mehr" },
] as const;

export const STANDARD_ZEIT = 60;

export type Einstufung = {
  rolle: string;
  ziel: string;
  /** Minuten je Woche. */
  zeit: number;
  /** Selbsteinschätzung je Kompetenz, 1 bis 5. */
  kompetenzen: Record<string, number>;
};

/** Eine Einstufung in Form bringen — aus dem Formular oder aus der Datenbank. */
export function bereinigeEinstufung(roh: unknown, kompetenzIds: readonly string[]): Einstufung {
  const q = (roh && typeof roh === "object" ? roh : {}) as Record<string, unknown>;
  const rolle = ROLLEN.some((r) => r.wert === q.rolle) ? (q.rolle as string) : "";
  const ziel = ZIELE.some((z) => z.wert === q.ziel) ? (q.ziel as string) : "";
  const zeit = ZEITEN.some((z) => z.wert === Number(q.zeit)) ? Number(q.zeit) : STANDARD_ZEIT;
  const k = (q.kompetenzen && typeof q.kompetenzen === "object" ? q.kompetenzen : {}) as Record<string, unknown>;
  const kompetenzen: Record<string, number> = {};
  for (const id of kompetenzIds) {
    const n = Number(k[id]);
    if (Number.isInteger(n) && n >= 1 && n <= 5) kompetenzen[id] = n;
  }
  return { rolle, ziel, zeit, kompetenzen };
}

export function leseEinstufung(roh: string | null | undefined, kompetenzIds: readonly string[]): Einstufung {
  try {
    return bereinigeEinstufung(JSON.parse(roh ?? "{}"), kompetenzIds);
  } catch {
    return bereinigeEinstufung({}, kompetenzIds);
  }
}

export type Profilzeile = {
  id: string;
  titel: string;
  /** Anteil bestandener Übungen, 0 bis 100. */
  nachgewiesen: number;
  bestanden: number;
  von: number;
  /** Selbsteinschätzung der ersten Einstufung, 1 bis 5 — oder null. */
  anfangs: number | null;
  /** Selbsteinschätzung der neuesten Einstufung, wenn es mehr als eine gibt. */
  jetzt: number | null;
  /** Wie sich Einschätzung und Nachweis zueinander verhalten. */
  lesart: "bestaetigt" | "unterschaetzt" | "ueberschaetzt" | "offen";
};

/** Eine Einschätzung von 1 bis 5 als Anteil, damit sie neben dem Nachweis stehen kann. */
export function alsAnteil(einschaetzung: number): number {
  return Math.round(((einschaetzung - 1) / 4) * 100);
}

/**
 * Das Profil: je Kompetenz die Einschätzung neben dem Nachweis.
 *
 * Wer sich hoch einschätzt und nichts nachgewiesen hat, ist nicht widerlegt
 * — er hat es nur noch nicht gezeigt. Darum heißt das hier „offen" und nicht
 * „überschätzt", solange keine Übung versucht wurde. Überschätzt ist erst,
 * wer es versucht hat und deutlich hinter der eigenen Einschätzung bleibt.
 */
export function profil(
  knoten: readonly Knoten[],
  stand: ReadonlyMap<string, Knotenstand>,
  erste: Einstufung | null,
  neueste: Einstufung | null,
  versucht: ReadonlySet<string>
): Profilzeile[] {
  return knoten.map((k) => {
    const s = stand.get(k.id);
    const bestanden = s?.bestanden ?? 0;
    const von = s?.von ?? k.aufgaben.length;
    const nachgewiesen = von === 0 ? 0 : Math.round((bestanden / von) * 100);
    const anfangs = erste?.kompetenzen[k.id] ?? null;
    const spaeter = neueste && neueste !== erste ? (neueste.kompetenzen[k.id] ?? null) : null;
    const gilt = spaeter ?? anfangs;
    const angefasst = k.aufgaben.some((a) => versucht.has(a));
    let lesart: Profilzeile["lesart"] = "offen";
    if (gilt !== null && angefasst) {
      const abstand = nachgewiesen - alsAnteil(gilt);
      lesart = abstand >= 30 ? "unterschaetzt" : abstand <= -30 ? "ueberschaetzt" : "bestaetigt";
    }
    return { id: k.id, titel: k.titel, nachgewiesen, bestanden, von, anfangs, jetzt: spaeter, lesart };
  });
}

// ——— Lernpfad ———

export type Pfadlektion = { id: string; titel: string; minuten: number | null; abgeschlossen: boolean };
export type Pfadaufgabe = { id: string; titel: string; lektionId: string | null; kompetenzId: string | null; bestanden: boolean; erreichbar: boolean };

export type Schritt = {
  art: "lektion" | "uebung";
  id: string;
  titel: string;
  href: string;
  minuten: number;
  /** Warum dieser Schritt jetzt — in einem Halbsatz. */
  grund: string;
};

export const MINUTEN_LEKTION = 12;
export const MINUTEN_UEBUNG = 10;

const RANG: Record<Knotenstand["zustand"], number> = { in_arbeit: 0, offen: 1, wartet: 2, gemeistert: 3 };

/**
 * Der Lernpfad: was als Nächstes, und warum.
 *
 * Zuerst, was schon angefangen ist; dann, was offen ist; zuletzt, was noch
 * auf eine Voraussetzung wartet. Unter Gleichen kommt zuerst, wo sich
 * jemand am wenigsten sicher fühlt. Vor einer Übung steht ihre Lektion,
 * wenn sie noch nicht gesehen wurde. Was dann noch an Lektionen offen ist,
 * folgt in der Reihenfolge des Kurses.
 */
export function lernpfad({
  knoten,
  stand,
  einschaetzung,
  lektionen,
  aufgaben,
}: {
  knoten: readonly Knoten[];
  stand: ReadonlyMap<string, Knotenstand>;
  einschaetzung: Record<string, number>;
  /** In der Reihenfolge des Kurses. */
  lektionen: readonly Pfadlektion[];
  aufgaben: readonly Pfadaufgabe[];
}): Schritt[] {
  const schritte: Schritt[] = [];
  const drin = new Set<string>();
  const lektion = new Map(lektionen.map((l) => [l.id, l]));
  const nimm = (s: Schritt) => {
    const schluessel = `${s.art}:${s.id}`;
    if (drin.has(schluessel)) return;
    drin.add(schluessel);
    schritte.push(s);
  };
  const lektionsschritt = (l: Pfadlektion, grund: string): Schritt => ({
    art: "lektion",
    id: l.id,
    titel: l.titel,
    href: `/akademie/lektion/${l.id}`,
    minuten: l.minuten ?? MINUTEN_LEKTION,
    grund,
  });

  const reihenfolge = [...knoten]
    .filter((k) => stand.get(k.id)?.zustand !== "gemeistert")
    .sort((a, b) => {
      const ra = RANG[stand.get(a.id)?.zustand ?? "offen"];
      const rb = RANG[stand.get(b.id)?.zustand ?? "offen"];
      // Ohne Einschätzung gilt die Mitte.
      return ra - rb || (einschaetzung[a.id] ?? 3) - (einschaetzung[b.id] ?? 3) || a.position - b.position;
    });

  for (const k of reihenfolge) {
    const zustand = stand.get(k.id)?.zustand ?? "offen";
    const grund =
      zustand === "in_arbeit"
        ? `führt „${k.titel}“ zu Ende`
        : zustand === "wartet"
          ? `gehört zu „${k.titel}“ — empfohlen nach: ${(stand.get(k.id)?.wartetAuf ?? []).join(", ")}`
          : (einschaetzung[k.id] ?? 3) <= 2
            ? `„${k.titel}“ — hier fühlen Sie sich am wenigsten sicher`
            : `nächste Kompetenz: „${k.titel}“`;
    for (const a of aufgaben) {
      if (a.kompetenzId !== k.id || a.bestanden || !a.erreichbar) continue;
      const l = a.lektionId ? lektion.get(a.lektionId) : undefined;
      if (l && !l.abgeschlossen) nimm(lektionsschritt(l, `vor der Übung „${a.titel}“`));
      nimm({
        art: "uebung",
        id: a.id,
        titel: a.titel,
        href: a.lektionId ? `/akademie/lektion/${a.lektionId}#uebung-${a.id}` : `/akademie/challenges/${a.id}`,
        minuten: MINUTEN_UEBUNG,
        grund,
      });
    }
  }

  for (const l of lektionen) {
    if (!l.abgeschlossen) nimm(lektionsschritt(l, "noch nicht gesehen"));
  }
  // Übungen, die an keiner Kompetenz hängen, zuletzt.
  for (const a of aufgaben) {
    if (a.bestanden || !a.erreichbar || a.kompetenzId) continue;
    nimm({
      art: "uebung",
      id: a.id,
      titel: a.titel,
      href: a.lektionId ? `/akademie/lektion/${a.lektionId}#uebung-${a.id}` : `/akademie/challenges/${a.id}`,
      minuten: MINUTEN_UEBUNG,
      grund: "zum Üben",
    });
  }
  return schritte;
}

/**
 * Den Pfad auf Wochen verteilen.
 *
 * So viel je Woche, wie jemand an Zeit angegeben hat. Ein Schritt, der
 * allein schon länger dauert, bekommt trotzdem eine Woche — sonst käme er
 * nie dran.
 */
export function inWochen(schritte: readonly Schritt[], minutenJeWoche: number): Schritt[][] {
  const wochen: Schritt[][] = [];
  let aktuell: Schritt[] = [];
  let summe = 0;
  for (const s of schritte) {
    if (aktuell.length > 0 && summe + s.minuten > minutenJeWoche) {
      wochen.push(aktuell);
      aktuell = [];
      summe = 0;
    }
    aktuell.push(s);
    summe += s.minuten;
  }
  if (aktuell.length > 0) wochen.push(aktuell);
  return wochen;
}
