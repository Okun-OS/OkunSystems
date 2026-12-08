import { db } from "@/lib/db";
import {
  FREIGABEN,
  istAktiv,
  istFreigabe,
  type Freigabeschluessel,
} from "./freigaben";
import { gilt, type Berechtigung } from "./berechtigung";

/**
 * Was gerade abgeschaltet ist.
 *
 * Gelesen wird nur, was auf `false` steht — alles andere läuft. So ist eine
 * leere Tabelle der Normalfall und nicht die Vollsperre.
 */
export async function abgeschaltete(): Promise<Set<string>> {
  const zeilen = await db.akademieFreigabe.findMany({
    where: { aktiv: false },
    select: { schluessel: true },
  });
  return new Set(zeilen.map((z) => z.schluessel));
}

export async function istFreigegeben(schluessel: Freigabeschluessel): Promise<boolean> {
  return istAktiv(schluessel, await abgeschaltete());
}

export type Freigabestand = {
  schluessel: Freigabeschluessel;
  label: string;
  gruppe: string;
  eigenerSchalter: boolean;
  laeuft: boolean;
  fehlt: Freigabeschluessel[];
  notiz: string | null;
};

/** Der ganze Stand für die Verwaltung. */
export async function freigabestand(): Promise<Freigabestand[]> {
  const zeilen = await db.akademieFreigabe.findMany();
  const aus = new Set(zeilen.filter((z) => !z.aktiv).map((z) => z.schluessel));
  const notizen = new Map(zeilen.map((z) => [z.schluessel, z.notiz]));
  const { fehlendeVoraussetzungen } = await import("./freigaben");
  return FREIGABEN.map((f) => ({
    schluessel: f.schluessel,
    label: f.label,
    gruppe: f.gruppe,
    eigenerSchalter: !aus.has(f.schluessel),
    laeuft: istAktiv(f.schluessel, aus),
    fehlt: fehlendeVoraussetzungen(f.schluessel, aus),
    notiz: notizen.get(f.schluessel) ?? null,
  }));
}

export async function setzeFreigabe(
  schluessel: string,
  aktiv: boolean,
  actorId: string | null,
  notiz?: string | null
): Promise<void> {
  if (!istFreigabe(schluessel)) throw new Error("Unbekannte Freigabe");
  await db.akademieFreigabe.upsert({
    where: { schluessel },
    update: { aktiv, geaendertVonId: actorId, ...(notiz === undefined ? {} : { notiz }) },
    create: { schluessel, aktiv, geaendertVonId: actorId, notiz: notiz ?? null },
  });
}

// ——— Berechtigungen ———

export type MeineBerechtigung = Berechtigung & {
  id: string;
  produktName: string;
  produktSchluessel: string;
  kategorieId: string | null;
};

/**
 * Worauf dieses Konto Anspruch hat.
 *
 * Die Rolle entscheidet das nicht: Ein Käufer von der Website ist ein
 * CLIENT ohne Firma, ein Betriebskunde kann zusätzlich kaufen. Beide
 * unterscheidet nur diese Liste.
 */
export async function meineBerechtigungen(userId: string): Promise<MeineBerechtigung[]> {
  const zeilen = await db.akademieBerechtigung.findMany({
    where: { userId, widerrufenAm: null },
    include: { produkt: { select: { name: true, schluessel: true, kategorieId: true } } },
    orderBy: { createdAt: "asc" },
  });
  const jetzt = new Date();
  return zeilen
    .map((z) => ({
      id: z.id,
      produktId: z.produktId,
      produktName: z.produkt.name,
      produktSchluessel: z.produkt.schluessel,
      kategorieId: z.produkt.kategorieId,
      gueltigAb: z.gueltigAb,
      gueltigBis: z.gueltigBis,
      updatesBis: z.updatesBis,
      widerrufenAm: z.widerrufenAm,
    }))
    .filter((b) => gilt(b, jetzt));
}

export async function hatAkademie(userId: string): Promise<boolean> {
  return (await meineBerechtigungen(userId)).length > 0;
}

/** Darf dieses Konto diese Lektion sehen? */
export async function darfLektion(userId: string, lektionId: string): Promise<boolean> {
  const berechtigt = await meineBerechtigungen(userId);
  const kategorien = berechtigt.map((b) => b.kategorieId).filter((k): k is string => Boolean(k));
  if (kategorien.length === 0) return false;
  const treffer = await db.learningLesson.findFirst({
    where: { id: lektionId, chapter: { categoryId: { in: kategorien } } },
    select: { id: true },
  });
  return Boolean(treffer);
}
