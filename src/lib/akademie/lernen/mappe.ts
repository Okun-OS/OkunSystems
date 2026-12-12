/**
 * Die Arbeitsmappe: ein Dokument aus Bereichen, das Lernende ausfüllen —
 * ein Tagesplan, ein Einarbeitungsplan, ein Projektbriefing.
 *
 * Jeder Bereich ist eine Liste von Einträgen oder eine einzelne Karte, jedes
 * Feld hat eine Art. Regeln prüfen das Ganze und sagen in einem Satz, was
 * nicht aufgeht: zwei Blöcke, die sich überschneiden, ein Puffer, der fehlt,
 * ein Schritt ohne Ansprechperson. Geprüft wird nach festen Regeln — kein
 * Modell liest mit, freie Texte werden angezeigt und exportiert, aber nie
 * bewertet. Die eine Ausnahme ist dokumentiert und mechanisch: Die Regel
 * `woerter` sucht in einem Text nach den Wörtern einer Liste, die in der
 * Mappe selbst steht — sie zählt Treffer, sie versteht nichts.
 */

import { berechne, type Kennzahl } from "./rechner";

export const MAPPE_ENGINE = 1;

export type Feldart = "text" | "lang" | "zahl" | "wahl" | "zeit" | "datum" | "haken" | "farbe";

export type Feld = {
  key: string;
  label: string;
  art: Feldart;
  /** Für `wahl`: die erlaubten Werte. */
  optionen?: string[];
  einheit?: string;
  min?: number;
  max?: number;
  schritt?: number;
  pflicht?: boolean;
  hilfe?: string;
  platzhalter?: string;
};

export type Bereich = {
  id: string;
  titel: string;
  beschreibung?: string;
  /** `liste`: beliebig viele Einträge. `karte`: genau einer. */
  art: "liste" | "karte";
  felder: Feld[];
  /** Wie ein Eintrag heißt („Aufgabe“, „Schritt“) — für Knöpfe und Befunde. */
  eintrag?: string;
  hoechstens?: number;
};

export type Wert = string | number | boolean | null;
export type Zeile = Record<string, Wert>;
export type Zustand = Record<string, Zeile[]>;

export const TEXT_MAX = 160;
export const LANG_MAX = 1200;
export const ZEILEN_MAX = 24;

// ——— Zeit ———

/** „09:30“ → 570. Was keine Uhrzeit ist, ist `null`. */
export function minuten(zeit: unknown): number | null {
  if (typeof zeit !== "string") return null;
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(zeit.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** 570 → „09:30“. */
export function alsUhrzeit(min: number): string {
  const m = Math.max(0, Math.min(24 * 60 - 1, Math.round(min)));
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** 110 → „1 Std. 50 Min.“ */
export function alsDauer(min: number): string {
  const m = Math.round(min);
  if (m < 60) return `${m} Min.`;
  return m % 60 === 0 ? `${m / 60} Std.` : `${Math.floor(m / 60)} Std. ${m % 60} Min.`;
}

/** Ein Tag, den es gibt: „2026-02-30“ sieht aus wie ein Datum, ist aber keines. */
const istDatum = (t: string) => {
  const m = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.exec(t);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
};

// ——— Werte lesen ———

/** Einen rohen Wert in die Art seines Feldes bringen. Was nicht passt, wird leer — nie ein Fehler. */
export function alsWert(feld: Feld, roh: unknown): Wert {
  switch (feld.art) {
    case "haken":
      return roh === true;
    case "zahl": {
      if (roh === null || roh === undefined || roh === "") return null;
      const n = typeof roh === "number" ? roh : Number(String(roh).trim().replace(",", "."));
      if (!Number.isFinite(n)) return null;
      return Math.min(feld.max ?? Number.MAX_SAFE_INTEGER, Math.max(feld.min ?? 0, n));
    }
    case "wahl":
      return typeof roh === "string" && (feld.optionen ?? []).includes(roh) ? roh : null;
    case "zeit":
      return typeof roh === "string" && minuten(roh) !== null ? alsUhrzeit(minuten(roh)!) : null;
    case "datum":
      return typeof roh === "string" && istDatum(roh.trim()) ? roh.trim() : null;
    case "farbe":
      return typeof roh === "string" && /^#[0-9a-f]{6}$/i.test(roh.trim()) ? roh.trim().toLowerCase() : null;
    case "lang":
      return typeof roh === "string" ? roh.slice(0, LANG_MAX) : "";
    default:
      return typeof roh === "string" ? roh.slice(0, TEXT_MAX) : "";
  }
}

/** Ein leerer Eintrag eines Bereichs. */
export function leereZeile(bereich: Bereich): Zeile {
  return Object.fromEntries(bereich.felder.map((f) => [f.key, alsWert(f, undefined)]));
}

const leseZeile = (bereich: Bereich, roh: unknown): Zeile => {
  const o = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : {};
  return Object.fromEntries(bereich.felder.map((f) => [f.key, alsWert(f, o[f.key])]));
};

/** Wie viele Einträge ein Bereich höchstens hat. */
export const obergrenze = (bereich: Bereich): number => (bereich.art === "karte" ? 1 : Math.min(ZEILEN_MAX, bereich.hoechstens ?? ZEILEN_MAX));

/**
 * Einen gespeicherten oder vorbereiteten Zustand lesen: Unbekanntes fällt
 * weg, jedes Feld kommt in seine Art, eine Karte hat genau einen Eintrag.
 * Fehlt ein Bereich, gilt `sonst`.
 */
export function leseZustand(bereiche: Bereich[], roh: unknown, sonst?: Zustand): Zustand {
  const o = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : {};
  return Object.fromEntries(
    bereiche.map((b) => {
      const quelle = Array.isArray(o[b.id]) ? (o[b.id] as unknown[]) : (sonst?.[b.id] ?? []);
      const zeilen = quelle.slice(0, obergrenze(b)).map((z) => leseZeile(b, z));
      return [b.id, b.art === "karte" && zeilen.length === 0 ? [leereZeile(b)] : zeilen];
    })
  );
}

/** Ist ein Wert ausgefüllt? Ein Haken zählt nur gesetzt, ein Text nur mit Inhalt. */
export function gefuellt(w: Wert | undefined): boolean {
  if (w === null || w === undefined || w === false) return false;
  if (typeof w === "string") return w.trim() !== "";
  return true;
}

// ——— Bedingungen ———

/** Eine Bedingung an ein Feld; mit `und` kommt eine zweite an ein weiteres Feld dazu. */
export type Bedingung = { feld: string; ist?: Wert; nicht?: Wert; gefuellt?: boolean; und?: Bedingung };

/** Trifft eine Bedingung auf einen Eintrag zu? Ohne Bedingung immer. */
export function trifft(b: Bedingung | undefined, zeile: Zeile): boolean {
  if (!b) return true;
  const w = zeile[b.feld] ?? null;
  if (b.gefuellt !== undefined && gefuellt(w) !== b.gefuellt) return false;
  if (b.ist !== undefined && w !== b.ist) return false;
  if (b.nicht !== undefined && w === b.nicht) return false;
  return b.und ? trifft(b.und, zeile) : true;
}

// ——— Regeln ———

type Regelkopf = { id: string; bereich: string; meldung: string; stufe?: "fehler" | "hinweis" };

export type Regel =
  /** Einträge, auf die `wenn` zutrifft, brauchen `feld` — oder, wenn genannt, stattdessen `oder`. */
  | (Regelkopf & { art: "braucht"; feld: string; oder?: string; wenn?: Bedingung })
  /**
   * Einträge, auf die `wenn` zutrifft, gelten am Stichwert: Er liegt zwischen
   * `von` und `bis` des Eintrags; ein leeres Ende ist offen. Der Stichwert steht
   * im Feld eines anderen Bereichs — etwa der Monat, nach dem gefragt wird.
   * Einträge ganz ohne `von` und `bis` meldet diese Regel nicht.
   */
  | (Regelkopf & { art: "gilt"; von: string; bis: string; name?: string; stich: { bereich: string; feld: string }; wenn?: Bedingung })
  /** Zwei Farben eines Eintrags stehen im Kontrast von mindestens … zu eins (nach WCAG 2). Fehlt eine Farbe, schweigt die Regel. */
  | (Regelkopf & { art: "kontrast"; vorder: string; hinter: string; mindestens: number; wenn?: Bedingung })
  /**
   * Ein Text gegen eine Wortliste, die in einem anderen Bereich der Mappe steht:
   * `verboten` meldet jedes Wort der Liste, das im Text vorkommt; `verlangt`
   * meldet einen Text, in dem keines vorkommt. Gesucht werden ganze Wörter;
   * Groß- und Kleinschreibung zählt nur bei Einträgen, deren Haken `genau` gesetzt ist.
   * Leere Texte und eine leere Liste meldet die Regel nicht.
   */
  | (Regelkopf & { art: "woerter"; feld: string; name?: string; modus: "verboten" | "verlangt"; liste: Wortliste; wenn?: Bedingung })
  /**
   * Einträge, auf die `wenn` zutrifft, brauchen Belege aus einem anderen Bereich:
   * mindestens so viele Einträge dort, deren Feld denselben Wert trägt wie `feld`
   * hier — und, wenn `quellen` genannt ist, aus so vielen verschiedenen Quellen
   * (ein Feld dort, etwa das Gespräch). Ein Eintrag ohne Wert in `feld` wird nicht
   * gemeldet; dafür gibt es `braucht`.
   */
  | (Regelkopf & { art: "stuetze"; feld: string; name?: string; in: Belegquelle; mindestens: number; quellen?: number; wenn?: Bedingung })
  /** Wie viele Einträge es gibt (auf die `wenn` zutrifft). */
  | (Regelkopf & { art: "anzahl"; wenn?: Bedingung; mindestens?: number; hoechstens?: number })
  /** Die Summe eines Zahlenfeldes. */
  | (Regelkopf & { art: "summe"; feld: string; wenn?: Bedingung; mindestens?: number; hoechstens?: number })
  /** Kein Wert doppelt. */
  | (Regelkopf & { art: "eindeutig"; feld: string })
  /**
   * Blöcke mit Beginn und Dauer: Sie liegen im Fenster `von`–`bis`, überschneiden
   * sich nicht, und zwischen zwei Blöcken, auf die `pufferWenn` zutrifft, liegen
   * mindestens `puffer` Minuten. Die Meldung ist der Satz für den ganzen Plan;
   * jeder einzelne Befund sagt zusätzlich, welche Blöcke es trifft.
   */
  | (Regelkopf & { art: "zeitplan"; start: string; dauer: string; name: string; von?: string; bis?: string; puffer?: number; pufferWenn?: Bedingung })
  /** Einträge, auf die `wenn` zutrifft, beginnen frühestens um … und enden spätestens um …. */
  | (Regelkopf & { art: "zeitfenster"; start: string; dauer: string; name: string; wenn: Bedingung; fruehestens?: string; spaetestens?: string })
  /** Ein eingeplanter Eintrag endet spätestens zu der Uhrzeit, die in seinem Feld `frist` steht. */
  | (Regelkopf & { art: "frist"; start: string; dauer: string; name: string; frist: string });

/** Wo die Belege stehen: ein Bereich mit einer Liste, das Feld mit dem gemeinsamen Wert, wahlweise das Feld mit der Quelle und eine Bedingung an die Einträge. */
export type Belegquelle = { bereich: string; feld: string; quelle?: string; nur?: Bedingung };

/** Woher die Wörter kommen: ein Bereich mit einer Liste, das Feld mit dem Wort, wahlweise der Haken „genau“ und eine Bedingung an die Einträge. */
export type Wortliste = { bereich: string; feld: string; genau?: string; nur?: Bedingung };

export type Befund = { regel: string; stufe: "fehler" | "hinweis"; bereich: string; text: string; zeilen: number[] };

export type Block = { zeile: number; name: string; von: number; bis: number };

/** Die Einträge eines Bereichs, die Beginn und Dauer haben — in der Reihenfolge der Uhr. */
export function bloecke(zeilen: Zeile[], start: string, dauer: string, name: string): Block[] {
  return zeilen
    .flatMap((z, i) => {
      const von = minuten(z[start]);
      const d = typeof z[dauer] === "number" ? (z[dauer] as number) : null;
      return von !== null && d !== null && d > 0 ? [{ zeile: i, name: (typeof z[name] === "string" && (z[name] as string).trim()) || `Eintrag ${i + 1}`, von, bis: von + d }] : [];
    })
    .sort((a, b) => a.von - b.von || a.zeile - b.zeile);
}

const spanne = (b: Block) => `${alsUhrzeit(b.von)}–${alsUhrzeit(b.bis)}`;

// ——— Farben und Kontrast ———

/** Die relative Helligkeit einer Farbe nach WCAG 2 — 0 ist Schwarz, 1 ist Weiß. */
export function helligkeit(hex: unknown): number | null {
  if (typeof hex !== "string") return null;
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  if (!m) return null;
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => {
    const c = parseInt(x, 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Das Kontrastverhältnis zweier Farben nach WCAG 2 — von 1 (gleich) bis 21 (Schwarz auf Weiß). */
export function kontrast(a: unknown, b: unknown): number | null {
  const x = helligkeit(a);
  const y = helligkeit(b);
  if (x === null || y === null) return null;
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** 4.54 → „4,5:1“ — abgerundet, damit „4,5:1“ nie dasteht, wenn es knapp darunter liegt. */
export const alsKontrast = (k: number): string => `${(Math.floor(k * 10 + 1e-9) / 10).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}:1`;

// ——— Wörter in einem Text ———

export type Wort = { wort: string; genau: boolean };
export type Fundstelle = { wort: string; von: number; bis: number };

/** Die Wörter einer Liste aus dem Stand: ohne leere, ohne doppelte. */
export function wortliste(liste: Wortliste, zustand: Zustand): Wort[] {
  const gesehen = new Set<string>();
  return (zustand[liste.bereich] ?? []).flatMap((z) => {
    const wort = typeof z[liste.feld] === "string" ? (z[liste.feld] as string).trim() : "";
    const genau = liste.genau ? z[liste.genau] === true : false;
    const schluessel = `${genau ? wort : wort.toLocaleLowerCase("de-DE")}|${genau}`;
    if (!wort || !trifft(liste.nur, z) || gesehen.has(schluessel)) return [];
    gesehen.add(schluessel);
    return [{ wort, genau }];
  });
}

/**
 * Wo die Wörter im Text stehen — als ganze Wörter (oder Wortfolgen): „beste“
 * trifft „die beste Lösung“, nicht „Bestellung“. Ohne `genau` zählt Groß- und
 * Kleinschreibung nicht. Überlappende Treffer zählen einmal; die Reihenfolge
 * ist die des Textes.
 */
export function fundstellen(text: string, woerter: Wort[]): Fundstelle[] {
  const funde: Fundstelle[] = [];
  for (const w of woerter) {
    const muster = w.wort.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    if (!muster) continue;
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${muster}(?![\\p{L}\\p{N}])`, w.genau ? "gu" : "giu");
    for (const m of text.matchAll(re)) funde.push({ wort: w.wort, von: m.index, bis: m.index + m[0].length });
  }
  funde.sort((a, b) => a.von - b.von || b.bis - a.bis);
  const aus: Fundstelle[] = [];
  for (const f of funde) if (aus.length === 0 || f.von >= aus[aus.length - 1].bis) aus.push(f);
  return aus;
}

// ——— Gültigkeit: von … bis ———

/**
 * Wo ein Wert auf der Skala seines Feldes steht — eine Auswahl nach der
 * Reihenfolge ihrer Möglichkeiten, eine Zahl als sie selbst, eine Uhrzeit in
 * Minuten, ein Datum in Tagen. Leer oder unbekannt: `null`.
 */
export function stelle(feld: Feld | undefined, w: Wert | undefined): number | null {
  if (!feld || !gefuellt(w)) return null;
  if (feld.art === "wahl") {
    const i = (feld.optionen ?? []).indexOf(String(w));
    return i < 0 ? null : i;
  }
  if (feld.art === "zahl") return typeof w === "number" ? w : null;
  if (feld.art === "zeit") return minuten(w);
  if (feld.art === "datum") {
    const t = Date.parse(`${String(w)}T00:00:00Z`);
    return Number.isNaN(t) ? null : Math.round(t / 86400000);
  }
  return null;
}

/** Ein Eintrag mit seiner Gültigkeit. `gilt` ist `null`, solange der Stichwert fehlt oder der Eintrag weder Anfang noch Ende hat. */
export type Spanne = { zeile: number; name: string; von: number | null; bis: number | null; gilt: boolean | null };

/** Die Gültigkeit der Einträge eines Bereichs am Stichwert. */
export function spannen(bereich: Bereich, zeilen: Zeile[], von: string, bis: string, name: string | undefined, stich: number | null): Spanne[] {
  const fVon = bereich.felder.find((f) => f.key === von);
  const fBis = bereich.felder.find((f) => f.key === bis);
  return zeilen.map((z, i) => {
    const a = stelle(fVon, z[von]);
    const b = stelle(fBis, z[bis]);
    const titel = (name && typeof z[name] === "string" && (z[name] as string).trim()) || (bereich.art === "karte" ? bereich.titel : `${bereich.eintrag ?? "Eintrag"} ${i + 1}`);
    return { zeile: i, name: titel, von: a, bis: b, gilt: stich === null || (a === null && b === null) ? null : (a === null || a <= stich) && (b === null || stich <= b) };
  });
}

/** Alle Regeln prüfen. Leere Liste heißt: Der Stand geht auf. */
export function pruefe(bereiche: Bereich[], regeln: Regel[], zustand: Zustand): Befund[] {
  const aus: Befund[] = [];
  // Pflichtfelder sind Regeln, die niemand schreiben muss.
  for (const b of bereiche) {
    for (const f of b.felder.filter((x) => x.pflicht)) {
      const leer = (zustand[b.id] ?? []).flatMap((z, i) => (gefuellt(z[f.key]) ? [] : [i]));
      if (leer.length) aus.push({ regel: `pflicht:${b.id}.${f.key}`, stufe: "fehler", bereich: b.id, text: b.art === "karte" ? `„${f.label}“ fehlt.` : `„${f.label}“ fehlt bei ${leer.length === 1 ? `${b.eintrag ?? "Eintrag"} ${leer[0] + 1}` : `${leer.length} Einträgen`}.`, zeilen: leer });
    }
  }
  for (const r of regeln) {
    const zeilen = zustand[r.bereich] ?? [];
    const stufe = r.stufe ?? "fehler";
    const melde = (text: string, betroffen: number[]) => aus.push({ regel: r.id, stufe, bereich: r.bereich, text, zeilen: betroffen });
    if (r.art === "braucht") {
      const leer = zeilen.flatMap((z, i) => (trifft(r.wenn, z) && !gefuellt(z[r.feld]) && !(r.oder !== undefined && gefuellt(z[r.oder])) ? [i] : []));
      if (leer.length) melde(r.meldung, leer);
    } else if (r.art === "gilt") {
      const b = bereiche.find((x) => x.id === r.bereich);
      const woher = bereiche.find((x) => x.id === r.stich.bereich);
      const stich = stelle(woher?.felder.find((f) => f.key === r.stich.feld), zustand[r.stich.bereich]?.[0]?.[r.stich.feld]);
      if (b && stich !== null) {
        const fVon = b.felder.find((f) => f.key === r.von)!;
        const fBis = b.felder.find((f) => f.key === r.bis)!;
        for (const sp of spannen(b, zeilen, r.von, r.bis, r.name, stich)) {
          if (sp.gilt !== false || !trifft(r.wenn, zeilen[sp.zeile])) continue;
          const grund = sp.von !== null && stich < sp.von ? `erst ab ${alsText(fVon, zeilen[sp.zeile][r.von])}` : `nur bis ${alsText(fBis, zeilen[sp.zeile][r.bis])}`;
          melde(r.name ? `„${sp.name}“ gilt ${grund}. ${r.meldung}` : `Gilt ${grund}. ${r.meldung}`, [sp.zeile]);
        }
      }
    } else if (r.art === "kontrast") {
      zeilen.forEach((z, i) => {
        const k = trifft(r.wenn, z) ? kontrast(z[r.vorder], z[r.hinter]) : null;
        if (k !== null && k < r.mindestens) melde(`${r.meldung} (Kontrast ${alsKontrast(k)}, gebraucht ${alsKontrast(r.mindestens)})`, [i]);
      });
    } else if (r.art === "woerter") {
      const woerter = wortliste(r.liste, zustand);
      const b = bereiche.find((x) => x.id === r.bereich);
      zeilen.forEach((z, i) => {
        const text = typeof z[r.feld] === "string" ? (z[r.feld] as string) : "";
        if (!text.trim() || woerter.length === 0 || !trifft(r.wenn, z)) return;
        const name = (r.name && typeof z[r.name] === "string" && (z[r.name] as string).trim()) || (b?.art === "karte" ? b.titel : `${b?.eintrag ?? "Eintrag"} ${i + 1}`);
        const funde = [...new Set(fundstellen(text, woerter).map((f) => text.slice(f.von, f.bis)))];
        if (r.modus === "verboten" && funde.length) melde(`„${name}“ enthält ${funde.map((f) => `„${f}“`).join(", ")}. ${r.meldung}`, [i]);
        if (r.modus === "verlangt" && funde.length === 0) melde(`„${name}“: ${r.meldung}`, [i]);
      });
    } else if (r.art === "anzahl") {
      const treffer = zeilen.flatMap((z, i) => (trifft(r.wenn, z) ? [i] : []));
      if ((r.mindestens !== undefined && treffer.length < r.mindestens) || (r.hoechstens !== undefined && treffer.length > r.hoechstens)) melde(r.meldung, r.hoechstens !== undefined && treffer.length > r.hoechstens ? treffer : []);
    } else if (r.art === "summe") {
      const treffer = zeilen.flatMap((z, i) => (trifft(r.wenn, z) && typeof z[r.feld] === "number" ? [i] : []));
      const summe = treffer.reduce((a, i) => a + (zeilen[i][r.feld] as number), 0);
      if ((r.mindestens !== undefined && summe < r.mindestens) || (r.hoechstens !== undefined && summe > r.hoechstens)) melde(r.meldung, r.hoechstens !== undefined && summe > r.hoechstens ? treffer : []);
    } else if (r.art === "eindeutig") {
      const gesehen = new Map<string, number[]>();
      zeilen.forEach((z, i) => {
        const w = z[r.feld];
        if (!gefuellt(w)) return;
        const k = String(w).trim().toLocaleLowerCase("de-DE");
        gesehen.set(k, [...(gesehen.get(k) ?? []), i]);
      });
      const doppelt = [...gesehen.values()].filter((v) => v.length > 1).flat();
      if (doppelt.length) melde(r.meldung, doppelt.sort((a, b) => a - b));
    } else if (r.art === "zeitplan") {
      const plan = bloecke(zeilen, r.start, r.dauer, r.name);
      const von = minuten(r.von);
      const bis = minuten(r.bis);
      for (const b of plan) {
        if ((von !== null && b.von < von) || (bis !== null && b.bis > bis)) melde(`„${b.name}“ (${spanne(b)}) liegt außerhalb von ${r.von ?? "…"}–${r.bis ?? "…"}.`, [b.zeile]);
      }
      // Jedes Paar, nicht nur Nachbarn: Ein langer Block kann mehrere spätere überdecken.
      for (let i = 0; i < plan.length; i++) {
        for (let j = i + 1; j < plan.length; j++) {
          const a = plan[i];
          const b = plan[j];
          if (b.von < a.bis) melde(`„${a.name}“ (${spanne(a)}) und „${b.name}“ (${spanne(b)}) überschneiden sich.`, [a.zeile, b.zeile].sort((x, y) => x - y));
        }
      }
      if (r.puffer) {
        // Der Puffer gilt zwischen aufeinanderfolgenden Blöcken, auf die die Bedingung zutrifft — was dazwischen liegt, zählt nicht als Pause.
        const mit = plan.filter((b) => trifft(r.pufferWenn, zeilen[b.zeile]));
        for (let i = 0; i + 1 < mit.length; i++) {
          const a = mit[i];
          const b = mit[i + 1];
          const luft = b.von - a.bis;
          if (luft >= 0 && luft < r.puffer) melde(`Zwischen „${a.name}“ (bis ${alsUhrzeit(a.bis)}) und „${b.name}“ (ab ${alsUhrzeit(b.von)}) ${luft === 0 ? "liegt kein Puffer" : `liegen nur ${luft} Minuten`} — gebraucht werden ${r.puffer}.`, [a.zeile, b.zeile].sort((x, y) => x - y));
        }
      }
    } else if (r.art === "stuetze") {
      const hier = bereiche.find((x) => x.id === r.bereich);
      zeilen.forEach((z, i) => {
        if (!trifft(r.wenn, z) || !gefuellt(z[r.feld])) return;
        const { belege, quellen } = belegeFuer(z[r.feld], r.in, zustand);
        if (belege.length >= r.mindestens && (r.quellen === undefined || quellen >= r.quellen)) return;
        const name = r.name && gefuellt(z[r.name]) ? `„${z[r.name]}“` : `${hier?.eintrag ?? "Eintrag"} ${i + 1}`;
        const zahl = belege.length === 0 ? "keinen Beleg" : belege.length === 1 ? "einen Beleg" : `${belege.length} Belege`;
        const woher = r.in.quelle && belege.length > 0 ? ` aus ${quellen === 1 ? "einer Quelle" : `${quellen} Quellen`}` : "";
        melde(`${name} hat ${zahl}${woher}. ${r.meldung}`, [i]);
      });
    } else if (r.art === "zeitfenster") {
      const frueh = minuten(r.fruehestens);
      const spaet = minuten(r.spaetestens);
      for (const b of bloecke(zeilen, r.start, r.dauer, r.name)) {
        if (!trifft(r.wenn, zeilen[b.zeile])) continue;
        if ((frueh !== null && b.von < frueh) || (spaet !== null && b.bis > spaet)) melde(`„${b.name}“ (${spanne(b)}): ${r.meldung}`, [b.zeile]);
      }
    } else if (r.art === "frist") {
      for (const b of bloecke(zeilen, r.start, r.dauer, r.name)) {
        const frist = minuten(zeilen[b.zeile][r.frist]);
        if (frist !== null && b.bis > frist) melde(`„${b.name}“ endet um ${alsUhrzeit(b.bis)} — die Frist ist ${alsUhrzeit(frist)}.`, [b.zeile]);
      }
    }
  }
  return aus;
}

// ——— Belege ———

export type Beleg = { zeile: number; text: string; quelle: string | null };

/** Die Einträge eines anderen Bereichs, die denselben Wert tragen — und aus wie vielen verschiedenen Quellen sie stammen. */
export function belegeFuer(wert: Wert | undefined, quelle: Belegquelle, zustand: Zustand, text?: string): { belege: Beleg[]; quellen: number } {
  if (!gefuellt(wert)) return { belege: [], quellen: 0 };
  const belege = (zustand[quelle.bereich] ?? []).flatMap((z, i) =>
    z[quelle.feld] === wert && trifft(quelle.nur, z) ? [{ zeile: i, text: text && gefuellt(z[text]) ? String(z[text]) : `Eintrag ${i + 1}`, quelle: quelle.quelle && gefuellt(z[quelle.quelle]) ? String(z[quelle.quelle]) : null }] : []
  );
  return { belege, quellen: quelle.quelle ? new Set(belege.map((b) => b.quelle).filter((q) => q !== null)).size : belege.length };
}

/** Das Bild der Belege: je Eintrag eines Bereichs die Einträge eines anderen, die denselben Wert tragen. */
export type Belegbild = { bereich: string; feld: string; name: string; in: { bereich: string; feld: string; name: string; quelle?: string } };

export type Beleggruppe = { zeile: number; name: string; wert: string | null; belege: Beleg[]; quellen: number };

/**
 * Ordnet die Belege zu: je Eintrag (etwa je Hypothese) die Belege mit demselben
 * Wert; dazu, was noch keinem Eintrag zugeordnet ist — weil sein Feld leer ist
 * oder weil kein Eintrag diesen Wert trägt.
 */
export function belegbild(bild: Belegbild, zustand: Zustand): { gruppen: Beleggruppe[]; offen: Beleg[]; ohneEintrag: { wert: string; belege: Beleg[] }[] } {
  const zeilen = zustand[bild.bereich] ?? [];
  const dort = zustand[bild.in.bereich] ?? [];
  const gruppen: Beleggruppe[] = zeilen.map((z, i) => {
    const w = z[bild.feld];
    const { belege, quellen } = belegeFuer(w, bild.in, zustand, bild.in.name);
    return { zeile: i, name: gefuellt(z[bild.name]) ? String(z[bild.name]) : `Eintrag ${i + 1}`, wert: gefuellt(w) ? String(w) : null, belege, quellen };
  });
  const beleg = (z: Zeile, i: number): Beleg => ({ zeile: i, text: gefuellt(z[bild.in.name]) ? String(z[bild.in.name]) : `Eintrag ${i + 1}`, quelle: bild.in.quelle && gefuellt(z[bild.in.quelle]) ? String(z[bild.in.quelle]) : null });
  const offen = dort.flatMap((z, i) => (gefuellt(z[bild.in.feld]) ? [] : [beleg(z, i)]));
  const vergeben = new Set(zeilen.map((z) => z[bild.feld]).filter(gefuellt));
  const frei = new Map<string, Beleg[]>();
  dort.forEach((z, i) => {
    const w = z[bild.in.feld];
    if (!gefuellt(w) || vergeben.has(w)) return;
    frei.set(String(w), [...(frei.get(String(w)) ?? []), beleg(z, i)]);
  });
  return { gruppen, offen, ohneEintrag: [...frei.entries()].map(([wert, belege]) => ({ wert, belege })) };
}

// ——— Tafel ———

/**
 * Die Tafel als Bild: die Einträge einer Liste, in Spalten gelegt nach dem Wert
 * eines Auswahlfeldes. Eine Spalte kann mehrere Werte aufnehmen, und ein Wert kann
 * in mehreren Spalten stehen — etwa „dauerhaft gespeichert“ in „heute im Kontext“
 * und in „im nächsten Vorgang“. Wahlweise summiert jede Spalte ein Zahlenfeld und
 * hat dafür eine Obergrenze.
 */
export type Tafelbild = {
  bereich: string;
  feld: string;
  name: string;
  summe?: { feld: string; einheit: string };
  spalten: { id: string; titel: string; beschreibung?: string; werte: string[]; hoechstens?: number; leer?: string }[];
};

export type Tafelkarte = { zeile: number; name: string; wert: string | null; zahl: number | null };
export type Tafelspalte = { id: string; titel: string; beschreibung?: string; leer?: string; karten: Tafelkarte[]; summe: number | null; hoechstens: number | null; ueber: boolean };

/** Legt die Einträge in ihre Spalten; was noch keinen Wert hat, bleibt daneben liegen. */
export function tafelbild(bild: Tafelbild, zustand: Zustand): { spalten: Tafelspalte[]; offen: Tafelkarte[] } {
  const karten: Tafelkarte[] = (zustand[bild.bereich] ?? []).map((z, i) => ({
    zeile: i,
    name: gefuellt(z[bild.name]) ? String(z[bild.name]) : `Eintrag ${i + 1}`,
    wert: gefuellt(z[bild.feld]) ? String(z[bild.feld]) : null,
    zahl: bild.summe && typeof z[bild.summe.feld] === "number" ? (z[bild.summe.feld] as number) : null,
  }));
  const spalten = bild.spalten.map((s) => {
    const hier = karten.filter((k) => k.wert !== null && s.werte.includes(k.wert));
    const summe = bild.summe ? hier.reduce((a, k) => a + (k.zahl ?? 0), 0) : null;
    const hoechstens = bild.summe && s.hoechstens !== undefined ? s.hoechstens : null;
    return { id: s.id, titel: s.titel, beschreibung: s.beschreibung, leer: s.leer, karten: hier, summe, hoechstens, ueber: summe !== null && hoechstens !== null && summe > hoechstens };
  });
  return { spalten, offen: karten.filter((k) => k.wert === null) };
}

/** Prüft die Beschreibung einer Tafel gegen die Bereiche: Liste, Auswahlfeld, Namen, Summe — und dass keine Möglichkeit ohne Spalte bleibt. */
export function pruefeTafel(bereiche: Bereich[], bild: Tafelbild): string[] {
  const f: string[] = [];
  const b = bereiche.find((x) => x.id === bild.bereich);
  if (!b || b.art !== "liste") return ["Die Tafel braucht einen Bereich mit einer Liste."];
  const feld = b.felder.find((x) => x.key === bild.feld);
  if (!feld || feld.art !== "wahl") f.push("Die Tafel ordnet nach einem Feld der Art „wahl“.");
  if (!b.felder.some((x) => x.key === bild.name && x.art === "text")) f.push("Der Name muss ein Feld der Art „text“ sein.");
  if (bild.summe && !b.felder.some((x) => x.key === bild.summe!.feld && x.art === "zahl")) f.push("Die Summe braucht ein Feld der Art „zahl“.");
  const ids = new Set<string>();
  const optionen = feld?.optionen ?? [];
  for (const s of bild.spalten) {
    if (ids.has(s.id)) f.push(`Die Spalte „${s.id}“ gibt es zweimal.`);
    ids.add(s.id);
    for (const w of s.werte) if (feld && !optionen.includes(w)) f.push(`Spalte „${s.titel}“: „${w}“ ist keine Möglichkeit von „${feld.label}“.`);
    if (s.hoechstens !== undefined && !bild.summe) f.push(`Spalte „${s.titel}“: Eine Obergrenze braucht eine Summe.`);
  }
  for (const o of optionen) if (!bild.spalten.some((s) => s.werte.includes(o))) f.push(`„${o}“ steht in keiner Spalte — Einträge mit diesem Wert verschwänden von der Tafel.`);
  return f;
}

// ——— Größen und Kennzahlen ———

/** Eine Zahl, die aus dem Stand gezählt oder summiert wird — der Stoff für Kennzahlen. */
export type Groesse = { key: string; bereich: string; art: "anzahl" | "summe" | "kontrast"; feld?: string; /** Für `kontrast`: die zweite Farbe. */ gegen?: string; wenn?: Bedingung; /** Nur Einträge mit Beginn und Dauer zählen (eingeplant) — oder gerade die ohne. */ geplant?: { start: string; dauer: string; ist: boolean } };

/** Die Größen eines Stands. */
export function groessen(liste: Groesse[], zustand: Zustand): Record<string, number> {
  return Object.fromEntries(
    liste.map((g) => {
      const zeilen = (zustand[g.bereich] ?? []).filter((z) => {
        if (!trifft(g.wenn, z)) return false;
        if (!g.geplant) return true;
        const drin = minuten(z[g.geplant.start]) !== null && typeof z[g.geplant.dauer] === "number" && (z[g.geplant.dauer] as number) > 0;
        return drin === g.geplant.ist;
      });
      // Der Kontrast des ersten passenden Eintrags; 0, solange eine der beiden Farben fehlt.
      if (g.art === "kontrast") return [g.key, (zeilen[0] && g.feld && g.gegen ? kontrast(zeilen[0][g.feld], zeilen[0][g.gegen]) : null) ?? 0];
      return [g.key, g.art === "anzahl" ? zeilen.length : zeilen.reduce((a, z) => a + (g.feld && typeof z[g.feld] === "number" ? (z[g.feld] as number) : 0), 0)];
    })
  );
}

/** Die Kennzahlen eines Stands: Größen und feste Werte gehen als Eingaben in die Formeln des Rechners. */
export function kennzahlenVon(liste: Groesse[], fest: Record<string, number>, kennzahlen: Kennzahl[], zustand: Zustand): { werte: Record<string, number>; ergebnisse: Record<string, number | null> } {
  const werte = { ...fest, ...groessen(liste, zustand) };
  return { werte, ergebnisse: berechne(kennzahlen, werte) };
}

// ——— Export ———

const zelle = (t: string) => t.replace(/\|/g, "/").replace(/\s*\n\s*/g, " ").trim();

/** Ein Wert, wie er im Dokument steht. */
export function alsText(feld: Feld, w: Wert | undefined): string {
  if (feld.art === "haken") return w === true ? "ja" : "nein";
  if (!gefuellt(w)) return "—";
  if (feld.art === "zahl") return `${(w as number).toLocaleString("de-DE")}${feld.einheit ? ` ${feld.einheit}` : ""}`;
  if (feld.art === "datum") {
    const [j, m, t] = String(w).split("-");
    return `${t}.${m}.${j}`;
  }
  return String(w).trim();
}

export type Dokument = { titel: string; bereiche: Bereich[]; zustand: Zustand; befunde: Befund[]; kennzahlen?: { label: string; text: string }[]; /** Die Tafel, wie sie auf der Seite steht: je Spalte ihre Einträge und, wenn gezählt wird, die Summe. */ tafel?: { titel: string; einheit?: string; spalten: Tafelspalte[]; offen: Tafelkarte[] }; hinweise: string[]; datum: string };

/** Die Mappe als Markdown zum Mitnehmen: jeder Bereich, die Kennzahlen, was offen ist, und die Hinweise. */
export function alsDokument(d: Dokument): string {
  const z: string[] = [`# ${zelle(d.titel)}`, "", `Stand: ${d.datum}`];
  for (const b of d.bereiche) {
    const zeilen = d.zustand[b.id] ?? [];
    z.push("", `## ${b.titel}`, "");
    if (b.art === "karte") {
      for (const f of b.felder) z.push(`- **${f.label}:** ${alsText(f, zeilen[0]?.[f.key]).replace(/\s*\n\s*/g, " ")}`);
    } else if (zeilen.length === 0) {
      z.push("Keine Einträge.");
    } else {
      z.push(`| Nr. | ${b.felder.map((f) => zelle(f.label)).join(" | ")} |`, `| --- | ${b.felder.map(() => "---").join(" | ")} |`);
      zeilen.forEach((zeile, i) => z.push(`| ${i + 1} | ${b.felder.map((f) => zelle(alsText(f, zeile[f.key]))).join(" | ")} |`));
    }
  }
  if (d.tafel) {
    const einheit = d.tafel.einheit ? ` ${d.tafel.einheit}` : "";
    z.push("", `## ${zelle(d.tafel.titel)}`, "");
    for (const s of d.tafel.spalten) {
      const summe = s.summe === null ? "" : ` — ${s.summe.toLocaleString("de-DE")}${s.hoechstens === null ? "" : ` von höchstens ${s.hoechstens.toLocaleString("de-DE")}`}${einheit}${s.ueber ? " (zu viel)" : ""}`;
      z.push(`- **${zelle(s.titel)}**${summe}: ${s.karten.length === 0 ? "nichts" : s.karten.map((k) => zelle(k.name)).join("; ")}`);
    }
    if (d.tafel.offen.length) z.push(`- **Noch nicht zugeordnet:** ${d.tafel.offen.map((k) => zelle(k.name)).join("; ")}`);
  }
  if (d.kennzahlen?.length) {
    z.push("", "## Kennzahlen", "");
    for (const k of d.kennzahlen) z.push(`- **${k.label}:** ${k.text}`);
  }
  z.push("", "## Prüfung", "");
  const fehler = d.befunde.filter((b) => b.stufe === "fehler");
  const hinweise = d.befunde.filter((b) => b.stufe === "hinweis");
  if (fehler.length === 0) z.push("Nach den Regeln dieser Lektion geht der Stand auf.");
  else z.push(`${fehler.length === 1 ? "Ein Punkt geht" : `${fehler.length} Punkte gehen`} noch nicht auf:`, "", ...fehler.map((b) => `- ${b.text}`));
  if (hinweise.length) z.push("", "Zu beachten:", "", ...hinweise.map((b) => `- ${b.text}`));
  if (d.hinweise.length) z.push("", "## Hinweise", "", ...d.hinweise.map((h) => `- ${h}`));
  z.push("");
  return z.join("\n");
}

// ——— Druckfassung ———

const html = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Die Schriftfamilien, die eine Mappe nennen darf — nur, was jedes Gerät mitbringt; nichts wird nachgeladen. */
export const SCHRIFTEN: Record<string, string> = {
  Serifenlos: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  Serife: 'Georgia, "Times New Roman", Times, serif',
  Schreibmaschine: 'ui-monospace, "SF Mono", Menlo, Consolas, "Courier New", monospace',
};

/** Das Aussehen der Druckseite: drei Farben und zwei Schriften. Was fehlt oder unbekannt ist, wird schlicht. */
export type Druckbild = { hinter?: Wert; text?: Wert; akzent?: Wert; kopfschrift?: Wert; textschrift?: Wert };

/**
 * Die Mappe als eigenständige Seite zum Drucken: eine HTML-Datei ohne Skript
 * und ohne fremde Quelle. Farbfelder erscheinen als Farbfläche mit ihrem
 * Wert; jeder Text ist maskiert. Mit einem `Druckbild` trägt die Seite die
 * Farben und Schriften der Mappe — sonst Schwarz auf Weiß.
 */
export function alsDruckseite(d: Dokument, bild: Druckbild = {}): string {
  const farbe = (w: Wert | undefined, sonst: string) => (helligkeit(w) === null ? sonst : String(w));
  const schrift = (w: Wert | undefined) => (typeof w === "string" && SCHRIFTEN[w]) || SCHRIFTEN.Serifenlos;
  const wert = (f: Feld, w: Wert | undefined) =>
    f.art === "farbe" && helligkeit(w) !== null ? `<span class="farbe"><span class="flaeche" style="background:${html(String(w))}"></span>${html(String(w))}</span>` : html(alsText(f, w)).replace(/\s*\n\s*/g, "<br>");
  const teile: string[] = [];
  for (const b of d.bereiche) {
    const zeilen = d.zustand[b.id] ?? [];
    teile.push(`<section><h2>${html(b.titel)}</h2>`);
    if (b.art === "karte") {
      teile.push("<dl>", ...b.felder.map((f) => `<div><dt>${html(f.label)}</dt><dd>${wert(f, zeilen[0]?.[f.key])}</dd></div>`), "</dl>");
    } else if (zeilen.length === 0) {
      teile.push("<p>Keine Einträge.</p>");
    } else {
      teile.push(`<table><thead><tr><th>Nr.</th>${b.felder.map((f) => `<th>${html(f.label)}</th>`).join("")}</tr></thead><tbody>`);
      zeilen.forEach((zeile, i) => teile.push(`<tr><td>${i + 1}</td>${b.felder.map((f) => `<td>${wert(f, zeile[f.key])}</td>`).join("")}</tr>`));
      teile.push("</tbody></table>");
    }
    teile.push("</section>");
  }
  if (d.tafel) {
    const einheit = d.tafel.einheit ? ` ${d.tafel.einheit}` : "";
    const zeile = (titel: string, summe: string, karten: Tafelkarte[]) => `<div><dt>${html(titel)}${summe ? `<br>${html(summe)}` : ""}</dt><dd>${karten.length === 0 ? "nichts" : karten.map((k) => html(k.name)).join("<br>")}</dd></div>`;
    teile.push(`<section><h2>${html(d.tafel.titel)}</h2><dl>`);
    for (const s of d.tafel.spalten) teile.push(zeile(s.titel, s.summe === null ? "" : `${s.summe.toLocaleString("de-DE")}${s.hoechstens === null ? "" : ` von höchstens ${s.hoechstens.toLocaleString("de-DE")}`}${einheit}${s.ueber ? " (zu viel)" : ""}`, s.karten));
    if (d.tafel.offen.length) teile.push(zeile("Noch nicht zugeordnet", "", d.tafel.offen));
    teile.push("</dl></section>");
  }
  if (d.kennzahlen?.length) teile.push("<section><h2>Kennzahlen</h2><dl>", ...d.kennzahlen.map((k) => `<div><dt>${html(k.label)}</dt><dd>${html(k.text)}</dd></div>`), "</dl></section>");
  const fehler = d.befunde.filter((b) => b.stufe === "fehler");
  const hinweise = d.befunde.filter((b) => b.stufe === "hinweis");
  teile.push("<section><h2>Prüfung</h2>");
  teile.push(fehler.length === 0 ? "<p>Nach den Regeln dieser Lektion geht der Stand auf.</p>" : `<p>${fehler.length === 1 ? "Ein Punkt geht" : `${fehler.length} Punkte gehen`} noch nicht auf:</p><ul>${fehler.map((b) => `<li>${html(b.text)}</li>`).join("")}</ul>`);
  if (hinweise.length) teile.push(`<p>Zu beachten:</p><ul>${hinweise.map((b) => `<li>${html(b.text)}</li>`).join("")}</ul>`);
  teile.push("</section>");
  if (d.hinweise.length) teile.push(`<section class="klein"><h2>Hinweise</h2><ul>${d.hinweise.map((h) => `<li>${html(h)}</li>`).join("")}</ul></section>`);
  const css = [
    `:root{--hinter:${html(farbe(bild.hinter, "#ffffff"))};--text:${html(farbe(bild.text, "#111111"))};--akzent:${html(farbe(bild.akzent, "#111111"))}}`,
    "*{box-sizing:border-box}",
    `body{margin:0;padding:32px;background:var(--hinter);color:var(--text);font:15px/1.5 ${schrift(bild.textschrift)};-webkit-print-color-adjust:exact;print-color-adjust:exact}`,
    "main{max-width:820px;margin:0 auto}",
    `h1,h2{font-family:${schrift(bild.kopfschrift)};line-height:1.2;margin:0}`,
    "h1{font-size:30px;padding-bottom:12px;border-bottom:4px solid var(--akzent)}",
    "h2{font-size:18px;margin:28px 0 10px}",
    ".stand{margin:8px 0 0;font-size:13px;opacity:.75}",
    "section{break-inside:avoid}",
    "dl{margin:0}dl div{display:grid;grid-template-columns:200px 1fr;gap:12px;padding:6px 0;border-bottom:1px solid color-mix(in srgb,var(--text) 18%,transparent)}dt{font-weight:600}dd{margin:0}",
    "table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:left;vertical-align:top;padding:6px 8px;border-bottom:1px solid color-mix(in srgb,var(--text) 18%,transparent)}th{font-weight:600}",
    "ul{margin:6px 0;padding-left:20px}",
    ".farbe{display:inline-flex;align-items:center;gap:8px;font-family:ui-monospace,Menlo,Consolas,monospace}.flaeche{display:inline-block;width:44px;height:22px;border:1px solid color-mix(in srgb,var(--text) 40%,transparent)}",
    ".klein{font-size:13px;opacity:.85}",
    "@media print{body{padding:0}@page{margin:18mm}}",
  ].join("");
  return `<!doctype html>\n<html lang="de">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${html(d.titel)}</title>\n<style>${css}</style>\n</head>\n<body>\n<main>\n<h1>${html(d.titel)}</h1>\n<p class="stand">Stand: ${html(d.datum)}</p>\n${teile.join("\n")}\n</main>\n</body>\n</html>\n`;
}

// ——— Prüfung der Vorlage selbst ———

/** Prüfungen an einer Mappe, die das Schema nicht ausdrücken kann. Leere Liste heißt: in Ordnung. */
export function pruefeMappe(bereiche: Bereich[], regeln: Regel[], liste: Groesse[]): string[] {
  const f: string[] = [];
  const felder = new Map<string, Map<string, Feld>>();
  for (const b of bereiche) {
    if (felder.has(b.id)) f.push(`Den Bereich „${b.id}“ gibt es zweimal.`);
    const m = new Map<string, Feld>();
    for (const x of b.felder) {
      if (m.has(x.key)) f.push(`„${b.titel}“: Das Feld „${x.key}“ gibt es zweimal.`);
      m.set(x.key, x);
      if (x.art === "wahl" && !(x.optionen && x.optionen.length >= 2)) f.push(`„${b.titel}“ · „${x.label}“: Eine Auswahl braucht mindestens zwei Möglichkeiten.`);
    }
    felder.set(b.id, m);
  }
  const feld = (wo: string, bereich: string, key: string | undefined, arten?: Feldart[]) => {
    if (key === undefined) return;
    const x = felder.get(bereich)?.get(key);
    if (!x) f.push(`${wo}: Das Feld „${key}“ gibt es im Bereich „${bereich}“ nicht.`);
    else if (arten && !arten.includes(x.art)) f.push(`${wo}: „${key}“ ist ${x.art}, gebraucht wird ${arten.join(" oder ")}.`);
  };
  const ids = new Set<string>();
  for (const r of regeln) {
    const wo = `Regel „${r.id}“`;
    if (ids.has(r.id)) f.push(`${wo} gibt es zweimal.`);
    ids.add(r.id);
    if (!felder.has(r.bereich)) {
      f.push(`${wo}: Den Bereich „${r.bereich}“ gibt es nicht.`);
      continue;
    }
    if ("wenn" in r && r.wenn) for (let w: Bedingung | undefined = r.wenn; w; w = w.und) feld(wo, r.bereich, w.feld);
    if (r.art === "braucht" || r.art === "eindeutig") feld(wo, r.bereich, r.feld);
    if (r.art === "braucht") feld(wo, r.bereich, r.oder);
    if (r.art === "kontrast") {
      feld(wo, r.bereich, r.vorder, ["farbe"]);
      feld(wo, r.bereich, r.hinter, ["farbe"]);
      if (!(r.mindestens >= 1 && r.mindestens <= 21)) f.push(`${wo}: Ein Kontrast liegt zwischen 1 und 21.`);
    }
    if (r.art === "woerter") {
      feld(wo, r.bereich, r.feld, ["text", "lang"]);
      feld(wo, r.bereich, r.name, ["text"]);
      if (bereiche.find((b) => b.id === r.liste.bereich)?.art !== "liste") f.push(`${wo}: Die Wortliste steht in einem Bereich mit einer Liste — „${r.liste.bereich}“ ist keiner.`);
      else {
        feld(wo, r.liste.bereich, r.liste.feld, ["text"]);
        feld(wo, r.liste.bereich, r.liste.genau, ["haken"]);
        for (let w: Bedingung | undefined = r.liste.nur; w; w = w.und) feld(wo, r.liste.bereich, w.feld);
      }
    }
    if (r.art === "gilt") {
      const skala: Feldart[] = ["wahl", "zahl", "zeit", "datum"];
      feld(wo, r.bereich, r.von, skala);
      feld(wo, r.bereich, r.bis, skala);
      feld(wo, r.bereich, r.name, ["text"]);
      const stich = felder.get(r.stich.bereich)?.get(r.stich.feld);
      if (bereiche.find((b) => b.id === r.stich.bereich)?.art !== "karte") f.push(`${wo}: Der Stichwert steht in einer Karte — „${r.stich.bereich}“ ist keine.`);
      else if (!stich) f.push(`${wo}: Das Feld „${r.stich.feld}“ gibt es im Bereich „${r.stich.bereich}“ nicht.`);
      else
        for (const key of [r.von, r.bis]) {
          const x = felder.get(r.bereich)?.get(key);
          if (!x) continue;
          if (x.art !== stich.art) f.push(`${wo}: „${key}“ ist ${x.art}, der Stichwert „${r.stich.feld}“ ist ${stich.art} — beide brauchen dieselbe Skala.`);
          else if (x.art === "wahl" && (x.optionen ?? []).join("|") !== (stich.optionen ?? []).join("|")) f.push(`${wo}: „${key}“ und der Stichwert „${r.stich.feld}“ brauchen dieselben Möglichkeiten in derselben Reihenfolge.`);
        }
    }
    if (r.art === "stuetze") {
      feld(wo, r.bereich, r.feld, ["wahl", "text"]);
      feld(wo, r.bereich, r.name, ["text"]);
      if (bereiche.find((b) => b.id === r.in.bereich)?.art !== "liste") f.push(`${wo}: Die Belege stehen in einem Bereich mit einer Liste — „${r.in.bereich}“ ist keiner.`);
      else {
        feld(wo, r.in.bereich, r.in.feld, ["wahl", "text"]);
        feld(wo, r.in.bereich, r.in.quelle, ["text", "wahl"]);
        for (let w: Bedingung | undefined = r.in.nur; w; w = w.und) feld(wo, r.in.bereich, w.feld);
        const hier = felder.get(r.bereich)?.get(r.feld);
        const dort = felder.get(r.in.bereich)?.get(r.in.feld);
        if (hier && dort && hier.art === "wahl" && dort.art === "wahl" && (hier.optionen ?? []).join("|") !== (dort.optionen ?? []).join("|")) f.push(`${wo}: „${r.feld}“ und „${r.in.feld}“ brauchen dieselben Möglichkeiten — sonst passt kein Beleg.`);
      }
      if (!(r.mindestens >= 1)) f.push(`${wo}: Gebraucht wird mindestens ein Beleg.`);
      if (r.quellen !== undefined && (!r.in.quelle || r.quellen < 1 || r.quellen > r.mindestens)) f.push(`${wo}: „quellen“ braucht ein Feld für die Quelle und liegt zwischen 1 und „mindestens“.`);
    }
    if (r.art === "summe") feld(wo, r.bereich, r.feld, ["zahl"]);
    if (r.art === "anzahl" || r.art === "summe") {
      if (r.mindestens === undefined && r.hoechstens === undefined) f.push(`${wo}: Es fehlt „mindestens“ oder „hoechstens“.`);
    }
    if (r.art === "zeitplan" || r.art === "zeitfenster" || r.art === "frist") {
      feld(wo, r.bereich, r.start, ["zeit"]);
      feld(wo, r.bereich, r.dauer, ["zahl"]);
      feld(wo, r.bereich, r.name, ["text"]);
    }
    if (r.art === "frist") feld(wo, r.bereich, r.frist, ["zeit"]);
    if (r.art === "zeitplan") {
      if (r.pufferWenn) feld(wo, r.bereich, r.pufferWenn.feld);
      for (const t of [r.von, r.bis]) if (t !== undefined && minuten(t) === null) f.push(`${wo}: „${t}“ ist keine Uhrzeit.`);
      if (r.von && r.bis && minuten(r.von) !== null && minuten(r.bis) !== null && minuten(r.bis)! <= minuten(r.von)!) f.push(`${wo}: Das Fenster endet vor seinem Anfang.`);
    }
    if (r.art === "zeitfenster") {
      if (r.fruehestens === undefined && r.spaetestens === undefined) f.push(`${wo}: Es fehlt „fruehestens“ oder „spaetestens“.`);
      for (const t of [r.fruehestens, r.spaetestens]) if (t !== undefined && minuten(t) === null) f.push(`${wo}: „${t}“ ist keine Uhrzeit.`);
    }
  }
  const namen = new Set<string>();
  for (const g of liste) {
    const wo = `Größe „${g.key}“`;
    if (namen.has(g.key)) f.push(`${wo} gibt es zweimal.`);
    namen.add(g.key);
    if (!felder.has(g.bereich)) {
      f.push(`${wo}: Den Bereich „${g.bereich}“ gibt es nicht.`);
      continue;
    }
    if (g.art === "summe") {
      if (!g.feld) f.push(`${wo}: Eine Summe braucht ein Feld.`);
      else feld(wo, g.bereich, g.feld, ["zahl"]);
    }
    if (g.art === "kontrast") {
      if (!g.feld || !g.gegen) f.push(`${wo}: Ein Kontrast braucht zwei Farbfelder („feld“ und „gegen“).`);
      else {
        feld(wo, g.bereich, g.feld, ["farbe"]);
        feld(wo, g.bereich, g.gegen, ["farbe"]);
      }
    }
    if (g.wenn) feld(wo, g.bereich, g.wenn.feld);
    if (g.geplant) {
      feld(wo, g.bereich, g.geplant.start, ["zeit"]);
      feld(wo, g.bereich, g.geplant.dauer, ["zahl"]);
    }
  }
  return [...new Set(f)];
}
