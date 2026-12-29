/**
 * Worauf jemand Anspruch hat.
 *
 * Nicht die Rolle entscheidet, was in der Academy zu sehen ist, sondern
 * diese Berechtigung. Die Rolle bleibt die Schranke zum Mitarbeiterbereich;
 * eine fünfte Rolle würde sie aufweichen. Ein Betriebskunde, der später die
 * Masterclass kauft, bekommt eine zweite Zeile und behält sein Konto.
 */

export type Berechtigung = {
  produktId: string;
  gueltigAb: Date;
  gueltigBis: Date | null;
  updatesBis: Date | null;
  widerrufenAm: Date | null;
};

/**
 * Gilt sie jetzt?
 *
 * Gekaufte Inhalte laufen nicht ab — `gueltigBis` bleibt im Normalfall leer.
 * Widerrufen wird nur nach einer Erstattung, und dann bleibt die Zeile
 * stehen: Was einmal galt, soll nachvollziehbar bleiben.
 */
export function gilt(b: Berechtigung, jetzt: Date = new Date()): boolean {
  if (b.widerrufenAm) return false;
  if (b.gueltigAb > jetzt) return false;
  if (b.gueltigBis && b.gueltigBis <= jetzt) return false;
  return true;
}

/** Bekommt dieser Zugang noch neue Inhalte? */
export function bekommtUpdates(b: Berechtigung, jetzt: Date = new Date()): boolean {
  if (!gilt(b, jetzt)) return false;
  return !b.updatesBis || b.updatesBis > jetzt;
}

/**
 * Bis wann es Aktualisierungen gibt.
 *
 * Getrennt vom Zugang, weil beides Verschiedenes ist: Der Kurs bleibt für
 * immer, neue Lektionen kommen eine Weile dazu. Ohne Angabe am Produkt
 * heißt das: unbegrenzt.
 */
export function updatesBis(ab: Date, monate: number | null): Date | null {
  if (monate === null || monate <= 0) return null;
  const bis = new Date(ab);
  bis.setMonth(bis.getMonth() + monate);
  return bis;
}
