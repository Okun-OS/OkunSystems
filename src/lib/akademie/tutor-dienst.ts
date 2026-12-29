import { db } from "@/lib/db";
import { VerweigertError, askModel, type Verbrauch } from "@/lib/strategy-guide/model";

import { leseDaten, liste, zeichen, zeilen } from "./bibliothek";
import { woSichtbar, type Sichtkreis } from "./bibliothek-dienst";
import { kiBudget, protokolliereKi, type Budgetstand } from "./ki-budget";
import { formatZeit, leseUntertitel, transkript } from "./lektion";
import {
  FRAGE_MAX,
  FRAGE_MIN,
  HAUPTMODELL_NAME,
  PLAYGROUND_MAX,
  SYSTEM_PLAYGROUND,
  SYSTEM_TUTOR,
  VERGLEICHSMODELL,
  baueTutoranfrage,
  leseQuellen,
  quellenFuer,
  stuecke,
  waehlePassagen,
  type Passage,
  type Quelle,
} from "./tutor";
import { istFreigegeben, meineBerechtigungen } from "./zugriff";

type Frager = typeof askModel;

/**
 * Alles, woraus der Tutor antworten darf.
 *
 * Der Kurs, wie dieses Konto ihn sieht: Gesprochenes mit Zeitmarke,
 * Lektionstexte, Lexikon, Abläufe, Werkzeuge, Neuigkeiten. Der Wortlaut der
 * Prompts gehört nicht dazu — der Tutor verweist auf sie, er sagt sie nicht
 * auf. Und nichts, was eine Übung löst: Deren Einrichtung steht hier nicht.
 */
export async function kurswissen(kreis: Sichtkreis): Promise<Passage[]> {
  const rechte = await meineBerechtigungen(kreis.userId);
  const kategorien = rechte.map((r) => r.kategorieId).filter((k): k is string => Boolean(k));

  const [lektionen, eintraege] = await Promise.all([
    db.learningLesson.findMany({
      where: { isActive: true, status: "PUBLISHED", chapter: { categoryId: { in: kategorien }, isActive: true, status: "PUBLISHED" } },
      orderBy: [{ chapter: { order: "asc" } }, { order: "asc" }],
      select: { id: true, title: true, description: true, akademieZusatz: { select: { text: true, untertitel: true } } },
    }),
    db.akademieEintrag.findMany({
      where: { ...woSichtbar(kreis), art: { in: ["begriff", "ablauf", "werkzeug", "neuigkeit", "prompt", "arbeitsbuch"] } },
      orderBy: [{ position: "asc" }, { titel: "asc" }],
    }),
  ]);

  const passagen: Passage[] = [];
  for (const l of lektionen) {
    const href = `/akademie/lektion/${l.id}`;
    if (l.description?.trim()) {
      passagen.push({ art: "text", titel: l.title, text: l.description.trim(), href, lektionId: l.id });
    }
    for (const teil of stuecke(l.akademieZusatz?.text ?? "")) {
      passagen.push({ art: "text", titel: l.title, text: teil, href, lektionId: l.id });
    }
    // Das Gesprochene in Abschnitten von etwa einer Minute — lang genug für einen
    // Gedanken, kurz genug, dass die Zeitmarke an die richtige Stelle führt.
    const cues = l.akademieZusatz?.untertitel ? leseUntertitel(l.akademieZusatz.untertitel) : [];
    for (const absatz of transkript(cues, 60)) {
      const sekunde = Math.floor(absatz.t);
      passagen.push({
        art: "video",
        titel: l.title,
        text: absatz.text,
        href: `${href}?t=${sekunde}`,
        marke: formatZeit(sekunde),
        lektionId: l.id,
      });
    }
  }

  for (const e of eintraege) {
    if (e.art === "begriff") {
      const d = leseDaten("begriff", e.daten);
      passagen.push({
        art: "lexikon",
        titel: `Lexikon: ${e.titel}`,
        text: [e.kurz, e.inhalt, zeichen(d, "beispiel") && `Beispiel: ${zeichen(d, "beispiel")}`].filter(Boolean).join("\n"),
        href: `/akademie/lexikon#${e.id}`,
      });
    } else if (e.art === "ablauf") {
      const d = leseDaten("ablauf", e.daten);
      passagen.push({
        art: "ablauf",
        titel: `Ablauf: ${e.titel}`,
        // Die Schritte, nicht die Prompts dazu.
        text: [e.kurz, ...zeilen(d, "schritte").map((s, i) => `${i + 1}. ${zeichen(s, "titel")}: ${zeichen(s, "text")}`)].filter(Boolean).join("\n"),
        href: `/akademie/ablaeufe/${e.id}`,
      });
    } else if (e.art === "werkzeug") {
      const d = leseDaten("werkzeug", e.daten);
      passagen.push({
        art: "werkzeug",
        titel: `Werkzeug: ${e.titel}`,
        text: [
          e.kurz,
          liste(d, "einsatz").length > 0 && `Wofür: ${liste(d, "einsatz").join(", ")}`,
          liste(d, "staerken").length > 0 && `Stärken: ${liste(d, "staerken").join("; ")}`,
          liste(d, "schwaechen").length > 0 && `Schwächen: ${liste(d, "schwaechen").join("; ")}`,
          zeichen(d, "datenschutzHinweis"),
        ]
          .filter(Boolean)
          .join("\n"),
        href: `/akademie/werkzeuge/${e.id}`,
      });
    } else if (e.art === "neuigkeit") {
      const d = leseDaten("neuigkeit", e.daten);
      passagen.push({
        art: "neuigkeit",
        titel: `Neuigkeit: ${e.titel}`,
        text: [e.kurz, e.inhalt, zeichen(d, "wasTun")].filter(Boolean).join("\n"),
        href: `/akademie/neuigkeiten#${e.id}`,
      });
    } else {
      // Prompts und Arbeitsbücher: nur, dass es sie gibt und wofür.
      passagen.push({
        art: "hinweis",
        titel: `${e.art === "prompt" ? "Prompt in der Bibliothek" : "Arbeitsbuch"}: ${e.titel}`,
        text: e.kurz ?? "",
        href: `${e.art === "prompt" ? "/akademie/prompts" : "/akademie/arbeitsbuecher"}/${e.id}`,
      });
    }
  }
  return passagen.filter((p) => p.text.trim());
}

export type Tutorantwort =
  | { art: "antwort"; id: string; antwort: string; quellen: Quelle[]; mitModell: boolean; rest: number }
  | { art: "aus" }
  | { art: "kein_zugang" }
  | { art: "grenze"; grenze: number }
  | { art: "zu_schnell" }
  | { art: "fehler"; text: string };

/** Zwischen zwei Fragen — gegen den versehentlichen Doppelklick und das Durchrattern. */
const ABSTAND_MS = 4000;

const NICHTS_GEFUNDEN =
  "Dazu habe ich im Kurs keine passende Stelle gefunden. Versuchen Sie es mit anderen Worten — oder mit der Suche (Strg und K), die auch in dem sucht, was in den Videos gesagt wird.";

/**
 * Eine Frage an den Tutor.
 *
 * Die Reihenfolge ist die der Kosten: Erst wird geprüft, was nichts kostet —
 * Schalter, Länge, Abstand, Tagesgrenze. Dann wird im Kurs gesucht; findet
 * sich nichts, gibt es eine ehrliche Antwort ohne Modell. Erst wenn es
 * Stellen gibt, auf die sich eine Antwort stützen kann, wird gefragt.
 */
export async function frageTutor({
  kreis,
  frage,
  lektionId = null,
  frag = askModel,
}: {
  kreis: Sichtkreis;
  frage: string;
  lektionId?: string | null;
  /** Für Tests: ein Modell, das nichts kostet. */
  frag?: Frager;
}): Promise<Tutorantwort> {
  if (!(await istFreigegeben("ki_tutor"))) return { art: "aus" };
  const text = frage.replace(/\s+/g, " ").trim();
  if (text.length < FRAGE_MIN) return { art: "fehler", text: "Schreiben Sie Ihre Frage bitte etwas ausführlicher." };
  if (text.length > FRAGE_MAX) return { art: "fehler", text: `Bitte fassen Sie Ihre Frage kürzer — höchstens ${FRAGE_MAX} Zeichen.` };

  const letzte = await db.akademieTutorFrage.findFirst({
    where: { userId: kreis.userId },
    orderBy: { createdAt: "desc" },
    select: { frage: true, antwort: true, createdAt: true, mitModell: true },
  });
  if (letzte && Date.now() - letzte.createdAt.getTime() < ABSTAND_MS) return { art: "zu_schnell" };

  const budget = await kiBudget(kreis.userId, "tutor");
  if (!budget.erlaubt) return { art: "grenze", grenze: budget.grenze };

  const passagen = waehlePassagen(await kurswissen(kreis), text, { lektionId });
  if (passagen.length === 0) {
    const zeile = await db.akademieTutorFrage.create({
      data: { userId: kreis.userId, lektionId, frage: text, antwort: NICHTS_GEFUNDEN, quellen: "[]", mitModell: false },
    });
    return { art: "antwort", id: zeile.id, antwort: NICHTS_GEFUNDEN, quellen: [], mitModell: false, rest: budget.rest };
  }

  // Eine Rückfrage schließt an die letzte Antwort an — aber nur, wenn die gerade erst kam.
  const vorher =
    letzte && letzte.mitModell && Date.now() - letzte.createdAt.getTime() < 20 * 60 * 1000
      ? { frage: letzte.frage, antwort: letzte.antwort }
      : null;

  const sammler: Verbrauch[] = [];
  try {
    const antwort = await frag(
      {
        system: SYSTEM_TUTOR,
        prompt: baueTutoranfrage(text, passagen, vorher),
        maxTokens: 2500,
        aufwand: "low",
        label: "akademie-tutor",
      },
      sammler
    );
    await protokolliereKi(kreis.userId, "tutor", sammler);
    const quellen = quellenFuer(antwort, passagen);
    const zeile = await db.akademieTutorFrage.create({
      data: { userId: kreis.userId, lektionId, frage: text, antwort, quellen: JSON.stringify(quellen), mitModell: true },
    });
    return { art: "antwort", id: zeile.id, antwort, quellen, mitModell: true, rest: Math.max(0, budget.rest - 1) };
  } catch (fehler) {
    // Auch der gescheiterte Aufruf zählt gegen die Grenze.
    await protokolliereKi(kreis.userId, "tutor", sammler).catch(() => {});
    if (fehler instanceof VerweigertError) {
      return { art: "fehler", text: "Auf diese Frage kann der Tutor nicht antworten. Stellen Sie sie bitte anders — oder fragen Sie nach etwas aus dem Kurs." };
    }
    console.error("[akademie] Tutor fehlgeschlagen:", fehler);
    return { art: "fehler", text: "Der Tutor ist gerade nicht erreichbar. Ihre Frage steht noch im Feld — versuchen Sie es gleich noch einmal." };
  }
}

export type Tutorverlauf = { id: string; frage: string; antwort: string; quellen: Quelle[]; am: string }[];

export async function tutorverlauf(userId: string, anzahl = 20): Promise<Tutorverlauf> {
  const zeilenDb = await db.akademieTutorFrage.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: anzahl });
  return zeilenDb
    .reverse()
    .map((z) => ({ id: z.id, frage: z.frage, antwort: z.antwort, quellen: leseQuellen(z.quellen), am: z.createdAt.toISOString() }));
}

export async function loescheTutorverlauf(userId: string): Promise<void> {
  await db.akademieTutorFrage.deleteMany({ where: { userId } });
}

export async function tutorbudget(userId: string): Promise<Budgetstand> {
  return kiBudget(userId, "tutor");
}

// ——— Playground ———

export type Playgroundlauf =
  | { art: "ergebnis"; antworten: { modell: string; text: string | null; hinweis: string | null }[]; rest: number }
  | { art: "aus" }
  | { art: "grenze"; grenze: number }
  | { art: "fehler"; text: string };

/**
 * Einen Auftrag im Playground ausführen — auf Wunsch auf zwei Modellen.
 *
 * Jeder Lauf zählt gegen die Tagesgrenze, der Vergleich doppelt: Er kostet
 * zwei Aufrufe. Gespeichert wird nichts außer dem Verbrauch.
 */
export async function fuehreImPlaygroundAus({
  userId,
  auftrag,
  vergleich,
  frag = askModel,
}: {
  userId: string;
  auftrag: string;
  vergleich: boolean;
  frag?: Frager;
}): Promise<Playgroundlauf> {
  if (!(await istFreigegeben("playground"))) return { art: "aus" };
  const text = auftrag.replace(/\r/g, "").trim();
  if (text.length < 5) return { art: "fehler", text: "Schreiben Sie zuerst einen Auftrag." };
  if (text.length > PLAYGROUND_MAX) return { art: "fehler", text: `Der Auftrag ist zu lang — höchstens ${PLAYGROUND_MAX} Zeichen.` };

  const budget = await kiBudget(userId, "playground");
  const noetig = vergleich ? 2 : 1;
  if (budget.rest < noetig) return { art: "grenze", grenze: budget.grenze };

  const modelle: { name: string; id?: string }[] = [{ name: HAUPTMODELL_NAME }];
  if (vergleich) modelle.push({ name: VERGLEICHSMODELL.name, id: VERGLEICHSMODELL.id });

  const antworten = await Promise.all(
    modelle.map(async (m) => {
      const sammler: Verbrauch[] = [];
      try {
        const ergebnis = await frag(
          { system: SYSTEM_PLAYGROUND, prompt: text, maxTokens: 2500, aufwand: "low", label: "akademie-playground", modell: m.id },
          sammler
        );
        return { modell: m.name, text: ergebnis, hinweis: null };
      } catch (fehler) {
        if (!(fehler instanceof VerweigertError)) console.error("[akademie] Playground fehlgeschlagen:", fehler);
        return {
          modell: m.name,
          text: null,
          hinweis: fehler instanceof VerweigertError ? "Diesen Auftrag hat das Modell abgelehnt." : "Dieses Modell hat gerade nicht geantwortet.",
        };
      } finally {
        // Jeder Aufruf zählt — auch der gescheiterte.
        await protokolliereKi(userId, "playground", sammler).catch(() => {});
      }
    })
  );
  return { art: "ergebnis", antworten, rest: Math.max(0, budget.rest - noetig) };
}
