import { db } from "@/lib/db";

import { BESCHREIBUNG } from "./bibliothek";
import { eintraegeZurLektion, sichtkreis } from "./bibliothek-dienst";
import {
  kapitelAusJson,
  leseUntertitel,
  alsVtt,
  transkript,
  sichereAdresse,
  type Absatz,
  type Kapitel,
} from "./lektion";

/**
 * Alles, was zu einer Lektion gehört — in einem Zug geladen.
 *
 * Die Seite fragt nicht jeden Baustein einzeln: Kapitel, Untertitel,
 * Transkript, Materialien, Notizen und Merker gehören zusammen und werden
 * zusammen gezeigt.
 */

export type MaterialKarte = {
  id: string;
  art: string;
  titel: string;
  beschreibung: string | null;
  /** Bei Dateien: Name, Art und Größe — die Datei selbst kommt über die Schnittstelle. */
  dateiname: string | null;
  mimeTyp: string | null;
  groesse: number | null;
  hatDatei: boolean;
  herunterladbar: boolean;
  url: string | null;
  inhalt: string | null;
};

export type NotizKarte = {
  id: string;
  sekunde: number | null;
  text: string;
  geaendert: string;
};

export type Lektionsumgebung = {
  kapitel: Kapitel[];
  /** Fertiges WebVTT für das Video — oder null. */
  untertitel: string | null;
  transkript: Absatz[];
  text: string | null;
  material: MaterialKarte[];
  notizen: NotizKarte[];
  /** Was aus der Bibliothek zu dieser Lektion gehört: Prompts, Werkzeuge, Begriffe. */
  bibliothek: { id: string; art: string; titel: string; kurz: string | null; pfad: string }[];
  /** Gemerkte Stellen dieser Lektion, als Sekunden. */
  stellen: { id: string; sekunde: number; titel: string }[];
  gemerkt: boolean;
};

export async function ladeUmgebung(userId: string, lektionId: string): Promise<Lektionsumgebung> {
  const kreis = await sichtkreis(userId);
  const [zusatz, material, notizen, merker, verknuepft] = await Promise.all([
    db.akademieLektionZusatz.findUnique({ where: { lektionId } }),
    db.akademieMaterial.findMany({
      where: { lektionId, sichtbar: true },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    }),
    db.akademieNotiz.findMany({
      where: { userId, lektionId },
      orderBy: [{ sekunde: "asc" }, { createdAt: "asc" }],
    }),
    db.akademieMerker.findMany({
      where: { userId, zielId: lektionId, art: { in: ["lektion", "stelle"] } },
      orderBy: { sekunde: "asc" },
    }),
    kreis ? eintraegeZurLektion(kreis, lektionId) : Promise.resolve([]),
  ]);

  const cues = zusatz?.untertitel ? leseUntertitel(zusatz.untertitel) : [];

  return {
    kapitel: kapitelAusJson(zusatz?.kapitel),
    untertitel: cues.length > 0 ? alsVtt(cues) : null,
    transkript: transkript(cues),
    text: zusatz?.text?.trim() ? zusatz.text : null,
    material: material.map((m) => ({
      id: m.id,
      art: m.art,
      titel: m.titel,
      beschreibung: m.beschreibung,
      dateiname: m.dateiname,
      mimeTyp: m.mimeTyp,
      groesse: m.groesse,
      hatDatei: Boolean(m.r2Key),
      herunterladbar: m.herunterladbar,
      // Die Adresse wird beim Ausliefern noch einmal geprüft — was in der
      // Datenbank steht, kann älter sein als die Regel.
      url: sichereAdresse(m.url),
      inhalt: m.inhalt,
    })),
    bibliothek: verknuepft.map((e) => ({
      id: e.id,
      art: BESCHREIBUNG[e.art].einzahl,
      titel: e.titel,
      kurz: e.kurz,
      pfad: e.pfad,
    })),
    notizen: notizen.map((n) => ({
      id: n.id,
      sekunde: n.sekunde,
      text: n.text,
      geaendert: n.updatedAt.toISOString(),
    })),
    stellen: merker
      .filter((m) => m.art === "stelle" && m.sekunde !== null)
      .map((m) => ({ id: m.id, sekunde: m.sekunde as number, titel: m.titel })),
    gemerkt: merker.some((m) => m.art === "lektion"),
  };
}

// ——— Notizen ———

const NOTIZ_MAX = 4000;

export async function speichereNotiz({
  userId,
  lektionId,
  notizId,
  text,
  sekunde,
}: {
  userId: string;
  lektionId: string;
  notizId?: string | null;
  text: string;
  sekunde?: number | null;
}): Promise<NotizKarte | null> {
  const inhalt = text.trim().slice(0, NOTIZ_MAX);
  if (!inhalt) return null;
  const stelle =
    typeof sekunde === "number" && Number.isFinite(sekunde) && sekunde >= 0
      ? Math.floor(sekunde)
      : null;

  if (notizId) {
    // Nur die eigene Notiz, und nur zu dieser Lektion.
    const treffer = await db.akademieNotiz.updateMany({
      where: { id: notizId, userId, lektionId },
      data: { text: inhalt },
    });
    if (treffer.count === 0) return null;
    const n = await db.akademieNotiz.findUnique({ where: { id: notizId } });
    return n
      ? { id: n.id, sekunde: n.sekunde, text: n.text, geaendert: n.updatedAt.toISOString() }
      : null;
  }

  const n = await db.akademieNotiz.create({
    data: { userId, lektionId, text: inhalt, sekunde: stelle },
  });
  return { id: n.id, sekunde: n.sekunde, text: n.text, geaendert: n.updatedAt.toISOString() };
}

export async function loescheNotiz(userId: string, notizId: string): Promise<boolean> {
  const treffer = await db.akademieNotiz.deleteMany({ where: { id: notizId, userId } });
  return treffer.count > 0;
}

// ——— Merker ———

/**
 * Etwas merken oder wieder vergessen.
 *
 * Ein zweiter Klick auf dieselbe Stelle nimmt den Merker zurück, statt einen
 * zweiten anzulegen — in der Liste soll jede Stelle einmal stehen.
 */
export async function schalteMerker({
  userId,
  art,
  zielId,
  sekunde,
  titel,
}: {
  userId: string;
  art: "lektion" | "stelle" | "eintrag";
  zielId: string;
  sekunde?: number | null;
  titel: string;
}): Promise<{ gemerkt: boolean; id: string | null }> {
  const stelle = art === "stelle" && typeof sekunde === "number" ? Math.floor(sekunde) : null;
  const vorhanden = await db.akademieMerker.findFirst({
    where: { userId, art, zielId, sekunde: stelle },
    select: { id: true },
  });
  if (vorhanden) {
    await db.akademieMerker.delete({ where: { id: vorhanden.id } });
    return { gemerkt: false, id: null };
  }
  const neu = await db.akademieMerker.create({
    data: { userId, art, zielId, sekunde: stelle, titel: titel.trim().slice(0, 200) || "Ohne Titel" },
  });
  return { gemerkt: true, id: neu.id };
}

export async function loescheMerker(userId: string, merkerId: string): Promise<boolean> {
  const treffer = await db.akademieMerker.deleteMany({ where: { id: merkerId, userId } });
  return treffer.count > 0;
}
