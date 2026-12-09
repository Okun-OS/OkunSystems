import { fuerSuche } from "./bibliothek";

/**
 * Die Suche — was sich ohne Datenbank sagen lässt.
 *
 * Die Anfrage in Worte zerlegen, einen Treffer ausschneiden, die Fundstelle
 * hervorheben. Gesucht wird ohne Rücksicht auf Groß und Klein und auf die
 * Schreibweise der Umlaute: „uebung" findet „Übung".
 */

export const ANFRAGE_MAX = 80;
export const WORTE_MAX = 5;
export const WORT_MIN = 2;

/** Die Worte einer Anfrage — klein, ohne Doppelte, höchstens fünf. */
export function zerlegeAnfrage(anfrage: string): string[] {
  const worte: string[] = [];
  for (const w of anfrage.slice(0, ANFRAGE_MAX).toLowerCase().split(/[\s,;]+/)) {
    const wort = w.replace(/^["'„“”]+|["'„“”.!?]+$/g, "");
    if (wort.length >= WORT_MIN && !worte.includes(wort)) worte.push(wort);
    if (worte.length >= WORTE_MAX) break;
  }
  return worte;
}

/**
 * Die Schreibweisen eines Wortes, nach denen die Datenbank gefragt wird.
 *
 * Die Datenbank vergleicht Buchstaben, nicht Laute: „uebung" und „übung"
 * sind für sie zwei Worte. Darum wird nach beiden gefragt — und nach „ss"
 * wie nach „ß".
 */
export function varianten(wort: string): string[] {
  const w = wort.toLowerCase();
  const mitUmlaut = w.replace(/ae/g, "ä").replace(/oe/g, "ö").replace(/ue/g, "ü");
  const ohneUmlaut = w.replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
  return [...new Set([w, mitUmlaut, ohneUmlaut, w.replace(/ss/g, "ß"), mitUmlaut.replace(/ss/g, "ß")])];
}

/** Kommt jedes Wort in diesem Text vor? */
export function enthaeltAlle(text: string, worte: readonly string[]): boolean {
  const t = fuerSuche(text);
  return worte.every((w) => t.includes(fuerSuche(w)));
}

/**
 * Wo ein Wort im Text steht — auch wenn der Text „Übung" schreibt und die
 * Anfrage „uebung". Geliefert wird die Stelle im ursprünglichen Text.
 */
export function fundstelle(text: string, wort: string): { von: number; bis: number } | null {
  const ziel = fuerSuche(wort);
  if (!ziel) return null;
  // Zeichen für Zeichen mitzählen, weil ein Umlaut beim Angleichen zwei Zeichen wird.
  let angeglichen = "";
  const ursprung: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const stueck = fuerSuche(text[i]);
    for (let k = 0; k < stueck.length; k++) ursprung.push(i);
    angeglichen += stueck;
  }
  const treffer = angeglichen.indexOf(ziel);
  if (treffer < 0) return null;
  return { von: ursprung[treffer], bis: ursprung[treffer + ziel.length - 1] + 1 };
}

/**
 * Ein Ausschnitt um die erste Fundstelle.
 *
 * So lang, dass man versteht, worum es geht, und so kurz, dass zehn davon
 * auf einen Bildschirm passen. Steht keines der Worte im Text, ist es sein
 * Anfang.
 */
export function ausschnitt(text: string, worte: readonly string[], laenge = 140): string {
  const flach = text.replace(/\s+/g, " ").trim();
  if (flach.length <= laenge) return flach;
  let stelle = -1;
  for (const w of worte) {
    const f = fundstelle(flach, w);
    if (f && (stelle < 0 || f.von < stelle)) stelle = f.von;
  }
  if (stelle < 0) return `${flach.slice(0, laenge).trimEnd()}…`;
  let von = Math.max(0, stelle - Math.floor(laenge / 3));
  // Nicht mitten im Wort anfangen.
  if (von > 0) {
    const leer = flach.indexOf(" ", von);
    if (leer >= 0 && leer < stelle) von = leer + 1;
  }
  const bis = Math.min(flach.length, von + laenge);
  return `${von > 0 ? "…" : ""}${flach.slice(von, bis).trimEnd()}${bis < flach.length ? "…" : ""}`;
}

export type Stueck = { text: string; treffer: boolean };

/** Den Text in Stücke teilen: was zur Anfrage gehört, und was nicht. */
export function hebeHervor(text: string, worte: readonly string[]): Stueck[] {
  const marken: { von: number; bis: number }[] = [];
  for (const w of worte) {
    let ab = 0;
    // Jede Fundstelle, nicht nur die erste.
    while (ab < text.length) {
      const f = fundstelle(text.slice(ab), w);
      if (!f) break;
      marken.push({ von: ab + f.von, bis: ab + f.bis });
      ab += f.bis;
    }
  }
  if (marken.length === 0) return [{ text, treffer: false }];
  marken.sort((a, b) => a.von - b.von);
  const stuecke: Stueck[] = [];
  let stand = 0;
  for (const m of marken) {
    // Überlappendes zählt einmal.
    if (m.bis <= stand) continue;
    const von = Math.max(m.von, stand);
    if (von > stand) stuecke.push({ text: text.slice(stand, von), treffer: false });
    stuecke.push({ text: text.slice(von, m.bis), treffer: true });
    stand = m.bis;
  }
  if (stand < text.length) stuecke.push({ text: text.slice(stand), treffer: false });
  return stuecke;
}

export type Treffer = {
  /** Wonach die Liste gruppiert wird. */
  gruppe: string;
  titel: string;
  /** Der Ausschnitt mit der Fundstelle — oder leer, wenn der Titel genügt. */
  text: string;
  href: string;
  /** Kleine Angabe am Rand: eine Zeitmarke, eine Art. */
  marke?: string;
};

/** In welcher Reihenfolge die Gruppen stehen. */
export const GRUPPEN = [
  "Lektionen",
  "Im Video gesagt",
  "Materialien",
  "Übungen",
  "Prompts",
  "Prompt-Rahmen",
  "Abläufe",
  "Arbeitsbücher",
  "Werkzeuge",
  "Lexikon",
  "Neuigkeiten",
  "Vorteile",
  "Meine Notizen",
  "Meine Prompts",
  "Meine Projekte",
] as const;

/** Titeltreffer zuerst; sonst bleibt die Reihenfolge, in der die Quelle geliefert hat. */
export function ordne(treffer: readonly Treffer[], worte: readonly string[]): Treffer[] {
  const rang = (t: Treffer) => (enthaeltAlle(t.titel, worte) ? 0 : 1);
  const reihenfolge = new Map<string, number>(GRUPPEN.map((g, i) => [g, i]));
  return treffer
    .map((t, i) => ({ t, i }))
    .sort(
      (a, b) =>
        (reihenfolge.get(a.t.gruppe) ?? 99) - (reihenfolge.get(b.t.gruppe) ?? 99) || rang(a.t) - rang(b.t) || a.i - b.i
    )
    .map((x) => x.t);
}
