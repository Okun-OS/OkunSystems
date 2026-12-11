/**
 * Freigabe und Stand einer programmierten Lektion — die Regeln, ohne Datenbank.
 *
 * Drei Prüfungen, jede mit Namen und Datum. Erst wenn alle drei stehen, lässt
 * sich eine Fassung veröffentlichen; und fertig zählt eine Lektion erst mit
 * veröffentlichter Fassung.
 */

export const PRUEFUNGEN = ["redaktion", "technik", "recht"] as const;
export type Pruefungsart = (typeof PRUEFUNGEN)[number];
export const PRUEFUNGSNAME: Record<Pruefungsart, string> = {
  redaktion: "Redaktion",
  technik: "Technik",
  recht: "Recht",
};

export type Pruefstand = Partial<Record<Pruefungsart, { am: string; von: string }>>;

export function lesePruefstand(roh: unknown): Pruefstand {
  if (!roh || typeof roh !== "object") return {};
  const stand: Pruefstand = {};
  for (const art of PRUEFUNGEN) {
    const e = (roh as Record<string, unknown>)[art];
    if (e && typeof e === "object" && typeof (e as { am?: unknown }).am === "string" && typeof (e as { von?: unknown }).von === "string") {
      stand[art] = { am: (e as { am: string }).am, von: (e as { von: string }).von };
    }
  }
  return stand;
}

export function fehlendePruefungen(stand: Pruefstand): Pruefungsart[] {
  return PRUEFUNGEN.filter((p) => !stand[p]);
}

export const KATALOGSTAND = ["veroeffentlicht", "entwurf", "datei", "vorlage", "offen"] as const;
export type Katalogstand = (typeof KATALOGSTAND)[number];
export const KATALOGSTANDNAME: Record<Katalogstand, string> = {
  veroeffentlicht: "veröffentlicht",
  entwurf: "Entwurf importiert",
  datei: "Datei liegt vor",
  vorlage: "Vorlage steht, Lektionsdatei fehlt",
  offen: "Vorlage fehlt",
};

/**
 * Wie weit eine Lektion des Katalogs ist — abgelesen, nicht gepflegt.
 *
 * Fertig zählt allein eine veröffentlichte Fassung. Alles davor ist ein
 * Zwischenstand und heißt auch so.
 */
export function standImKatalog(e: { vorlageGebaut: boolean }, hatDatei: boolean, db: { veroeffentlicht: number | null; entwurf: boolean } | null): Katalogstand {
  if (db?.veroeffentlicht != null) return "veroeffentlicht";
  if (db) return "entwurf";
  if (hatDatei) return "datei";
  return e.vorlageGebaut ? "vorlage" : "offen";
}
