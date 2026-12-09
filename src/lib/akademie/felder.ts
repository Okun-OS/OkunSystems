import { sichereAdresse } from "./lektion";

/**
 * Felder, aus denen Formulare entstehen.
 *
 * Bibliothekseinträge und Spiele haben dasselbe Problem: Jede Art braucht
 * andere Angaben, und die Verwaltung soll sie ausfüllen können, ohne JSON zu
 * schreiben. Eine Art beschreibt darum ihre Felder — daraus entstehen das
 * Formular und die Prüfung beim Speichern. Was gespeichert ist, wird beim
 * Lesen durch dieselbe Prüfung geschickt: Heraus kommt nur, was die
 * Feldliste kennt.
 */

export type Option = { wert: string; label: string };

/** Eine Spalte in einer Liste von Zeilen. Zeilen können wieder Zeilen enthalten. */
export type Spalte =
  | {
      schluessel: string;
      label: string;
      art: "zeile" | "text" | "ja_nein" | "zahl";
      platzhalter?: string;
    }
  | { schluessel: string; label: string; art: "auswahl"; optionen: readonly Option[] }
  | { schluessel: string; label: string; art: "zeilen"; spalten: readonly Spalte[]; einheit: string };

type Feldbasis = { schluessel: string; label: string; hilfe?: string; platzhalter?: string };

export type Feld =
  | (Feldbasis & { art: "zeile" | "text" | "adresse" | "liste" | "ja_nein" | "zahl" })
  | (Feldbasis & { art: "auswahl"; optionen: readonly Option[] })
  | (Feldbasis & { art: "zeilen"; spalten: readonly Spalte[]; einheit: string });

export type Zeile = { [schluessel: string]: string | boolean | number | Zeile[] };
export type Wert = string | boolean | number | string[] | Zeile[];
export type Daten = Record<string, Wert>;

const ZEILE_MAX = 300;
const TEXT_MAX = 20000;
const LISTE_MAX = 40;
const ZEILEN_MAX = 40;
/** Wie tief Zeilen in Zeilen stecken dürfen. */
const TIEFE_MAX = 3;

function alsZeichen(wert: unknown, max: number): string {
  return typeof wert === "string" ? wert.replace(/\r/g, "").trim().slice(0, max) : "";
}

function alsListe(wert: unknown): string[] {
  const roh = Array.isArray(wert) ? wert : typeof wert === "string" ? wert.split("\n") : [];
  return roh
    .map((x) => alsZeichen(x, ZEILE_MAX).replace(/^[-•]\s*/, ""))
    .filter(Boolean)
    .slice(0, LISTE_MAX);
}

function alsWahl(wert: unknown, optionen: readonly Option[]): string {
  const w = alsZeichen(wert, 60);
  return optionen.some((o) => o.wert === w) ? w : "";
}

function alsJaNein(wert: unknown): boolean {
  return wert === true || wert === "true" || wert === "on" || wert === "ja";
}

/** Eine Zahl — auch mit Komma geschrieben. Was keine ist, zählt als null. */
function alsZahl(wert: unknown): number {
  const zahl =
    typeof wert === "number" ? wert : typeof wert === "string" ? Number(wert.trim().replace(",", ".")) : NaN;
  if (!Number.isFinite(zahl)) return 0;
  return Math.max(-1_000_000_000, Math.min(1_000_000_000, zahl));
}

function alsZeilen(wert: unknown, spalten: readonly Spalte[], tiefe = 1): Zeile[] {
  let roh: unknown = wert;
  if (typeof roh === "string") {
    try {
      roh = JSON.parse(roh);
    } catch {
      roh = [];
    }
  }
  if (!Array.isArray(roh)) return [];
  const zeilen: Zeile[] = [];
  for (const r of roh) {
    if (!r || typeof r !== "object") continue;
    const quelle = r as Record<string, unknown>;
    const zeile: Zeile = {};
    let etwas = false;
    for (const s of spalten) {
      if (s.art === "ja_nein") {
        zeile[s.schluessel] = alsJaNein(quelle[s.schluessel]);
      } else if (s.art === "auswahl") {
        zeile[s.schluessel] = alsWahl(quelle[s.schluessel], s.optionen);
      } else if (s.art === "zahl") {
        zeile[s.schluessel] = alsZahl(quelle[s.schluessel]);
      } else if (s.art === "zeilen") {
        const innen = tiefe < TIEFE_MAX ? alsZeilen(quelle[s.schluessel], s.spalten, tiefe + 1) : [];
        zeile[s.schluessel] = innen;
        if (innen.length > 0) etwas = true;
      } else {
        const text = alsZeichen(quelle[s.schluessel], s.art === "text" ? TEXT_MAX : ZEILE_MAX);
        zeile[s.schluessel] = text;
        if (text) etwas = true;
      }
    }
    // Eine Zeile, in der kein Text steht, ist keine — ein Haken oder eine
    // Zahl allein machen noch keinen Inhalt.
    if (etwas) zeilen.push(zeile);
    if (zeilen.length >= ZEILEN_MAX) break;
  }
  return zeilen;
}

/**
 * Angaben nach einer Feldliste in Form bringen.
 *
 * Für das Speichern und für das Lesen dieselbe Funktion: Was in der
 * Datenbank steht, kann älter sein als die Feldliste, und was aus dem
 * Formular kommt, kann alles sein.
 */
export function leseNachFeldern(felder: readonly Feld[], roh: unknown): Daten {
  let quelle: Record<string, unknown> = {};
  if (typeof roh === "string") {
    try {
      const gelesen: unknown = JSON.parse(roh);
      if (gelesen && typeof gelesen === "object") quelle = gelesen as Record<string, unknown>;
    } catch {
      quelle = {};
    }
  } else if (roh && typeof roh === "object") {
    quelle = roh as Record<string, unknown>;
  }

  const daten: Daten = {};
  for (const f of felder) {
    const w = quelle[f.schluessel];
    if (f.art === "zeile") daten[f.schluessel] = alsZeichen(w, ZEILE_MAX);
    else if (f.art === "text") daten[f.schluessel] = alsZeichen(w, TEXT_MAX);
    else if (f.art === "adresse") daten[f.schluessel] = sichereAdresse(alsZeichen(w, 500)) ?? "";
    else if (f.art === "liste") daten[f.schluessel] = alsListe(w);
    else if (f.art === "ja_nein") daten[f.schluessel] = alsJaNein(w);
    else if (f.art === "zahl") daten[f.schluessel] = alsZahl(w);
    else if (f.art === "auswahl") daten[f.schluessel] = alsWahl(w, f.optionen);
    else if (f.art === "zeilen") daten[f.schluessel] = alsZeilen(w, f.spalten);
  }
  return daten;
}

/** Die Angaben eines Formulars: Jedes Feld kommt mit dem Vorsatz „d_". */
export function leseAusFormular(felder: readonly Feld[], formData: FormData): Daten {
  const roh: Record<string, unknown> = {};
  for (const f of felder) {
    const wert = formData.get(`d_${f.schluessel}`);
    roh[f.schluessel] = typeof wert === "string" ? wert : "";
  }
  return leseNachFeldern(felder, roh);
}

// ——— Zugriffe auf gelesene Angaben — damit niemand raten muss, was drinsteht ———

export function zeichen(daten: Daten | Zeile, schluessel: string): string {
  const w = daten[schluessel];
  return typeof w === "string" ? w : "";
}
export function zahl(daten: Daten | Zeile, schluessel: string): number {
  const w = daten[schluessel];
  return typeof w === "number" && Number.isFinite(w) ? w : 0;
}
export function liste(daten: Daten, schluessel: string): string[] {
  const w = daten[schluessel];
  return Array.isArray(w) ? w.filter((x): x is string => typeof x === "string") : [];
}
export function zeilen(daten: Daten | Zeile, schluessel: string): Zeile[] {
  const w = daten[schluessel];
  return Array.isArray(w) ? w.filter((x): x is Zeile => typeof x === "object" && x !== null) : [];
}
export function jaNein(daten: Daten | Zeile, schluessel: string): boolean {
  return daten[schluessel] === true;
}

export function optionLabel(optionen: readonly Option[], wert: string): string {
  return optionen.find((o) => o.wert === wert)?.label ?? "";
}
