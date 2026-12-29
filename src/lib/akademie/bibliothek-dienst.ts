import { db } from "@/lib/db";

import {
  ABRUF_GRENZE,
  BESCHREIBUNG,
  abrufErlaubt,
  leseDaten,
  leseTags,
  liste,
  markenFuer,
  zeichen,
  zeilen,
  type Daten,
  type Eintragsart,
  type Karte,
} from "./bibliothek";
import { meineBerechtigungen } from "./zugriff";

/**
 * Die Bibliothek gegen die Datenbank.
 *
 * Wer etwas sieht, entscheidet sich an einer Stelle: `sichtkreis`. Jede
 * Liste, jede Einzelseite und später die Suche gehen dort durch — damit ein
 * Eintrag nicht in der Liste fehlt und über seine Adresse doch aufgeht.
 */

export type Sichtkreis = {
  userId: string;
  produktIds: string[];
  /** Hält dieses Konto ein Testprodukt? Nur dann sieht es Testeinträge. */
  test: boolean;
};

/** Was dieses Konto sehen darf — oder null, wenn es kein Mitglied ist. */
export async function sichtkreis(userId: string): Promise<Sichtkreis | null> {
  const rechte = await meineBerechtigungen(userId);
  if (rechte.length === 0) return null;
  const produktIds = rechte.map((r) => r.produktId);
  const test =
    (await db.akademieProdukt.count({ where: { id: { in: produktIds }, istTest: true } })) > 0;
  return { userId, produktIds, test };
}

export function woSichtbar(kreis: Sichtkreis) {
  return {
    sichtbar: true,
    OR: [{ produktId: null }, { produktId: { in: kreis.produktIds } }],
    ...(kreis.test ? {} : { istTest: false }),
  };
}

/** Wie viele sichtbare Einträge es je Art gibt — für die Navigation. */
export async function anzahlJeArt(kreis: Sichtkreis): Promise<Record<string, number>> {
  const gruppen = await db.akademieEintrag.groupBy({
    by: ["art"],
    where: woSichtbar(kreis),
    _count: { _all: true },
  });
  return Object.fromEntries(gruppen.map((g) => [g.art, g._count._all]));
}

type Zeile = {
  id: string;
  art: string;
  titel: string;
  kurz: string | null;
  kategorie: string | null;
  tags: string;
  inhalt: string | null;
  daten: string;
  datum: Date | null;
  istTest: boolean;
};

function suchtextFuer(art: Eintragsart, daten: Daten, inhalt: string | null): string {
  const teile: string[] = [];
  if (art === "werkzeug") {
    teile.push(zeichen(daten, "anbieter"), ...liste(daten, "einsatz"), ...liste(daten, "staerken"));
  }
  if (art === "ablauf") {
    teile.push(...liste(daten, "werkzeuge"), ...zeilen(daten, "schritte").map((s) => String(s.titel ?? "")));
  }
  if (art === "begriff" || art === "neuigkeit") teile.push(inhalt ?? "");
  // Der Wortlaut eines Prompts gehört nicht in die Liste: Sie ginge sonst
  // mit dem ganzen Bestand an den Browser, und die Bremse beim Öffnen
  // hielte nichts mehr auf.
  return teile.filter(Boolean).join(" ").slice(0, 600);
}

function alsKarte(z: Zeile, art: Eintragsart, gemerkt: ReadonlySet<string>): Karte {
  const daten = leseDaten(art, z.daten);
  return {
    id: z.id,
    titel: z.titel,
    kurz: z.kurz,
    kategorie: z.kategorie,
    tags: leseTags(z.tags),
    istTest: z.istTest,
    gemerkt: gemerkt.has(z.id),
    marken: markenFuer(art, daten),
    suchtext: suchtextFuer(art, daten, z.inhalt),
    zwecke: art === "werkzeug" ? liste(daten, "einsatz") : [],
  };
}

async function gemerkteEintraege(userId: string): Promise<Set<string>> {
  const merker = await db.akademieMerker.findMany({
    where: { userId, art: "eintrag" },
    select: { zielId: true },
  });
  return new Set(merker.map((m) => m.zielId));
}

const REIHENFOLGE = [{ position: "asc" as const }, { titel: "asc" as const }];

/** Die Karten einer Art, in der Reihenfolge der Verwaltung. */
export async function kartenFuer(kreis: Sichtkreis, art: Eintragsart): Promise<Karte[]> {
  const [zeilenDb, gemerkt] = await Promise.all([
    db.akademieEintrag.findMany({ where: { art, ...woSichtbar(kreis) }, orderBy: REIHENFOLGE }),
    gemerkteEintraege(kreis.userId),
  ]);
  return zeilenDb.map((z) => alsKarte(z, art, gemerkt));
}

export type Volleintrag = {
  id: string;
  art: Eintragsart;
  titel: string;
  kurz: string | null;
  kategorie: string | null;
  tags: string[];
  inhalt: string | null;
  daten: Daten;
  datum: Date | null;
  istTest: boolean;
  gemerkt: boolean;
  geaendert: Date;
};

function alsVoll(
  z: Zeile & { updatedAt: Date },
  art: Eintragsart,
  gemerkt: ReadonlySet<string>
): Volleintrag {
  return {
    id: z.id,
    art,
    titel: z.titel,
    kurz: z.kurz,
    kategorie: z.kategorie,
    tags: leseTags(z.tags),
    inhalt: z.inhalt?.trim() ? z.inhalt : null,
    daten: leseDaten(art, z.daten),
    datum: z.datum,
    istTest: z.istTest,
    gemerkt: gemerkt.has(z.id),
    geaendert: z.updatedAt,
  };
}

/** Alle Einträge einer Art mit vollem Inhalt — für Arten ohne Einzelseite. */
export async function eintraegeFuer(kreis: Sichtkreis, art: Eintragsart): Promise<Volleintrag[]> {
  const [zeilenDb, gemerkt] = await Promise.all([
    db.akademieEintrag.findMany({
      where: { art, ...woSichtbar(kreis) },
      orderBy: art === "neuigkeit" ? [{ datum: "desc" }, { createdAt: "desc" }] : REIHENFOLGE,
    }),
    gemerkteEintraege(kreis.userId),
  ]);
  return zeilenDb.map((z) => alsVoll(z, art, gemerkt));
}

export type Oeffnung =
  | { status: "ok"; eintrag: Volleintrag }
  | { status: "fehlt" }
  | { status: "gebremst"; grenze: number };

const TAG_MS = 24 * 60 * 60 * 1000;

/**
 * Einen Eintrag mit eigener Seite öffnen.
 *
 * Gezählt wird jedes Öffnen eines anderen Eintrags, höchstens einmal je
 * Stunde und Eintrag. Wer an einem Tag mehr verschiedene öffnet, als sich
 * lesen lassen, bekommt für den Rest des Tages nur noch, was er schon
 * geöffnet hat.
 */
export async function oeffneEintrag(
  kreis: Sichtkreis,
  art: Eintragsart,
  id: string,
  jetzt: Date = new Date()
): Promise<Oeffnung> {
  const z = await db.akademieEintrag.findFirst({ where: { id, art, ...woSichtbar(kreis) } });
  if (!z) return { status: "fehlt" };

  const abrufe = await db.akademieAbruf.findMany({
    where: { userId: kreis.userId, createdAt: { gt: new Date(jetzt.getTime() - TAG_MS) } },
    select: { eintragId: true, createdAt: true },
  });
  const geoeffnet = new Set(abrufe.map((a) => a.eintragId));
  if (!abrufErlaubt(geoeffnet, id)) return { status: "gebremst", grenze: ABRUF_GRENZE };

  const vorEinerStunde = jetzt.getTime() - 60 * 60 * 1000;
  const geradeErst = abrufe.some((a) => a.eintragId === id && a.createdAt.getTime() > vorEinerStunde);
  if (!geradeErst) {
    await db.akademieAbruf.create({ data: { userId: kreis.userId, eintragId: id, createdAt: jetzt } });
  }

  const gemerkt = await gemerkteEintraege(kreis.userId);
  return { status: "ok", eintrag: alsVoll(z, art, gemerkt) };
}

/** Wie oft die Einträge einer Art zuletzt geöffnet wurden — für die Verwaltung. */
export async function abrufeJeEintrag(art: Eintragsart, tage = 30): Promise<Map<string, number>> {
  const seit = new Date(Date.now() - tage * TAG_MS);
  const gruppen = await db.akademieAbruf.groupBy({
    by: ["eintragId"],
    where: { createdAt: { gt: seit }, eintrag: { art } },
    _count: { _all: true },
  });
  return new Map(gruppen.map((g) => [g.eintragId, g._count._all]));
}

/** Was unter einer Lektion aus der Bibliothek erscheint. */
export async function eintraegeZurLektion(
  kreis: Sichtkreis,
  lektionId: string
): Promise<{ id: string; art: Eintragsart; titel: string; kurz: string | null; pfad: string }[]> {
  const zeilenDb = await db.akademieEintrag.findMany({
    // Lernkarten gehören in den Karteikasten — unter der Lektion stünde ihre Antwort offen da.
    where: { lektionId, art: { not: "karte" }, ...woSichtbar(kreis) },
    orderBy: REIHENFOLGE,
    select: { id: true, art: true, titel: true, kurz: true },
  });
  return zeilenDb
    .filter((z): z is typeof z & { art: Eintragsart } => z.art in BESCHREIBUNG)
    .map((z) => {
      const b = BESCHREIBUNG[z.art];
      return {
        id: z.id,
        art: z.art,
        titel: z.titel,
        kurz: z.kurz,
        pfad: b.mitDetailseite ? `${b.pfad}/${z.id}` : `${b.pfad}#${z.id}`,
      };
    });
}

/** Merken oder vergessen. Nur, was das Konto auch sehen darf. */
export async function schalteEintragMerker(kreis: Sichtkreis, id: string): Promise<boolean | null> {
  const z = await db.akademieEintrag.findFirst({
    where: { id, ...woSichtbar(kreis) },
    select: { id: true, titel: true },
  });
  if (!z) return null;
  const vorhanden = await db.akademieMerker.findFirst({
    where: { userId: kreis.userId, art: "eintrag", zielId: id },
    select: { id: true },
  });
  if (vorhanden) {
    await db.akademieMerker.delete({ where: { id: vorhanden.id } });
    return false;
  }
  await db.akademieMerker.create({
    data: { userId: kreis.userId, art: "eintrag", zielId: id, titel: z.titel.slice(0, 200) },
  });
  return true;
}

// ——— Eigene Prompts ———

export const EIGENE_MAX = 300;
export const PROMPT_MAX = 20000;
/** So viele Stände bleiben je Prompt erhalten; ältere fallen weg. */
export const VERSIONEN_MAX = 40;

export type EigenerPromptKarte = {
  id: string;
  titel: string;
  kategorie: string | null;
  anfang: string;
  versionen: number;
  geaendert: string;
};

export async function meinePrompts(userId: string): Promise<EigenerPromptKarte[]> {
  const zeilenDb = await db.akademieEigenerPrompt.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    include: {
      versionen: { orderBy: { nummer: "desc" }, take: 1, select: { text: true } },
      _count: { select: { versionen: true } },
    },
  });
  return zeilenDb.map((p) => ({
    id: p.id,
    titel: p.titel,
    kategorie: p.kategorie,
    anfang: (p.versionen[0]?.text ?? "").slice(0, 220),
    versionen: p._count.versionen,
    geaendert: p.updatedAt.toISOString(),
  }));
}

export type EigenerPrompt = {
  id: string;
  titel: string;
  kategorie: string | null;
  vorlageId: string | null;
  versionen: { nummer: number; text: string; notiz: string | null; am: string }[];
};

export async function meinPrompt(userId: string, id: string): Promise<EigenerPrompt | null> {
  const p = await db.akademieEigenerPrompt.findFirst({
    where: { id, userId },
    include: { versionen: { orderBy: { nummer: "desc" } } },
  });
  if (!p) return null;
  return {
    id: p.id,
    titel: p.titel,
    kategorie: p.kategorie,
    vorlageId: p.vorlageId,
    versionen: p.versionen.map((v) => ({
      nummer: v.nummer,
      text: v.text,
      notiz: v.notiz,
      am: v.createdAt.toISOString(),
    })),
  };
}

function sauber(text: string, max: number): string {
  return text.replace(/\r/g, "").trim().slice(0, max);
}

export async function legePromptAn(
  userId: string,
  { titel, kategorie, text, vorlageId }: { titel: string; kategorie?: string | null; text: string; vorlageId?: string | null }
): Promise<{ id: string } | { fehler: string }> {
  const inhalt = sauber(text, PROMPT_MAX);
  if (!inhalt) return { fehler: "Der Prompt ist leer." };
  if ((await db.akademieEigenerPrompt.count({ where: { userId } })) >= EIGENE_MAX) {
    return { fehler: `Mehr als ${EIGENE_MAX} eigene Prompts sind nicht vorgesehen. Bitte räumen Sie zuerst auf.` };
  }
  const p = await db.akademieEigenerPrompt.create({
    data: {
      userId,
      titel: sauber(titel, 160) || "Ohne Titel",
      kategorie: sauber(kategorie ?? "", 60) || null,
      vorlageId: vorlageId ?? null,
      versionen: { create: { nummer: 1, text: inhalt } },
    },
  });
  return { id: p.id };
}

/**
 * Einen eigenen Prompt speichern.
 *
 * Ändert sich der Wortlaut, entsteht ein neuer Stand. Ändert sich nur der
 * Titel oder die Kategorie, nicht — eine Versionsliste voller gleicher
 * Texte wäre keine.
 */
export async function speicherePrompt(
  userId: string,
  id: string,
  { titel, kategorie, text, notiz }: { titel: string; kategorie?: string | null; text: string; notiz?: string | null }
): Promise<{ neueVersion: number | null } | { fehler: string }> {
  const p = await db.akademieEigenerPrompt.findFirst({
    where: { id, userId },
    include: { versionen: { orderBy: { nummer: "desc" }, take: 1 } },
  });
  if (!p) return { fehler: "Diesen Prompt gibt es nicht." };
  const inhalt = sauber(text, PROMPT_MAX);
  if (!inhalt) return { fehler: "Der Prompt ist leer." };

  const letzte = p.versionen[0];
  const neu = !letzte || letzte.text !== inhalt;
  const nummer = (letzte?.nummer ?? 0) + 1;

  await db.akademieEigenerPrompt.update({
    where: { id },
    data: {
      titel: sauber(titel, 160) || "Ohne Titel",
      kategorie: sauber(kategorie ?? "", 60) || null,
      ...(neu
        ? { versionen: { create: { nummer, text: inhalt, notiz: sauber(notiz ?? "", 200) || null } } }
        : {}),
    },
  });

  if (neu) {
    // Die ältesten Stände fallen weg, sobald es zu viele werden.
    const alte = await db.akademiePromptVersion.findMany({
      where: { promptId: id },
      orderBy: { nummer: "desc" },
      skip: VERSIONEN_MAX,
      select: { id: true },
    });
    if (alte.length > 0) {
      await db.akademiePromptVersion.deleteMany({ where: { id: { in: alte.map((a) => a.id) } } });
    }
  }
  return { neueVersion: neu ? nummer : null };
}

/** Einen früheren Stand zurückholen — als neuen Stand, nicht durch Löschen der späteren. */
export async function stellePromptWiederHer(
  userId: string,
  id: string,
  nummer: number
): Promise<{ neueVersion: number | null } | { fehler: string }> {
  const p = await db.akademieEigenerPrompt.findFirst({
    where: { id, userId },
    include: { versionen: { where: { nummer } } },
  });
  const stand = p?.versionen[0];
  if (!p || !stand) return { fehler: "Diesen Stand gibt es nicht." };
  return speicherePrompt(userId, id, {
    titel: p.titel,
    kategorie: p.kategorie,
    text: stand.text,
    notiz: `Stand ${nummer} zurückgeholt`,
  });
}

export async function loeschePrompt(userId: string, id: string): Promise<boolean> {
  const treffer = await db.akademieEigenerPrompt.deleteMany({ where: { id, userId } });
  return treffer.count > 0;
}
