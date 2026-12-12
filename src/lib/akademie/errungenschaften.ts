import { STUFEN, stufeVon } from "./aufgaben";

/**
 * Was jemand erreicht hat — und was davon noch nicht gewürdigt wurde.
 *
 * Alles hier ist gerechnet: aus bestandenen Übungen, abgeschlossenen
 * Lektionen, gemeisterten Kompetenzen, ausgestellten Zeugnissen. Nichts
 * wird „verliehen" und kann darum auch nicht doppelt oder zu Unrecht
 * verliehen werden. Gemerkt wird nur, was schon gezeigt wurde — damit
 * dieselbe Würdigung nicht zweimal aufgeht.
 */

export type Errungenschaft = {
  schluessel: string;
  art: "stufe" | "modul" | "kompetenz" | "auszeichnung" | "zeugnis";
  titel: string;
  text: string;
};

export type Lage = {
  xp: number;
  /** Wie viele verschiedene Übungen bestanden sind. */
  bestanden: number;
  /** Spielmechaniken, in denen mindestens ein Spiel bestanden ist. */
  gespielteMechaniken: string[];
  /** Spielmechaniken, die es für dieses Konto überhaupt gibt. */
  mechaniken: string[];
  module: { id: string; titel: string; lektionen: number; abgeschlossen: number }[];
  kompetenzen: { id: string; titel: string; gemeistert: boolean }[];
  zeugnisse: { nummer: string; titel: string }[];
  /** Angenommene Projekte — oder null, wenn Projekte gerade nicht bewertet werden. */
  angenommeneProjekte?: number | null;
};

export type Auszeichnung = { schluessel: string; titel: string; bedingung: string; erreicht: boolean };

/** Die Auszeichnungen — erreichte und offene, in fester Reihenfolge. */
export function auszeichnungen(lage: Lage): Auszeichnung[] {
  const liste: Auszeichnung[] = [
    {
      schluessel: "auszeichnung:erste-uebung",
      titel: "Erster Schritt",
      bedingung: "Die erste Übung bestehen",
      erreicht: lage.bestanden >= 1,
    },
    {
      schluessel: "auszeichnung:zehn-uebungen",
      titel: "Dranbleiber",
      bedingung: "Zehn verschiedene Übungen bestehen",
      erreicht: lage.bestanden >= 10,
    },
  ];
  // Nur, wenn es genug verschiedene Spiele gibt, um die Auszeichnung zu verdienen.
  if (lage.mechaniken.length >= 3) {
    liste.push({
      schluessel: "auszeichnung:alle-mechaniken",
      titel: "Vielseitig",
      bedingung: "In jeder Spielart ein Spiel bestehen",
      erreicht: lage.mechaniken.every((m) => lage.gespielteMechaniken.includes(m)),
    });
  }
  if (lage.kompetenzen.length >= 2) {
    liste.push({
      schluessel: "auszeichnung:alle-kompetenzen",
      titel: "Ganzer Baum",
      bedingung: "Jede Kompetenz meistern",
      erreicht: lage.kompetenzen.every((k) => k.gemeistert),
    });
  }
  // Nur, solange Projekte auch bewertet werden — sonst wäre sie nicht zu verdienen.
  if (lage.angenommeneProjekte !== null && lage.angenommeneProjekte !== undefined) {
    liste.push({
      schluessel: "auszeichnung:praxisnachweis",
      titel: "Praxisnachweis",
      bedingung: "Ein eigenes Projekt einreichen, das angenommen wird",
      erreicht: lage.angenommeneProjekte >= 1,
    });
  }
  return liste;
}

/** Alles, was erreicht ist. */
export function errungenschaften(lage: Lage): Errungenschaft[] {
  const liste: Errungenschaft[] = [];
  const stufe = stufeVon(lage.xp);
  // Die erste Stufe hat jeder; gewürdigt wird der Aufstieg.
  for (let n = 2; n <= stufe.nummer; n++) {
    liste.push({
      schluessel: `stufe:${n}`,
      art: "stufe",
      titel: `Stufe ${n} — ${STUFEN[n - 1].name}`,
      text: `${STUFEN[n - 1].ab} XP erreicht.`,
    });
  }
  for (const m of lage.module) {
    if (m.lektionen > 0 && m.abgeschlossen >= m.lektionen) {
      liste.push({ schluessel: `modul:${m.id}`, art: "modul", titel: "Modul abgeschlossen", text: m.titel });
    }
  }
  for (const k of lage.kompetenzen) {
    if (k.gemeistert) {
      liste.push({ schluessel: `kompetenz:${k.id}`, art: "kompetenz", titel: "Kompetenz gemeistert", text: k.titel });
    }
  }
  for (const a of auszeichnungen(lage)) {
    if (a.erreicht) liste.push({ schluessel: a.schluessel, art: "auszeichnung", titel: a.titel, text: a.bedingung });
  }
  for (const z of lage.zeugnisse) {
    liste.push({ schluessel: `zeugnis:${z.nummer}`, art: "zeugnis", titel: "Zeugnis ausgestellt", text: z.titel });
  }
  return liste;
}

export function leseGefeiert(roh: string | null | undefined): string[] | null {
  if (roh === null || roh === undefined) return null;
  try {
    const gelesen: unknown = JSON.parse(roh);
    return Array.isArray(gelesen) ? gelesen.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Was wiegt am schwersten, wenn mehreres auf einmal ansteht. */
const GEWICHT: Record<Errungenschaft["art"], number> = { zeugnis: 5, stufe: 4, modul: 3, kompetenz: 2, auszeichnung: 1 };

/** So viele Würdigungen gehen höchstens auf einmal auf. */
export const HOECHSTENS_AUF_EINMAL = 3;

/**
 * Was jetzt zu zeigen ist.
 *
 * Beim ersten Abgleich nichts: Wer schon weit ist, wenn diese Funktion zum
 * ersten Mal läuft, soll nicht mit zehn Meldungen begrüßt werden — alles
 * Bisherige gilt als gewürdigt. Danach nur, was neu dazugekommen ist, und
 * auch davon nur das Wichtigste; der Rest gilt als gezeigt.
 */
export function anstehend(
  alle: readonly Errungenschaft[],
  gefeiert: readonly string[] | null
): { zeigen: Errungenschaft[]; merken: string[] | null } {
  const schluessel = alle.map((e) => e.schluessel);
  if (gefeiert === null) return { zeigen: [], merken: schluessel };
  const schon = new Set(gefeiert);
  const neu = alle.filter((e) => !schon.has(e.schluessel));
  if (neu.length === 0) return { zeigen: [], merken: null };
  const zeigen = [...neu].sort((a, b) => GEWICHT[b.art] - GEWICHT[a.art]).slice(0, HOECHSTENS_AUF_EINMAL);
  return { zeigen, merken: [...new Set([...gefeiert, ...neu.map((e) => e.schluessel)])] };
}
