import { sichereAdresse } from "./lektion";

/**
 * Text einer Lektion in Bausteine zerlegen.
 *
 * Ein kleiner Ausschnitt von Markdown — Überschriften, Absätze, Listen,
 * Zitate, Code, fett, kursiv, Links. Bewusst kein fertiger Umsetzer, der
 * HTML ausgibt: Hier entsteht eine Struktur, die die Seite Baustein für
 * Baustein zeichnet. So kann aus einem Lektionstext nie Markup werden, das
 * jemand hineingeschmuggelt hat.
 */

export type Stueck =
  | { art: "text"; text: string }
  | { art: "fett"; text: string }
  | { art: "kursiv"; text: string }
  | { art: "code"; text: string }
  | { art: "link"; text: string; url: string };

export type Block =
  | { art: "ueberschrift"; stufe: 1 | 2 | 3; stuecke: Stueck[] }
  | { art: "absatz"; stuecke: Stueck[] }
  | { art: "liste"; geordnet: boolean; punkte: Stueck[][] }
  | { art: "zitat"; stuecke: Stueck[] }
  | { art: "code"; text: string };

const MUSTER = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|\*[^*\s][^*]*\*)/g;

/** Auszeichnungen innerhalb einer Zeile. */
export function zerlegeZeile(zeile: string): Stueck[] {
  const stuecke: Stueck[] = [];
  let letzte = 0;
  for (const treffer of zeile.matchAll(MUSTER)) {
    const i = treffer.index ?? 0;
    if (i > letzte) stuecke.push({ art: "text", text: zeile.slice(letzte, i) });
    const roh = treffer[0];
    if (roh.startsWith("**")) stuecke.push({ art: "fett", text: roh.slice(2, -2) });
    else if (roh.startsWith("`")) stuecke.push({ art: "code", text: roh.slice(1, -1) });
    else if (roh.startsWith("[")) {
      const m = roh.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      const url = m ? sichereAdresse(m[2]) : null;
      // Eine Adresse, die nicht ins Netz führt, wird nicht zum Link — der
      // Text bleibt stehen, damit nichts verschwindet.
      if (m && url) stuecke.push({ art: "link", text: m[1], url });
      else stuecke.push({ art: "text", text: m ? m[1] : roh });
    } else stuecke.push({ art: "kursiv", text: roh.slice(1, -1) });
    letzte = i + roh.length;
  }
  if (letzte < zeile.length) stuecke.push({ art: "text", text: zeile.slice(letzte) });
  return stuecke;
}

export function zerlegeText(text: string): Block[] {
  const bloecke: Block[] = [];
  const zeilen = text.replace(/\r/g, "").split("\n");
  let i = 0;

  while (i < zeilen.length) {
    const zeile = zeilen[i];

    if (!zeile.trim()) {
      i++;
      continue;
    }

    // Code zwischen Zäunen bleibt, wie er ist.
    if (zeile.trim().startsWith("```")) {
      const inhalt: string[] = [];
      i++;
      while (i < zeilen.length && !zeilen[i].trim().startsWith("```")) inhalt.push(zeilen[i++]);
      i++;
      bloecke.push({ art: "code", text: inhalt.join("\n") });
      continue;
    }

    const kopf = zeile.match(/^(#{1,3})\s+(.+)$/);
    if (kopf) {
      bloecke.push({
        art: "ueberschrift",
        stufe: kopf[1].length as 1 | 2 | 3,
        stuecke: zerlegeZeile(kopf[2].trim()),
      });
      i++;
      continue;
    }

    const punkt = (z: string) => z.match(/^\s*(?:[-*•]|(\d+)[.)])\s+(.+)$/);
    if (punkt(zeile)) {
      const geordnet = Boolean(punkt(zeile)?.[1]);
      const punkte: Stueck[][] = [];
      while (i < zeilen.length && punkt(zeilen[i])) {
        punkte.push(zerlegeZeile((punkt(zeilen[i]) as RegExpMatchArray)[2].trim()));
        i++;
      }
      bloecke.push({ art: "liste", geordnet, punkte });
      continue;
    }

    if (zeile.startsWith(">")) {
      const teile: string[] = [];
      while (i < zeilen.length && zeilen[i].startsWith(">")) {
        teile.push(zeilen[i].replace(/^>\s?/, ""));
        i++;
      }
      bloecke.push({ art: "zitat", stuecke: zerlegeZeile(teile.join(" ").trim()) });
      continue;
    }

    // Ein Absatz reicht bis zur nächsten Leerzeile oder zum nächsten Baustein.
    const teile: string[] = [];
    while (
      i < zeilen.length &&
      zeilen[i].trim() &&
      !/^(#{1,3})\s+/.test(zeilen[i]) &&
      !zeilen[i].trim().startsWith("```") &&
      !zeilen[i].startsWith(">") &&
      !punkt(zeilen[i])
    ) {
      teile.push(zeilen[i].trim());
      i++;
    }
    bloecke.push({ art: "absatz", stuecke: zerlegeZeile(teile.join(" ")) });
  }

  return bloecke;
}
