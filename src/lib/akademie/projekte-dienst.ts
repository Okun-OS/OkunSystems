import { db } from "@/lib/db";

import {
  PROJEKTE_MAX,
  bereinige,
  darfBearbeiten,
  darfLoeschen,
  fehltZumEinreichen,
  istStatus,
  type Projektinhalt,
  type Projektstatus,
} from "./projekte";

/**
 * Das Portfolio gegen die Datenbank.
 *
 * Jede Abfrage hier nimmt das Konto mit: Ein Projekt findet nur, wem es
 * gehört. Die Verwaltung hat eigene Funktionen und sieht nur, was
 * eingereicht wurde.
 */

export type Projekt = Projektinhalt & {
  id: string;
  status: Projektstatus;
  eingereichtAm: Date | null;
  rueckmeldung: string | null;
  bewertetAm: Date | null;
  geaendert: Date;
};

type Zeile = {
  id: string;
  titel: string;
  ausgangslage: string;
  vorgehen: string;
  ergebnis: string;
  werkzeuge: string;
  link: string | null;
  status: string;
  eingereichtAm: Date | null;
  rueckmeldung: string | null;
  bewertetAm: Date | null;
  updatedAt: Date;
};

function alsProjekt(z: Zeile): Projekt {
  return {
    id: z.id,
    titel: z.titel,
    ausgangslage: z.ausgangslage,
    vorgehen: z.vorgehen,
    ergebnis: z.ergebnis,
    werkzeuge: z.werkzeuge,
    link: z.link,
    status: istStatus(z.status) ? z.status : "entwurf",
    eingereichtAm: z.eingereichtAm,
    rueckmeldung: z.rueckmeldung,
    bewertetAm: z.bewertetAm,
    geaendert: z.updatedAt,
  };
}

export async function meineProjekte(userId: string): Promise<Projekt[]> {
  const zeilen = await db.akademieProjekt.findMany({ where: { userId }, orderBy: { updatedAt: "desc" } });
  return zeilen.map(alsProjekt);
}

export async function meinProjekt(userId: string, id: string): Promise<Projekt | null> {
  const z = await db.akademieProjekt.findFirst({ where: { id, userId } });
  return z ? alsProjekt(z) : null;
}

export async function legeProjektAn(userId: string, titel: string): Promise<{ id: string } | { fehler: string }> {
  if ((await db.akademieProjekt.count({ where: { userId } })) >= PROJEKTE_MAX) {
    return { fehler: `Mehr als ${PROJEKTE_MAX} Projekte sind nicht vorgesehen.` };
  }
  const p = await db.akademieProjekt.create({
    data: { userId, titel: bereinige({ titel }).titel || "Neues Projekt" },
  });
  return { id: p.id };
}

export async function speichereProjekt(
  userId: string,
  id: string,
  eingabe: { [k in keyof Projektinhalt]?: unknown }
): Promise<{ ok: true } | { fehler: string }> {
  const z = await db.akademieProjekt.findFirst({ where: { id, userId }, select: { status: true } });
  if (!z) return { fehler: "Dieses Projekt gibt es nicht." };
  if (!darfBearbeiten(istStatus(z.status) ? z.status : "entwurf")) {
    return { fehler: "Das Projekt liegt zur Bewertung oder ist angenommen und lässt sich nicht mehr ändern." };
  }
  const inhalt = bereinige(eingabe);
  await db.akademieProjekt.update({ where: { id }, data: { ...inhalt, titel: inhalt.titel || "Ohne Titel" } });
  return { ok: true };
}

/** Einreichen — mit dem, was jetzt gespeichert ist. */
export async function reicheProjektEin(userId: string, id: string): Promise<{ ok: true } | { fehlt: string[] }> {
  const z = await db.akademieProjekt.findFirst({ where: { id, userId } });
  if (!z) return { fehlt: ["Dieses Projekt gibt es nicht."] };
  const p = alsProjekt(z);
  const fehlt = fehltZumEinreichen(p, p.status);
  if (fehlt.length > 0) return { fehlt };
  // Nur aus den Zuständen heraus, in denen man einreichen darf — auch wenn
  // zwei Anfragen gleichzeitig kommen.
  const treffer = await db.akademieProjekt.updateMany({
    where: { id, userId, status: { in: ["entwurf", "zurueck"] } },
    data: { status: "eingereicht", eingereichtAm: new Date() },
  });
  return treffer.count > 0 ? { ok: true } : { fehlt: ["Das Projekt ist schon eingereicht."] };
}

/** Zurückziehen, solange noch niemand geantwortet hat. */
export async function zieheProjektZurueck(userId: string, id: string): Promise<boolean> {
  const treffer = await db.akademieProjekt.updateMany({
    where: { id, userId, status: "eingereicht" },
    data: { status: "entwurf", eingereichtAm: null },
  });
  return treffer.count > 0;
}

export async function loescheProjekt(userId: string, id: string): Promise<boolean> {
  const z = await db.akademieProjekt.findFirst({ where: { id, userId }, select: { status: true } });
  if (!z || !darfLoeschen(istStatus(z.status) ? z.status : "entwurf")) return false;
  await db.akademieProjekt.delete({ where: { id } });
  return true;
}

// ——— Verwaltung ———

/** Was zur Bewertung liegt — das älteste zuerst. Entwürfe zeigt diese Liste nie. */
export async function eingereichteProjekte() {
  return db.akademieProjekt.findMany({
    where: { status: "eingereicht" },
    orderBy: { eingereichtAm: "asc" },
    include: { user: { select: { name: true, email: true } } },
  });
}

export async function zuletztBewertet(anzahl = 15) {
  return db.akademieProjekt.findMany({
    where: { status: { in: ["angenommen", "zurueck"] }, bewertetAm: { not: null } },
    orderBy: { bewertetAm: "desc" },
    take: anzahl,
    select: { id: true, titel: true, status: true, bewertetAm: true, rueckmeldung: true, user: { select: { name: true, email: true } } },
  });
}

export async function wartendeProjekte(): Promise<number> {
  return db.akademieProjekt.count({ where: { status: "eingereicht" } });
}

/**
 * Ein eingereichtes Projekt bewerten.
 *
 * Wer zurückgibt, sagt warum — ohne Rückmeldung wüsste niemand, was zu
 * überarbeiten ist.
 */
export async function bewerteProjekt({
  id,
  annehmen,
  rueckmeldung,
  bewertetVonId,
}: {
  id: string;
  annehmen: boolean;
  rueckmeldung: string;
  bewertetVonId: string;
}): Promise<{ ok: true } | { fehler: string }> {
  const text = rueckmeldung.replace(/\r/g, "").trim().slice(0, 4000);
  if (!annehmen && text.length < 20) return { fehler: "Bitte schreiben Sie, was zu überarbeiten ist." };
  const treffer = await db.akademieProjekt.updateMany({
    where: { id, status: "eingereicht" },
    data: {
      status: annehmen ? "angenommen" : "zurueck",
      rueckmeldung: text || null,
      bewertetVonId,
      bewertetAm: new Date(),
    },
  });
  return treffer.count > 0 ? { ok: true } : { fehler: "Dieses Projekt liegt nicht mehr zur Bewertung." };
}
