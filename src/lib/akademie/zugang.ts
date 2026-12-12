/**
 * Wer den gekauften Zugang benutzt — und wer ihn weitergibt.
 *
 * Es gibt kein Mittel, das Weitergabe beweisbar verhindert, ohne vor jeder
 * Lektion einen Ausweis zu verlangen. Darum kein einzelner Riegel, sondern
 * vier Dinge, die zusammen teurer sind als ein zweiter Sitz:
 *
 *  1. Geräte-Slots — drei Geräte je Konto, Tausch höchstens einmal im Monat.
 *     Gegen Absprache („du vormittags, ich abends") hilft kein Gleichzeitig-
 *     keitsschloss, ein knapper Slot schon: zwei Menschen mit Laptop und
 *     Handy brauchen vier.
 *  2. Ein neues Gerät nur mit Code aus dem Postfach des Käufers. Wer teilt,
 *     muss dauerhaft sein Postfach mitteilen.
 *  3. Eine Wiedergabe gleichzeitig.
 *  4. Name und E-Mail sichtbar im Bild.
 *
 * Alles hier entscheidet, nichts sperrt von sich aus: Der Betrieb sieht den
 * Verdacht und handelt. Eine Automatik, die zahlende Kunden aussperrt,
 * kostet mehr als das Teilen.
 */

import { createHash, randomInt, timingSafeEqual } from "node:crypto";

export const SLOTS = 3;
/** Ein freigewordener Platz lässt sich nicht beliebig oft neu besetzen. */
export const WECHSEL_SPERRE_TAGE = 30;
/** Nach dieser Stille gilt eine Wiedergabe als beendet. */
export const PULS_FRIST_MS = 90_000;
export const CODE_GUELTIG_MINUTEN = 15;
export const CODE_VERSUCHE = 5;

const TAG_MS = 86_400_000;

export type Geraet = {
  id: string;
  kennungHash: string;
  bestaetigtAm: Date | null;
  entferntAm: Date | null;
  entferntVonMir: boolean;
  zuletztGesehen: Date;
};

export type Wiedergabe = {
  id: string;
  geraetId: string | null;
  letzterPuls: Date;
  beendetAm: Date | null;
};

// ——— Geräte ———

export function istAktiv(g: Geraet): boolean {
  return g.entferntAm === null;
}

export function aktiveGeraete(alle: readonly Geraet[]): Geraet[] {
  return alle.filter(istAktiv);
}

/**
 * Wann der nächste selbst gewählte Tausch erlaubt ist.
 *
 * Nur Plätze, die der Kunde selbst geräumt hat, zählen für die Sperre. Was
 * der Betrieb entfernt hat (Erstattung, Missbrauch), soll ihn nicht treffen.
 */
export function naechsterTauschAb(alle: readonly Geraet[]): Date | null {
  const eigene = alle
    .filter((g) => g.entferntVonMir && g.entferntAm)
    .map((g) => (g.entferntAm as Date).getTime());
  if (eigene.length === 0) return null;
  return new Date(Math.max(...eigene) + WECHSEL_SPERRE_TAGE * TAG_MS);
}

export type Aufnahme =
  | { art: "bekannt"; geraet: Geraet }
  | { art: "platz_frei"; frei: number }
  | { art: "slots_voll"; aktive: number }
  | { art: "gesperrt"; frei_ab: Date };

/**
 * Darf dieses Gerät den Zugang benutzen?
 *
 * Ein bekanntes Gerät kommt immer durch — auch wenn inzwischen mehr Geräte
 * eingetragen sind als Plätze (etwa nach einer Senkung der Zahl). Sonst
 * würde eine Änderung der Regel Kunden aus ihrem eigenen Kurs werfen.
 */
export function pruefeAufnahme(
  kennungHash: string,
  alle: readonly Geraet[],
  jetzt: Date = new Date()
): Aufnahme {
  const bekannt = alle.find((g) => g.kennungHash === kennungHash && istAktiv(g));
  if (bekannt) return { art: "bekannt", geraet: bekannt };

  const aktive = aktiveGeraete(alle).length;
  if (aktive < SLOTS) return { art: "platz_frei", frei: SLOTS - aktive };

  // Plätze sind voll: der Kunde muss selbst einen räumen. Ob er darf,
  // entscheidet die Sperre.
  const ab = naechsterTauschAb(alle);
  if (ab && ab > jetzt) return { art: "gesperrt", frei_ab: ab };
  return { art: "slots_voll", aktive };
}

// ——— Wiedergabe ———

export function laeuftNoch(w: Wiedergabe, jetzt: Date = new Date()): boolean {
  if (w.beendetAm) return false;
  return jetzt.getTime() - w.letzterPuls.getTime() < PULS_FRIST_MS;
}

export type Platz =
  | { art: "frei" }
  | { art: "eigene"; id: string }
  | { art: "besetzt"; seit: Date; geraetId: string | null };

/**
 * Ist der Platz für eine Wiedergabe frei?
 *
 * Dasselbe Gerät darf immer weiterspielen — wer eine Lektion wechselt oder
 * die Seite neu lädt, soll nicht neunzig Sekunden warten.
 */
export function pruefeWiedergabe(
  geraetId: string | null,
  laufende: readonly Wiedergabe[],
  jetzt: Date = new Date()
): Platz {
  const offen = laufende.filter((w) => laeuftNoch(w, jetzt));
  if (offen.length === 0) return { art: "frei" };
  const eigene = geraetId ? offen.find((w) => w.geraetId === geraetId) : undefined;
  if (eigene) return { art: "eigene", id: eigene.id };
  const fremd = offen[0];
  return { art: "besetzt", seit: fremd.letzterPuls, geraetId: fremd.geraetId };
}

// ——— Codes ———

/** Sechs Ziffern, gleichverteilt. Keine führende Null weglassen. */
export function erzeugeCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function hashe(wert: string, pfeffer = process.env.AUTH_SECRET ?? ""): string {
  return createHash("sha256").update(`${pfeffer}:${wert}`).digest("hex");
}

export function gleich(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  if (x.length !== y.length) return false;
  return timingSafeEqual(x, y);
}

export type Codesatz = {
  codeHash: string;
  kennungHash: string;
  gueltigBis: Date;
  eingeloestAm: Date | null;
  versuche: number;
};

export type Codepruefung =
  | { art: "ok" }
  | { art: "falsch"; verbleibend: number }
  | { art: "abgelaufen" }
  | { art: "verbraucht" }
  | { art: "zu_viele" };

export function pruefeCode(
  eingabe: string,
  satz: Codesatz,
  kennungHash: string,
  jetzt: Date = new Date()
): Codepruefung {
  if (satz.eingeloestAm) return { art: "verbraucht" };
  if (satz.gueltigBis <= jetzt) return { art: "abgelaufen" };
  if (satz.versuche >= CODE_VERSUCHE) return { art: "zu_viele" };
  // Der Code gilt nur für das Gerät, das ihn angefordert hat. Sonst ließe
  // sich ein weitergereichter Code auf einem vierten Gerät einlösen.
  if (satz.kennungHash !== kennungHash) return { art: "falsch", verbleibend: CODE_VERSUCHE - satz.versuche - 1 };
  if (gleich(hashe(eingabe.trim()), satz.codeHash)) return { art: "ok" };
  return { art: "falsch", verbleibend: CODE_VERSUCHE - satz.versuche - 1 };
}

// ——— Wasserzeichen ———

/**
 * Was im Bild steht.
 *
 * Name und E-Mail, nicht gekürzt: Eine Aufnahme, die durch ein Team geht,
 * trägt dann den Namen dessen, der sie weitergegeben hat. Das wirkt gegen
 * Weitergabe der Datei, wo Technik nicht hinreicht.
 */
export function wasserzeichen(
  name: string | null,
  email: string,
  jetzt: Date = new Date()
): string {
  const wer = name?.trim() ? `${name.trim()} · ${email}` : email;
  const wann = jetzt.toLocaleString("de-DE", {
    timeZone: "Europe/Berlin",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${wer} · ${wann}`;
}

// ——— Verdacht ———

export type Nutzungsspur = {
  ipPraefixe: readonly string[];
  geraeteGesehen: number;
  wechsel: number;
  abgewieseneWiedergaben: number;
  /** Tage, an denen ein Video auffällig oft geladen wurde. */
  vielGeladen?: number;
};

/**
 * Ein Maß zwischen 0 und 100, keine Sperre.
 *
 * Jeder Einzelwert hat harmlose Erklärungen: Bahnfahrt, Büro und Zuhause,
 * neues Handy. Erst zusammen werden sie auffällig — und auch dann schaut
 * ein Mensch hin, bevor etwas passiert.
 */
export function teilungsverdacht(spur: Nutzungsspur): number {
  const orte = new Set(spur.ipPraefixe).size;
  let punkte = 0;
  if (orte > 3) punkte += Math.min(30, (orte - 3) * 8);
  if (spur.geraeteGesehen > SLOTS) punkte += Math.min(20, (spur.geraeteGesehen - SLOTS) * 10);
  if (spur.wechsel > 1) punkte += Math.min(20, (spur.wechsel - 1) * 10);
  // Der deutlichste Hinweis: Es wollten wirklich zwei gleichzeitig schauen.
  punkte += Math.min(30, spur.abgewieseneWiedergaben * 6);
  // Wer ein Video mehrfach am Tag ganz lädt, sieht es nicht — er zieht es.
  punkte += Math.min(30, (spur.vielGeladen ?? 0) * 15);
  return Math.min(100, punkte);
}
