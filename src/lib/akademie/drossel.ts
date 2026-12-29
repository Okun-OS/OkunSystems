/**
 * Kleine Bremsen im Arbeitsspeicher.
 *
 * Für Dinge, die den Server Arbeit kosten und sich beliebig oft auslösen
 * ließen: ein PDF rendern, eine Datei stempeln. Sie gelten je Serverprozess
 * — läuft die Anwendung einmal auf mehreren, gilt jede Grenze je Prozess.
 * Für diesen Zweck genügt das: Es geht um Schutz vor Überlast, nicht um
 * Buchführung.
 */

const fenster = new Map<string, number[]>();

/**
 * Ist unter diesem Schlüssel noch ein Vorgang frei?
 *
 * Zählt den Vorgang gleich mit, wenn ja.
 */
export function nochFrei(schluessel: string, hoechstens: number, inMs: number, jetzt: number = Date.now()): boolean {
  const bisher = (fenster.get(schluessel) ?? []).filter((t) => t > jetzt - inMs);
  if (bisher.length >= hoechstens) {
    fenster.set(schluessel, bisher);
    return false;
  }
  bisher.push(jetzt);
  fenster.set(schluessel, bisher);
  // Aufräumen, bevor die Liste wächst: was niemand mehr braucht, fliegt raus.
  if (fenster.size > 5000) {
    for (const [k, zeiten] of fenster) {
      if (zeiten.every((t) => t <= jetzt - 24 * 60 * 60 * 1000)) fenster.delete(k);
    }
  }
  return true;
}

/** Nur für Tests: alles vergessen. */
export function vergissDrossel(): void {
  fenster.clear();
}

// ——— Plätze zum Rendern ———

export class Ueberlastet extends Error {
  constructor() {
    super("Gerade werden zu viele Dokumente gleichzeitig erstellt.");
  }
}

/**
 * Eine Schlange mit begrenzter Länge.
 *
 * Ein PDF entsteht in einem Browser auf dem Server; jeder Vorgang braucht
 * Speicher und einen Kern. Zwei gleichzeitig, sechs dürfen warten — wer
 * danach kommt, bekommt sofort Bescheid statt eine Minute Stille.
 */
export function schlange(gleichzeitig: number, wartend: number) {
  let laufend = 0;
  const wartet: (() => void)[] = [];
  return async function mitPlatz<T>(arbeit: () => Promise<T>): Promise<T> {
    if (laufend >= gleichzeitig) {
      if (wartet.length >= wartend) throw new Ueberlastet();
      await new Promise<void>((weiter) => wartet.push(weiter));
    }
    laufend++;
    try {
      return await arbeit();
    } finally {
      laufend--;
      wartet.shift()?.();
    }
  };
}

/** Die eine Schlange für alle PDFs der Academy. */
export const mitPdfPlatz = schlange(2, 6);
