import { db } from "@/lib/db";

import { abgeschaltete, meineBerechtigungen } from "./zugriff";
import { istAktiv } from "./freigaben";

/**
 * Die Navigation der Academy.
 *
 * Ein Punkt steht nur da, wenn es dahinter etwas gibt: die Funktion gebaut,
 * der Schalter an, und — wo es darauf ankommt — Inhalt vorhanden. Ein
 * Menüpunkt, der auf „noch nichts eingerichtet" führt, ist kein Hinweis,
 * sondern ein Versprechen, das die Seite nicht hält.
 */

export type Navpunkt = {
  href: string;
  label: string;
  /** Schlüssel eines Symbols; die Zuordnung liegt in der Seitenleiste. */
  symbol: string;
  /** Nur genau dieser Pfad gilt als aktiv, nicht auch alles darunter. */
  genau?: boolean;
};

export type Navgruppe = { titel: string; punkte: Navpunkt[] };

export async function navigationFuer(userId: string): Promise<Navgruppe[]> {
  const [aus, rechte, sitze] = await Promise.all([
    abgeschaltete(),
    meineBerechtigungen(userId),
    db.akademieKauf.count({ where: { userId, zustand: "bezahlt", sitze: { gt: 1 } } }),
  ]);
  if (rechte.length === 0) return [];

  const an = (s: Parameters<typeof istAktiv>[0]) => istAktiv(s, aus);
  const produktIds = rechte.map((r) => r.produktId);

  const pruefungen = an("abschlusspruefung")
    ? await db.akademiePruefung.count({ where: { aktiv: true, produktId: { in: produktIds } } })
    : 0;

  const lernen: Navpunkt[] = [
    { href: "/akademie", label: "Dashboard", symbol: "dashboard", genau: true },
  ];
  if (an("uebungen") && an("skilltree")) {
    lernen.push({ href: "/akademie/koennen", label: "Können", symbol: "baum" });
  }
  if (pruefungen > 0) {
    lernen.push({ href: "/akademie/pruefung", label: "Prüfung und Zeugnis", symbol: "zeugnis" });
  }

  const persoenlich: Navpunkt[] = [
    { href: "/akademie/notizen", label: "Meine Notizen", symbol: "notizen" },
    { href: "/akademie/gemerkt", label: "Gespeicherte Inhalte", symbol: "gemerkt" },
    { href: "/akademie/geraete", label: "Meine Geräte", symbol: "geraet" },
  ];
  if (sitze > 0 && an("team_sitze")) {
    persoenlich.push({ href: "/akademie/sitze", label: "Sitze", symbol: "sitze" });
  }
  persoenlich.push({ href: "/akademie/einstellungen", label: "Einstellungen", symbol: "einstellungen" });

  return [
    { titel: "Lernen", punkte: lernen },
    { titel: "Persönlich", punkte: persoenlich },
  ].filter((g) => g.punkte.length > 0);
}
