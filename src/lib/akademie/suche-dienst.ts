import { db } from "@/lib/db";

import { BESCHREIBUNG, istEintragsart } from "./bibliothek";
import { woSichtbar, type Sichtkreis } from "./bibliothek-dienst";
import { formatZeit, leseUntertitel } from "./lektion";
import { istSpielart } from "./spiele";
import { ausschnitt, enthaeltAlle, ordne, varianten, zerlegeAnfrage, type Treffer } from "./suche";
import { pruefungsaufgaben } from "./uebung";
import { istFreigegeben, meineBerechtigungen } from "./zugriff";

/** So viele Treffer je Quelle. Die Suche ist zum Finden da, nicht zum Durchblättern. */
const JE_QUELLE = 6;

type Wo = Record<string, unknown>;

/** Jedes Wort muss in einem der Felder vorkommen — in einer seiner Schreibweisen. */
function alleWorte(worte: readonly string[], felder: readonly string[]): Wo[] {
  return worte.map((w) => ({
    OR: varianten(w).flatMap((v) => felder.map((f) => ({ [f]: { contains: v, mode: "insensitive" } }))),
  }));
}

const GRUPPE: Record<string, string> = {
  prompt: "Prompts",
  rahmen: "Prompt-Rahmen",
  ablauf: "Abläufe",
  arbeitsbuch: "Arbeitsbücher",
  werkzeug: "Werkzeuge",
  begriff: "Lexikon",
  neuigkeit: "Neuigkeiten",
  vorteil: "Vorteile",
};

/**
 * Über alles suchen, was diesem Konto gehört oder zusteht.
 *
 * Jede Quelle fragt mit denselben Grenzen wie ihre eigene Seite: Lektionen
 * nur aus den eigenen Kursen, Einträge nur die sichtbaren, Notizen nur die
 * eigenen. Die Suche findet nichts, was man nicht auch sonst sähe.
 *
 * Im Wortlaut der Prompts wird nicht gesucht — nur in Titel, Zweck und
 * Schlagworten. Sonst ließe sich die Bibliothek Stück für Stück über die
 * Ausschnitte der Suche lesen, an der Bremse vorbei.
 */
export async function suche(kreis: Sichtkreis, anfrage: string): Promise<{ worte: string[]; treffer: Treffer[] }> {
  const worte = zerlegeAnfrage(anfrage);
  if (worte.length === 0) return { worte, treffer: [] };

  const rechte = await meineBerechtigungen(kreis.userId);
  const kategorien = rechte.map((r) => r.kategorieId).filter((k): k is string => Boolean(k));
  const lektionswo = { isActive: true, status: "PUBLISHED", chapter: { categoryId: { in: kategorien }, isActive: true, status: "PUBLISHED" } };

  const [mitUebungen, mitProjekten, mitPartnern, reserviert] = await Promise.all([
    istFreigegeben("uebungen"),
    istFreigegeben("projekte_privat"),
    istFreigegeben("partnerangebote"),
    pruefungsaufgaben(),
  ]);

  const [lektionen, zusaetze, material, eintraege, aufgaben, notizen, prompts, projekte] = await Promise.all([
    db.learningLesson.findMany({
      where: { ...lektionswo, AND: alleWorte(worte, ["title", "description"]) },
      take: JE_QUELLE,
      orderBy: [{ chapter: { order: "asc" } }, { order: "asc" }],
      select: { id: true, title: true, description: true, chapter: { select: { title: true } } },
    }),
    // Lektionstext und Transkript: Hier genügt, dass eines der Worte vorkommt —
    // ob alle im selben Abschnitt stehen, zeigt erst das Lesen.
    db.akademieLektionZusatz.findMany({
      where: {
        lektion: lektionswo,
        OR: worte.flatMap(varianten).flatMap((w) => [
          { text: { contains: w, mode: "insensitive" as const } },
          { untertitel: { contains: w, mode: "insensitive" as const } },
        ]),
      },
      take: 12,
      select: { lektionId: true, text: true, untertitel: true, lektion: { select: { title: true } } },
    }),
    db.akademieMaterial.findMany({
      where: { sichtbar: true, lektion: lektionswo, AND: alleWorte(worte, ["titel", "beschreibung"]) },
      take: JE_QUELLE,
      orderBy: { position: "asc" },
      select: { id: true, titel: true, beschreibung: true, lektionId: true, lektion: { select: { title: true } } },
    }),
    db.akademieEintrag.findMany({
      where: { ...woSichtbar(kreis), AND: alleWorte(worte, ["titel", "kurz", "kategorie", "tags"]) },
      take: 30,
      orderBy: [{ position: "asc" }, { titel: "asc" }],
      select: { id: true, art: true, titel: true, kurz: true },
    }),
    mitUebungen
      ? db.akademieAufgabe.findMany({
          where: {
            aktiv: true,
            OR: [
              { produktId: { in: kreis.produktIds } },
              { lektion: { chapter: { categoryId: { in: kategorien } } } },
            ],
            AND: alleWorte(worte, ["titel", "auftrag"]),
          },
          take: JE_QUELLE * 2,
          orderBy: { position: "asc" },
          select: { id: true, titel: true, auftrag: true, art: true, lektionId: true },
        })
      : Promise.resolve([]),
    db.akademieNotiz.findMany({
      where: { userId: kreis.userId, AND: alleWorte(worte, ["text"]) },
      take: JE_QUELLE,
      orderBy: { updatedAt: "desc" },
      select: { id: true, text: true, sekunde: true, lektionId: true, lektion: { select: { title: true } } },
    }),
    // Eigene Prompts sind die eigenen — in ihrem Wortlaut wird gesucht.
    db.akademieEigenerPrompt.findMany({
      where: {
        userId: kreis.userId,
        AND: worte.map((wort) => ({
          OR: varianten(wort).flatMap((w) => [
            { titel: { contains: w, mode: "insensitive" as const } },
            { kategorie: { contains: w, mode: "insensitive" as const } },
            { versionen: { some: { text: { contains: w, mode: "insensitive" as const } } } },
          ]),
        })),
      },
      take: JE_QUELLE,
      orderBy: { updatedAt: "desc" },
      select: { id: true, titel: true, versionen: { orderBy: { nummer: "desc" }, take: 1, select: { text: true } } },
    }),
    mitProjekten
      ? db.akademieProjekt.findMany({
          where: { userId: kreis.userId, AND: alleWorte(worte, ["titel", "ausgangslage", "vorgehen", "ergebnis", "werkzeuge"]) },
          take: JE_QUELLE,
          orderBy: { updatedAt: "desc" },
          select: { id: true, titel: true, ausgangslage: true, vorgehen: true, ergebnis: true },
        })
      : Promise.resolve([]),
  ]);

  const treffer: Treffer[] = [];

  for (const l of lektionen) {
    treffer.push({
      gruppe: "Lektionen",
      titel: l.title,
      text: l.description ? ausschnitt(l.description, worte) : l.chapter.title,
      href: `/akademie/lektion/${l.id}`,
    });
  }

  let imVideo = 0;
  for (const z of zusaetze) {
    // Der Text einer Lektion — wenn alle Worte darin stehen und die Lektion nicht schon am Titel gefunden wurde.
    if (z.text && enthaeltAlle(z.text, worte) && !lektionen.some((l) => l.id === z.lektionId)) {
      treffer.push({ gruppe: "Lektionen", titel: z.lektion.title, text: ausschnitt(z.text, worte), href: `/akademie/lektion/${z.lektionId}` });
    }
    if (!z.untertitel || imVideo >= JE_QUELLE) continue;
    // Im Gesprochenen: die Stelle, an der es fällt — mit dem Satz davor und danach, weil ein
    // Untertitel selten einen ganzen Gedanken trägt.
    const cues = leseUntertitel(z.untertitel);
    let jeLektion = 0;
    for (let i = 0; i < cues.length && jeLektion < 2 && imVideo < JE_QUELLE; i++) {
      const umfeld = [cues[i - 1]?.text, cues[i].text, cues[i + 1]?.text].filter(Boolean).join(" ");
      if (!worte.some((w) => enthaeltAlle(cues[i].text, [w])) || !enthaeltAlle(umfeld, worte)) continue;
      const sekunde = Math.floor(cues[i].von);
      treffer.push({
        gruppe: "Im Video gesagt",
        titel: z.lektion.title,
        text: ausschnitt(umfeld, worte),
        href: `/akademie/lektion/${z.lektionId}?t=${sekunde}`,
        marke: formatZeit(sekunde),
      });
      jeLektion++;
      imVideo++;
      // Die nächsten beiden Zeilen gehören zum selben Umfeld.
      i += 2;
    }
  }

  for (const m of material) {
    treffer.push({
      gruppe: "Materialien",
      titel: m.titel,
      text: m.beschreibung ? ausschnitt(m.beschreibung, worte) : `zu: ${m.lektion.title}`,
      href: `/akademie/lektion/${m.lektionId}`,
    });
  }

  let uebungen = 0;
  for (const a of aufgaben) {
    // Was zu einer Prüfung gehört und außerhalb nicht zu haben ist, findet auch die Suche nicht.
    if (reserviert.has(a.id) && (istSpielart(a.art) || !a.lektionId)) continue;
    if (uebungen++ >= JE_QUELLE) break;
    treffer.push({
      gruppe: "Übungen",
      titel: a.titel,
      text: ausschnitt(a.auftrag, worte),
      href: a.lektionId ? `/akademie/lektion/${a.lektionId}#uebung-${a.id}` : `/akademie/challenges/${a.id}`,
    });
  }

  const jeArt = new Map<string, number>();
  for (const e of eintraege) {
    if (!istEintragsart(e.art)) continue;
    if (e.art === "vorteil" && !mitPartnern) continue;
    // Eine Lernkarte ist eine Frage; ihr Treffer verriete die Antwort.
    if (e.art === "karte") continue;
    const n = jeArt.get(e.art) ?? 0;
    if (n >= JE_QUELLE) continue;
    jeArt.set(e.art, n + 1);
    const b = BESCHREIBUNG[e.art];
    treffer.push({
      gruppe: GRUPPE[e.art] ?? b.mehrzahl,
      titel: e.titel,
      text: e.kurz ?? "",
      href: b.mitDetailseite ? `${b.pfad}/${e.id}` : `${b.pfad}#${e.id}`,
    });
  }

  for (const n of notizen) {
    treffer.push({
      gruppe: "Meine Notizen",
      titel: n.lektion.title,
      text: ausschnitt(n.text, worte),
      href: `/akademie/lektion/${n.lektionId}${n.sekunde !== null ? `?t=${n.sekunde}` : ""}`,
      marke: n.sekunde !== null ? formatZeit(n.sekunde) : undefined,
    });
  }
  for (const p of prompts) {
    treffer.push({
      gruppe: "Meine Prompts",
      titel: p.titel,
      text: ausschnitt(p.versionen[0]?.text ?? "", worte),
      href: `/akademie/prompts/eigene/${p.id}`,
    });
  }
  for (const p of projekte) {
    treffer.push({
      gruppe: "Meine Projekte",
      titel: p.titel,
      text: ausschnitt([p.ausgangslage, p.vorgehen, p.ergebnis].join(" "), worte),
      href: `/akademie/projekte/${p.id}`,
    });
  }

  return { worte, treffer: ordne(treffer, worte) };
}
