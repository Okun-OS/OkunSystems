import { db } from "@/lib/db";

import { hatRadar } from "@/lib/radar/selbst-dienst";

import { anzahlJeArt, sichtkreis } from "./bibliothek-dienst";
import { abgeschaltete } from "./zugriff";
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
  const [aus, kreis, sitze] = await Promise.all([
    abgeschaltete(),
    sichtkreis(userId),
    db.akademieKauf.count({ where: { userId, zustand: "bezahlt", sitze: { gt: 1 } } }),
  ]);
  if (!kreis) return [];

  const an = (s: Parameters<typeof istAktiv>[0]) => istAktiv(s, aus);
  const produktIds = kreis.produktIds;
  const [bestand, kompetenzen] = await Promise.all([
    anzahlJeArt(kreis),
    db.akademieKompetenz.count({ where: { produktId: { in: produktIds }, aufgaben: { some: { aktiv: true } } } }),
  ]);
  const gibt = (art: string) => (bestand[art] ?? 0) > 0;

  const pruefungen = an("abschlusspruefung")
    ? await db.akademiePruefung.count({ where: { aktiv: true, produktId: { in: produktIds } } })
    : 0;

  const uebungen = an("uebungen")
    ? await db.akademieAufgabe.count({
        where: {
          aktiv: true,
          OR: [
            { produktId: { in: produktIds } },
            { lektion: { chapter: { category: { akademieProdukte: { some: { id: { in: produktIds } } } } } } },
          ],
        },
      })
    : 0;

  const lernen: Navpunkt[] = [
    { href: "/akademie", label: "Dashboard", symbol: "dashboard", genau: true },
    { href: "/akademie/lernpfad", label: "Mein Lernpfad", symbol: "pfad" },
  ];
  if (an("uebungen") && an("skilltree")) {
    lernen.push({ href: "/akademie/koennen", label: "Können", symbol: "baum" });
  }
  if (an("uebungen") && uebungen > 0) {
    lernen.push({ href: "/akademie/challenges", label: "Challenges", symbol: "spiele" });
  }
  if (gibt("arbeitsbuch")) {
    lernen.push({ href: "/akademie/arbeitsbuecher", label: "Arbeitsbücher", symbol: "arbeitsbuch" });
  }
  // Karten sind die Begriffe des Lexikons und die Lernkarten zu den Lektionen.
  if (gibt("begriff") || gibt("karte")) {
    lernen.push({ href: "/akademie/wiederholen", label: "Wiederholen", symbol: "wiederholen" });
  }
  if (pruefungen > 0) {
    lernen.push({ href: "/akademie/pruefung", label: "Prüfung und Zeugnis", symbol: "zeugnis" });
  }

  // Die Prompt Library steht immer da: Eigene Prompts lassen sich auch
  // anlegen, solange die Bibliothek leer ist.
  const erstellen: Navpunkt[] = [{ href: "/akademie/prompts", label: "Prompt Library", symbol: "prompts" }];
  if (gibt("rahmen")) erstellen.push({ href: "/akademie/studio", label: "Prompt Studio", symbol: "studio" });
  if (gibt("ablauf")) erstellen.push({ href: "/akademie/ablaeufe", label: "Workflow Library", symbol: "workflows" });
  if (an("playground")) erstellen.push({ href: "/akademie/playground", label: "AI Playground", symbol: "playground" });
  if (an("projekte_privat")) erstellen.push({ href: "/akademie/projekte", label: "Meine Projekte", symbol: "projekte" });

  const entdecken: Navpunkt[] = [];
  if (gibt("werkzeug")) entdecken.push({ href: "/akademie/werkzeuge", label: "AI Tool Directory", symbol: "tools" });
  if (gibt("begriff")) entdecken.push({ href: "/akademie/lexikon", label: "KI-Lexikon", symbol: "lexikon" });
  if (gibt("neuigkeit")) entdecken.push({ href: "/akademie/neuigkeiten", label: "AI Updates", symbol: "updates" });
  if (gibt("vorteil") && an("partnerangebote")) {
    entdecken.push({ href: "/akademie/vorteile", label: "Member Benefits", symbol: "vorteile" });
  }

  const persoenlich: Navpunkt[] = [];
  if (an("ki_tutor")) persoenlich.push({ href: "/akademie/tutor", label: "AI Tutor", symbol: "tutor" });
  // Ein Profil gibt es nur, wo ein Kurs Kompetenzen hat — sonst stünde dort nichts.
  if (an("uebungen") && an("skilltree") && kompetenzen > 0) {
    persoenlich.push({ href: "/akademie/profil", label: "Mein Kompetenzprofil", symbol: "profil" });
  }
  persoenlich.push(
    { href: "/akademie/notizen", label: "Meine Notizen", symbol: "notizen" },
    { href: "/akademie/gemerkt", label: "Gespeicherte Inhalte", symbol: "gemerkt" },
    { href: "/akademie/geraete", label: "Meine Geräte", symbol: "geraet" }
  );
  if (sitze > 0 && an("team_sitze")) {
    persoenlich.push({ href: "/akademie/sitze", label: "Sitze", symbol: "sitze" });
  }
  // Wer neben dem Kurs auch das Radar hat, findet es von hier aus.
  if (await hatRadar(userId)) {
    persoenlich.push({ href: "/radar/analysen", label: "OKUN Radar", symbol: "radar" });
  }
  persoenlich.push({ href: "/akademie/einstellungen", label: "Einstellungen", symbol: "einstellungen" });

  return [
    { titel: "Lernen", punkte: lernen },
    { titel: "Erstellen", punkte: erstellen },
    { titel: "Entdecken", punkte: entdecken },
    { titel: "Persönlich", punkte: persoenlich },
  ].filter((g) => g.punkte.length > 0);
}
