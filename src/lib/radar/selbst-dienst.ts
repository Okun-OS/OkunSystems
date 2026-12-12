import { db } from "@/lib/db";
import { gilt } from "@/lib/akademie/berechtigung";
import type { Prisma } from "@/generated/prisma";

import { KATALOG_VERSION } from "./catalog";
import {
  abhakbar,
  erstelleBericht,
  kannAbschliessen,
  leseStand,
  pruefeProfil,
  setzeAntwort,
  waehleAblaeufe,
  type SelbstBericht,
  type SelbstStand,
} from "./selbst";

/**
 * Das Radar zur Selbstanalyse: Zugang und Speicherung.
 *
 * Gerechnet wird in `selbst.ts`. Hier steht nur, wer darf und was festgehalten
 * wird — und jede Änderung geht durch dieselben Prüfungen wie im Test, bevor
 * sie die Datenbank erreicht.
 *
 * Jede Funktion nimmt die Konto-ID und liest nur Analysen dieses Kontos. Eine
 * fremde ID ist damit kein Zugang, sondern „nicht gefunden".
 */

/** Die Produktart, die dieses Werkzeug freischaltet. */
export const RADAR_ART = "radar";

/** Hat dieses Konto das Radar — gekauft oder von der Verwaltung vergeben? */
export async function hatRadar(userId: string): Promise<boolean> {
  const zeilen = await db.akademieBerechtigung.findMany({
    where: { userId, widerrufenAm: null, produkt: { art: RADAR_ART } },
    select: { produktId: true, gueltigAb: true, gueltigBis: true, updatesBis: true, widerrufenAm: true },
  });
  const jetzt = new Date();
  return zeilen.some((z) => gilt(z, jetzt));
}

export type RadarAngebot = {
  schluessel: string;
  name: string;
  untertitel: string | null;
  beschreibung: string | null;
  preisCents: number;
  waehrung: string;
  kaufbar: boolean;
};

/**
 * Das Radar, wie es die Website anbietet.
 *
 * Wie bei den Kursen entscheidet die Verwaltung: sichtbar heißt, es steht auf
 * der Website; kaufbar heißt, die Kasse ist offen. Ohne sichtbares Produkt
 * gibt es die Seite nicht.
 */
export async function radarAngebot(verkaufOffen: boolean): Promise<RadarAngebot | null> {
  const p = await db.akademieProdukt.findFirst({
    where: { art: RADAR_ART, sichtbar: true, istTest: false },
    orderBy: { createdAt: "asc" },
  });
  if (!p) return null;
  return {
    schluessel: p.schluessel,
    name: p.name,
    untertitel: p.untertitel,
    beschreibung: p.beschreibung,
    preisCents: p.preisCents,
    waehrung: p.waehrung,
    kaufbar: p.kaufbar && verkaufOffen,
  };
}

// ——— Lesen ———

export type Analysezeile = {
  id: string;
  status: "laeuft" | "abgeschlossen";
  firma: string | null;
  begonnenAm: Date;
  geaendertAm: Date;
  abgeschlossenAm: Date | null;
  gesamtbild: string | null;
};

function alsStatus(s: string): "laeuft" | "abgeschlossen" {
  return s === "abgeschlossen" ? "abgeschlossen" : "laeuft";
}

function alsBericht(roh: unknown): SelbstBericht | null {
  if (!roh || typeof roh !== "object") return null;
  const b = roh as Partial<SelbstBericht>;
  return typeof b.version === "number" && Array.isArray(b.achsen) && b.gesamtbild ? (roh as SelbstBericht) : null;
}

export async function meineAnalysen(userId: string): Promise<Analysezeile[]> {
  const zeilen = await db.radarSelbstanalyse.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  return zeilen.map((z) => ({
    id: z.id,
    status: alsStatus(z.status),
    firma: leseStand(z).profil.firma ?? null,
    begonnenAm: z.createdAt,
    geaendertAm: z.updatedAt,
    abgeschlossenAm: z.abgeschlossenAm,
    gesamtbild: alsBericht(z.bericht)?.gesamtbild.titel ?? null,
  }));
}

export type Analyse = {
  id: string;
  status: "laeuft" | "abgeschlossen";
  katalogVersion: string;
  /** Der Fragenkatalog hat sich seit Beginn geändert. */
  katalogVeraltet: boolean;
  stand: SelbstStand;
  bericht: SelbstBericht | null;
  erledigt: string[];
  kontaktErlaubt: boolean;
  abgeschlossenAm: Date | null;
};

export async function ladeAnalyse(userId: string, id: string): Promise<Analyse | null> {
  const z = await db.radarSelbstanalyse.findFirst({ where: { id, userId } });
  if (!z) return null;
  return {
    id: z.id,
    status: alsStatus(z.status),
    katalogVersion: z.katalogVersion,
    katalogVeraltet: z.katalogVersion !== KATALOG_VERSION,
    stand: leseStand(z),
    bericht: alsBericht(z.bericht),
    erledigt: Array.isArray(z.erledigt) ? z.erledigt.filter((e): e is string => typeof e === "string") : [],
    kontaktErlaubt: z.kontaktErlaubt,
    abgeschlossenAm: z.abgeschlossenAm,
  };
}

/** Der Bericht der Analyse, die vor dieser abgeschlossen wurde — für den Vergleich. */
export async function vorherigerBericht(userId: string, analyse: Analyse): Promise<SelbstBericht | null> {
  if (!analyse.abgeschlossenAm) return null;
  const z = await db.radarSelbstanalyse.findFirst({
    where: {
      userId,
      status: "abgeschlossen",
      id: { not: analyse.id },
      abgeschlossenAm: { lt: analyse.abgeschlossenAm },
    },
    orderBy: { abgeschlossenAm: "desc" },
    select: { bericht: true },
  });
  return alsBericht(z?.bericht);
}

// ——— Schreiben ———

export type Ergebnis = { ok: true } | { ok: false; grund: string };

const NICHT_DA = { ok: false as const, grund: "Diese Analyse gibt es nicht." };
const FERTIG = { ok: false as const, grund: "Diese Analyse ist abgeschlossen. Öffnen Sie sie zum Ändern erneut." };

function alsJson(wert: unknown): Prisma.InputJsonValue {
  return wert as Prisma.InputJsonValue;
}

/**
 * Eine neue Analyse beginnen.
 *
 * Läuft schon eine, wird die fortgesetzt: Zwei halbe Analysen nebeneinander
 * helfen niemandem. Eckdaten aus der letzten abgeschlossenen Analyse werden
 * übernommen — der Betrieb heißt beim zweiten Mal noch genauso.
 */
export async function beginneAnalyse(userId: string): Promise<string> {
  const offen = await db.radarSelbstanalyse.findFirst({
    where: { userId, status: "laeuft" },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (offen) return offen.id;

  const letzte = await db.radarSelbstanalyse.findFirst({
    where: { userId, status: "abgeschlossen" },
    orderBy: { abgeschlossenAm: "desc" },
  });
  const neu = await db.radarSelbstanalyse.create({
    data: {
      userId,
      katalogVersion: KATALOG_VERSION,
      profil: alsJson(letzte ? leseStand(letzte).profil : {}),
    },
    select: { id: true },
  });
  return neu.id;
}

async function aendere(
  userId: string,
  id: string,
  aenderung: (stand: SelbstStand) => { ok: true; stand: SelbstStand } | { ok: false; grund: string }
): Promise<Ergebnis> {
  const z = await db.radarSelbstanalyse.findFirst({ where: { id, userId } });
  if (!z) return NICHT_DA;
  if (z.status === "abgeschlossen") return FERTIG;
  const r = aenderung(leseStand(z));
  if (!r.ok) return r;
  await db.radarSelbstanalyse.update({
    where: { id },
    data: {
      profil: alsJson(r.stand.profil),
      antworten: alsJson(r.stand.antworten),
      ablaeufe: alsJson(r.stand.ablaeufe),
    },
  });
  return { ok: true };
}

export async function speichereProfil(
  userId: string,
  id: string,
  roh: unknown
): Promise<Ergebnis | { ok: false; grund: string; fehler: Record<string, string> }> {
  const p = pruefeProfil(roh);
  if (!p.ok) return { ok: false, grund: "Bitte prüfen Sie die markierten Felder.", fehler: p.fehler };
  return aendere(userId, id, (stand) => ({ ok: true, stand: { ...stand, profil: p.profil } }));
}

export async function speichereAntwort(userId: string, id: string, schrittId: string, optionKeys: string[]): Promise<Ergebnis> {
  return aendere(userId, id, (stand) => setzeAntwort(stand, schrittId, optionKeys));
}

export async function speichereAblaeufe(userId: string, id: string, keys: string[]): Promise<Ergebnis> {
  return aendere(userId, id, (stand) => waehleAblaeufe(stand, keys));
}

/**
 * Abschließen: Der Bericht wird gerechnet und eingefroren.
 *
 * Danach ändert sich an ihm nichts mehr, auch wenn sich später Texte oder
 * Schwellen ändern — was jemand gelesen und ausgedruckt hat, bleibt.
 */
export async function schliesseAb(userId: string, id: string): Promise<Ergebnis> {
  const z = await db.radarSelbstanalyse.findFirst({ where: { id, userId } });
  if (!z) return NICHT_DA;
  if (z.status === "abgeschlossen") return { ok: true };
  const stand = leseStand(z);
  if (!kannAbschliessen(stand)) return { ok: false, grund: "Es sind noch Schritte offen." };
  const jetzt = new Date();
  await db.radarSelbstanalyse.update({
    where: { id },
    data: {
      status: "abgeschlossen",
      // Der Bericht entsteht mit dem Katalog von heute — auch wenn die Analyse
      // unter einem älteren begonnen wurde.
      katalogVersion: KATALOG_VERSION,
      bericht: alsJson(erstelleBericht(stand, jetzt)),
      // Mit einem neuen Bericht beginnen die abgehakten Schritte von vorn —
      // sie gehören zu den Feldern dieses Berichts, nicht des vorigen.
      erledigt: [],
      // Ebenso die Erlaubnis zur Ansprache: Sie galt dem bisherigen Ergebnis.
      // Ein geänderter Bericht kann anders ausfallen — bis hin zu einem, der
      // den Haken gar nicht mehr zeigt und ihn damit unwiderrufbar machte.
      kontaktErlaubt: false,
      kontaktErlaubtAm: null,
      abgeschlossenAm: jetzt,
    },
  });
  return { ok: true };
}

/**
 * Wieder öffnen, um Angaben zu ändern.
 *
 * Der alte Bericht bleibt lesbar, bis neu abgeschlossen wird — eine geöffnete
 * Analyse ohne Bericht wäre ein Verlust, den niemand bestellt hat.
 */
export async function oeffneWieder(userId: string, id: string): Promise<Ergebnis> {
  const z = await db.radarSelbstanalyse.findFirst({ where: { id, userId }, select: { id: true, status: true } });
  if (!z) return NICHT_DA;
  if (z.status !== "abgeschlossen") return { ok: true };
  const andere = await db.radarSelbstanalyse.count({ where: { userId, status: "laeuft" } });
  if (andere > 0) return { ok: false, grund: "Es läuft bereits eine Analyse. Schließen Sie die zuerst ab." };
  await db.radarSelbstanalyse.update({ where: { id }, data: { status: "laeuft" } });
  return { ok: true };
}

/** Einen Schritt aus den Empfehlungen abhaken oder wieder öffnen. */
export async function hakeAb(userId: string, id: string, schritt: string, erledigt: boolean): Promise<Ergebnis> {
  const z = await db.radarSelbstanalyse.findFirst({ where: { id, userId } });
  if (!z) return NICHT_DA;
  const bericht = alsBericht(z.bericht);
  if (!bericht || !abhakbar(bericht).includes(schritt)) return { ok: false, grund: "Diesen Schritt gibt es in Ihrem Bericht nicht." };
  const bisher = Array.isArray(z.erledigt) ? z.erledigt.filter((e): e is string => typeof e === "string") : [];
  const neu = erledigt ? [...new Set([...bisher, schritt])] : bisher.filter((e) => e !== schritt);
  await db.radarSelbstanalyse.update({ where: { id }, data: { erledigt: neu } });
  return { ok: true };
}

/**
 * Die Erlaubnis, zu diesem Ergebnis angesprochen zu werden.
 *
 * Ausdrücklich, widerruflich und mit Zeitpunkt. Ohne sie bleibt der Bericht,
 * was er ist: ein gekauftes Werkzeug und kein Vertriebskontakt.
 */
export async function setzeKontakt(userId: string, id: string, erlaubt: boolean): Promise<Ergebnis> {
  const z = await db.radarSelbstanalyse.findFirst({ where: { id, userId }, select: { id: true, status: true } });
  if (!z) return NICHT_DA;
  if (z.status !== "abgeschlossen") return { ok: false, grund: "Erst nach dem Abschluss." };
  // Erteilen lässt sie sich nur, wo der Bericht danach fragt. Zurücknehmen immer.
  if (erlaubt) {
    const voll = await db.radarSelbstanalyse.findUnique({ where: { id }, select: { bericht: true } });
    if (!alsBericht(voll?.bericht)?.gespraechPasst) return { ok: false, grund: "Zu diesem Bericht fragen wir nicht danach." };
  }
  await db.radarSelbstanalyse.update({
    where: { id },
    data: { kontaktErlaubt: erlaubt, kontaktErlaubtAm: erlaubt ? new Date() : null },
  });
  return { ok: true };
}

// ——— Verwaltung ———

export type Verwaltungszeile = {
  id: string;
  email: string;
  name: string | null;
  firma: string | null;
  status: "laeuft" | "abgeschlossen";
  begonnenAm: Date;
  abgeschlossenAm: Date | null;
  gesamtbild: string | null;
  kontaktErlaubt: boolean;
  kontaktErlaubtAm: Date | null;
};

export async function alleAnalysen(grenze = 200): Promise<Verwaltungszeile[]> {
  const zeilen = await db.radarSelbstanalyse.findMany({
    orderBy: { updatedAt: "desc" },
    take: grenze,
    include: { user: { select: { email: true, name: true } } },
  });
  return zeilen.map((z) => ({
    id: z.id,
    email: z.user.email,
    name: z.user.name,
    firma: leseStand(z).profil.firma ?? null,
    status: alsStatus(z.status),
    begonnenAm: z.createdAt,
    abgeschlossenAm: z.abgeschlossenAm,
    gesamtbild: alsBericht(z.bericht)?.gesamtbild.titel ?? null,
    kontaktErlaubt: z.kontaktErlaubt,
    kontaktErlaubtAm: z.kontaktErlaubtAm,
  }));
}

/** Eine Analyse für die Verwaltung — ohne Bindung an ein Konto. Nur hinter der Admin-Prüfung aufrufen. */
export async function analyseFuerVerwaltung(id: string) {
  const z = await db.radarSelbstanalyse.findUnique({
    where: { id },
    include: { user: { select: { email: true, name: true } } },
  });
  if (!z) return null;
  return {
    id: z.id,
    email: z.user.email,
    name: z.user.name,
    status: alsStatus(z.status),
    stand: leseStand(z),
    bericht: alsBericht(z.bericht),
    kontaktErlaubt: z.kontaktErlaubt,
    kontaktErlaubtAm: z.kontaktErlaubtAm,
    abgeschlossenAm: z.abgeschlossenAm,
  };
}

export async function radarKennzahlen(): Promise<{ zugaenge: number; laufend: number; abgeschlossen: number; kontakt: number }> {
  const [zugaenge, laufend, abgeschlossen, kontakt] = await Promise.all([
    db.akademieBerechtigung.count({ where: { widerrufenAm: null, produkt: { art: RADAR_ART } } }),
    db.radarSelbstanalyse.count({ where: { status: "laeuft" } }),
    db.radarSelbstanalyse.count({ where: { status: "abgeschlossen" } }),
    db.radarSelbstanalyse.count({ where: { kontaktErlaubt: true } }),
  ]);
  return { zugaenge, laufend, abgeschlossen, kontakt };
}
