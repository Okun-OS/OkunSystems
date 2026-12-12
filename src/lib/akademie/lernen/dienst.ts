import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

import { db } from "@/lib/db";

import { istFreigabe } from "../freigaben";
import { PRUEFUNGSNAME, fehlendePruefungen, lesePruefstand, standImKatalog, type Katalogstand, type Pruefstand, type Pruefungsart } from "./pruefung";
import { leseLektion, type Lektionsinhalt, type Schemafehler, type Vorlage } from "./schema";

export { KATALOGSTAND, KATALOGSTANDNAME, PRUEFUNGEN, PRUEFUNGSNAME, fehlendePruefungen, lesePruefstand, standImKatalog } from "./pruefung";
export type { Katalogstand, Pruefstand, Pruefungsart } from "./pruefung";

/**
 * Programmierte Lektionen: Fassungen, Freigabe, Nutzerstände.
 *
 * Der Weg einer Lektion: Datei → geprüfter Entwurf → drei Häkchen
 * (Redaktion, Technik, Recht) → veröffentlicht. Zurück geht es, indem eine
 * ältere Fassung wieder veröffentlicht wird. Gelöscht wird nichts.
 */

// ——— Lesen ———

export type AktiverInhalt = { id: string; fassung: number; lektion: Lektionsinhalt };

/**
 * Die veröffentlichte Fassung einer Lektion — oder nichts.
 *
 * Die Daten werden bei jedem Lesen erneut gegen das Schema geprüft: Eine
 * Fassung, die eine frühere Engine geschrieben hat und die heutige nicht
 * mehr versteht, erscheint nicht, statt die Seite zu brechen.
 */
export async function aktiverInhalt(lektionId: string): Promise<AktiverInhalt | null> {
  const zeile = await db.akademieLektionsinhalt.findFirst({
    where: { lektionId, zustand: "veroeffentlicht" },
    orderBy: { fassung: "desc" },
    select: { id: true, fassung: true, daten: true },
  });
  if (!zeile) return null;
  const gelesen = leseLektion(zeile.daten);
  if (!gelesen.ok) {
    console.warn(`[akademie] Lektionsinhalt ${zeile.id} passt nicht mehr zum Schema:`, gelesen.fehler.slice(0, 3));
    return null;
  }
  return { id: zeile.id, fassung: zeile.fassung, lektion: gelesen.lektion };
}

/** Eine bestimmte Fassung — für die Vorschau der Verwaltung. */
export async function inhaltDerFassung(lektionId: string, fassung: number): Promise<AktiverInhalt | null> {
  const zeile = await db.akademieLektionsinhalt.findUnique({
    where: { lektionId_fassung: { lektionId, fassung } },
    select: { id: true, fassung: true, daten: true },
  });
  if (!zeile) return null;
  const gelesen = leseLektion(zeile.daten);
  return gelesen.ok ? { id: zeile.id, fassung: zeile.fassung, lektion: gelesen.lektion } : null;
}

export async function fassungenVon(lektionId: string) {
  const zeilen = await db.akademieLektionsinhalt.findMany({
    where: { lektionId },
    orderBy: { fassung: "desc" },
    select: { id: true, kennung: true, vorlage: true, fassung: true, zustand: true, pruefung: true, notiz: true, createdAt: true, veroeffentlichtAm: true, daten: true },
  });
  return zeilen.map((z) => {
    const gelesen = leseLektion(z.daten);
    return {
      id: z.id,
      kennung: z.kennung,
      vorlage: z.vorlage as Vorlage,
      fassung: z.fassung,
      zustand: z.zustand,
      pruefung: lesePruefstand(z.pruefung),
      notiz: z.notiz,
      createdAt: z.createdAt,
      veroeffentlichtAm: z.veroeffentlichtAm,
      titel: gelesen.ok ? gelesen.lektion.title : "(nicht lesbar)",
      lesbar: gelesen.ok,
      dateiversion: gelesen.ok ? gelesen.lektion.version : null,
      dateistatus: gelesen.ok ? gelesen.lektion.status : null,
    };
  });
}

/** Für die Übersicht: je Lektion, was veröffentlicht ist und ob ein Entwurf wartet. */
export async function inhaltsuebersicht(lektionIds: string[]) {
  const zeilen = await db.akademieLektionsinhalt.findMany({
    where: { lektionId: { in: lektionIds } },
    orderBy: { fassung: "desc" },
    select: { lektionId: true, kennung: true, vorlage: true, fassung: true, zustand: true },
  });
  const je = new Map<string, { kennung: string; vorlage: string; veroeffentlicht: number | null; neuesteFassung: number; entwurf: boolean }>();
  for (const z of zeilen) {
    const e = je.get(z.lektionId) ?? { kennung: z.kennung, vorlage: z.vorlage, veroeffentlicht: null, neuesteFassung: z.fassung, entwurf: false };
    if (z.zustand === "veroeffentlicht" && e.veroeffentlicht === null) e.veroeffentlicht = z.fassung;
    if (z.zustand === "entwurf") e.entwurf = true;
    je.set(z.lektionId, e);
  }
  return je;
}

// ——— Dateien im Repository ———

const ORDNER = path.join(process.cwd(), "content", "akademie", "lektionen");

/** Die Lektionsdateien, die mit dem Code ausgeliefert werden. */
export async function dateienImRepository(): Promise<{ datei: string; kennung: string }[]> {
  const namen = await readdir(ORDNER).catch(() => [] as string[]);
  return namen
    .filter((n) => /^\d{2}\.\d{2}\.json$/.test(n))
    .sort()
    .map((n) => ({ datei: n, kennung: n.replace(/\.json$/, "") }));
}

const ASSETS = path.join(process.cwd(), "content", "akademie", "assets");

/** Liegt die Datei eines Assets im Repository? Wege, die den Ordner verlassen, gelten als nicht vorhanden. */
export async function assetVorhanden(weg: string): Promise<boolean> {
  const ziel = path.resolve(ASSETS, weg);
  if (!ziel.startsWith(ASSETS + path.sep)) return false;
  return stat(ziel).then((s) => s.isFile()).catch(() => false);
}

const ASSETTYP: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".vtt": "text/vtt; charset=utf-8",
};

/**
 * Die Datei zu einem Asset einer Lektion — oder nichts.
 *
 * Der Weg kommt aus einer geprüften Lektionsdatei, nie aus der Anfrage. Trotzdem wird er hier noch
 * einmal gegen den Ordner gehalten: Was nicht darunter liegt, gibt es nicht.
 */
export async function assetDatei(lektion: Lektionsinhalt, assetId: string): Promise<{ pfad: string; groesse: number; typ: string } | null> {
  const asset = lektion.assets.find((a) => a.id === assetId);
  if (!asset) return null;
  const ziel = path.resolve(ASSETS, asset.path);
  if (!ziel.startsWith(ASSETS + path.sep)) return null;
  const typ = ASSETTYP[path.extname(ziel).toLowerCase()];
  if (!typ) return null;
  const info = await stat(ziel).catch(() => null);
  if (!info?.isFile()) return null;
  return { pfad: ziel, groesse: info.size, typ };
}

export async function leseDatei(kennung: string): Promise<string | null> {
  if (!/^\d{2}\.\d{2}$/.test(kennung)) return null;
  return readFile(path.join(ORDNER, `${kennung}.json`), "utf8").catch(() => null);
}

// ——— Katalog: die 55 programmierten Lektionen und ihr Stand ———

export type Katalogeintrag = {
  id: string;
  moduleId: string;
  titel: string;
  format: "A" | "I";
  arbeitstitel: string;
  kernkonzept: string;
  abnahme: string;
  vorlage: string;
  vorlageGebaut: boolean;
  luecke?: string;
  rechtspruefung?: boolean;
};

function alsKatalogeintrag(roh: unknown): Katalogeintrag | null {
  if (!roh || typeof roh !== "object") return null;
  const r = roh as Record<string, unknown>;
  const s = (k: string) => (typeof r[k] === "string" ? (r[k] as string) : null);
  const id = s("id");
  const format = s("format");
  if (!id || !/^\d{2}\.\d{2}$/.test(id) || (format !== "A" && format !== "I")) return null;
  const titel = s("titel");
  const vorlage = s("vorlage");
  if (!titel || !vorlage) return null;
  return {
    id,
    moduleId: s("moduleId") ?? id.slice(0, 2),
    titel,
    format,
    arbeitstitel: s("arbeitstitel") ?? "",
    kernkonzept: s("kernkonzept") ?? "",
    abnahme: s("abnahme") ?? "",
    vorlage,
    vorlageGebaut: r.vorlageGebaut === true,
    luecke: s("luecke") ?? undefined,
    rechtspruefung: r.rechtspruefung === true || undefined,
  };
}

/** Der Katalog aus dem Repository. Fehlt die Datei, ist er leer — keine Seite bricht daran. */
export async function leseKatalog(): Promise<{ stand: string | null; lektionen: Katalogeintrag[] }> {
  const text = await readFile(path.join(process.cwd(), "content", "akademie", "katalog.json"), "utf8").catch(() => null);
  if (!text) return { stand: null, lektionen: [] };
  try {
    const roh = JSON.parse(text) as { stand?: unknown; lektionen?: unknown };
    const lektionen = Array.isArray(roh.lektionen) ? roh.lektionen.map(alsKatalogeintrag).filter((e): e is Katalogeintrag => e !== null) : [];
    return { stand: typeof roh.stand === "string" ? roh.stand : null, lektionen };
  } catch {
    return { stand: null, lektionen: [] };
  }
}

export type Katalogzeile = Katalogeintrag & {
  stand: Katalogstand;
  hatDatei: boolean;
  lektionId: string | null;
  lektionstitel: string | null;
  istTest: boolean;
  veroeffentlicht: number | null;
  neuesteFassung: number | null;
  pruefung: Pruefstand;
};

export async function katalogstand(): Promise<{ stand: string | null; zeilen: Katalogzeile[] }> {
  const [katalog, dateien, zeilen] = await Promise.all([
    leseKatalog(),
    dateienImRepository(),
    db.akademieLektionsinhalt.findMany({
      orderBy: { fassung: "desc" },
      select: { kennung: true, lektionId: true, fassung: true, zustand: true, pruefung: true, lektion: { select: { title: true } } },
    }),
  ]);
  const mitDatei = new Set(dateien.map((d) => d.kennung));
  type Sammlung = { lektionId: string; titel: string; veroeffentlicht: number | null; entwurf: boolean; neueste: number; pruefung: Pruefstand };
  const je = new Map<string, Sammlung>();
  for (const z of zeilen) {
    // Hängt eine Kennung an mehreren Lektionen (Testkurs und echter Kurs), zählt die, die keine Testlektion ist.
    const vorhanden = je.get(z.kennung);
    if (vorhanden && vorhanden.lektionId !== z.lektionId) {
      const neuIstTest = z.lektion.title.startsWith("[TEST]");
      const altIstTest = vorhanden.titel.startsWith("[TEST]");
      if (neuIstTest || !altIstTest) continue;
      je.delete(z.kennung);
    }
    const e = je.get(z.kennung) ?? { lektionId: z.lektionId, titel: z.lektion.title, veroeffentlicht: null, entwurf: false, neueste: z.fassung, pruefung: lesePruefstand(z.pruefung) };
    if (z.zustand === "veroeffentlicht" && e.veroeffentlicht === null) {
      e.veroeffentlicht = z.fassung;
      e.pruefung = lesePruefstand(z.pruefung);
    }
    if (z.zustand === "entwurf") e.entwurf = true;
    je.set(z.kennung, e);
  }
  return {
    stand: katalog.stand,
    zeilen: katalog.lektionen.map((k) => {
      const d = je.get(k.id) ?? null;
      return {
        ...k,
        stand: standImKatalog(k, mitDatei.has(k.id), d),
        hatDatei: mitDatei.has(k.id),
        lektionId: d?.lektionId ?? null,
        lektionstitel: d?.titel ?? null,
        istTest: Boolean(d?.titel.startsWith("[TEST]")),
        veroeffentlicht: d?.veroeffentlicht ?? null,
        neuesteFassung: d?.neueste ?? null,
        pruefung: d?.pruefung ?? {},
      };
    }),
  };
}

// ——— Import ———

export type Importergebnis =
  | { ok: true; id: string; fassung: number; hinweise: string[] }
  | { ok: false; fehler: Schemafehler[] };

/**
 * Eine Lektionsdatei als neuen Entwurf aufnehmen.
 *
 * Geprüft wird alles, was sich ohne Menschen prüfen lässt: das Schema, die
 * Schalter, die die Datei nennt, ob die Kennung schon an einer anderen
 * Lektion hängt, und ob die genannten Assets eine Datei haben. Was dann
 * noch fehlt — ob der Inhalt stimmt — halten die drei Häkchen fest.
 */
export async function importiere({ lektionId, text, userId }: { lektionId: string; text: string; userId: string }): Promise<Importergebnis> {
  let roh: unknown;
  try {
    roh = JSON.parse(text);
  } catch (fehler) {
    return { ok: false, fehler: [{ pfad: "(Datei)", text: `Kein gültiges JSON: ${(fehler as Error).message}` }] };
  }
  const gelesen = leseLektion(roh);
  if (!gelesen.ok) return gelesen;
  const lektion = gelesen.lektion;

  const fehler: Schemafehler[] = [];
  const hinweise: string[] = [];

  for (const f of lektion.featureFlags) {
    if (!istFreigabe(f)) fehler.push({ pfad: "featureFlags", text: `Den Schalter „${f}“ gibt es nicht.` });
  }
  // Dieselbe Kennung an zwei Lektionen wäre ein Versehen — außer die andere ist eine Testlektion.
  const woanders = await db.akademieLektionsinhalt.findFirst({
    where: { kennung: lektion.id, lektionId: { not: lektionId }, lektion: { NOT: { title: { startsWith: "[TEST]" } } } },
    select: { lektion: { select: { title: true } } },
  });
  if (woanders) fehler.push({ pfad: "id", text: `Die Kennung ${lektion.id} hängt schon an der Lektion „${woanders.lektion.title}“.` });
  const andereKennung = await db.akademieLektionsinhalt.findFirst({
    where: { lektionId, kennung: { not: lektion.id } },
    select: { kennung: true },
  });
  if (andereKennung) fehler.push({ pfad: "id", text: `An dieser Lektion hängt bereits die Kennung ${andereKennung.kennung}. Eine Lektion trägt nur eine Kennung.` });

  const ids = new Set<string>();
  for (const a of lektion.assets) {
    if (ids.has(a.id)) fehler.push({ pfad: "assets", text: `Das Asset „${a.id}“ ist doppelt.` });
    ids.add(a.id);
    if (!(await assetVorhanden(a.path))) fehler.push({ pfad: "assets", text: `Zum Asset „${a.id}“ fehlt die Datei content/akademie/assets/${a.path}.` });
  }
  for (const a of lektion.assets) {
    if (!ASSETTYP[path.extname(a.path).toLowerCase()]) fehler.push({ pfad: "assets", text: `Das Asset „${a.id}“ hat eine Dateiart, die nicht ausgeliefert wird (${path.extname(a.path) || "ohne Endung"}).` });
  }
  if (lektion.template === "motion" && !lektion.content.ton) {
    hinweise.push("Ohne Sprecheraufnahme: Die Animation läuft stumm, mit Untertiteln.");
  }
  if (!lektion.review.editorial) hinweise.push("Die Datei gilt selbst als redaktionell ungeprüft.");
  if (lektion.sources.length === 0) hinweise.push("Die Datei nennt keine Quellen.");

  if (fehler.length > 0) return { ok: false, fehler };

  const letzte = await db.akademieLektionsinhalt.findFirst({ where: { lektionId }, orderBy: { fassung: "desc" }, select: { fassung: true } });
  const neu = await db.akademieLektionsinhalt.create({
    data: {
      lektionId,
      kennung: lektion.id,
      vorlage: lektion.template,
      fassung: (letzte?.fassung ?? 0) + 1,
      daten: lektion,
      erstelltVonId: userId,
    },
    select: { id: true, fassung: true },
  });
  return { ok: true, id: neu.id, fassung: neu.fassung, hinweise };
}

// ——— Prüfen, veröffentlichen, zurücknehmen ———

export async function haltePruefungFest(id: string, art: Pruefungsart, an: boolean, wer: { name: string | null; email: string }): Promise<boolean> {
  const zeile = await db.akademieLektionsinhalt.findUnique({ where: { id }, select: { pruefung: true, zustand: true } });
  // An einer veröffentlichten Fassung wird nichts mehr nachgetragen — sie ist, was abgenommen wurde.
  if (!zeile || zeile.zustand === "veroeffentlicht") return false;
  const stand = lesePruefstand(zeile.pruefung);
  if (an) stand[art] = { am: new Date().toISOString(), von: wer.name?.trim() || wer.email };
  else delete stand[art];
  await db.akademieLektionsinhalt.update({ where: { id }, data: { pruefung: stand } });
  return true;
}

export type Veroeffentlichung = { ok: true } | { ok: false; grund: string };

/**
 * Eine Fassung veröffentlichen.
 *
 * Nur mit allen drei Prüfungen. Was bisher veröffentlicht war, gilt danach
 * als abgelöst und bleibt für den Rückweg erhalten.
 */
export async function veroeffentliche(id: string): Promise<Veroeffentlichung> {
  const zeile = await db.akademieLektionsinhalt.findUnique({ where: { id }, select: { lektionId: true, pruefung: true, daten: true } });
  if (!zeile) return { ok: false, grund: "Diese Fassung gibt es nicht." };
  if (!leseLektion(zeile.daten).ok) return { ok: false, grund: "Die Fassung passt nicht mehr zum Schema. Bitte neu importieren." };
  const offen = fehlendePruefungen(lesePruefstand(zeile.pruefung));
  if (offen.length > 0) return { ok: false, grund: `Es fehlt die Prüfung: ${offen.map((p) => PRUEFUNGSNAME[p]).join(", ")}.` };

  await db.$transaction([
    db.akademieLektionsinhalt.updateMany({ where: { lektionId: zeile.lektionId, zustand: "veroeffentlicht" }, data: { zustand: "abgeloest" } }),
    db.akademieLektionsinhalt.update({ where: { id }, data: { zustand: "veroeffentlicht", veroeffentlichtAm: new Date() } }),
  ]);
  return { ok: true };
}

export async function haltNotizFest(id: string, notiz: string): Promise<void> {
  await db.akademieLektionsinhalt.updateMany({ where: { id }, data: { notiz: notiz.trim().slice(0, 2000) || null } });
}

/** Die Veröffentlichung zurücknehmen: Die Lektion zeigt wieder ihre Textfassung. */
export async function nimmZurueck(lektionId: string): Promise<void> {
  await db.akademieLektionsinhalt.updateMany({ where: { lektionId, zustand: "veroeffentlicht" }, data: { zustand: "abgeloest" } });
}

// ——— Was jemand gebaut hat ———

/** Größer wird kein Stand: ein paar Abläufe und Prompts, kein Archiv. */
export const STAND_MAX_ZEICHEN = 120_000;

export type Nutzerstand = { daten: unknown; engineVersion: number; inhaltFassung: number; updatedAt: Date };

export async function meinLektionsstand(userId: string, lektionId: string, vorlage: string): Promise<Nutzerstand | null> {
  const zeile = await db.akademieLektionsstand.findUnique({
    where: { userId_lektionId: { userId, lektionId } },
    select: { vorlage: true, daten: true, engineVersion: true, inhaltFassung: true, updatedAt: true },
  });
  if (!zeile || zeile.vorlage !== vorlage) return null;
  return { daten: zeile.daten, engineVersion: zeile.engineVersion, inhaltFassung: zeile.inhaltFassung, updatedAt: zeile.updatedAt };
}

export async function speichereLektionsstand({
  userId,
  lektionId,
  vorlage,
  engineVersion,
  inhaltFassung,
  daten,
}: {
  userId: string;
  lektionId: string;
  vorlage: string;
  engineVersion: number;
  inhaltFassung: number;
  daten: unknown;
}): Promise<boolean> {
  let text: string;
  try {
    text = JSON.stringify(daten);
  } catch {
    return false;
  }
  if (!text || text.length > STAND_MAX_ZEICHEN) return false;
  const sauber = JSON.parse(text);
  await db.akademieLektionsstand.upsert({
    where: { userId_lektionId: { userId, lektionId } },
    update: { vorlage, engineVersion, inhaltFassung, daten: sauber },
    create: { userId, lektionId, vorlage, engineVersion, inhaltFassung, daten: sauber },
  });
  return true;
}

export async function loescheLektionsstand(userId: string, lektionId: string): Promise<void> {
  await db.akademieLektionsstand.deleteMany({ where: { userId, lektionId } });
}
