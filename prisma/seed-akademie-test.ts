/**
 * Testinhalte für die OKUN Academy.
 *
 *   npx tsx prisma/seed-akademie-test.ts            legt sie an
 *   npx tsx prisma/seed-akademie-test.ts entfernen  nimmt sie wieder weg
 *
 * Alles hier ist als Test gekennzeichnet: Das Produkt trägt `istTest`, die
 * Titel beginnen mit „[TEST]", und in der Academy steht sichtbar
 * „Testinhalt". So hält niemand einen Platzhalter für die endgültige Lektion.
 *
 * Läuft bewusst nicht beim Start der Anwendung mit — Testinhalte kommen nur
 * auf ausdrücklichen Wunsch in eine Datenbank.
 */
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const KAT = "test-ak-kategorie";
const PRODUKT = "test-ki-masterclass";

const KAPITEL = [
  {
    id: "test-ak-kap-1",
    titel: "[TEST] Modul 1 · Aufträge an die Maschine",
    lektionen: [
      { id: "test-ak-lek-1-1", titel: "[TEST] Die Anatomie eines guten Auftrags", art: "video", minuten: 13 },
      { id: "test-ak-lek-1-2", titel: "[TEST] Sechs Bestandteile zum Nachlesen", art: "text", minuten: 6 },
    ],
  },
  {
    id: "test-ak-kap-2",
    titel: "[TEST] Modul 2 · Abläufe lesen",
    lektionen: [
      { id: "test-ak-lek-2-1", titel: "[TEST] Wo die Zeit bleibt", art: "video", minuten: 11 },
    ],
  },
];

const VTT = `WEBVTT

00:00:00.000 --> 00:00:04.000
Willkommen zu dieser Testlektion.

00:00:04.000 --> 00:00:09.500
Das hier ist ein Platzhalter für die Untertitel der endgültigen Aufnahme.

00:00:09.500 --> 00:00:15.000
Ein guter Auftrag an ein Sprachmodell hat sechs Bestandteile.

00:00:15.000 --> 00:00:21.000
Die Rolle, den Zusammenhang, die Aufgabe, das Format, die Zielgruppe und ein Beispiel.

00:00:21.000 --> 00:00:27.000
Fehlt einer davon, rät das Modell — und Raten sieht im Ergebnis aus wie Beliebigkeit.

00:00:45.000 --> 00:00:52.000
Im zweiten Teil sehen wir uns an, wie derselbe Auftrag mit allen sechs Teilen ausfällt.

00:01:30.000 --> 00:01:38.000
Typische Fehler: zu viel auf einmal verlangen, und das gewünschte Format verschweigen.

00:02:00.000 --> 00:02:08.000
Ihre Aufgabe: Nehmen Sie einen Auftrag aus Ihrem Alltag und ergänzen Sie, was fehlt.
`;

const TEXT = `# Die sechs Bestandteile

Dies ist ein **Testinhalt**. Er zeigt, wie eine Textlektion aussieht, bis die endgültigen Kursmaterialien vorliegen.

## Woraus ein guter Auftrag besteht

1. **Rolle** — als wer das Modell antworten soll.
2. **Zusammenhang** — was es über die Lage wissen muss.
3. **Aufgabe** — was genau herauskommen soll.
4. **Format** — Liste, Tabelle, Mail, in welcher Länge.
5. **Zielgruppe** — für wen das Ergebnis gedacht ist.
6. **Beispiel** — ein Muster, an dem es sich orientieren kann.

> Fehlt einer davon, rät das Modell. Raten sieht im Ergebnis aus wie Beliebigkeit.

## Ein Auftrag, der trägt

\`\`\`
Du bist Disponent in einem Handwerksbetrieb mit 14 Monteuren.
Schreibe eine Antwort auf die Anfrage unten: freundlich, höchstens
fünf Sätze, mit einem Terminvorschlag in der kommenden Woche.
\`\`\`

Mehr dazu in der [Dokumentation](https://example.com/test).
`;

async function entfernen() {
  const produkt = await prisma.akademieProdukt.findUnique({ where: { schluessel: PRODUKT } });
  const lektionIds = KAPITEL.flatMap((k) => k.lektionen.map((l) => l.id));

  await prisma.akademieVersuch.deleteMany({ where: { aufgabe: { lektionId: { in: lektionIds } } } });
  await prisma.akademieAufgabe.deleteMany({ where: { lektionId: { in: lektionIds } } });
  await prisma.akademieMaterial.deleteMany({ where: { lektionId: { in: lektionIds } } });
  await prisma.akademieNotiz.deleteMany({ where: { lektionId: { in: lektionIds } } });
  await prisma.akademieMerker.deleteMany({ where: { zielId: { in: lektionIds } } });
  await prisma.akademieLektionZusatz.deleteMany({ where: { lektionId: { in: lektionIds } } });
  await prisma.akademieWiedergabe.deleteMany({ where: { lektionId: { in: lektionIds } } });
  await prisma.lessonProgress.deleteMany({ where: { lessonId: { in: lektionIds } } });
  if (produkt) {
    await prisma.akademieZertifikat.deleteMany({ where: { produktId: produkt.id } });
    await prisma.akademiePruefung.deleteMany({ where: { produktId: produkt.id } });
    await prisma.akademieBerechtigung.deleteMany({ where: { produktId: produkt.id } });
    await prisma.akademieKauf.deleteMany({ where: { produktId: produkt.id } });
    await prisma.akademieProdukt.delete({ where: { id: produkt.id } });
  }
  await prisma.learningLesson.deleteMany({ where: { id: { in: lektionIds } } });
  await prisma.learningChapter.deleteMany({ where: { id: { in: KAPITEL.map((k) => k.id) } } });
  await prisma.learningCategory.deleteMany({ where: { id: KAT } });
  console.log("Testinhalte entfernt.");
}

async function anlegen() {
  await prisma.learningCategory.upsert({
    where: { id: KAT },
    update: {},
    create: { id: KAT, title: "[TEST] KI-Masterclass", order: 900 },
  });

  for (const [i, k] of KAPITEL.entries()) {
    await prisma.learningChapter.upsert({
      where: { id: k.id },
      update: { title: k.titel },
      create: {
        id: k.id,
        title: k.titel,
        categoryId: KAT,
        order: i,
        status: "PUBLISHED",
        description: "Testinhalt — noch nicht die endgültigen Kursmaterialien.",
      },
    });
    for (const [j, l] of k.lektionen.entries()) {
      await prisma.learningLesson.upsert({
        where: { id: l.id },
        update: { title: l.titel, contentType: l.art },
        create: {
          id: l.id,
          title: l.titel,
          chapterId: k.id,
          contentType: l.art,
          status: "PUBLISHED",
          order: j,
          estimatedMinutes: l.minuten,
        },
      });
    }
  }

  await prisma.akademieLektionZusatz.upsert({
    where: { lektionId: "test-ak-lek-1-1" },
    update: {},
    create: {
      lektionId: "test-ak-lek-1-1",
      kapitel: JSON.stringify([
        { t: 0, titel: "Einführung" },
        { t: 28, titel: "Die sechs Bestandteile" },
        { t: 60, titel: "Derselbe Auftrag, vollständig" },
        { t: 95, titel: "Typische Fehler" },
        { t: 125, titel: "Ihre Aufgabe" },
      ]),
      untertitel: VTT,
    },
  });
  await prisma.akademieLektionZusatz.upsert({
    where: { lektionId: "test-ak-lek-1-2" },
    update: { text: TEXT },
    create: { lektionId: "test-ak-lek-1-2", text: TEXT },
  });

  if ((await prisma.akademieMaterial.count({ where: { lektionId: "test-ak-lek-1-1" } })) === 0) {
    await prisma.akademieMaterial.createMany({
      data: [
        {
          lektionId: "test-ak-lek-1-1",
          art: "werkzeug",
          titel: "[TEST] Verwendetes Werkzeug",
          beschreibung: "Platzhalter für die Werkzeuge der endgültigen Lektion",
          url: "https://example.com/werkzeug",
          position: 0,
        },
        {
          lektionId: "test-ak-lek-1-1",
          art: "link",
          titel: "[TEST] Weiterführende Lektüre",
          url: "https://example.com/lektuere",
          position: 1,
        },
        {
          lektionId: "test-ak-lek-1-1",
          art: "prompt",
          titel: "[TEST] Antwort auf eine Kundenanfrage",
          beschreibung: "Die eckigen Klammern durch die eigenen Angaben ersetzen.",
          inhalt:
            "Du bist [Rolle] in einem [Betrieb].\nSchreibe eine Antwort auf die Anfrage unten: [Ton], höchstens [Länge],\nmit [gewünschtem Ergebnis].\n\nAnfrage:\n[Text der Anfrage]",
          position: 2,
        },
      ],
    });
  }

  await prisma.akademieProdukt.upsert({
    where: { schluessel: PRODUKT },
    update: { kategorieId: KAT, istTest: true },
    create: {
      schluessel: PRODUKT,
      name: "[TEST] KI-Masterclass",
      untertitel: "Testprodukt — nicht zum Verkauf",
      beschreibung:
        "Dieses Produkt dient dem Ausprobieren der Academy. Es ist unsichtbar und nicht kaufbar.",
      preisCents: 9900,
      kategorieId: KAT,
      istTest: true,
      sichtbar: false,
      kaufbar: false,
    },
  });

  console.log("Testinhalte angelegt: Produkt „[TEST] KI-Masterclass“ (unsichtbar, nicht kaufbar).");
  console.log("Zugang geben: /admin/akademie → „Zugang schenken“.");
}

(process.argv[2] === "entfernen" ? entfernen() : anlegen())
  .catch((fehler) => {
    console.error(fehler);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
