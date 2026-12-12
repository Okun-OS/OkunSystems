/**
 * Die Regeln einer Lektion: Zeitmarken, Kapitel, Untertitel, Transkript.
 *
 * Reine Rechnung ohne Datenbank und ohne Browser — was hier steht, läuft im
 * Server wie im Abspieler und lässt sich prüfen, ohne ein Video zu laden.
 */

// ——— Zeit ———

/** Sekunden als `4:32` oder `1:04:32`. */
export function formatZeit(sekunden: number): string {
  const s = Math.max(0, Math.floor(sekunden));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const zz = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${zz(m)}:${zz(r)}` : `${m}:${zz(r)}`;
}

/**
 * Eine Zeitangabe lesen: `4:32`, `04:32`, `1:04:32`, `272`.
 *
 * Großzügig, weil Menschen sie eintippen — aber nicht so großzügig, dass aus
 * einem Tippfehler stillschweigend null wird.
 */
export function leseZeit(wert: string): number | null {
  const roh = wert.trim();
  if (!roh) return null;
  if (/^\d+$/.test(roh)) return Number(roh);
  const teile = roh.split(":");
  if (teile.length < 2 || teile.length > 3) return null;
  if (!teile.every((t) => /^\d{1,2}$/.test(t.trim()))) return null;
  const zahlen = teile.map((t) => Number(t));
  if (zahlen.slice(1).some((z) => z > 59)) return null;
  return zahlen.reduce((summe, z) => summe * 60 + z, 0);
}

// ——— Kapitel ———

export type Kapitel = { t: number; titel: string };

/**
 * Kapitel aus Zeilen lesen, wie man sie unter ein Video schreibt:
 *
 *   00:00 Einführung
 *   01:45 Die sechs Bestandteile
 *
 * Zeilen ohne lesbare Zeit werden gemeldet statt verschluckt: Ein Kapitel,
 * das beim Speichern einfach verschwindet, sucht man lange.
 */
export function leseKapitel(text: string): { kapitel: Kapitel[]; fehler: string[] } {
  const kapitel: Kapitel[] = [];
  const fehler: string[] = [];
  for (const zeile of text.split(/\r?\n/)) {
    const roh = zeile.trim();
    if (!roh) continue;
    const treffer = roh.match(/^(\d{1,2}(?::\d{1,2}){1,2}|\d+)\s*[-–—|]?\s*(.+)$/);
    const t = treffer ? leseZeit(treffer[1]) : null;
    if (!treffer || t === null || !treffer[2].trim()) {
      fehler.push(roh);
      continue;
    }
    kapitel.push({ t, titel: treffer[2].trim() });
  }
  kapitel.sort((a, b) => a.t - b.t);
  // Zwei Kapitel an derselben Stelle: das spätere gewinnt, statt zweimal
  // dasselbe Segment zu zeichnen.
  const eindeutig = kapitel.filter((k, i) => i === kapitel.length - 1 || kapitel[i + 1].t !== k.t);
  return { kapitel: eindeutig, fehler };
}

export function kapitelAlsText(kapitel: readonly Kapitel[]): string {
  return kapitel.map((k) => `${formatZeit(k.t).padStart(5, "0")} ${k.titel}`).join("\n");
}

export function kapitelAusJson(roh: string | null | undefined): Kapitel[] {
  if (!roh) return [];
  try {
    const gelesen: unknown = JSON.parse(roh);
    if (!Array.isArray(gelesen)) return [];
    return gelesen
      .filter((k): k is Record<string, unknown> => !!k && typeof k === "object")
      .map((k) => ({
        t: typeof k.t === "number" && Number.isFinite(k.t) ? Math.max(0, k.t) : -1,
        titel: typeof k.titel === "string" ? k.titel : "",
      }))
      .filter((k) => k.t >= 0 && k.titel)
      .sort((a, b) => a.t - b.t);
  } catch {
    return [];
  }
}

/** In welchem Kapitel die Wiedergabe gerade steht — sein Index, oder -1. */
export function aktivesKapitel(kapitel: readonly Kapitel[], sekunde: number): number {
  let aktiv = -1;
  for (let i = 0; i < kapitel.length; i++) {
    if (kapitel[i].t <= sekunde + 0.25) aktiv = i;
  }
  return aktiv;
}

export type Segment = { von: number; bis: number; titel: string | null };

/**
 * Die Abschnitte der Fortschrittsleiste.
 *
 * Ohne Kapitel ist es einer. Beginnt das erste Kapitel nicht bei null, steht
 * davor ein namenloser Abschnitt — sonst würde die Leiste erst bei Minute
 * zwei anfangen.
 */
export function segmente(kapitel: readonly Kapitel[], dauer: number): Segment[] {
  if (!(dauer > 0)) return [];
  const gueltig = kapitel.filter((k) => k.t < dauer);
  if (gueltig.length === 0) return [{ von: 0, bis: dauer, titel: null }];
  const liste: Segment[] = [];
  if (gueltig[0].t > 0) liste.push({ von: 0, bis: gueltig[0].t, titel: null });
  gueltig.forEach((k, i) => {
    liste.push({ von: k.t, bis: i + 1 < gueltig.length ? gueltig[i + 1].t : dauer, titel: k.titel });
  });
  return liste;
}

// ——— Untertitel ———

export type Cue = { von: number; bis: number; text: string };

function leseStempel(wert: string): number | null {
  // 00:01:02.345 · 01:02.345 · 00:01:02,345 (SRT)
  const treffer = wert.trim().match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/);
  if (!treffer) return null;
  const [, h, m, s, ms] = treffer;
  return Number(h ?? 0) * 3600 + Number(m) * 60 + Number(s) + Number(ms.padEnd(3, "0")) / 1000;
}

/**
 * Untertitel lesen — WebVTT oder SRT.
 *
 * Beide Formate unterscheiden sich für unsere Zwecke nur im Kopf und im
 * Dezimalzeichen. Wer eine Datei aus einem Schnittprogramm hochlädt, soll
 * nicht erst herausfinden müssen, welches der beiden es ist.
 */
export function leseUntertitel(text: string): Cue[] {
  const cues: Cue[] = [];
  const bloecke = text.replace(/^﻿/, "").replace(/\r/g, "").split(/\n{2,}/);
  for (const block of bloecke) {
    const zeilen = block.split("\n").filter((z) => z.trim() !== "");
    const i = zeilen.findIndex((z) => z.includes("-->"));
    if (i < 0) continue;
    const [links, rechts] = zeilen[i].split("-->");
    const von = leseStempel(links);
    // Nach dem Ende können Positionsangaben stehen: `00:05.000 line:90%`.
    const bis = leseStempel((rechts ?? "").trim().split(/\s+/)[0] ?? "");
    if (von === null || bis === null || bis < von) continue;
    const inhalt = zeilen
      .slice(i + 1)
      .join(" ")
      // Auszeichnungen wie <v Sprecher>, <i>, <00:01.000> gehören nicht ins
      // Transkript.
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (inhalt) cues.push({ von, bis, text: inhalt });
  }
  return cues.sort((a, b) => a.von - b.von);
}

/** Aus gelesenen Cues wieder gültiges WebVTT machen — für das Video. */
export function alsVtt(cues: readonly Cue[]): string {
  const stempel = (s: number) => {
    const ms = Math.round((s % 1) * 1000);
    const ganz = Math.floor(s);
    const zz = (n: number, l = 2) => String(n).padStart(l, "0");
    return `${zz(Math.floor(ganz / 3600))}:${zz(Math.floor((ganz % 3600) / 60))}:${zz(ganz % 60)}.${zz(ms, 3)}`;
  };
  return (
    "WEBVTT\n\n" +
    cues.map((c) => `${stempel(c.von)} --> ${stempel(c.bis)}\n${c.text}`).join("\n\n") +
    "\n"
  );
}

export type Absatz = { t: number; text: string };

/**
 * Aus Untertiteln ein Transkript zum Lesen.
 *
 * Untertitel sind in Häppchen von zwei Sekunden geschnitten; so liest
 * niemand. Hier werden sie zu Absätzen zusammengezogen — an Satzenden, und
 * spätestens nach einer guten halben Minute.
 */
export function transkript(cues: readonly Cue[], maxSekunden = 35): Absatz[] {
  const absaetze: Absatz[] = [];
  let start: number | null = null;
  let teile: string[] = [];
  const schliesse = () => {
    if (start !== null && teile.length) absaetze.push({ t: start, text: teile.join(" ") });
    start = null;
    teile = [];
  };
  for (const c of cues) {
    if (start === null) start = c.von;
    teile.push(c.text);
    const lang = c.bis - start >= maxSekunden;
    const satzende = /[.!?…]["”“')\]]?$/.test(c.text);
    if ((satzende && c.bis - start >= 12) || lang) schliesse();
  }
  schliesse();
  return absaetze;
}

// ——— Materialien ———

export const MATERIALARTEN = [
  { schluessel: "folien", label: "Präsentationsfolien", mitDatei: true },
  { schluessel: "arbeitsblatt", label: "Arbeitsblatt", mitDatei: true },
  { schluessel: "checkliste", label: "Checkliste", mitDatei: true },
  { schluessel: "download", label: "Download", mitDatei: true },
  { schluessel: "link", label: "Weiterführender Link", mitDatei: false },
  { schluessel: "werkzeug", label: "Verwendetes Werkzeug", mitDatei: false },
  { schluessel: "prompt", label: "Prompt", mitDatei: false },
] as const;

export type Materialart = (typeof MATERIALARTEN)[number]["schluessel"];

export function istMaterialart(wert: string): wert is Materialart {
  return MATERIALARTEN.some((m) => m.schluessel === wert);
}

/**
 * Nur Adressen, die ins Netz führen.
 *
 * Ein Link in einem Kursmaterial wird angeklickt, ohne hinzusehen. Eine
 * `javascript:`-Adresse dort wäre eine Falle, die wir selbst aufgestellt
 * hätten.
 */
export function sichereAdresse(wert: string | null | undefined): string | null {
  const roh = wert?.trim();
  if (!roh) return null;
  try {
    const url = new URL(roh);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Dateigröße, wie man sie liest. */
export function formatGroesse(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}
