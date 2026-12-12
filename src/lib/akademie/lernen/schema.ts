/**
 * Das Schema der programmierten Lektionen.
 *
 * Eine Lektion ist eine Datei, kein Code: Kopf, Abschnitte und — je nach
 * Vorlage — die Szenen einer Animation, die Fälle eines Prompt Studios oder
 * die Stufen einer Werkbank. Dieses Schema ist die einzige Stelle, die
 * entscheidet, ob eine Datei eine Lektion ist.
 *
 * Nur auf dem Server und in Tests verwenden — die Oberfläche bekommt
 * geprüfte Daten und importiert von hier nur Typen.
 */
import { z } from "zod";
import { de } from "zod/locales";

import { SCHRIFTEN, pruefeMappe, pruefeTafel, type Bereich as Mappenbereich, type Groesse, type Regel as Mappenregel, type Tafelbild } from "./mappe";
import { ABFRAGE_MAX, pruefeDatenbank, type Labor as Datenbankbeschreibung } from "./datenbank";
import { pruefeLabor, type Labor } from "./datenlabor";
import { EINGABE_MAX, FAELLE_MAX, pruefeTestlabor, type Labor as Testlaborbeschreibung } from "./testlabor";
import { GEWICHT_MAX, pruefeVergleich, type Labor as Vergleichsbeschreibung } from "./vergleich";
import { pruefeSzenario, type Fall } from "./szenario";
import { pruefeMatrix } from "./matrix";
import { pruefeRechner } from "./rechner";
import { KNOTENARTEN, OPERATOREN } from "./workflow";

export const INHALT_SCHEMA = 1;

const text = (min = 1, max = 4000) => z.string().trim().min(min).max(max);

// ——— Kopf ———

const quelle = z.object({
  title: text(3, 300),
  url: z.string().url().optional(),
  /** Stand, Fundstelle oder Einschränkung. */
  note: text(1, 300).optional(),
});

const abschnitt = z.discriminatedUnion("type", [
  /** Einstieg: das Problem, an dem die Lektion hängt. */
  z.object({ type: z.literal("intro"), title: text(2, 120), problem: text(10, 600), body: text(10) }),
  z.object({ type: z.literal("explain"), title: text(2, 120), body: text(10) }),
  /** Die Bühne: Animation oder Lernumgebung der Vorlage. */
  z.object({ type: z.literal("stage"), title: text(2, 120), instruction: text(5, 600).optional() }),
  z.object({ type: z.literal("transfer"), title: text(2, 120), question: text(10, 600), hint: text(5, 600).optional() }),
]);

const kopf = {
  id: z.string().regex(/^\d{2}\.\d{2}$/, "Kennung wie 10.04"),
  moduleId: z.string().regex(/^\d{2}$/),
  version: z.number().int().min(1),
  status: z.enum(["draft", "review", "approved"]),
  locale: z.literal("de-DE"),
  title: text(3, 160),
  workingTitle: text(2, 80).optional(),
  practiceCase: text(2, 160).optional(),
  minutes: z.number().int().min(1).max(60),
  learningObjectives: z.array(text(8, 240)).min(1).max(5),
  sections: z.array(abschnitt).min(2).max(8),
  /**
   * Dateien, die zur Lektion gehören. Der Weg ist relativ zu `content/akademie/assets/`;
   * beim Aufnehmen wird geprüft, dass jede genannte Datei dort liegt.
   */
  assets: z
    .array(z.object({ id: text(1, 60), kind: z.enum(["audio", "video", "image", "vtt"]), path: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._/-]{2,200}$/, "nur Buchstaben, Ziffern, Punkt, Strich und Schrägstrich") }))
    .default([]),
  /** Muss `false` sein: Zur Laufzeit rechnet kein Modell. `true` weist das Schema ab. */
  runtimeAi: z.literal(false),
  completionPolicy: z.enum(["self_mark", "end_reached"]),
  featureFlags: z.array(text(2, 60)).default(["interaktive_lektionen"]),
  sources: z.array(quelle).max(30),
  review: z.object({ editorial: z.boolean(), technical: z.boolean(), legal: z.boolean() }),
  /**
   * Die vollständige Erklärung in Textform.
   *
   * Sie steht da, wenn die Interaktion abgeschaltet ist — und sie ist, was
   * Suche und Tutor von dieser Lektion kennen.
   */
  alternative: text(400, 20000),
  /** Die Kennung der Lektion, die im Kurs folgt. */
  next: z.string().regex(/^\d{2}\.\d{2}$/).optional(),
};

// ——— Animation ———

const sprecher = z.array(z.object({ at: z.number().min(0), text: text(2, 220) })).default([]);
const szenenkopf = {
  id: text(1, 40),
  dauer: z.number().positive().max(120),
  kapitel: text(2, 60).optional(),
  sprecher,
};
/** Pflichthinweis an allem, was wie eine Modellausgabe aussieht. */
const schematisch = text(10, 200);

const szene = z.discriminatedUnion("art", [
  z.object({ ...szenenkopf, art: z.literal("titel"), kennung: text(1, 20).optional(), titel: text(2, 90), untertitel: text(2, 140).optional() }),
  z.object({ ...szenenkopf, art: z.literal("definition"), begriff: text(2, 60), erklaerung: text(5, 240), beispiel: text(3, 200).optional(), ton: z.enum(["regel", "lernen", "tief", "generativ"]).default("regel") }),
  z.object({
    ...szenenkopf,
    art: z.literal("fallstudie"),
    ueberschrift: text(2, 90),
    absender: text(1, 80).optional(),
    nachricht: text(2, 300),
    /** Die Stelle, auf die es ankommt — wird unterstrichen. */
    markierung: text(1, 120).optional(),
    notizen: z.array(z.object({ at: z.number().min(0), text: text(2, 160) })).max(4).default([]),
  }),
  z.object({ ...szenenkopf, art: z.literal("frage"), ueberschrift: text(2, 90), frage: text(5, 240), hinweis: text(3, 200).optional(), haltepunkt: z.boolean().default(false) }),
  z.object({
    ...szenenkopf,
    art: z.literal("zeitstrahl"),
    ueberschrift: text(2, 90),
    von: z.number().int(),
    bis: z.number().int(),
    epochen: z.array(z.object({ von: z.number().int(), bis: z.number().int(), titel: text(2, 40), ton: z.enum(["regel", "lernen", "tief", "generativ"]) })).max(6),
    ereignisse: z.array(z.object({ jahr: z.number().int(), titel: text(2, 60), text: text(3, 160), at: z.number().min(0), ton: z.enum(["regel", "lernen", "tief", "generativ"]).optional() })).min(1).max(8),
    /** Jahre früherer Ereignisse — sie bleiben als kleine Marken stehen. */
    spuren: z.array(z.number().int()).max(16).default([]),
  }),
  z.object({
    ...szenenkopf,
    art: z.literal("demo_regel"),
    ueberschrift: text(2, 90),
    eingabe: text(2, 200),
    regeln: z.array(z.object({ wenn: text(1, 40), dann: text(1, 60) })).min(1).max(5),
    /** Was gilt, wenn keine Regel greift. */
    sonst: text(1, 60),
    fazit: text(3, 200),
  }),
  z.object({
    ...szenenkopf,
    art: z.literal("demo_klassifikator"),
    ueberschrift: text(2, 90),
    eingabe: text(2, 200),
    /** Die Anweisung, die dem Modell gegeben wird — steht über den Beispielen. */
    anweisung: text(5, 160).optional(),
    /** Beispiele mit Etikett. Keine Beispiele: Die Szene zeigt, dass nur die Anweisung vorliegt — dann ist `anweisung` Pflicht. */
    beispiele: z.array(z.object({ text: text(2, 90), label: text(1, 30) })).max(6),
    verteilung: z.array(z.object({ label: text(1, 30), anteil: z.number().min(0).max(1) })).min(2).max(5),
    fazit: text(3, 200),
    hinweis: schematisch,
  }),
  z.object({ ...szenenkopf, art: z.literal("demo_generator"), ueberschrift: text(2, 90), eingabe: text(2, 200), ausgabe: text(5, 400), fazit: text(3, 200), hinweis: schematisch }),
  z.object({ ...szenenkopf, art: z.literal("netzwerk"), ueberschrift: text(2, 90), schichten: z.array(z.number().int().min(1).max(8)).min(3).max(7), eingang: text(1, 40), ausgang: text(1, 40), fazit: text(3, 200) }),
  z.object({
    ...szenenkopf,
    art: z.literal("vergleich"),
    ueberschrift: text(2, 90),
    /** Die kleine Zeile über dem Urteil jeder Spalte. Ohne Angabe: „Am Satz“. */
    etikett: text(2, 28).optional(),
    spalten: z.array(z.object({ titel: text(2, 50), zeit: text(1, 40).optional(), kern: text(3, 160), urteil: text(2, 120), ton: z.enum(["regel", "lernen", "tief", "generativ"]) })).min(2).max(3),
  }),
  z.object({ ...szenenkopf, art: z.literal("prozess"), ueberschrift: text(2, 90), schritte: z.array(z.object({ titel: text(2, 40), text: text(3, 120), ton: z.enum(["regel", "lernen", "tief", "generativ"]) })).min(2).max(4), fazit: text(3, 200) }),
  z.object({ ...szenenkopf, art: z.literal("zusammenfassung"), ueberschrift: text(2, 90), punkte: z.array(text(3, 160)).min(2).max(5), ausblick: text(3, 160).optional() }),
  z.object({
    ...szenenkopf,
    art: z.literal("matrix"),
    ueberschrift: text(2, 90),
    achseX: z.object({ titel: text(2, 40), links: text(1, 24), rechts: text(1, 24) }),
    achseY: z.object({ titel: text(2, 40), unten: text(1, 24), oben: text(1, 24) }),
    /** Lage je Punkt von 0 bis 1. `y: null` heißt: Die Lage auf der senkrechten Achse ist nicht belegt — der Punkt bekommt ein Fragezeichen statt eines Platzes. */
    punkte: z
      .array(z.object({ titel: text(1, 40), x: z.number().min(0).max(1), y: z.number().min(0).max(1).nullable(), notiz: text(2, 80).optional(), ton: z.enum(["regel", "lernen", "tief", "generativ"]) }))
      .min(2)
      .max(4),
    fazit: text(3, 160),
  }),
  z.object({
    ...szenenkopf,
    art: z.literal("zeitachsen"),
    ueberschrift: text(2, 90),
    /** Die Marken der Zeit, von links nach rechts in gleichem Abstand. Sie gelten für beide Achsen. */
    marken: z.array(text(1, 12)).min(2).max(6),
    /** Das Ereignis, das beide Achsen trifft. `x` von 0 (erste Marke) bis 1 (letzte Marke). */
    ereignis: z.object({ text: text(1, 40), x: z.number().min(0).max(1) }),
    /** So viele Sekunden braucht der Zeiger einer Achse von der ersten bis zur letzten Marke. */
    lauf: z.number().min(2).max(30).default(6),
    /**
     * Zwei Achsen über derselben Zeit: `punkte` sind die Zeitpunkte, an denen die Achse von sich aus etwas tut
     * (etwa abfragt) — leer, wenn sie nur auf das Ereignis wartet. `bemerkt` ist der Moment, in dem sie das
     * Ereignis mitbekommt; `warten` beschriftet die Strecke dazwischen. `ab` ist die Sekunde der Szene, in der
     * der Zeiger dieser Achse losläuft — so folgt das Bild dem Sprechertext, erst die eine, dann die andere.
     */
    achsen: z
      .array(
        z.object({
          titel: text(2, 32),
          notiz: text(2, 70).optional(),
          ton: z.enum(["regel", "lernen", "tief", "generativ"]),
          ab: z.number().min(0).default(1.2),
          punkte: z.array(z.number().min(0).max(1)).max(8).default([]),
          bemerkt: z.object({ x: z.number().min(0).max(1), text: text(1, 40) }),
          warten: text(1, 40).optional(),
        }),
      )
      .length(2),
    fazit: text(3, 160),
  }),
]);

const motion = z
  .object({
    /** Bilder je Sekunde beim Rendern zu einem Video. */
    fps: z.number().int().min(12).max(60).default(30),
    /**
     * Die Sprecheraufnahme: Kennung eines Assets der Art `audio`, so lang wie die Animation.
     * Fehlt sie, läuft die Animation stumm mit Untertiteln.
     */
    ton: text(1, 60).optional(),
    szenen: z.array(szene).min(2).max(40),
  })
  .superRefine((m, ctx) => {
    const ids = new Set<string>();
    m.szenen.forEach((s, i) => {
      if (ids.has(s.id)) ctx.addIssue({ code: "custom", path: ["szenen", i, "id"], message: `Die Szene „${s.id}“ gibt es zweimal.` });
      ids.add(s.id);
      s.sprecher.forEach((z, j) => {
        if (z.at >= s.dauer) ctx.addIssue({ code: "custom", path: ["szenen", i, "sprecher", j, "at"], message: "Die Zeile beginnt nach dem Ende der Szene." });
      });
      if (s.art === "demo_klassifikator") {
        const summe = s.verteilung.reduce((a, v) => a + v.anteil, 0);
        if (Math.abs(summe - 1) > 0.001) ctx.addIssue({ code: "custom", path: ["szenen", i, "verteilung"], message: `Die Anteile ergeben ${summe.toFixed(3)}, nicht 1.` });
        if (s.beispiele.length === 0 && !s.anweisung) ctx.addIssue({ code: "custom", path: ["szenen", i, "beispiele"], message: "Ohne Beispiele braucht die Szene eine Anweisung." });
      }
      if (s.art === "fallstudie" && s.markierung && !s.nachricht.includes(s.markierung)) {
        ctx.addIssue({ code: "custom", path: ["szenen", i, "markierung"], message: "Die markierte Stelle kommt in der Nachricht nicht vor." });
      }
      if (s.art === "zeitachsen") {
        s.achsen.forEach((a, j) => {
          if (a.ab + s.lauf > s.dauer) ctx.addIssue({ code: "custom", path: ["szenen", i, "achsen", j, "ab"], message: "Der Zeiger dieser Achse kommt vor dem Ende der Szene nicht an." });
          if (a.bemerkt.x < s.ereignis.x) ctx.addIssue({ code: "custom", path: ["szenen", i, "achsen", j, "bemerkt", "x"], message: "Die Achse bemerkt das Ereignis, bevor es eintritt." });
          if (a.punkte.some((x) => x > s.ereignis.x && x < a.bemerkt.x - 1e-9)) ctx.addIssue({ code: "custom", path: ["szenen", i, "achsen", j, "punkte"], message: "Zwischen Ereignis und Bemerken liegt ein Zeitpunkt, an dem die Achse schon hätte bemerken müssen." });
        });
      }
      if (s.art === "zeitstrahl") {
        if (s.bis <= s.von) ctx.addIssue({ code: "custom", path: ["szenen", i, "bis"], message: "Der Zeitstrahl endet vor seinem Anfang." });
        s.ereignisse.forEach((e, j) => {
          if (e.jahr < s.von || e.jahr > s.bis) ctx.addIssue({ code: "custom", path: ["szenen", i, "ereignisse", j, "jahr"], message: `${e.jahr} liegt außerhalb des Zeitstrahls.` });
        });
      }
    });
  });

// ——— Prompt Studio ———

const herkunft = z.discriminatedUnion("art", [
  /** Redaktionell geschriebenes Beispiel — keine Ausgabe eines Modells. */
  z.object({ art: z.literal("synthetisch"), datum: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), hinweis: text(10, 300) }),
  /**
   * Tatsächliche Ausgabe eines Modells — einmal bei der Produktion erzeugt, nie im Betrieb.
   * Dokumentiert mit dem, was man braucht, um sie nachzuvollziehen: Modell, Datum und der Prompt im Wortlaut.
   */
  z.object({ art: z.literal("modell"), modell: text(2, 80), datum: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), prompt: text(10, 8000), hinweis: text(3, 300).optional() }),
]);

const baustein = z.object({
  key: z.string().regex(/^[a-z_]{2,30}$/),
  label: text(2, 40),
  leitfrage: text(5, 160),
  erklaerung: text(10, 400),
  regeln: z.array(z.object({ art: z.enum(["zahl", "ausschluss", "frage"]), hinweis: text(10, 300) })).max(3).optional(),
});

const bausteintexte = z.record(z.string(), z.string().max(1200));

const promptStudio = z
  .object({
    bausteine: z.array(baustein).min(3).max(8),
    kriterien: z.array(z.object({ key: z.string().regex(/^[a-z_]{2,30}$/), label: text(2, 40), frage: text(5, 200) })).min(2).max(6),
    /** Der Fall, an dem die Bausteine eingeführt werden. */
    fall: z.object({
      titel: text(2, 90),
      lage: text(5, 400),
      /** Der Auftrag, wie ihn jemand ohne Übung schreibt. */
      naiv: text(3, 300),
      texte: bausteintexte,
      variablen: z.array(z.object({ name: z.string().regex(/^[\p{L}\p{N}_-]{1,30}$/u), label: text(1, 40), wert: z.string().max(200) })).max(8).default([]),
      /** Was ein Modell raten müsste — und welcher Baustein es klärt. */
      offeneFragen: z.array(z.object({ id: text(1, 30), text: text(5, 160), geklaertDurch: text(2, 30), geraten: text(3, 200) })).min(3).max(10),
    }),
    /** Vorbereitete Vergleiche: je Fall mindestens zwei Fassungen mit Ausgabe. */
    vergleiche: z
      .array(
        z.object({
          id: text(1, 30),
          titel: text(2, 90),
          lage: text(5, 400),
          fassungen: z
            .array(
              z.object({
                id: text(1, 30),
                name: text(2, 60),
                texte: bausteintexte,
                ausgabe: text(5, 1500),
                herkunft,
                /** Je Kriterium ein Hinweis, worauf man beim Vergleichen achten kann. */
                hinweise: z.record(z.string(), text(5, 400)),
              })
            )
            .min(2)
            .max(4),
        })
      )
      .min(3)
      .max(6),
    eigener: z.object({ anleitung: text(10, 600), grenzen: text(10, 600) }),
  })
  .superRefine((p, ctx) => {
    const keys = new Set(p.bausteine.map((b) => b.key));
    const kriterien = new Set(p.kriterien.map((k) => k.key));
    const pruefeTexte = (texte: Record<string, string>, pfad: (string | number)[]) => {
      for (const k of Object.keys(texte)) {
        if (!keys.has(k)) ctx.addIssue({ code: "custom", path: [...pfad, k], message: `„${k}“ ist kein Baustein dieser Lektion.` });
      }
    };
    pruefeTexte(p.fall.texte, ["fall", "texte"]);
    p.fall.offeneFragen.forEach((f, i) => {
      if (!keys.has(f.geklaertDurch)) ctx.addIssue({ code: "custom", path: ["fall", "offeneFragen", i, "geklaertDurch"], message: `„${f.geklaertDurch}“ ist kein Baustein.` });
    });
    p.vergleiche.forEach((v, i) =>
      v.fassungen.forEach((f, j) => {
        pruefeTexte(f.texte, ["vergleiche", i, "fassungen", j, "texte"]);
        for (const k of Object.keys(f.hinweise)) {
          if (!kriterien.has(k)) ctx.addIssue({ code: "custom", path: ["vergleiche", i, "fassungen", j, "hinweise", k], message: `„${k}“ ist kein Kriterium.` });
        }
      })
    );
  });

// ——— Workflow-Werkbank ———

const wert = z.union([z.string().max(300), z.number(), z.boolean(), z.null()]);

const knoten = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_-]{0,23}$/),
  art: z.enum(KNOTENARTEN),
  titel: text(1, 80),
  x: z.number().min(0).max(2000),
  y: z.number().min(0).max(1400),
  zuordnungen: z.array(z.object({ ziel: z.string().max(40), quelle: z.string().max(200), fest: z.boolean().optional() })).max(12).optional(),
  feld: z.string().max(40).optional(),
  operator: z.enum(OPERATOREN).optional(),
  wert: z.string().max(80).optional(),
  aktion: z.string().max(40).optional(),
  einmalJe: z.string().max(40).optional(),
  wiederholungen: z.number().int().min(0).max(5).optional(),
  zielfeld: z.string().max(40).optional(),
  wer: z.string().max(60).optional(),
  schritt: z.string().max(40).optional(),
  minutenAktiv: z.number().int().min(0).max(100000).optional(),
  minutenWarten: z.number().int().min(0).max(100000).optional(),
});

const workflow = z.object({
  schema: z.literal(1),
  knoten: z.array(knoten).max(40),
  kanten: z.array(z.object({ id: text(1, 80), von: text(1, 24), ausgang: text(1, 20), nach: text(1, 24) })).max(80),
});

const workflowLab = z
  .object({
    welt: z.object({ firma: text(2, 80), hinweis: text(10, 300) }),
    felder: z.array(z.object({ key: z.string().regex(/^[a-z_]{2,30}$/), label: text(1, 40), art: z.enum(["text", "zahl"]) })).min(1).max(16),
    aktionen: z.array(z.object({ key: z.string().regex(/^[a-z_]{2,30}$/), label: text(2, 60), pflicht: z.array(z.string()).max(6), ergebnis: text(3, 240) })).min(1).max(12),
    /** Teilschritte, die in einem echten Ablauf ein Modell erledigen würde — hier mit vorbereiteten Ergebnissen. */
    schritte: z
      .array(
        z.object({
          key: z.string().regex(/^[a-z_]{2,30}$/),
          label: text(2, 60),
          braucht: z.array(z.string()).max(6),
          liefert: z.array(z.string()).min(1).max(6),
          /** Pflichthinweis, wenn das vorbereitete Ergebnis wie eine Modellausgabe aussieht. */
          hinweis: text(5, 240).optional(),
        })
      )
      .max(12)
      .default([]),
    testfaelle: z
      .array(
        z.object({
          id: text(1, 20),
          titel: text(2, 80),
          beschreibung: text(3, 240).optional(),
          daten: z.record(z.string(), wert),
          vorbereitet: z
            .object({
              kategorie: text(1, 40).optional(),
              sicherheit: z.number().min(0).max(1).optional(),
              /** Je KI-Schritt, was er für diesen Testfall liefert — vorbereitet, nicht berechnet. */
              schritte: z.record(z.string(), z.record(z.string(), wert)).optional(),
            })
            .optional(),
          freigabe: z.enum(["freigegeben", "abgelehnt"]).optional(),
          /** Mit `wirkt`: ausgeführt, aber ohne Bestätigung — wer blind wiederholt, legt doppelt an. */
          stoerung: z.object({ aktion: text(2, 30), fehlversuche: z.number().int().min(1).max(5), wirkt: z.boolean().optional() }).optional(),
        })
      )
      .min(1)
      .max(12),
    stufen: z
      .array(
        z.object({
          id: text(1, 30),
          titel: text(2, 80),
          /** Was diese Stufe zeigt, in zwei, drei Sätzen. */
          einfuehrung: text(10, 700),
          auftrag: text(10, 500),
          /** Welche Knotenarten hier hinzugefügt werden dürfen. */
          palette: z.array(z.enum(KNOTENARTEN)).max(7),
          start: workflow,
          testfaelle: z.array(text(1, 20)).min(1).max(12),
          /** Woran sich messen lässt, ob der Auftrag erfüllt ist — je Testfall das Ergebnis. */
          erwartet: z.array(z.object({ testfall: text(1, 20), ergebnis: text(2, 30), daten: z.object({ feld: text(2, 30), wert: text(1, 80) }).optional() })).max(12).default([]),
          aufloesung: z.object({ text: text(10, 900), workflow }),
          tipp: text(5, 400).optional(),
          /** Zeigt die Einstellungen gegen Dubletten und Zeitüberschreitung — sonst erst ab fünf Knotenarten in der Palette. */
          erweitert: z.boolean().optional(),
          /** Prozesskarte: Jeder Schritt bekommt Bearbeitungs- und Wartezeit, der Lauf zählt sie zusammen. */
          zeiten: z.boolean().default(false),
          /** Woran sich messen lässt, ob der Prozess schnell genug ist — in Minuten, je Testfall dieser Stufe. */
          zeitziel: z.object({ gesamtBis: z.number().min(0).optional(), gesamtAb: z.number().min(0).optional(), aktivBis: z.number().min(0).optional(), aktivAb: z.number().min(0).optional() }).optional(),
          /** Ein fester Vergleichswert, neben dem der eigene Lauf steht — zum Beispiel der Ist-Prozess. */
          vergleich: z.object({ titel: text(2, 40), gesamt: z.number().min(0), aktiv: z.number().min(0) }).optional(),
        })
      )
      .min(1)
      .max(8),
  })
  .superRefine((l, ctx) => {
    const faelle = new Set(l.testfaelle.map((t) => t.id));
    const aktionen = new Set(l.aktionen.map((a) => a.key));
    const felder = new Set(l.felder.map((f) => f.key));
    l.aktionen.forEach((a, i) =>
      a.pflicht.forEach((p) => {
        if (!felder.has(p)) ctx.addIssue({ code: "custom", path: ["aktionen", i, "pflicht"], message: `Das Pflichtfeld „${p}“ ist kein Feld dieses Szenarios.` });
      })
    );
    const teilschritte = new Set(l.schritte.map((x) => x.key));
    l.schritte.forEach((x, i) =>
      [...x.braucht, ...x.liefert].forEach((f) => {
        if (!felder.has(f)) ctx.addIssue({ code: "custom", path: ["schritte", i], message: `„${f}“ ist kein Feld dieses Szenarios.` });
      })
    );
    l.testfaelle.forEach((t, i) => {
      for (const [key, werte] of Object.entries(t.vorbereitet?.schritte ?? {})) {
        const schritt = l.schritte.find((x) => x.key === key);
        if (!schritt) ctx.addIssue({ code: "custom", path: ["testfaelle", i, "vorbereitet", "schritte", key], message: `Den Teilschritt „${key}“ gibt es nicht.` });
        else {
          for (const f of Object.keys(werte)) {
            if (!schritt.liefert.includes(f)) ctx.addIssue({ code: "custom", path: ["testfaelle", i, "vorbereitet", "schritte", key, f], message: `„${f}“ liefert dieser Teilschritt nicht.` });
          }
        }
      }
    });
    l.stufen.forEach((s, i) => {
      for (const [name, w] of [["start", s.start], ["aufloesung", s.aufloesung.workflow]] as const) {
        w.knoten.forEach((k, j) => {
          if (k.art === "ki" && k.schritt && !teilschritte.has(k.schritt)) {
            ctx.addIssue({ code: "custom", path: ["stufen", i, name, "knoten", j, "schritt"], message: `Den Teilschritt „${k.schritt}“ gibt es nicht.` });
          }
        });
      }
      s.testfaelle.forEach((t) => {
        if (!faelle.has(t)) ctx.addIssue({ code: "custom", path: ["stufen", i, "testfaelle"], message: `Den Testfall „${t}“ gibt es nicht.` });
      });
      s.erwartet.forEach((e, j) => {
        if (!faelle.has(e.testfall)) ctx.addIssue({ code: "custom", path: ["stufen", i, "erwartet", j], message: `Den Testfall „${e.testfall}“ gibt es nicht.` });
        if (!aktionen.has(e.ergebnis) && !["fehler", "abgefangen", "wartet", "nichts", "schon_erledigt", "doppelt"].includes(e.ergebnis)) {
          ctx.addIssue({ code: "custom", path: ["stufen", i, "erwartet", j], message: `„${e.ergebnis}“ ist weder eine Aktion noch ein Laufende.` });
        }
        if (e.daten && !felder.has(e.daten.feld)) {
          ctx.addIssue({ code: "custom", path: ["stufen", i, "erwartet", j, "daten"], message: `„${e.daten.feld}“ ist kein Feld dieses Szenarios.` });
        }
      });
    });
  });

// ——— Gemeinsam: Texte eines Schritts ———

const schritttexte = {
  einfuehrung: text(10, 800),
  auftrag: text(10, 600),
  aufloesung: text(10, 1400),
  tipp: text(5, 400).optional(),
};
const kennung = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,29}$/i, "Buchstaben, Ziffern, Strich");

// ——— Prompt-Prüfstand ———

const promptTest = z
  .object({
    /** Was der Prompt leisten soll — steht über der Matrix. */
    aufgabe: text(10, 500),
    varianten: z.array(z.object({ id: kennung, name: text(2, 60), prompt: text(10, 1500), aenderung: text(5, 300).optional() })).min(2).max(5),
    faelle: z.array(z.object({ id: kennung, titel: text(2, 80), eingabe: text(3, 600), erwartet: text(2, 300), warum: text(5, 400).optional() })).min(2).max(8),
    /** Je Fassung und Testfall eine vorbereitete Ausgabe — mit dem Urteil der Redaktion für die Auflösung. */
    ausgaben: z.array(z.object({ variante: kennung, fall: kennung, text: text(1, 1200), besteht: z.boolean(), begruendung: text(5, 400) })).max(40),
    herkunft,
    schritte: z
      .array(z.object({ id: kennung, titel: text(2, 60), kurz: text(2, 60), ...schritttexte, varianten: z.array(kennung).min(1).max(5), faelle: z.array(kennung).min(1).max(8) }))
      .min(1)
      .max(4),
    eigene: z.object({ einfuehrung: text(10, 800), auftrag: text(10, 600), grenzen: text(10, 600), beispiel: z.object({ eingabe: text(3, 600), erwartet: text(2, 300) }).optional() }),
  })
  .superRefine((p, ctx) => {
    const varianten = new Set(p.varianten.map((v) => v.id));
    const faelle = new Set(p.faelle.map((f) => f.id));
    if (varianten.size !== p.varianten.length) ctx.addIssue({ code: "custom", path: ["varianten"], message: "Eine Fassung kommt doppelt vor." });
    if (faelle.size !== p.faelle.length) ctx.addIssue({ code: "custom", path: ["faelle"], message: "Ein Testfall kommt doppelt vor." });
    const da = new Set<string>();
    p.ausgaben.forEach((a, i) => {
      if (!varianten.has(a.variante)) ctx.addIssue({ code: "custom", path: ["ausgaben", i, "variante"], message: `Die Fassung „${a.variante}“ gibt es nicht.` });
      if (!faelle.has(a.fall)) ctx.addIssue({ code: "custom", path: ["ausgaben", i, "fall"], message: `Den Testfall „${a.fall}“ gibt es nicht.` });
      if (da.has(`${a.variante}:${a.fall}`)) ctx.addIssue({ code: "custom", path: ["ausgaben", i], message: "Für dieses Paar gibt es schon eine Ausgabe." });
      da.add(`${a.variante}:${a.fall}`);
    });
    p.schritte.forEach((x, i) => {
      for (const v of x.varianten) if (!varianten.has(v)) ctx.addIssue({ code: "custom", path: ["schritte", i, "varianten"], message: `Die Fassung „${v}“ gibt es nicht.` });
      for (const f of x.faelle) if (!faelle.has(f)) ctx.addIssue({ code: "custom", path: ["schritte", i, "faelle"], message: `Den Testfall „${f}“ gibt es nicht.` });
      for (const v of x.varianten) for (const f of x.faelle) {
        if (varianten.has(v) && faelle.has(f) && !da.has(`${v}:${f}`)) ctx.addIssue({ code: "custom", path: ["schritte", i], message: `Für „${v}“ und „${f}“ fehlt die vorbereitete Ausgabe.` });
      }
    });
  });

// ——— LLM Explorer ———

const llmExplorer = z
  .object({
    /** Die Abgrenzung zum echten Sprachmodell — steht dauerhaft über der Bühne. */
    hinweis: text(20, 500),
    /** Der Übungstext: Aus diesen Sätzen zählt das Modell. */
    korpus: z.array(text(5, 200)).min(12).max(200),
    /** Wortteile für den vereinfachten Tokenizer. */
    teile: z.array(z.string().regex(/^[\p{L}]{2,14}$/u)).max(80).default([]),
    /** Wörter ohne Thema — sie verschieben keine Verteilung. */
    fuellwoerter: z.array(z.string().regex(/^[\p{L}]{1,14}$/u)).max(80).default([]),
    beispiel: z.object({ text: text(3, 200), zusatz: text(3, 160), tokenprobe: text(3, 200) }),
    fenster: z.object({ start: z.number().int().min(1).max(32), max: z.number().int().min(2).max(32) }),
    seed: z.number().int().min(1).max(999999).default(7),
    abschnitte: z.object({ tokens: z.object(schritttexte), kontext: z.object(schritttexte), verteilung: z.object(schritttexte), sampling: z.object(schritttexte) }),
  })
  .superRefine((l, ctx) => {
    if (l.fenster.start > l.fenster.max) ctx.addIssue({ code: "custom", path: ["fenster"], message: "Das Fenster beginnt größer, als es werden darf." });
  });

// ——— Vorlagenbibliothek ———

const variablenname = z.string().regex(/^[\p{L}\p{N}_-]{1,30}$/u);
const vorlagenkarte = z.object({
  kennung: z.string().regex(/^[A-Z]{1,3}-\d{2}$/, "Kennung wie P-01"),
  titel: text(2, 80),
  kategorie: text(2, 40),
  zweck: text(5, 300),
  /** Der Prompt mit {{Platzhaltern}}. */
  text: text(10, 2000),
  variablen: z.array(z.object({ name: variablenname, beschreibung: text(2, 160), beispiel: z.string().max(400) })).max(10),
  abnahme: z.object({ titel: text(2, 80), werte: z.record(z.string(), z.string().max(400)), erwartung: text(5, 300) }),
});

const vorlagen = z
  .object({
    kategorien: z.array(text(2, 40)).min(2).max(8),
    /** Dieselbe Vorlage, wie sie bei drei Leuten liegt — der Ausgangspunkt. */
    fassungen: z.array(z.object({ von: text(2, 40), ort: text(2, 60), text: text(10, 1200), auffaellig: text(5, 300) })).min(2).max(4),
    muster: vorlagenkarte,
    /** Der Änderungsvorschlag, an dem der Vergleich mit Version 1 geübt wird. */
    aenderung: z.object({ von: text(2, 40), text: text(10, 2000), begruendung: text(5, 300) }),
    /** So viele eigene Karten sind das Ziel der Lektion. */
    ziel: z.number().int().min(1).max(6).default(3),
    schritte: z.object({ fassungen: z.object(schritttexte), karte: z.object(schritttexte), aenderung: z.object(schritttexte), bibliothek: z.object(schritttexte) }),
    grenzen: text(10, 600),
  })
  .superRefine((v, ctx) => {
    if (!v.kategorien.includes(v.muster.kategorie)) ctx.addIssue({ code: "custom", path: ["muster", "kategorie"], message: "Die Kategorie der Musterkarte steht nicht in der Liste." });
    const namen = new Set(v.muster.variablen.map((x) => x.name));
    for (const k of Object.keys(v.muster.abnahme.werte)) {
      if (!namen.has(k)) ctx.addIssue({ code: "custom", path: ["muster", "abnahme", "werte", k], message: `„${k}“ ist keine Variable der Musterkarte.` });
    }
  });

// ——— Rechner ———

const rechnername = z.string().regex(/^[a-z][a-z0-9_]{1,29}$/, "klein geschrieben, Buchstaben, Ziffern, Unterstrich");

const rechner = z
  .object({
    /** Was diese Rechnung nicht ist — steht dauerhaft über der Bühne (keine Prognose, keine Livepreise). */
    hinweis: text(20, 400),
    eingaben: z
      .array(
        z.object({
          key: rechnername,
          label: text(2, 60),
          einheit: z.string().max(16),
          min: z.number(),
          max: z.number(),
          schritt: z.number().positive(),
          wert: z.number(),
          hilfe: text(3, 240).optional(),
          /** Wofür jeder Wert steht: je Schritt von `min` bis `max` eine Beschriftung. */
          stufen: z.array(text(1, 40)).min(2).max(11).optional(),
        })
      )
      .min(2)
      .max(16),
    /** Jede Kennzahl mit ihrer Formel. Eine Formel darf Eingaben und frühere Kennzahlen nennen. */
    kennzahlen: z
      .array(
        z.object({
          key: rechnername,
          label: text(2, 60),
          einheit: z.string().max(16),
          formel: text(1, 300),
          nachkomma: z.number().int().min(0).max(4),
          erklaerung: text(5, 300),
          ohneWert: text(5, 240).optional(),
          betont: z.boolean().optional(),
        })
      )
      .min(1)
      .max(16),
    annahmen: z.array(text(5, 300)).min(1).max(8),
    /** Vorbereitete Lagen zum Laden — mindestens zwei, die sich nachvollziehbar unterscheiden. */
    szenarien: z.array(z.object({ id: kennung, titel: text(2, 60), beschreibung: text(5, 240), werte: z.record(z.string(), z.number()) })).min(2).max(6),
    /** Welche Kennzahlen die Szenarien nebeneinander zeigen — je Kennzahl ein Balkenbild. */
    vergleiche: z.array(z.object({ kennzahl: rechnername, titel: text(2, 80), gut: z.enum(["hoch", "niedrig"]).optional() })).max(4).default([]),
    /** Ein Profil: ausgewählte Eingaben als Balken nebeneinander — für Einstufungen, bei denen das Muster mehr sagt als der Durchschnitt. */
    profil: z.object({ titel: text(2, 80), eingaben: z.array(rechnername).min(2).max(8) }).optional(),
    schritte: z
      .array(z.object({ id: kennung, titel: text(2, 60), kurz: text(2, 60), ...schritttexte, fokus: z.array(rechnername).max(16).default([]) }))
      .min(1)
      .max(4),
  })
  .superRefine((r, ctx) => {
    for (const f of pruefeRechner(r.eingaben, r.kennzahlen)) ctx.addIssue({ code: "custom", path: ["kennzahlen"], message: f });
    const eingaben = new Map(r.eingaben.map((e) => [e.key, e]));
    const alle = new Set([...eingaben.keys(), ...r.kennzahlen.map((k) => k.key)]);
    r.szenarien.forEach((s, i) => {
      for (const [k, w] of Object.entries(s.werte)) {
        const e = eingaben.get(k);
        if (!e) ctx.addIssue({ code: "custom", path: ["szenarien", i, "werte", k], message: `„${k}“ ist keine Eingabe.` });
        else if (w < e.min || w > e.max) ctx.addIssue({ code: "custom", path: ["szenarien", i, "werte", k], message: `${w} liegt außerhalb des Bereichs von „${e.label}“.` });
      }
    });
    r.vergleiche.forEach((v, i) => {
      if (!r.kennzahlen.some((k) => k.key === v.kennzahl)) ctx.addIssue({ code: "custom", path: ["vergleiche", i, "kennzahl"], message: "Diese Kennzahl gibt es nicht." });
    });
    r.profil?.eingaben.forEach((k, i) => {
      if (!eingaben.has(k)) ctx.addIssue({ code: "custom", path: ["profil", "eingaben", i], message: `„${k}“ ist keine Eingabe.` });
    });
    r.schritte.forEach((s, i) => {
      for (const f of s.fokus) if (!alle.has(f)) ctx.addIssue({ code: "custom", path: ["schritte", i, "fokus"], message: `„${f}“ ist weder Eingabe noch Kennzahl.` });
    });
  });

// ——— Bewertungsmatrix ———

const note = z.number().int().min(1).max(5);
const gewicht = z.number().int().min(0).max(5);

const bewertungsmatrix = z
  .object({
    /** Was diese Bewertung nicht ist — steht dauerhaft über der Bühne (keine Prognose, keine Entscheidung). */
    hinweis: text(20, 400),
    /** Wonach bewertet wird. `richtung` sagt, ob eine hohe oder eine niedrige Note gut ist. */
    kriterien: z
      .array(
        z.object({
          key: rechnername,
          label: text(2, 40),
          richtung: z.enum(["hoch", "niedrig"]),
          gewicht,
          frage: text(5, 200),
          /** Wofür jede Note steht: fünf Beschriftungen von 1 bis 5. */
          stufen: z.array(text(1, 60)).length(5).optional(),
        })
      )
      .min(2)
      .max(6),
    /** Was bewertet wird. Jede Note mit dem Satz, auf den sie sich stützt — oder als Annahme gekennzeichnet. */
    kandidaten: z
      .array(
        z.object({
          id: kennung,
          titel: text(2, 60),
          beschreibung: text(5, 240),
          werte: z.record(z.string(), note),
          belege: z.record(z.string(), text(3, 240)).default({}),
          annahmen: z.array(rechnername).max(6).default([]),
        })
      )
      .min(2)
      .max(6),
    /** Wie viele eigene Einträge Lernende anlegen dürfen. Ihr Titel wird nur angezeigt und exportiert, nie ausgewertet. */
    eigene: z.number().int().min(0).max(3).default(1),
    /** Das Bild: zwei Kriterien als Achsen, die Einträge als Punkte. */
    bild: z.object({ titel: text(2, 80), x: rechnername, y: rechnername }).optional(),
    /** Vorbereitete Lagen zum Laden — mindestens zwei. Jede nennt nur, was vom Anfang abweicht. */
    szenarien: z
      .array(z.object({ id: kennung, titel: text(2, 60), beschreibung: text(5, 240), gewichte: z.record(z.string(), gewicht).default({}), werte: z.record(z.string(), z.record(z.string(), note)).default({}) }))
      .min(2)
      .max(6),
    /** Was eine solche Bewertung nicht leisten kann — steht unter der Matrix und im Export. */
    grenzen: z.array(text(5, 300)).min(1).max(8),
    schritte: z
      .array(z.object({ id: kennung, titel: text(2, 60), kurz: text(2, 60), ...schritttexte, fokus: z.array(z.string().max(30)).max(8).default([]) }))
      .min(1)
      .max(4),
  })
  .superRefine((m, ctx) => {
    for (const f of pruefeMatrix(m.kriterien, m.kandidaten)) ctx.addIssue({ code: "custom", path: ["kandidaten"], message: f });
    const kriterien = new Set(m.kriterien.map((k) => k.key));
    const kandidaten = new Set(m.kandidaten.map((k) => k.id));
    if (m.bild) {
      if (!kriterien.has(m.bild.x)) ctx.addIssue({ code: "custom", path: ["bild", "x"], message: `„${m.bild.x}“ ist kein Kriterium.` });
      if (!kriterien.has(m.bild.y)) ctx.addIssue({ code: "custom", path: ["bild", "y"], message: `„${m.bild.y}“ ist kein Kriterium.` });
      if (m.bild.x === m.bild.y) ctx.addIssue({ code: "custom", path: ["bild", "y"], message: "Das Bild braucht zwei verschiedene Kriterien." });
    }
    m.szenarien.forEach((s, i) => {
      for (const k of Object.keys(s.gewichte)) if (!kriterien.has(k)) ctx.addIssue({ code: "custom", path: ["szenarien", i, "gewichte", k], message: `„${k}“ ist kein Kriterium.` });
      for (const [id, werte] of Object.entries(s.werte)) {
        if (!kandidaten.has(id)) ctx.addIssue({ code: "custom", path: ["szenarien", i, "werte", id], message: `„${id}“ ist kein Eintrag.` });
        for (const k of Object.keys(werte)) if (!kriterien.has(k)) ctx.addIssue({ code: "custom", path: ["szenarien", i, "werte", id, k], message: `„${k}“ ist kein Kriterium.` });
      }
    });
    m.schritte.forEach((s, i) => {
      for (const f of s.fokus) if (!kriterien.has(f) && !kandidaten.has(f)) ctx.addIssue({ code: "custom", path: ["schritte", i, "fokus"], message: `„${f}“ ist weder Kriterium noch Eintrag.` });
    });
  });

// ——— Arbeitsmappe ———

const mappenwert = z.union([z.string().max(1200), z.number(), z.boolean(), z.null()]);
const mappenzustand = z.record(z.string(), z.array(z.record(z.string(), mappenwert)).max(24));
const uhrzeit = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Uhrzeit als HH:MM");
const einfacheBedingung = { feld: rechnername, ist: mappenwert.optional(), nicht: mappenwert.optional(), gefuellt: z.boolean().optional() };
/** Eine Bedingung an ein Feld — mit `und` eine zweite an ein weiteres. Tiefer geht es nicht. */
const bedingung = z.object({ ...einfacheBedingung, und: z.object(einfacheBedingung).optional() });
/** Eine Wortliste, die in der Mappe selbst steht: Bereich, Feld mit dem Wort, wahlweise der Haken „Großschreibung zählt“ und eine Bedingung an die Einträge. */
const wortliste = z.object({ bereich: kennung, feld: rechnername, genau: rechnername.optional(), nur: bedingung.optional() });
const regelkopf = { id: kennung, bereich: kennung, meldung: text(5, 240), stufe: z.enum(["fehler", "hinweis"]).optional() };
const ton = z.enum(["regel", "lernen", "tief", "generativ"]);

const arbeitsmappe = z
  .object({
    /** Was diese Mappe nicht ist — steht dauerhaft über der Bühne. */
    hinweis: text(20, 400),
    /** Die Bereiche des Dokuments: Listen mit Einträgen oder einzelne Karten, jedes Feld mit seiner Art. */
    bereiche: z
      .array(
        z.object({
          id: kennung,
          titel: text(2, 60),
          beschreibung: text(5, 300).optional(),
          art: z.enum(["liste", "karte"]),
          eintrag: text(2, 30).optional(),
          hoechstens: z.number().int().min(1).max(24).optional(),
          felder: z
            .array(
              z.object({
                key: rechnername,
                label: text(1, 40),
                art: z.enum(["text", "lang", "zahl", "wahl", "zeit", "datum", "haken", "farbe"]),
                optionen: z.array(text(1, 40)).min(2).max(12).optional(),
                einheit: z.string().max(16).optional(),
                min: z.number().optional(),
                max: z.number().optional(),
                schritt: z.number().positive().optional(),
                pflicht: z.boolean().optional(),
                hilfe: text(3, 200).optional(),
                platzhalter: text(1, 60).optional(),
              })
            )
            .min(1)
            .max(8),
        })
      )
      .min(1)
      .max(6),
    /** Der Stand, mit dem die Lektion beginnt. */
    anfang: mappenzustand,
    /** Was geprüft wird — jede Regel mit dem Satz, der dasteht, wenn sie nicht aufgeht. */
    regeln: z
      .array(
        z.discriminatedUnion("art", [
          z.object({ ...regelkopf, art: z.literal("braucht"), feld: rechnername, oder: rechnername.optional(), wenn: bedingung.optional() }),
          z.object({ ...regelkopf, art: z.literal("gilt"), von: rechnername, bis: rechnername, name: rechnername.optional(), stich: z.object({ bereich: kennung, feld: rechnername }), wenn: bedingung.optional() }),
          z.object({ ...regelkopf, art: z.literal("kontrast"), vorder: rechnername, hinter: rechnername, mindestens: z.number().min(1).max(21), wenn: bedingung.optional() }),
          z.object({ ...regelkopf, art: z.literal("woerter"), feld: rechnername, name: rechnername.optional(), modus: z.enum(["verboten", "verlangt"]), liste: wortliste, wenn: bedingung.optional() }),
          z.object({ ...regelkopf, art: z.literal("stuetze"), feld: rechnername, name: rechnername.optional(), in: z.object({ bereich: kennung, feld: rechnername, quelle: rechnername.optional(), nur: bedingung.optional() }), mindestens: z.number().int().min(1).max(12), quellen: z.number().int().min(1).max(12).optional(), wenn: bedingung.optional() }),
          z.object({ ...regelkopf, art: z.literal("anzahl"), wenn: bedingung.optional(), mindestens: z.number().int().min(0).optional(), hoechstens: z.number().int().min(0).optional() }),
          z.object({ ...regelkopf, art: z.literal("summe"), feld: rechnername, wenn: bedingung.optional(), mindestens: z.number().optional(), hoechstens: z.number().optional() }),
          z.object({ ...regelkopf, art: z.literal("eindeutig"), feld: rechnername }),
          z.object({ ...regelkopf, art: z.literal("zeitplan"), start: rechnername, dauer: rechnername, name: rechnername, von: uhrzeit.optional(), bis: uhrzeit.optional(), puffer: z.number().int().min(1).max(240).optional(), pufferWenn: bedingung.optional() }),
          z.object({ ...regelkopf, art: z.literal("zeitfenster"), start: rechnername, dauer: rechnername, name: rechnername, wenn: bedingung, fruehestens: uhrzeit.optional(), spaetestens: uhrzeit.optional() }),
          z.object({ ...regelkopf, art: z.literal("frist"), start: rechnername, dauer: rechnername, name: rechnername, frist: rechnername }),
        ])
      )
      .max(24)
      .default([]),
    /** Zahlen, die aus dem Stand gezählt oder summiert werden — die Eingaben der Kennzahlen. */
    groessen: z
      .array(z.object({ key: rechnername, bereich: kennung, art: z.enum(["anzahl", "summe", "kontrast"]), feld: rechnername.optional(), gegen: rechnername.optional(), wenn: bedingung.optional(), geplant: z.object({ start: rechnername, dauer: rechnername, ist: z.boolean() }).optional() }))
      .max(16)
      .default([]),
    /** Feste Werte für die Formeln — etwa die Länge des Zeitfensters in Minuten. */
    fest: z.record(rechnername, z.number()).default({}),
    /** Kennzahlen mit Formel wie im Rechner; sie dürfen Größen, feste Werte und frühere Kennzahlen nennen. */
    kennzahlen: z
      .array(z.object({ key: rechnername, label: text(2, 60), einheit: z.string().max(16), formel: text(1, 300), nachkomma: z.number().int().min(0).max(4), erklaerung: text(5, 300), ohneWert: text(5, 240).optional(), betont: z.boolean().optional() }))
      .max(8)
      .default([]),
    /** Der Zeitplan als Bild: ein Bereich mit Beginn und Dauer, als Blöcke über der Uhr. */
    zeitplan: z
      .object({
        titel: text(2, 60),
        bereich: kennung,
        start: rechnername,
        dauer: rechnername,
        name: rechnername,
        von: uhrzeit,
        bis: uhrzeit,
        /** Der Puffer, der hinter Blöcken schraffiert steht, auf die `wenn` zutrifft. */
        puffer: z.object({ minuten: z.number().int().min(1).max(240), wenn: bedingung.optional() }).optional(),
        /** Die Farbe eines Blocks nach dem Wert eines Feldes. */
        farbe: z.object({ feld: rechnername, toene: z.record(z.string(), ton) }).optional(),
      })
      .optional(),
    /** Eine Leiste als Bild: Einträge eines Bereichs nach einer Zahl aufgereiht — etwa Entscheidungen nach Wochen. */
    leiste: z
      .object({ titel: text(2, 60), bereich: kennung, feld: rechnername, name: rechnername, von: z.number().int(), bis: z.number().int(), einheit: text(1, 20) })
      .optional(),
    /**
     * Die Gültigkeit als Bild: je Eintrag ein Balken von „gilt ab“ bis „gilt bis“ über einer
     * Skala, mit einer Marke am Stichwert — etwa dem Monat, nach dem gefragt wird. Die Skala
     * sind die Möglichkeiten eines Auswahlfeldes in ihrer Reihenfolge.
     */
    gueltigkeit: z
      .object({
        titel: text(2, 60),
        stich: z.object({ bereich: kennung, feld: rechnername }),
        reihen: z
          .array(z.object({ bereich: kennung, von: rechnername, bis: rechnername, name: rechnername.optional(), /** Ein Haken-Feld: Auf diesen Eintrag stützt sich die Antwort. */ stuetzt: rechnername.optional() }))
          .min(1)
          .max(3),
      })
      .optional(),
    /**
     * Die Belege als Bild: je Eintrag eines Bereichs (etwa je Hypothese) die Einträge
     * eines anderen (etwa die Aussagen), die denselben Wert tragen — und was noch
     * keinem Eintrag zugeordnet ist.
     */
    belege: z
      .object({
        titel: text(2, 60),
        bereich: kennung,
        feld: rechnername,
        name: rechnername,
        in: z.object({ bereich: kennung, feld: rechnername, name: rechnername, quelle: rechnername.optional() }),
        /** Ab wie vielen Belegen ein Eintrag als gestützt gezeichnet wird — und aus wie vielen Quellen. */
        mindestens: z.number().int().min(1).max(12).default(2),
        quellen: z.number().int().min(1).max(12).optional(),
      })
      .optional(),
    /**
     * Die Tafel als Bild: die Einträge einer Liste, in Spalten gelegt nach dem Wert eines
     * Auswahlfeldes. Eine Spalte nimmt einen oder mehrere Werte auf; ein Wert darf in
     * mehreren Spalten stehen. Mit `summe` zählt jede Spalte ein Zahlenfeld zusammen,
     * mit `hoechstens` hat sie dafür eine Obergrenze.
     */
    tafel: z
      .object({
        titel: text(2, 60),
        bereich: kennung,
        feld: rechnername,
        name: rechnername,
        summe: z.object({ feld: rechnername, einheit: text(1, 16) }).optional(),
        spalten: z
          .array(z.object({ id: kennung, titel: text(2, 40), beschreibung: text(5, 200).optional(), werte: z.array(text(1, 40)).min(1).max(12), hoechstens: z.number().positive().optional(), /** Was dasteht, solange die Spalte leer ist. */ leer: text(3, 120).optional() }))
          .min(2)
          .max(5),
      })
      .optional(),
    /**
     * Die Marke als Bild: eine Karte in den Farben und Schriften der Mappe, mit Namen,
     * einer Zeile darunter und Beispieltexten, in denen die Wörter einer Liste markiert
     * sind. Schriften sind Auswahlfelder, deren Möglichkeiten aus der festen Liste der
     * Systemschriften stammen — es wird nichts nachgeladen.
     */
    marke: z
      .object({
        titel: text(2, 60),
        name: z.object({ bereich: kennung, feld: rechnername }),
        zeile: z.object({ bereich: kennung, feld: rechnername }).optional(),
        farben: z.object({ bereich: kennung, hinter: rechnername, text: rechnername, akzent: rechnername }),
        schrift: z.object({ bereich: kennung, kopf: rechnername, text: rechnername }).optional(),
        proben: z.object({ bereich: kennung, feld: rechnername, name: rechnername.optional() }).optional(),
        woerter: wortliste.optional(),
      })
      .optional(),
    /** Vorbereitete Stände zum Laden — mindestens zwei. Jeder ist ein vollständiger Stand. */
    szenarien: z.array(z.object({ id: kennung, titel: text(2, 60), beschreibung: text(5, 240), zustand: mappenzustand })).min(2).max(6),
    /** Was eine solche Mappe nicht leisten kann — steht unter der Bühne und im Export. */
    grenzen: z.array(text(5, 300)).min(1).max(8),
    /** Das Dokument zum Mitnehmen: Dateiname und Beschriftung des Knopfs. */
    export: z.object({
      datei: z.string().regex(/^[a-z0-9][a-z0-9-]{1,40}\.md$/),
      knopf: text(2, 30),
      /** Wahlweise eine zweite Fassung zum Drucken: eine eigenständige HTML-Datei ohne Skript und ohne fremde Quelle. */
      druck: z.object({ datei: z.string().regex(/^[a-z0-9][a-z0-9-]{1,40}\.html$/), knopf: text(2, 30) }).optional(),
    }),
    schritte: z
      .array(z.object({ id: kennung, titel: text(2, 60), kurz: text(2, 60), ...schritttexte, fokus: z.array(kennung).max(6).default([]) }))
      .min(1)
      .max(4),
  })
  .superRefine((m, ctx) => {
    for (const f of pruefeMappe(m.bereiche as Mappenbereich[], m.regeln as Mappenregel[], m.groessen as Groesse[])) ctx.addIssue({ code: "custom", path: ["regeln"], message: f });
    // Die Formeln der Kennzahlen: Größen und feste Werte sind ihre Eingaben.
    const namen = [...m.groessen.map((g) => g.key), ...Object.keys(m.fest)];
    for (const f of pruefeRechner(
      namen.map((key) => ({ key, label: key, einheit: "", min: -1e12, max: 1e12, schritt: 1, wert: 0 })),
      m.kennzahlen
    ))
      ctx.addIssue({ code: "custom", path: ["kennzahlen"], message: f });
    const bereiche = new Map(m.bereiche.map((b) => [b.id, b]));
    const pruefeStand = (stand: Record<string, unknown[]>, pfad: (string | number)[]) => {
      for (const [id, zeilen] of Object.entries(stand)) {
        const b = bereiche.get(id);
        if (!b) ctx.addIssue({ code: "custom", path: [...pfad, id], message: `Den Bereich „${id}“ gibt es nicht.` });
        else if (b.art === "karte" && zeilen.length !== 1) ctx.addIssue({ code: "custom", path: [...pfad, id], message: `Die Karte „${b.titel}“ hat genau einen Eintrag.` });
        else if (zeilen.length > (b.hoechstens ?? 24)) ctx.addIssue({ code: "custom", path: [...pfad, id], message: `„${b.titel}“ hat mehr Einträge als erlaubt.` });
        else
          zeilen.forEach((z, i) => {
            for (const key of Object.keys(z as Record<string, unknown>)) if (!b.felder.some((f) => f.key === key)) ctx.addIssue({ code: "custom", path: [...pfad, id, i, key], message: `Das Feld „${key}“ gibt es in „${b.titel}“ nicht.` });
          });
      }
    };
    pruefeStand(m.anfang, ["anfang"]);
    m.szenarien.forEach((s, i) => pruefeStand(s.zustand, ["szenarien", i, "zustand"]));
    if (m.zeitplan) {
      const b = bereiche.get(m.zeitplan.bereich);
      const feld = (key: string, art: string) => b?.felder.some((f) => f.key === key && f.art === art);
      if (!b || b.art !== "liste") ctx.addIssue({ code: "custom", path: ["zeitplan", "bereich"], message: "Der Zeitplan braucht einen Bereich mit einer Liste." });
      else {
        if (!feld(m.zeitplan.start, "zeit")) ctx.addIssue({ code: "custom", path: ["zeitplan", "start"], message: "Der Beginn muss ein Feld der Art „zeit“ sein." });
        if (!feld(m.zeitplan.dauer, "zahl")) ctx.addIssue({ code: "custom", path: ["zeitplan", "dauer"], message: "Die Dauer muss ein Feld der Art „zahl“ sein." });
        if (!feld(m.zeitplan.name, "text")) ctx.addIssue({ code: "custom", path: ["zeitplan", "name"], message: "Der Name muss ein Feld der Art „text“ sein." });
        if (m.zeitplan.farbe && !b.felder.some((f) => f.key === m.zeitplan!.farbe!.feld)) ctx.addIssue({ code: "custom", path: ["zeitplan", "farbe", "feld"], message: "Dieses Feld gibt es im Bereich nicht." });
        if (m.zeitplan.puffer?.wenn && !b.felder.some((f) => f.key === m.zeitplan!.puffer!.wenn!.feld)) ctx.addIssue({ code: "custom", path: ["zeitplan", "puffer", "wenn"], message: "Dieses Feld gibt es im Bereich nicht." });
      }
      if (m.zeitplan.bis <= m.zeitplan.von) ctx.addIssue({ code: "custom", path: ["zeitplan", "bis"], message: "Der Zeitplan endet vor seinem Anfang." });
    }
    if (m.tafel) for (const f of pruefeTafel(m.bereiche as Mappenbereich[], m.tafel as Tafelbild)) ctx.addIssue({ code: "custom", path: ["tafel"], message: f });
    if (m.leiste) {
      const b = bereiche.get(m.leiste.bereich);
      if (!b || b.art !== "liste") ctx.addIssue({ code: "custom", path: ["leiste", "bereich"], message: "Die Leiste braucht einen Bereich mit einer Liste." });
      else {
        if (!b.felder.some((f) => f.key === m.leiste!.feld && f.art === "zahl")) ctx.addIssue({ code: "custom", path: ["leiste", "feld"], message: "Die Leiste reiht nach einem Feld der Art „zahl“." });
        if (!b.felder.some((f) => f.key === m.leiste!.name && f.art === "text")) ctx.addIssue({ code: "custom", path: ["leiste", "name"], message: "Der Name muss ein Feld der Art „text“ sein." });
      }
      if (m.leiste.bis <= m.leiste.von || m.leiste.bis - m.leiste.von > 30) ctx.addIssue({ code: "custom", path: ["leiste", "bis"], message: "Die Leiste braucht 2 bis 31 Schritte." });
    }
    if (m.gueltigkeit) {
      const g = m.gueltigkeit;
      const woher = bereiche.get(g.stich.bereich);
      const stich = woher?.felder.find((f) => f.key === g.stich.feld);
      if (!woher || woher.art !== "karte") ctx.addIssue({ code: "custom", path: ["gueltigkeit", "stich", "bereich"], message: "Der Stichwert steht in einer Karte." });
      else if (!stich || stich.art !== "wahl") ctx.addIssue({ code: "custom", path: ["gueltigkeit", "stich", "feld"], message: "Der Stichwert muss ein Feld der Art „wahl“ sein — seine Möglichkeiten sind die Skala." });
      else
        g.reihen.forEach((r, i) => {
          const b = bereiche.get(r.bereich);
          if (!b) return ctx.addIssue({ code: "custom", path: ["gueltigkeit", "reihen", i, "bereich"], message: `Den Bereich „${r.bereich}“ gibt es nicht.` });
          for (const key of [r.von, r.bis]) {
            const f = b.felder.find((x) => x.key === key);
            if (!f || f.art !== "wahl" || (f.optionen ?? []).join("|") !== (stich.optionen ?? []).join("|")) ctx.addIssue({ code: "custom", path: ["gueltigkeit", "reihen", i], message: `„${key}“ muss eine Auswahl mit denselben Möglichkeiten wie der Stichwert sein.` });
          }
          if (r.name && !b.felder.some((f) => f.key === r.name && f.art === "text")) ctx.addIssue({ code: "custom", path: ["gueltigkeit", "reihen", i, "name"], message: "Der Name muss ein Feld der Art „text“ sein." });
          if (r.stuetzt && !b.felder.some((f) => f.key === r.stuetzt && f.art === "haken")) ctx.addIssue({ code: "custom", path: ["gueltigkeit", "reihen", i, "stuetzt"], message: "„stuetzt“ muss ein Feld der Art „haken“ sein." });
        });
    }
    if (m.belege) {
      const k = m.belege;
      const feld = (pfad: string, bereich: string, key: string | undefined, arten: string[]) => {
        if (key === undefined) return;
        const b = bereiche.get(bereich);
        const f = b?.felder.find((x) => x.key === key);
        if (!b || b.art !== "liste") ctx.addIssue({ code: "custom", path: ["belege", pfad], message: `„${bereich}“ muss ein Bereich mit einer Liste sein, den es gibt.` });
        else if (!f || !arten.includes(f.art)) ctx.addIssue({ code: "custom", path: ["belege", pfad], message: `„${key}“ muss ein Feld der Art ${arten.join(" oder ")} sein.` });
      };
      feld("feld", k.bereich, k.feld, ["wahl", "text"]);
      feld("name", k.bereich, k.name, ["text"]);
      feld("in", k.in.bereich, k.in.feld, ["wahl", "text"]);
      feld("in", k.in.bereich, k.in.name, ["text", "lang"]);
      feld("in", k.in.bereich, k.in.quelle, ["text", "wahl"]);
    }
    if (m.marke) {
      const k = m.marke;
      const feld = (pfad: string, bereich: string, key: string | undefined, arten: string[], karte = true) => {
        if (key === undefined) return;
        const b = bereiche.get(bereich);
        const f = b?.felder.find((x) => x.key === key);
        if (!b || (karte && b.art !== "karte")) ctx.addIssue({ code: "custom", path: ["marke", pfad], message: `„${bereich}“ muss eine Karte sein, die es gibt.` });
        else if (!f || !arten.includes(f.art)) ctx.addIssue({ code: "custom", path: ["marke", pfad], message: `„${key}“ muss ein Feld der Art ${arten.join(" oder ")} sein.` });
        return f;
      };
      feld("name", k.name.bereich, k.name.feld, ["text"]);
      if (k.zeile) feld("zeile", k.zeile.bereich, k.zeile.feld, ["text", "lang"]);
      for (const key of [k.farben.hinter, k.farben.text, k.farben.akzent]) feld("farben", k.farben.bereich, key, ["farbe"]);
      if (k.schrift)
        for (const key of [k.schrift.kopf, k.schrift.text]) {
          const f = feld("schrift", k.schrift.bereich, key, ["wahl"]);
          if (f && !(f.optionen ?? []).every((o) => o in SCHRIFTEN)) ctx.addIssue({ code: "custom", path: ["marke", "schrift"], message: `„${key}“ darf nur diese Schriften anbieten: ${Object.keys(SCHRIFTEN).join(", ")}.` });
        }
      if (k.proben) {
        feld("proben", k.proben.bereich, k.proben.feld, ["text", "lang"], false);
        feld("proben", k.proben.bereich, k.proben.name, ["text"], false);
      }
      if (k.woerter) {
        if (bereiche.get(k.woerter.bereich)?.art !== "liste") ctx.addIssue({ code: "custom", path: ["marke", "woerter"], message: "Die Wortliste steht in einem Bereich mit einer Liste." });
        feld("woerter", k.woerter.bereich, k.woerter.feld, ["text"], false);
        feld("woerter", k.woerter.bereich, k.woerter.genau, ["haken"], false);
        if (k.woerter.nur) feld("woerter", k.woerter.bereich, k.woerter.nur.feld, ["text", "lang", "zahl", "wahl", "zeit", "datum", "haken", "farbe"], false);
      }
    }
    m.schritte.forEach((s, i) => {
      for (const f of s.fokus) if (!bereiche.has(f)) ctx.addIssue({ code: "custom", path: ["schritte", i, "fokus"], message: `Den Bereich „${f}“ gibt es nicht.` });
    });
  });

// ——— Szenario ———

const schwelle = z.object({ groesse: rechnername.optional(), zugart: rechnername.optional(), vermerk: z.literal(true).optional(), mindestens: z.number().int().optional(), hoechstens: z.number().int().optional() });

const szenario = z
  .object({
    /** Was dieses Szenario nicht ist — steht dauerhaft über der Bühne. */
    hinweis: text(20, 400),
    /** Größen, die sich unterwegs ändern — etwa „Klarheit“ oder „Druck“. */
    groessen: z
      .array(z.object({ key: rechnername, label: text(2, 40), start: z.number().int(), min: z.number().int(), max: z.number().int(), gut: z.enum(["hoch", "niedrig"]), erklaerung: text(5, 200).optional() }))
      .max(4)
      .default([]),
    /** Arten von Zügen — für die Marke an einer Entscheidung und die Zählung daneben. */
    zugarten: z.array(z.object({ key: rechnername, label: text(2, 30), ton: z.enum(["gut", "neutral", "heikel"]) })).max(8).default([]),
    /** Der Vermerk, der sich unterwegs füllt: seine Felder und wahlweise sein Titel. */
    vermerktitel: text(2, 40).optional(),
    vermerk: z.array(z.object({ key: rechnername, label: text(2, 40) })).max(6).default([]),
    /** Derselbe Fall mit verschiedenen Ausgangslagen — mindestens zwei. */
    verlaeufe: z.array(z.object({ id: kennung, titel: text(2, 60), beschreibung: text(5, 300), start: kennung })).min(2).max(4),
    /** Die Stationen: eine Lage, eine Frage, zwei bis vier Möglichkeiten — jede mit Folge, Begründung und nächster Station. */
    stationen: z
      .array(
        z.object({
          id: kennung,
          titel: text(2, 60),
          quelle: text(2, 40).optional(),
          lage: text(10, 700),
          frage: text(5, 200),
          moeglichkeiten: z
            .array(
              z.object({
                id: kennung,
                text: text(3, 300),
                art: rechnername.optional(),
                wirkung: z.record(rechnername, z.number().int().min(-5).max(5)).optional(),
                folge: text(10, 600),
                begruendung: text(10, 600),
                notiz: z.array(z.object({ feld: rechnername, text: text(2, 300) })).max(3).optional(),
                weiter: kennung.nullable(),
              })
            )
            .min(2)
            .max(4),
        })
      )
      .min(2)
      .max(24),
    /** Wie ein Fall ausgehen kann. Der erste Ausgang, dessen Bedingungen zutreffen, gilt; der letzte hat keine. */
    ausgaenge: z.array(z.object({ id: kennung, titel: text(2, 80), text: text(10, 500), wenn: z.array(schwelle).max(4).optional() })).min(2).max(8),
    /** Was ein solches Szenario nicht leisten kann — steht unter der Bühne und im Export. */
    grenzen: z.array(text(5, 300)).min(1).max(8),
    /** Das Protokoll zum Mitnehmen: Dateiname und Beschriftung des Knopfs. */
    export: z.object({ datei: z.string().regex(/^[a-z0-9][a-z0-9-]{1,40}\.md$/), knopf: text(2, 30) }),
    schritte: z
      .array(z.object({ id: kennung, titel: text(2, 60), kurz: text(2, 60), ...schritttexte }))
      .min(1)
      .max(4),
  })
  .superRefine((m, ctx) => {
    for (const f of pruefeSzenario(m as Fall)) ctx.addIssue({ code: "custom", path: ["stationen"], message: f });
    const letzter = m.ausgaenge[m.ausgaenge.length - 1];
    if (letzter.wenn?.length) ctx.addIssue({ code: "custom", path: ["ausgaenge"], message: "Der letzte Ausgang hat keine Bedingung — er gilt, wenn kein anderer zutrifft." });
  });

// ——— Datenlabor ———

const spaltenname = rechnername;

const datenlabor = z
  .object({
    /** Was dieses Labor nicht ist — steht dauerhaft über der Bühne. */
    hinweis: text(20, 400),
    /** Die erfundenen Tabellen: Spalten, Zeilen und die Fragen, die sich an sie stellen lassen. */
    tabellen: z
      .array(
        z.object({
          id: kennung,
          titel: text(2, 40),
          beschreibung: text(5, 300),
          /** Wohin die Daten gehen sollen. */
          ziel: text(3, 120),
          /** Wie eine Zeile heißt: „Bestellung“, „Bestellungen“. */
          zeile: z.object({ eins: text(2, 30), viele: text(2, 30) }),
          spalten: z
            .array(z.object({ key: spaltenname, label: text(2, 30), art: z.enum(["text", "zahl"]), merkmal: z.enum(["person", "vertraulich"]).optional(), einheit: text(1, 8).optional(), erklaerung: text(3, 80).optional() }))
            .min(2)
            .max(8),
          zeilen: z.array(z.array(z.union([z.string().trim().min(1).max(60), z.number().finite()]))).min(2).max(12),
          auswertungen: z
            .array(
              z.object({
                id: kennung,
                kurz: text(2, 40),
                frage: text(5, 160),
                gruppe: z.array(spaltenname).max(2),
                mass: z.enum(["anzahl", "summe"]),
                feld: spaltenname.optional(),
                eindeutig: z.array(spaltenname).min(1).max(3).optional(),
                vorzeichen: z.object({ spalte: spaltenname, negativ: z.array(text(1, 40)).min(1).max(4) }).optional(),
                braucht: z.array(spaltenname).max(3).optional(),
                einheit: text(1, 8).optional(),
                hinweis: text(10, 300).optional(),
                ohneSchluessel: text(10, 300).optional(),
                ohneVorzeichen: text(10, 300).optional(),
              })
            )
            .max(4)
            .default([]),
          /** Macht aus der Tabelle eine Vorauswahl: Kriterien an und aus, Quote je Gruppe. Dann gibt es keine Auswertungen. */
          auswahl: z
            .object({
              wofuer: text(3, 120),
              gruppe: spaltenname,
              name: spaltenname,
              kriterien: z
                .array(
                  z.object({
                    spalte: spaltenname,
                    text: text(3, 60),
                    bedingung: z.object({ ist: text(1, 40).optional(), hoechstens: z.number().finite().optional(), mindestens: z.number().finite().optional() }),
                    art: z.enum(["anforderung", "stellvertreter"]),
                    begruendung: text(10, 400),
                  })
                )
                .min(2)
                .max(5),
            })
            .optional(),
        })
      )
      .min(1)
      .max(3),
    /** Vorbereitete Stände: eine Tabelle und ihre Lage — gestrichene Spalten und gestellte Fragen, oder bei einer Vorauswahl die eingeschalteten Kriterien. Der erste ist der Anfang. */
    szenarien: z
      .array(z.object({ id: kennung, titel: text(2, 40), beschreibung: text(5, 300), tabelle: kennung, gestrichen: z.array(spaltenname).max(8).default([]), gefragt: z.array(kennung).max(4).default([]), aktiv: z.array(spaltenname).max(5).optional() }))
      .min(2)
      .max(8),
    /** Was ein solches Labor nicht leisten kann — steht unter der Bühne und im Export. */
    grenzen: z.array(text(5, 300)).min(1).max(8),
    export: z.object({ datei: z.string().regex(/^[a-z0-9][a-z0-9-]{1,40}\.md$/), knopf: text(2, 30) }),
    /** Die Schritte; `tabelle` nennt die Tabelle, an der ein Schritt arbeitet. */
    schritte: z
      .array(z.object({ id: kennung, titel: text(2, 60), kurz: text(2, 60), tabelle: kennung.optional(), ...schritttexte }))
      .min(1)
      .max(4),
  })
  .superRefine((m, ctx) => {
    for (const f of pruefeLabor(m as Labor)) ctx.addIssue({ code: "custom", path: ["tabellen"], message: f });
    m.tabellen.forEach((t, i) => {
      if (!t.auswahl && t.auswertungen.length === 0) ctx.addIssue({ code: "custom", path: ["tabellen", i, "auswertungen"], message: "Eine Tabelle braucht mindestens eine Auswertung — oder eine Vorauswahl." });
      if (t.auswahl && t.auswertungen.length > 0) ctx.addIssue({ code: "custom", path: ["tabellen", i, "auswahl"], message: "Eine Tabelle ist entweder eine Weitergabe mit Auswertungen oder eine Vorauswahl — nicht beides." });
    });
    m.schritte.forEach((s, i) => {
      if (s.tabelle && !m.tabellen.some((t) => t.id === s.tabelle)) ctx.addIssue({ code: "custom", path: ["schritte", i, "tabelle"], message: `Die Tabelle „${s.tabelle}“ gibt es nicht.` });
    });
  });

// ——— Testlabor ———

const codename = z.string().regex(/^[a-z][A-Za-z0-9]{1,29}$/, "ein Name, wie er im Code stehen kann");
const testeingabe = z.string().max(EINGABE_MAX);
const testfall = z.object({ eingabe: testeingabe, erwartet: z.boolean().nullable() });

const testlabor = z
  .object({
    /** Was dieses Labor nicht ist — steht dauerhaft über der Bühne. */
    hinweis: text(20, 400),
    /** Der Prüfling: Name der Funktion und ihres Parameters, die beiden Ergebnisse in Worten und die Anforderung in einem Satz. */
    pruefling: z.object({ funktion: codename, parameter: codename, ja: text(2, 30), nein: text(2, 30), anforderung: text(20, 300) }),
    /** Die Beispielanwendung um das eine Feld herum: Titel, feste Zeilen, die Beschriftung des Felds. */
    anwendung: z.object({ titel: text(2, 60), beschreibung: text(10, 300), zeilen: z.array(z.object({ label: text(1, 30), wert: text(1, 60) })).max(4).default([]), feld: text(1, 30), platzhalter: text(1, 40).optional() }),
    /**
     * Die Fassungen des Prüflings. Jede ist eine Folge fester Operationen — bereinigen, einen
     * Sonderfall abfangen, die Länge prüfen —, aus der die Codezeilen erzeugt werden. Genau eine
     * entspricht der Anforderung (`soll`), mindestens eine ist der Fehler der Fallkarte (`fehler`);
     * `falsch` sind Korrekturen, die danebengehen. `luecke` sagt, was Testfällen fehlt, die eine
     * Fassung nicht von der richtigen unterscheiden.
     */
    fassungen: z
      .array(
        z.object({
          id: kennung,
          titel: text(2, 40),
          beschreibung: text(10, 240),
          rolle: z.enum(["fehler", "soll", "falsch"]),
          schritte: z
            .array(
              z.discriminatedUnion("op", [
                z.object({ op: z.literal("trim") }),
                z.object({ op: z.literal("ungleich"), wert: z.string().max(20) }),
                z.object({ op: z.literal("laenge"), vergleich: z.enum(["groesser", "mindestens"]), wert: z.number().int().min(0).max(EINGABE_MAX) }),
              ])
            )
            .min(1)
            .max(4),
          luecke: text(10, 300).optional(),
        })
      )
      .min(2)
      .max(5),
    /** Wie viele Testfälle das Labor höchstens fasst. */
    faelleMax: z.number().int().min(2).max(FAELLE_MAX).default(FAELLE_MAX),
    /** Vorbereitete Stände: die gewählte Fassung, was im Feld der Anwendung steht, die Fälle und an welchen Fassungen sie gelaufen sind. Der erste ist der Anfang. */
    szenarien: z
      .array(z.object({ id: kennung, titel: text(2, 40), beschreibung: text(5, 300), fassung: kennung, eingabe: testeingabe, faelle: z.array(testfall).max(FAELLE_MAX), gelaufen: z.array(kennung).max(5).default([]) }))
      .min(2)
      .max(6),
    /** Was ein solches Labor nicht leisten kann — steht unter der Bühne und im Protokoll. */
    grenzen: z.array(text(5, 300)).min(1).max(8),
    export: z.object({ datei: z.string().regex(/^[a-z0-9][a-z0-9-]{1,40}\.md$/), knopf: text(2, 30) }),
    schritte: z
      .array(z.object({ id: kennung, titel: text(2, 60), kurz: text(2, 60), ...schritttexte }))
      .min(1)
      .max(4),
  })
  .superRefine((m, ctx) => {
    for (const f of pruefeTestlabor(m as Testlaborbeschreibung)) ctx.addIssue({ code: "custom", path: ["fassungen"], message: f });
    m.fassungen.forEach((f, i) => {
      if (f.rolle !== "soll" && !f.luecke) ctx.addIssue({ code: "custom", path: ["fassungen", i, "luecke"], message: "Eine Fassung, die nicht der Anforderung entspricht, braucht den Satz, was Testfällen fehlt, die sie nicht finden." });
    });
  });

// ——— Datenbank-Labor ———

const sqlname = z.string().regex(/^[a-z][a-z0-9_]{0,29}$/, "Kleinbuchstaben, Ziffern, Unterstrich");
const sqltext = z.string().min(8).max(ABFRAGE_MAX);
const aufgabe = z.object({ frage: text(10, 300), muster: sqltext, reihenfolge: z.boolean().default(false) });

const datenbank = z
  .object({
    /** Was dieses Labor nicht ist — steht dauerhaft über der Bühne. */
    hinweis: text(20, 400),
    /**
     * Die Entwürfe: je einer ist eine eigene kleine Datenbank — Tabellen mit Spalten und Zeilen,
     * vorbereitete Änderungen und vorbereitete Abfragen. Aus den Tabellen entstehen die
     * CREATE-TABLE-Anweisungen, die auf der Seite stehen und mit denen die Datenbank angelegt wird.
     */
    entwuerfe: z
      .array(
        z.object({
          id: kennung,
          titel: text(2, 40),
          beschreibung: text(10, 300),
          tabellen: z
            .array(
              z.object({
                name: sqlname,
                titel: text(2, 40),
                beschreibung: text(5, 200).optional(),
                spalten: z
                  .array(z.object({ name: sqlname, typ: z.enum(["text", "zahl"]), schluessel: z.boolean().optional(), leer: z.boolean().optional(), verweis: z.object({ tabelle: sqlname, spalte: sqlname }).optional(), erklaerung: text(5, 200).optional() }))
                  .min(2)
                  .max(7),
                zeilen: z.array(z.array(z.union([z.string().max(60), z.number().int(), z.null()]))).max(12),
              })
            )
            .min(1)
            .max(3),
          /** Vorbereitete Änderungen: eine bis drei Anweisungen (INSERT, UPDATE, DELETE), die zusammen gelten. `scheitert`: Die Datenbank soll sie ablehnen. */
          aenderungen: z.array(z.object({ id: kennung, titel: text(2, 60), beschreibung: text(5, 240), sql: z.array(sqltext).min(1).max(3), scheitert: z.boolean().optional() })).max(8).default([]),
          /** Vorbereitete Abfragen zum Laden ins Feld. */
          abfragen: z.array(z.object({ id: kennung, titel: text(2, 40), sql: sqltext })).max(6).default([]),
        })
      )
      .min(1)
      .max(3),
    /** Vorbereitete Stände: Entwurf, ausgeführte Änderungen, was im Abfragefeld steht und was zuletzt gelaufen ist. Der erste ist der Anfang. */
    szenarien: z
      .array(z.object({ id: kennung, titel: text(2, 40), beschreibung: text(5, 300), entwurf: kennung, angewandt: z.array(kennung).max(8).default([]), abfrage: z.string().max(ABFRAGE_MAX), gelaufen: z.string().max(ABFRAGE_MAX).nullable().default(null) }))
      .min(2)
      .max(8),
    /** Was ein solches Labor nicht leisten kann — steht unter der Bühne und im Protokoll. */
    grenzen: z.array(text(5, 300)).min(1).max(8),
    export: z.object({ datei: z.string().regex(/^[a-z0-9][a-z0-9-]{1,40}\.md$/), knopf: text(2, 30) }),
    /** Die Schritte; jeder arbeitet an einem Entwurf und kann eine Aufgabe stellen, deren Lösung am Ergebnis der Musterabfrage gemessen wird. */
    schritte: z
      .array(z.object({ id: kennung, titel: text(2, 60), kurz: text(2, 60), entwurf: kennung, aufgabe: aufgabe.optional(), ...schritttexte }))
      .min(1)
      .max(4),
  })
  .superRefine((m, ctx) => {
    const aufgaben = m.schritte.flatMap((s) => (s.aufgabe ? [{ entwurf: s.entwurf, aufgabe: s.aufgabe }] : []));
    for (const f of pruefeDatenbank(m as Datenbankbeschreibung, aufgaben)) ctx.addIssue({ code: "custom", path: ["entwuerfe"], message: f });
    m.schritte.forEach((s, i) => {
      if (!m.entwuerfe.some((e) => e.id === s.entwurf)) ctx.addIssue({ code: "custom", path: ["schritte", i, "entwurf"], message: `Den Entwurf „${s.entwurf}“ gibt es nicht.` });
    });
  });

// ——— Modellvergleich ———

const urteil = z.enum(["besteht", "nicht", "erfunden"]);
const gewichtswert = z.number().int().min(0).max(GEWICHT_MAX);
const tag = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const vergleich = z
  .object({
    /** Was dieser Vergleich nicht ist — steht dauerhaft über der Bühne. */
    hinweis: text(20, 400),
    /** Wofür die Antworten gedacht sind. */
    aufgabe: text(10, 500),
    /** Der Auftrag im Wortlaut, den alle Kandidaten bekommen haben — derselbe für alle. */
    auftrag: text(10, 1500),
    /**
     * Die Kandidaten. `herkunft` sagt, woher ihre Antworten stammen: redaktionell `vorbereitet` —
     * oder `erhoben`, dann mit Modell, Version und Datum. Kosten (Cent je Antwort) und die Note zum
     * Datenschutz (1 schwach bis 5 stark, mit dem Satz, auf den sie sich stützt) gehen in die Gewichtung ein.
     */
    kandidaten: z
      .array(
        z.object({
          id: kennung,
          name: text(2, 40),
          beschreibung: text(5, 240).optional(),
          kosten: z.number().min(0).max(1000),
          datenschutz: z.object({ note: z.number().int().min(1).max(5), satz: text(10, 240) }),
          herkunft: z.discriminatedUnion("art", [z.object({ art: z.literal("vorbereitet") }), z.object({ art: z.literal("erhoben"), modell: text(2, 80), version: text(1, 60), datum: tag })]),
        })
      )
      .min(2)
      .max(4),
    faelle: z.array(z.object({ id: kennung, titel: text(2, 60), eingabe: text(3, 600), erwartet: text(2, 300), warum: text(5, 400).optional() })).min(1).max(6),
    /** Je Kandidat und Fall genau eine Antwort — mit ihrer Dauer und dem Urteil der Redaktion für die Auflösung. */
    antworten: z.array(z.object({ kandidat: kennung, fall: kennung, text: text(1, 1200), sekunden: z.number().positive().max(600), urteil, begruendung: text(5, 400) })).max(24),
    /** Vorbereitete Stände: verdeckt oder aufgedeckt, die Urteile (Schlüssel „Kandidat:Fall“) und die Gewichte. Der erste ist der Anfang. */
    szenarien: z
      .array(z.object({ id: kennung, titel: text(2, 40), beschreibung: text(5, 300), verdeckt: z.boolean(), urteile: z.record(z.string(), urteil).default({}), gewichte: z.object({ qualitaet: gewichtswert, kosten: gewichtswert, datenschutz: gewichtswert, tempo: gewichtswert }) }))
      .min(2)
      .max(6),
    /** Was ein solcher Vergleich nicht leisten kann — steht unter der Bühne und im Protokoll. */
    grenzen: z.array(text(5, 300)).min(1).max(8),
    export: z.object({ datei: z.string().regex(/^[a-z0-9][a-z0-9-]{1,40}\.md$/), knopf: text(2, 30) }),
    schritte: z
      .array(z.object({ id: kennung, titel: text(2, 60), kurz: text(2, 60), ...schritttexte }))
      .min(1)
      .max(4),
  })
  .superRefine((m, ctx) => {
    for (const f of pruefeVergleich(m as Vergleichsbeschreibung)) ctx.addIssue({ code: "custom", path: ["antworten"], message: f });
  });

// ——— Die Lektion ———

const lektionRoh = z.discriminatedUnion("template", [
  z.object({ ...kopf, type: z.literal("animated_video"), template: z.literal("motion"), content: motion }),
  z.object({ ...kopf, type: z.literal("interactive"), template: z.literal("prompt-studio"), content: promptStudio }),
  z.object({ ...kopf, type: z.literal("interactive"), template: z.literal("workflow-lab"), content: workflowLab }),
  z.object({ ...kopf, type: z.literal("interactive"), template: z.literal("prompt-test"), content: promptTest }),
  z.object({ ...kopf, type: z.literal("interactive"), template: z.literal("llm-explorer"), content: llmExplorer }),
  z.object({ ...kopf, type: z.literal("interactive"), template: z.literal("vorlagen"), content: vorlagen }),
  z.object({ ...kopf, type: z.literal("interactive"), template: z.literal("rechner"), content: rechner }),
  z.object({ ...kopf, type: z.literal("interactive"), template: z.literal("matrix"), content: bewertungsmatrix }),
  z.object({ ...kopf, type: z.literal("interactive"), template: z.literal("workspace"), content: arbeitsmappe }),
  z.object({ ...kopf, type: z.literal("interactive"), template: z.literal("szenario"), content: szenario }),
  z.object({ ...kopf, type: z.literal("interactive"), template: z.literal("datenlabor"), content: datenlabor }),
  z.object({ ...kopf, type: z.literal("interactive"), template: z.literal("testlabor"), content: testlabor }),
  z.object({ ...kopf, type: z.literal("interactive"), template: z.literal("datenbank"), content: datenbank }),
  z.object({ ...kopf, type: z.literal("interactive"), template: z.literal("vergleich"), content: vergleich }),
]);

export const lektionsinhalt = lektionRoh.superRefine((l, ctx) => {
  if (l.sections.filter((s) => s.type === "stage").length !== 1) {
    ctx.addIssue({ code: "custom", path: ["sections"], message: "Eine Lektion hat genau eine Bühne (Abschnitt vom Typ „stage“)." });
  }
  if (l.moduleId !== l.id.slice(0, 2)) {
    ctx.addIssue({ code: "custom", path: ["moduleId"], message: "Die Modulnummer passt nicht zur Kennung." });
  }
  if (l.template === "motion" && l.content.ton && !l.assets.some((a) => a.id === l.content.ton && a.kind === "audio")) {
    ctx.addIssue({ code: "custom", path: ["content", "ton"], message: `Die Sprecheraufnahme „${l.content.ton}“ steht nicht als Audio unter den Assets.` });
  }
});

export type Lektionsinhalt = z.infer<typeof lektionsinhalt>;
export type Abschnitt = Lektionsinhalt["sections"][number];
export type MotionInhalt = z.infer<typeof motion>;
export type Szene = MotionInhalt["szenen"][number];
export type PromptStudioInhalt = z.infer<typeof promptStudio>;
export type WorkflowLabInhalt = z.infer<typeof workflowLab>;
export type PromptTestInhalt = z.infer<typeof promptTest>;
export type LlmExplorerInhalt = z.infer<typeof llmExplorer>;
export type VorlagenInhalt = z.infer<typeof vorlagen>;
export type RechnerInhalt = z.infer<typeof rechner>;
export type MatrixInhalt = z.infer<typeof bewertungsmatrix>;
export type MappeInhalt = z.infer<typeof arbeitsmappe>;
export type SzenarioInhalt = z.infer<typeof szenario>;
export type DatenlaborInhalt = z.infer<typeof datenlabor>;
export type TestlaborInhalt = z.infer<typeof testlabor>;
export type DatenbankInhalt = z.infer<typeof datenbank>;
export type VergleichInhalt = z.infer<typeof vergleich>;
export type Vorlagenkarte = z.infer<typeof vorlagenkarte>;
export type Herkunft = z.infer<typeof herkunft>;

export const VORLAGEN = ["motion", "prompt-studio", "workflow-lab", "prompt-test", "llm-explorer", "vorlagen", "rechner", "matrix", "workspace", "szenario", "datenlabor", "testlabor", "datenbank", "vergleich"] as const;
export type Vorlage = (typeof VORLAGEN)[number];

export const VORLAGENNAME: Record<Vorlage, string> = {
  motion: "Animiertes Erklärvideo",
  "prompt-studio": "Interaktive Lernumgebung · Prompt Studio",
  "workflow-lab": "Interaktive Lernumgebung · Automation Sandbox",
  "prompt-test": "Interaktive Lernumgebung · Prompt-Prüfstand",
  "llm-explorer": "Interaktive Lernumgebung · LLM Explorer",
  vorlagen: "Interaktive Lernumgebung · Vorlagenbibliothek",
  rechner: "Interaktive Lernumgebung · Rechner",
  matrix: "Interaktive Lernumgebung · Bewertungsmatrix",
  workspace: "Interaktive Lernumgebung · Arbeitsmappe",
  szenario: "Interaktive Lernumgebung · Szenario",
  datenlabor: "Interaktive Lernumgebung · Datenlabor",
  testlabor: "Interaktive Lernumgebung · Testlabor",
  datenbank: "Interaktive Lernumgebung · Datenbank-Labor",
  vergleich: "Interaktive Lernumgebung · Modellvergleich",
};

export type Schemafehler = { pfad: string; text: string };

/**
 * Eine Datei prüfen.
 *
 * Gibt die Lektion zurück — oder die Liste dessen, was nicht stimmt, mit der
 * Stelle. Eine unbekannte Vorlage ist ein Fehler wie jeder andere: Sie wird
 * abgewiesen, nicht geraten.
 */
export function leseLektion(roh: unknown): { ok: true; lektion: Lektionsinhalt } | { ok: false; fehler: Schemafehler[] } {
  // Die Meldungen liest die Redaktion — also auf Deutsch, und nur für diese Prüfung.
  const ergebnis = lektionsinhalt.safeParse(roh, { error: de().localeError });
  if (ergebnis.success) return { ok: true, lektion: ergebnis.data };
  return {
    ok: false,
    fehler: ergebnis.error.issues.slice(0, 40).map((i) => {
      const pfad = i.path.join(".") || "(Datei)";
      if (pfad === "template") return { pfad, text: `Unbekannte oder fehlende Vorlage. Es gibt: ${VORLAGEN.join(", ")}.` };
      if (pfad === "runtimeAi") return { pfad, text: "Muss false sein: Eine Lektion ruft im Betrieb kein KI-Modell auf." };
      return { pfad, text: i.message };
    }),
  };
}
