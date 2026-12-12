/**
 * Der Sprechertext als Arbeitsgrundlage für eine eigene Aufnahme.
 *
 * Eine Animation hat einen Zeitplan, und jede Zeile des Sprechertexts hat
 * darin ihr Fenster: von ihrem Beginn bis zum Beginn der nächsten Zeile. In
 * dieses Fenster wird gesprochen — dann passt die Aufnahme zum Bild, ohne dass
 * jemand schneiden muss.
 */

import { zeitplan, type Szenenkopf } from "./motion";
import { STUFEN, type Stufe } from "./klang";

export type Sprechzeile = {
  /** Fortlaufend ab 1 — so heißt die Zeile im Studio. */
  nr: number;
  /** Beginn auf der Zeitachse der Animation, Sekunden. */
  von: number;
  /** Ende des Fensters: der Beginn der nächsten Zeile, bei der letzten das Ende der Animation. */
  bis: number;
  text: string;
  szene: string;
  kapitel: string | null;
  woerter: number;
};

const woerter = (text: string): number => text.trim().split(/\s+/u).filter(Boolean).length;

/** Alle Zeilen einer Animation mit ihren Fenstern — in der Reihenfolge, in der sie gesprochen werden. */
export function sprechzeilen(szenen: readonly Szenenkopf[]): { zeilen: Sprechzeile[]; gesamt: number } {
  const { eintraege, gesamt } = zeitplan(szenen);
  const roh: Omit<Sprechzeile, "nr" | "bis">[] = [];
  let kapitel: string | null = null;
  szenen.forEach((s, i) => {
    if (s.kapitel) kapitel = s.kapitel;
    for (const z of [...(s.sprecher ?? [])].sort((a, b) => a.at - b.at)) {
      if (z.at >= s.dauer || z.text.trim() === "") continue;
      roh.push({ von: eintraege[i].start + z.at, text: z.text, szene: s.id, kapitel, woerter: woerter(z.text) });
    }
  });
  const zeilen = roh.map((z, i) => ({ ...z, nr: i + 1, bis: roh[i + 1]?.von ?? gesamt }));
  return { zeilen, gesamt };
}

/** Ab so vielen Wörtern je Sekunde ist ein Fenster knapp — wer ruhig spricht, kommt nicht durch. */
export const ENG_AB = 3;

export const sprechtempo = (z: Sprechzeile): number => (z.bis > z.von ? z.woerter / (z.bis - z.von) : Infinity);

/**
 * Der Stand des Sprechertexts als kurze Kennung.
 *
 * Eine Aufnahme gilt für genau den Text und die Zeiten, zu denen sie
 * gesprochen wurde. Ändert sich eine Zeile oder ihr Beginn, ändert sich die
 * Kennung — und die Aufnahme passt nicht mehr. Kein Geheimnis, nur ein
 * Vergleichswert.
 */
export function textstand(szenen: readonly Szenenkopf[]): string {
  const { zeilen, gesamt } = sprechzeilen(szenen);
  const kanon = JSON.stringify([Math.round(gesamt * 1000), zeilen.map((z) => [Math.round(z.von * 1000), z.text])]);
  const fnv = (saat: number) => {
    let h = saat >>> 0;
    for (let i = 0; i < kanon.length; i++) {
      h ^= kanon.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h.toString(16).padStart(8, "0");
  };
  return fnv(2166136261) + fnv(3339675911);
}

// ——— Was zu einer gespeicherten Aufnahme festgehalten wird ———

export type Zeilenangabe = { nr: number; gesprochen: boolean; ueberlauf: boolean; reserve: number | null };

export type Aufnahmeangaben = {
  /** Die Engine, die den Klang gerechnet hat. */
  engine: number;
  stufe: Stufe;
  /** Abtastrate der Arbeitskopie. */
  rate: number;
  lufs: number | null;
  spitzeDb: number | null;
  rauschenVorherDb: number | null;
  rauschenNachherDb: number | null;
  entrauscht: boolean;
  zeilen: Zeilenangabe[];
};

const zahlOderNichts = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? Math.round(x * 100) / 100 : null);

/** Liest die Angaben zu einer Aufnahme — nur, was hierher gehört; alles andere fällt weg. */
export function leseAngaben(roh: unknown): Aufnahmeangaben | null {
  if (!roh || typeof roh !== "object") return null;
  const r = roh as Record<string, unknown>;
  if (typeof r.engine !== "number" || !STUFEN.includes(r.stufe as Stufe) || typeof r.rate !== "number" || !Array.isArray(r.zeilen) || r.zeilen.length > 400) return null;
  const zeilen: Zeilenangabe[] = [];
  for (const z of r.zeilen) {
    if (!z || typeof z !== "object") return null;
    const e = z as Record<string, unknown>;
    if (typeof e.nr !== "number" || !Number.isInteger(e.nr)) return null;
    zeilen.push({ nr: e.nr, gesprochen: e.gesprochen === true, ueberlauf: e.ueberlauf === true, reserve: zahlOderNichts(e.reserve) });
  }
  return {
    engine: r.engine,
    stufe: r.stufe as Stufe,
    rate: r.rate,
    lufs: zahlOderNichts(r.lufs),
    spitzeDb: zahlOderNichts(r.spitzeDb),
    rauschenVorherDb: zahlOderNichts(r.rauschenVorherDb),
    rauschenNachherDb: zahlOderNichts(r.rauschenNachherDb),
    entrauscht: r.entrauscht === true,
    zeilen,
  };
}

/** Wie viele Zeilen gesprochen sind und wie viele an ihrer Grenze angeschnitten wären. */
export function zeilenbilanz(angaben: Aufnahmeangaben | null, zeilen: number): { gesprochen: number; fehlen: number; ueberlauf: number } {
  const z = angaben?.zeilen ?? [];
  const gesprochen = z.filter((x) => x.gesprochen).length;
  return { gesprochen, fehlen: Math.max(0, zeilen - gesprochen), ueberlauf: z.filter((x) => x.ueberlauf).length };
}

// ——— Offene Aufgaben: Was noch vertont werden muss ———

/**
 * Wie weit die Vertonung einer Animation ist.
 *
 * `offen` — nichts aufgenommen. `angefangen` — eine Aufnahme liegt vor, aber
 * es fehlen Zeilen. `aufgenommen` — alle Zeilen gesprochen, aber noch nicht
 * eingeschaltet. `erledigt` — eine vollständige Aufnahme ist eingeschaltet:
 * Lernende hören sie. `veraltet` — es gibt Aufnahmen, aber keine passt mehr
 * zum Sprechertext.
 */
export const VERTONUNGSSTAENDE = ["offen", "angefangen", "aufgenommen", "erledigt", "veraltet"] as const;
export type Vertonungsstand = (typeof VERTONUNGSSTAENDE)[number];
export const VERTONUNGSNAME: Record<Vertonungsstand, string> = { offen: "offen", angefangen: "angefangen", aufgenommen: "aufgenommen, noch nicht eingeschaltet", erledigt: "erledigt", veraltet: "Sprechertext geändert" };

export type Aufnahmestand = { aktiv: boolean; passt: boolean; gesprochen: number; ueberlauf: number };

export type Vertonung = {
  stand: Vertonungsstand;
  /** Die meisten gesprochenen Zeilen unter den Aufnahmen, die zum Text passen — bei einer eingeschalteten: ihre. */
  gesprochen: number;
  fehlen: number;
  /** Angeschnittene Zeilen in derselben Aufnahme. */
  ueberlauf: number;
  /** Ist eine passende Aufnahme eingeschaltet — auch wenn ihr Zeilen fehlen? */
  eingeschaltet: boolean;
};

export function vertonung(zeilen: number, aufnahmen: readonly Aufnahmestand[]): Vertonung {
  const passend = aufnahmen.filter((a) => a.passt);
  const laeuft = passend.find((a) => a.aktiv) ?? null;
  // Maßgeblich ist die eingeschaltete Aufnahme; sonst die mit den meisten gesprochenen Zeilen.
  const beste = laeuft ?? [...passend].sort((a, b) => b.gesprochen - a.gesprochen)[0] ?? null;
  const gesprochen = Math.min(zeilen, beste?.gesprochen ?? 0);
  const voll = zeilen > 0 && gesprochen >= zeilen;
  const stand: Vertonungsstand = !beste ? (aufnahmen.length > 0 ? "veraltet" : "offen") : laeuft && voll ? "erledigt" : voll ? "aufgenommen" : gesprochen > 0 || laeuft ? "angefangen" : "offen";
  return { stand, gesprochen, fehlen: Math.max(0, zeilen - gesprochen), ueberlauf: beste?.ueberlauf ?? 0, eingeschaltet: Boolean(laeuft) };
}

/**
 * Der Sprechertext als Textdatei zum Üben: Zeile für Zeile mit ihrer Nummer
 * aus dem Studio und ihrem Beginn, nach Kapiteln gegliedert.
 */
export function alsSprechskript(kopf: { kennung: string; titel: string }, szenen: readonly Szenenkopf[]): string {
  const { zeilen, gesamt } = sprechzeilen(szenen);
  const minuten = `${Math.floor(gesamt / 60)}:${String(Math.floor(gesamt % 60)).padStart(2, "0")}`;
  const aus: string[] = [`${kopf.kennung} · ${kopf.titel}`, `${zeilen.length} Zeilen · ${zeilen.reduce((n, z) => n + z.woerter, 0)} Wörter · ${minuten} Minuten`];
  let kapitel: string | null = null;
  for (const z of zeilen) {
    if (z.kapitel !== kapitel) {
      kapitel = z.kapitel;
      aus.push("", `— ${kapitel ?? "Ohne Kapitel"} —`);
    }
    const t = Math.floor(z.von);
    aus.push(`${String(z.nr).padStart(3, " ")}  [${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}]  ${z.text}`);
  }
  return `${aus.join("\n")}\n`;
}

// ——— Dateien erkennen ———

/** Beginnt so eine MP3-Datei? (Kennsatz „ID3“ oder der Anfang eines Tonrahmens.) */
export function istMp3(b: Uint8Array): boolean {
  if (b.length < 4) return false;
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) return true;
  return b[0] === 0xff && (b[1] & 0xe0) === 0xe0;
}

/** Beginnt so eine WAV-Datei? */
export function istWav(b: Uint8Array): boolean {
  return b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x41 && b[10] === 0x56 && b[11] === 0x45;
}

/** Die Tonspur darf so viel von der Länge der Animation abweichen (Sekunden) — ein Rahmen mehr oder weniger beim Kodieren. */
export const LAENGE_TOLERANZ = 1.5;

/** MP3: fester Durchsatz, damit Länge und Spulen in jedem Browser stimmen. */
export const MP3_KBIT = 96;
