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
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

import { leseLektion } from "../src/lib/akademie/lernen/schema";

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
  {
    id: "test-ak-kap-3",
    titel: "[TEST] Referenzlektionen der Learning Engine",
    lektionen: [
      { id: "test-ak-lek-r-0104", titel: "[TEST] 01.04 · Die Geschichte und Evolution der KI", art: "text", minuten: 6 },
      { id: "test-ak-lek-r-0302", titel: "[TEST] 03.02 · Die Anatomie eines professionellen Prompts", art: "text", minuten: 12 },
      { id: "test-ak-lek-r-1004", titel: "[TEST] 10.04 · Trigger, Aktionen, Bedingungen und Datenflüsse", art: "text", minuten: 10 },
      { id: "test-ak-lek-r-0105", titel: "[TEST] 01.05 · Wie moderne Sprachmodelle funktionieren", art: "text", minuten: 12 },
      { id: "test-ak-lek-r-0306", titel: "[TEST] 03.06 · Komplexe Aufgaben systematisch zerlegen", art: "text", minuten: 10 },
      { id: "test-ak-lek-r-0308", titel: "[TEST] 03.08 · Prompts testen, bewerten und optimieren", art: "text", minuten: 10 },
      { id: "test-ak-lek-r-0310", titel: "[TEST] 03.10 · Ein eigenes professionelles Prompt-System aufbauen", art: "text", minuten: 12 },
      { id: "test-ak-lek-r-1001", titel: "[TEST] 10.01 · Was Automatisierung wirklich bedeutet", art: "text", minuten: 6 },
      { id: "test-ak-lek-r-1403", titel: "[TEST] 14.03 · Wirtschaftlichkeit und KI-ROI berechnen", art: "text", minuten: 12 },
      { id: "test-ak-lek-r-0708", titel: "[TEST] 07.08 · Marketingdaten analysieren und optimieren", art: "text", minuten: 12 },
      { id: "test-ak-lek-r-0208", titel: "[TEST] 02.08 · Abonnements, APIs und KI-Kosten verstehen", art: "text", minuten: 8 },
      { id: "test-ak-lek-r-1401", titel: "[TEST] 14.01 · Den eigenen KI-Reifegrad bestimmen", art: "text", minuten: 10 },
      { id: "test-ak-lek-r-0102", titel: "[TEST] 01.02 · Eine neue technologische Ära", art: "text", minuten: 6 },
      { id: "test-ak-lek-r-0201", titel: "[TEST] 02.01 · Die wichtigsten KI-Anbieter und Modelle", art: "text", minuten: 6 },
      { id: "test-ak-lek-r-0303", titel: "[TEST] 03.03 · Rollen, Kontext, Ziele und Anforderungen", art: "text", minuten: 5 },
      { id: "test-ak-lek-r-0305", titel: "[TEST] 03.05 · Zero-Shot und Few-Shot Prompting", art: "text", minuten: 5 },
      { id: "test-ak-lek-r-1101", titel: "[TEST] 11.01 · Was ein KI-Agent wirklich ist", art: "text", minuten: 5 },
      { id: "test-ak-lek-r-1102", titel: "[TEST] 11.02 · Chatbots, Workflows und autonome Agenten", art: "text", minuten: 5 },
      { id: "test-ak-lek-r-0702", titel: "[TEST] 07.02 · Markt- und Wettbewerbsanalysen", art: "text", minuten: 6 },
      { id: "test-ak-lek-r-0801", titel: "[TEST] 08.01 · KI entlang der Customer Journey", art: "text", minuten: 5 },
      { id: "test-ak-lek-r-0903", titel: "[TEST] 09.03 · Bewerbungsprozesse und Interviewvorbereitung", art: "text", minuten: 5 },
      { id: "test-ak-lek-r-1104", titel: "[TEST] 11.04 · Wissensdatenbanken und RAG", art: "text", minuten: 5 },
      { id: "test-ak-lek-r-1202", titel: "[TEST] 12.02 · Die Grundlagen moderner Softwarearchitektur", art: "text", minuten: 5 },
      { id: "test-ak-lek-r-1203", titel: "[TEST] 12.03 · No-Code, Low-Code und AI Coding", art: "text", minuten: 5 },
      { id: "test-ak-lek-r-1208", titel: "[TEST] 12.08 · Benutzerkonten, Authentifizierung und Sicherheit", art: "text", minuten: 5 },
      { id: "test-ak-lek-r-1106", titel: "[TEST] 11.06 · MCP und die Vernetzung von KI-Systemen", art: "text", minuten: 5 },
      { id: "test-ak-lek-r-1304", titel: "[TEST] 13.04 · Deepfakes, Manipulation und Desinformation", art: "text", minuten: 5 },
      { id: "test-ak-lek-r-1406", titel: "[TEST] 14.06 · Mitarbeiter, Change Management und KI-Kompetenz", art: "text", minuten: 5 },
      { id: "test-ak-lek-r-1003", titel: "[TEST] 10.03 · APIs, Webhooks und Schnittstellen verstehen", art: "text", minuten: 5 },
      { id: "test-ak-lek-r-1302", titel: "[TEST] 13.02 · DSGVO und der europäische AI Act", art: "text", minuten: 5 },
      { id: "test-ak-lek-r-1402", titel: "[TEST] 14.02 · Potenziale und Anwendungsfälle identifizieren", art: "text", minuten: 10 },
      { id: "test-ak-lek-r-0402", titel: "[TEST] 04.02 · Zeitmanagement und Tagesplanung", art: "text", minuten: 8 },
      { id: "test-ak-lek-r-0904", titel: "[TEST] 09.04 · Onboarding und Mitarbeiterentwicklung", art: "text", minuten: 10 },
      { id: "test-ak-lek-r-1504", titel: "[TEST] 15.04 · Dein persönlicher Plan für die nächsten 90 Tage", art: "text", minuten: 8 },
      { id: "test-ak-lek-r-0407", titel: "[TEST] 04.07 · Dein persönliches KI-Produktivitätssystem", art: "text", minuten: 12 },
      { id: "test-ak-lek-r-1205", titel: "[TEST] 12.05 · Von der Idee zum professionellen Softwarekonzept", art: "text", minuten: 12 },
      { id: "test-ak-lek-r-1502", titel: "[TEST] 15.02 · Das große KI-Abschlussprojekt", art: "text", minuten: 10 },
      { id: "test-ak-lek-r-0506", titel: "[TEST] 05.06 · Wissensmanagement und interne Dokumentation", art: "text", minuten: 10 },
      { id: "test-ak-lek-r-0606", titel: "[TEST] 06.06 · Markenidentität und konsistente Inhalte", art: "text", minuten: 10 },
      { id: "test-ak-lek-r-0804", titel: "[TEST] 08.04 · Verkaufsgespräche und Einwandbehandlung", art: "text", minuten: 10 },
      { id: "test-ak-lek-r-1303", titel: "[TEST] 13.03 · Urheberrecht und KI-generierte Inhalte", art: "text", minuten: 10 },
      { id: "test-ak-lek-r-1503", titel: "[TEST] 15.03 · Vorbereitung auf den finalen Wissenstest", art: "text", minuten: 8 },
      { id: "test-ak-lek-r-1305", titel: "[TEST] 13.05 · Prompt Injection und KI-Sicherheitsrisiken", art: "text", minuten: 12 },
      { id: "test-ak-lek-r-1301", titel: "[TEST] 13.01 · Datenschutz beim Einsatz künstlicher Intelligenz", art: "text", minuten: 10 },
      { id: "test-ak-lek-r-0906", titel: "[TEST] 09.06 · Grenzen, Fairness und Risiken im KI-Recruiting", art: "text", minuten: 10 },
      { id: "test-ak-lek-r-0703", titel: "[TEST] 07.03 · Zielgruppen und Kundenpsychologie", art: "text", minuten: 10 },
      { id: "test-ak-lek-r-0807", titel: "[TEST] 08.07 · Ein intelligentes Vertriebssystem aufbauen", art: "text", minuten: 12 },
      { id: "test-ak-lek-r-1105", titel: "[TEST] 11.05 · Memory und Kontextmanagement", art: "text", minuten: 10 },
      { id: "test-ak-lek-r-1108", titel: "[TEST] 11.08 · Digitale Mitarbeiter und Multi-Agenten-Systeme", art: "text", minuten: 12 },
      { id: "test-ak-lek-r-1109", titel: "[TEST] 11.09 · Kontrolle, Sicherheit und menschliche Freigaben", art: "text", minuten: 10 },
      { id: "test-ak-lek-r-0209", titel: "[TEST] 02.09 · Welches KI-Modell für welche Aufgabe?", art: "text", minuten: 8 },
      { id: "test-ak-lek-r-1207", titel: "[TEST] 12.07 · Datenbanken, Backend und Schnittstellen", art: "text", minuten: 15 },
      { id: "test-ak-lek-r-1211", titel: "[TEST] 12.11 · Testing, Debugging und Qualitätskontrolle", art: "text", minuten: 12 },
      { id: "test-ak-lek-r-1002", titel: "[TEST] 10.02 · Geschäftsprozesse erkennen und analysieren", art: "text", minuten: 10 },
      { id: "test-ak-lek-r-1010", titel: "[TEST] 10.10 · Fehlerbehandlung, Sicherheit und Monitoring", art: "text", minuten: 12 },
    ],
  },
];

/** Welche Lektionsdatei an welcher Testlektion hängt. */
const REFERENZEN: Record<string, string> = {
  "test-ak-lek-r-0104": "01.04",
  "test-ak-lek-r-0302": "03.02",
  "test-ak-lek-r-1004": "10.04",
  "test-ak-lek-r-0105": "01.05",
  "test-ak-lek-r-0306": "03.06",
  "test-ak-lek-r-0308": "03.08",
  "test-ak-lek-r-0310": "03.10",
  "test-ak-lek-r-1001": "10.01",
  "test-ak-lek-r-1403": "14.03",
  "test-ak-lek-r-0708": "07.08",
  "test-ak-lek-r-0208": "02.08",
  "test-ak-lek-r-1401": "14.01",
  "test-ak-lek-r-0102": "01.02",
  "test-ak-lek-r-0201": "02.01",
  "test-ak-lek-r-0303": "03.03",
  "test-ak-lek-r-0305": "03.05",
  "test-ak-lek-r-1101": "11.01",
  "test-ak-lek-r-1102": "11.02",
  "test-ak-lek-r-0702": "07.02",
  "test-ak-lek-r-0801": "08.01",
  "test-ak-lek-r-0903": "09.03",
  "test-ak-lek-r-1104": "11.04",
  "test-ak-lek-r-1202": "12.02",
  "test-ak-lek-r-1203": "12.03",
  "test-ak-lek-r-1208": "12.08",
  "test-ak-lek-r-1106": "11.06",
  "test-ak-lek-r-1304": "13.04",
  "test-ak-lek-r-1406": "14.06",
  "test-ak-lek-r-1003": "10.03",
  "test-ak-lek-r-1302": "13.02",
  "test-ak-lek-r-1402": "14.02",
  "test-ak-lek-r-0402": "04.02",
  "test-ak-lek-r-0904": "09.04",
  "test-ak-lek-r-1504": "15.04",
  "test-ak-lek-r-0407": "04.07",
  "test-ak-lek-r-1205": "12.05",
  "test-ak-lek-r-1502": "15.02",
  "test-ak-lek-r-0506": "05.06",
  "test-ak-lek-r-0606": "06.06",
  "test-ak-lek-r-0804": "08.04",
  "test-ak-lek-r-1303": "13.03",
  "test-ak-lek-r-1503": "15.03",
  "test-ak-lek-r-1305": "13.05",
  "test-ak-lek-r-1301": "13.01",
  "test-ak-lek-r-0906": "09.06",
  "test-ak-lek-r-0703": "07.03",
  "test-ak-lek-r-0807": "08.07",
  "test-ak-lek-r-1105": "11.05",
  "test-ak-lek-r-1108": "11.08",
  "test-ak-lek-r-1109": "11.09",
  "test-ak-lek-r-0209": "02.09",
  "test-ak-lek-r-1207": "12.07",
  "test-ak-lek-r-1211": "12.11",
  "test-ak-lek-r-1002": "10.02",
  "test-ak-lek-r-1010": "10.10",
};

/**
 * Die Referenzlektionen aus dem Repository einspielen.
 *
 * In der Testumgebung gelten sie sofort als veröffentlicht — ohne die drei
 * Prüfungen, die die Verwaltung sonst verlangt, und mit einem Vermerk, der
 * das sagt. Nur Konten mit dem Testprodukt sehen sie.
 */
async function spieleReferenzenEin() {
  let n = 0;
  for (const [lektionId, kennung] of Object.entries(REFERENZEN)) {
    const datei = path.join(process.cwd(), "content", "akademie", "lektionen", `${kennung}.json`);
    if (!existsSync(datei)) continue;
    const gelesen = leseLektion(JSON.parse(readFileSync(datei, "utf8")));
    if (!gelesen.ok) {
      console.warn(`Lektionsdatei ${kennung} ist nicht gültig:`, gelesen.fehler.slice(0, 3));
      continue;
    }
    await prisma.akademieLektionsinhalt.deleteMany({ where: { lektionId } });
    await prisma.akademieLektionsinhalt.create({
      data: {
        lektionId,
        kennung,
        vorlage: gelesen.lektion.template,
        fassung: 1,
        zustand: "veroeffentlicht",
        daten: gelesen.lektion,
        notiz: "[TEST] Für die Testumgebung ohne redaktionelle, technische und rechtliche Prüfung veröffentlicht.",
        veroeffentlichtAm: new Date(),
      },
    });
    n++;
  }
  console.log(`Referenzlektionen: ${n} eingespielt — ungeprüft, nur im Testprodukt.`);
}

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

// ——— Bibliothek ———

type Testeintrag = {
  id: string;
  art: string;
  titel: string;
  kurz?: string;
  kategorie?: string;
  tags?: string;
  inhalt?: string;
  datum?: string;
  lektionId?: string;
  daten: Record<string, unknown>;
};

const EINTRAEGE: Testeintrag[] = [
  {
    id: "test-ak-eintrag-prompt-1",
    art: "prompt",
    titel: "[TEST] Kundenanfrage beantworten",
    kurz: "Eine freundliche, klare Antwort auf eine Anfrage — mit dem, was als Nächstes passiert.",
    kategorie: "Kommunikation",
    tags: "E-Mail, Kunden",
    lektionId: "test-ak-lek-1-1",
    daten: {
      text: `Du bist {{rolle}} in einem Handwerksbetrieb.

Ein Kunde hat geschrieben:
"""
{{anfrage}}
"""

Schreibe eine Antwort per E-Mail. Sie soll:
- auf jede Frage des Kunden eingehen,
- sagen, was als Nächstes passiert und bis wann,
- höchstens {{laenge}} lang sein.
{{#ton}}
Ton: {{ton}}.
{{/ton}}
{{#nicht}}
Nicht erwähnen: {{nicht}}.
{{/nicht}}

Wenn dir eine Angabe fehlt, um eine Frage zu beantworten, erfinde nichts — markiere die Stelle mit [NACHFRAGEN].`,
      variablen: [
        { name: "rolle", label: "Als wer antworten Sie?", beispiel: "die Büroleitung", lang: false },
        { name: "anfrage", label: "Die Anfrage des Kunden", beispiel: "Guten Tag, wir möchten unser Bad renovieren lassen. Wann hätten Sie Zeit, und was kostet das ungefähr?", lang: true },
        { name: "laenge", label: "Wie lang darf die Antwort sein?", beispiel: "acht Sätze", lang: false },
        { name: "ton", label: "Ton (freiwillig)", beispiel: "freundlich und verbindlich, ohne Floskeln", lang: false },
        { name: "nicht", label: "Was soll nicht vorkommen? (freiwillig)", beispiel: "konkrete Preise", lang: false },
      ],
      stufe: "einsteiger",
      modell: "jedes Chat-Modell",
      ergebnis: "Eine Antwort, die Sie nach einmaligem Durchlesen abschicken könnten: Jede Frage ist beantwortet oder als Nachfrage markiert, und am Ende steht ein nächster Schritt mit Datum.",
      hinweis: "Fügen Sie keine Angaben ein, die Sie nicht weitergeben dürfen. Namen und Adressen braucht das Modell für diese Aufgabe nicht.",
    },
  },
  {
    id: "test-ak-eintrag-prompt-2",
    art: "prompt",
    titel: "[TEST] Besprechung zusammenfassen",
    kurz: "Aus Stichpunkten oder einer Mitschrift werden Beschlüsse, Aufgaben und offene Fragen.",
    kategorie: "Organisation",
    tags: "Besprechung, Protokoll",
    daten: {
      text: `Fasse die folgende Mitschrift einer Besprechung zusammen.

Mitschrift:
"""
{{mitschrift}}
"""

Gliedere die Zusammenfassung so:
1. Beschlüsse — was entschieden wurde
2. Aufgaben — wer was bis wann erledigt, als Tabelle
3. Offene Fragen — was niemand beantwortet hat

Schreibe nur, was in der Mitschrift steht. Wo ein Name oder ein Termin fehlt, schreibe „offen".`,
      variablen: [{ name: "mitschrift", label: "Mitschrift oder Stichpunkte", beispiel: "", lang: true }],
      stufe: "einsteiger",
      modell: "jedes Chat-Modell",
      ergebnis: "",
      hinweis: "Mitschriften enthalten oft Persönliches. Prüfen Sie, ob Sie sie in dieses Werkzeug geben dürfen.",
    },
  },
  {
    id: "test-ak-eintrag-prompt-3",
    art: "prompt",
    titel: "[TEST] Text auf Verständlichkeit prüfen",
    kurz: "Ein kritischer Leser, der sagt, wo ein Laie aussteigt.",
    kategorie: "Kommunikation",
    tags: "Text, Prüfen",
    daten: {
      text: `Lies den folgenden Text so, wie ihn jemand liest, der das Fach nicht kennt.

Nenne mir:
- jede Stelle, an der ein Fachwort unerklärt bleibt,
- jeden Satz, den man zweimal lesen muss,
- was nach dem Lesen unklar bleibt.

Schreibe den Text nicht um. Ich will erst die Liste.`,
      variablen: [],
      stufe: "fortgeschritten",
      modell: "",
      ergebnis: "",
      hinweis: "",
    },
  },
  {
    id: "test-ak-eintrag-rahmen-1",
    art: "rahmen",
    titel: "[TEST] Sechs Bestandteile",
    kurz: "Der vollständige Auftrag: Rolle, Zusammenhang, Aufgabe, Format, Zielgruppe, Beispiel.",
    kategorie: "Grundlagen",
    inhalt: `Ein Sprachmodell rät, was fehlt. Dieser Rahmen fragt die sechs Dinge ab, die es sonst raten müsste.

- **Rolle** — aus welcher Sicht es antworten soll
- **Zusammenhang** — was es über die Lage wissen muss
- **Aufgabe** — was genau entstehen soll
- **Format** — wie das Ergebnis aussehen soll
- **Zielgruppe** — für wen es gedacht ist
- **Beispiel** — woran es sich orientieren kann`,
    daten: {
      felder: [
        { schluessel: "rolle", label: "Rolle", hilfe: "Aus wessen Sicht soll die KI antworten?", art: "zeile", optionen: "", beispiel: "eine erfahrene Bauleiterin", pflicht: true },
        { schluessel: "kontext", label: "Zusammenhang", hilfe: "Was muss sie über die Lage wissen?", art: "text", optionen: "", beispiel: "Wir sind ein Betrieb mit zwölf Leuten und renovieren Bäder. Der Kunde hat sich über eine Verzögerung beschwert.", pflicht: true },
        { schluessel: "aufgabe", label: "Aufgabe", hilfe: "Was genau soll entstehen?", art: "text", optionen: "", beispiel: "Entwirf eine Antwort, die die Verzögerung erklärt und einen neuen Termin nennt.", pflicht: true },
        { schluessel: "format", label: "Format", hilfe: "Wie soll das Ergebnis aussehen?", art: "auswahl", optionen: "Fließtext, Stichpunkte, Tabelle, E-Mail", beispiel: "E-Mail", pflicht: true },
        { schluessel: "zielgruppe", label: "Zielgruppe", hilfe: "Für wen ist das Ergebnis?", art: "zeile", optionen: "", beispiel: "einen verärgerten Privatkunden", pflicht: false },
        { schluessel: "beispiel", label: "Beispiel", hilfe: "Ein Muster, an dem sie sich orientieren kann.", art: "text", optionen: "", beispiel: "", pflicht: false },
      ],
      vorlage: `Du bist {{rolle}}.

Zusammenhang:
{{kontext}}

Aufgabe:
{{aufgabe}}

Format: {{format}}
{{#zielgruppe}}
Das Ergebnis ist für {{zielgruppe}}.
{{/zielgruppe}}
{{#beispiel}}

Orientiere dich an diesem Beispiel:
"""
{{beispiel}}
"""
{{/beispiel}}

Wenn dir eine Angabe fehlt, frage nach, bevor du anfängst.`,
    },
  },
  {
    id: "test-ak-eintrag-rahmen-2",
    art: "rahmen",
    titel: "[TEST] Kurzauftrag",
    kurz: "Für schnelle Aufgaben: was, wie lang, in welchem Ton.",
    kategorie: "Grundlagen",
    daten: {
      felder: [
        { schluessel: "aufgabe", label: "Was soll entstehen?", hilfe: "", art: "text", optionen: "", beispiel: "Eine Stellenanzeige für eine Auszubildende im Büro", pflicht: true },
        { schluessel: "laenge", label: "Länge", hilfe: "", art: "auswahl", optionen: "drei Sätze, ein Absatz, eine halbe Seite", beispiel: "ein Absatz", pflicht: true },
        { schluessel: "ton", label: "Ton", hilfe: "", art: "auswahl", optionen: "sachlich, freundlich, förmlich, locker", beispiel: "freundlich", pflicht: false },
      ],
      vorlage: `{{aufgabe}}

Länge: {{laenge}}.
{{#ton}}
Ton: {{ton}}.
{{/ton}}`,
    },
  },
  {
    id: "test-ak-eintrag-werkzeug-1",
    art: "werkzeug",
    titel: "[TEST] Beispiel-Chatassistent",
    kurz: "Ein erfundener Chatassistent, um das Verzeichnis auszuprobieren.",
    kategorie: "Chat und Text",
    tags: "Chat, Schreiben",
    inhalt: "Dieser Eintrag ist ein Platzhalter. Er beschreibt **kein echtes Produkt** — die Angaben dienen nur dazu, das Verzeichnis, den Finder und den Vergleich auszuprobieren.",
    daten: {
      anbieter: "Beispiel GmbH (erfunden)",
      url: "https://example.com/chat",
      preis: "freemium",
      preisHinweis: "Bezahlstufe ab 20 € im Monat (Beispielwert)",
      einsatz: ["Texte schreiben", "Zusammenfassen", "Ideen sammeln"],
      staerken: ["Schnell einsetzbar", "Gute Ergebnisse bei Alltagstexten"],
      schwaechen: ["Ohne Bezahlstufe enge Grenzen", "Keine Anbindung an eigene Unterlagen"],
      sitz: "USA",
      euHosting: "unbekannt",
      avv: "ja",
      datenschutzHinweis: "Beispielangabe. Bei echten Einträgen steht hier, was zu Speicherung und Training bekannt ist.",
      empfohlen: true,
      stand: "12/2026",
      partnerText: "",
      partnerUrl: "",
      partnerCode: "",
    },
  },
  {
    id: "test-ak-eintrag-werkzeug-2",
    art: "werkzeug",
    titel: "[TEST] Beispiel-Mitschrift",
    kurz: "Ein erfundenes Werkzeug, das Gespräche mitschreibt.",
    kategorie: "Sprache und Mitschrift",
    tags: "Transkription, Besprechung",
    daten: {
      anbieter: "Muster AG (erfunden)",
      url: "https://example.com/mitschrift",
      preis: "bezahlt",
      preisHinweis: "15 € je Nutzer im Monat (Beispielwert)",
      einsatz: ["Besprechungen mitschreiben", "Zusammenfassen"],
      staerken: ["Erkennt Sprecher", "Liefert Aufgabenliste"],
      schwaechen: ["Dialekt wird schlecht erkannt", "Alle Teilnehmer müssen einwilligen"],
      sitz: "Deutschland",
      euHosting: "ja",
      avv: "ja",
      datenschutzHinweis: "Beispielangabe. Aufzeichnungen von Gesprächen brauchen die Einwilligung aller Beteiligten.",
      empfohlen: false,
      stand: "12/2026",
      partnerText: "[TEST] Mitglieder erhalten drei Monate zum halben Preis.",
      partnerUrl: "https://example.com/mitschrift/angebot",
      partnerCode: "TEST-OKUN",
    },
  },
  {
    id: "test-ak-eintrag-werkzeug-3",
    art: "werkzeug",
    titel: "[TEST] Beispiel-Automatisierer",
    kurz: "Ein erfundenes Werkzeug, das Programme miteinander verbindet.",
    kategorie: "Automatisierung",
    tags: "Abläufe, Schnittstellen",
    daten: {
      anbieter: "Vorlage UG (erfunden)",
      url: "https://example.com/automat",
      preis: "kostenlos",
      preisHinweis: "",
      einsatz: ["Abläufe automatisieren", "Daten übertragen"],
      staerken: ["Kostenlos zum Einstieg", "Viele fertige Verbindungen"],
      schwaechen: ["Fehlersuche ist mühsam", "Bei Ausfall steht der Ablauf"],
      sitz: "Niederlande",
      euHosting: "ja",
      avv: "unbekannt",
      datenschutzHinweis: "",
      empfohlen: false,
      stand: "12/2026",
      partnerText: "",
      partnerUrl: "",
      partnerCode: "",
    },
  },
  {
    id: "test-ak-eintrag-ablauf-1",
    art: "ablauf",
    titel: "[TEST] Vom Kundengespräch zum Angebotsentwurf",
    kurz: "Aus den Notizen eines Gesprächs entsteht ein Angebotsentwurf, den nur noch jemand prüfen muss.",
    kategorie: "Vertrieb",
    tags: "Angebot, Kunden",
    inhalt: "Dieser Ablauf ist ein Platzhalter. Er zeigt, wie ein Ablauf mit Schritten und Prompts aussieht.",
    lektionId: "test-ak-lek-2-1",
    daten: {
      dauer: "ca. 20 Minuten",
      stufe: "einsteiger",
      werkzeuge: ["Ein Chat-Modell", "Ihre Gesprächsnotizen", "Ihre Preisliste"],
      schritte: [
        {
          titel: "Notizen ordnen",
          text: "Geben Sie Ihre Gesprächsnotizen in das Chat-Modell und lassen Sie sie ordnen. Entfernen Sie vorher Namen und Adressen.",
          prompt: "Ordne die folgenden Gesprächsnotizen in: Wunsch des Kunden, Rahmenbedingungen, offene Fragen.\n\nNotizen:\n\"\"\"\n[Notizen einfügen]\n\"\"\"",
        },
        {
          titel: "Leistungen ableiten",
          text: "Lassen Sie aus dem Wunsch eine Liste von Leistungen entstehen. Prüfen Sie die Liste, bevor Sie weitergehen — hier entscheidet sich, ob das Angebot stimmt.",
          prompt: "Leite aus dem Wunsch des Kunden eine Liste von Leistungen ab. Je Leistung eine Zeile. Erfinde keine Preise.",
        },
        {
          titel: "Angebotstext entwerfen",
          text: "Aus der geprüften Liste entsteht der Text. Preise tragen Sie selbst ein.",
          prompt: "Schreibe aus dieser Leistungsliste einen Angebotstext in sachlichem Ton. Lasse für jeden Preis eine Lücke: [PREIS].",
        },
        {
          titel: "Gegenlesen",
          text: "Lesen Sie den Entwurf selbst. Kein Angebot geht ungelesen hinaus.",
          prompt: "",
        },
      ],
      ergebnis: "Ein Angebotsentwurf, in dem nur noch die Preise fehlen und den Sie nach einmaligem Lesen freigeben könnten.",
    },
  },
  {
    id: "test-ak-eintrag-arbeitsbuch-1",
    art: "arbeitsbuch",
    titel: "[TEST] Mein erster KI-Ablauf",
    kurz: "Am Ende steht ein Ablauf aus dem eigenen Betrieb, der sich mit KI-Hilfe verkürzen lässt — mit Zahl.",
    kategorie: "Einstieg",
    tags: "Ablauf, Zeit",
    inhalt: "Dieses Arbeitsbuch ist ein Platzhalter. Es zeigt alle Antwortformen, die ein Arbeitsbuch haben kann.",
    lektionId: "test-ak-lek-2-1",
    daten: {
      abschnitte: [
        {
          titel: "Wo die Zeit bleibt",
          einleitung: "Nehmen Sie eine Aufgabe, die in Ihrem Betrieb jede Woche anfällt.",
          fragen: [
            { kennung: "ab1aufgabe", frage: "Welche Aufgabe ist es?", hilfe: "Zum Beispiel: Angebote schreiben, Stundenzettel prüfen, Anfragen beantworten.", art: "zeile", optionen: "" },
            { kennung: "ab1dauer", frage: "Wie lange dauert sie je Vorgang — und wie oft im Monat fällt sie an?", hilfe: "Eine Schätzung genügt.", art: "text", optionen: "" },
            { kennung: "ab1wer", frage: "Wer erledigt sie heute?", hilfe: "", art: "auswahl", optionen: "Ich selbst, Das Büro, Jemand im Team, Mehrere" },
          ],
        },
        {
          titel: "Was die KI übernehmen kann",
          einleitung: "",
          fragen: [
            { kennung: "ab2teile", frage: "Welche Teile der Aufgabe wären ein Fall für die KI?", hilfe: "Mehrere möglich.", art: "haken", optionen: "Texte entwerfen, Unterlagen zusammenfassen, Daten übertragen, Termine vorschlagen, Fehler suchen" },
            { kennung: "ab2sicher", frage: "Wie sicher sind Sie, dass keine vertraulichen Daten das Haus verlassen müssten?", hilfe: "1 = unsicher, 5 = ganz sicher", art: "skala", optionen: "" },
            { kennung: "ab2schritt", frage: "Was ist der erste Schritt, den Sie diese Woche ausprobieren?", hilfe: "", art: "text", optionen: "" },
          ],
        },
      ],
    },
  },
  {
    id: "test-ak-eintrag-begriff-1",
    art: "begriff",
    titel: "Prompt [TEST]",
    kurz: "Der Auftrag, den man einem Sprachmodell gibt.",
    kategorie: "Grundlagen",
    inhalt: "Alles, was man eingibt, ist der Prompt: die Frage, die Anweisung, der mitgegebene Text. Wie gut das Ergebnis wird, hängt mehr davon ab als vom Modell.",
    daten: { beispiel: "„Fasse diesen Text in drei Sätzen für einen Laien zusammen.“", verwandt: ["Kontextfenster [TEST]", "Token [TEST]"] },
  },
  {
    id: "test-ak-eintrag-begriff-2",
    art: "begriff",
    titel: "Halluzination [TEST]",
    kurz: "Eine Antwort, die überzeugend klingt und falsch ist.",
    kategorie: "Grenzen",
    inhalt: "Ein Sprachmodell erzeugt wahrscheinlichen Text. Wahrscheinlich ist nicht dasselbe wie wahr — fehlt ihm eine Angabe, schreibt es trotzdem etwas hin.",
    daten: { beispiel: "Ein Modell nennt ein Gerichtsurteil mit Aktenzeichen, das es nie gegeben hat.", verwandt: ["Prompt [TEST]"] },
  },
  {
    id: "test-ak-eintrag-begriff-3",
    art: "begriff",
    titel: "Kontextfenster [TEST]",
    kurz: "Wie viel Text ein Modell auf einmal im Blick behalten kann.",
    kategorie: "Grundlagen",
    daten: { beispiel: "Ist ein Vertrag länger als das Fenster, sieht das Modell den Anfang nicht mehr, wenn es am Ende ankommt.", verwandt: ["Token [TEST]"] },
  },
  {
    id: "test-ak-eintrag-begriff-4",
    art: "begriff",
    titel: "Token [TEST]",
    kurz: "Die Einheit, in der ein Modell Text zählt — etwa ein Wortteil.",
    kategorie: "Grundlagen",
    daten: { beispiel: "", verwandt: ["Kontextfenster [TEST]", "Ein Begriff, den es nicht gibt"] },
  },
  {
    id: "test-ak-eintrag-karte-1",
    art: "karte",
    titel: "[TEST] Welche drei Angaben gehören in fast jeden Auftrag an ein Sprachmodell?",
    kurz: "Die Rolle, die Aufgabe und das gewünschte Ergebnis.",
    kategorie: "Grundlagen",
    lektionId: "test-ak-lek-1-1",
    daten: { erklaerung: "Fehlt eines davon, rät das Modell — und rät es falsch, sieht die Antwort trotzdem überzeugend aus." },
  },
  {
    id: "test-ak-eintrag-karte-2",
    art: "karte",
    titel: "[TEST] Woran erkennen Sie, dass eine Antwort geprüft werden muss?",
    kurz: "An Zahlen, Namen, Zitaten und Quellen — alles, was sich nachschlagen lässt.",
    kategorie: "Grenzen",
    daten: { erklaerung: "" },
  },
  {
    id: "test-ak-eintrag-karte-3",
    art: "karte",
    titel: "[TEST] Was gehört nicht in einen Prompt?",
    kurz: "Personenbezogene und vertrauliche Daten, für die es keine Freigabe gibt.",
    kategorie: "Sicherheit",
    lektionId: "test-ak-lek-2-1",
    daten: { erklaerung: "Diese Karte hängt an einer Lektion und erscheint erst, wenn die Lektion abgeschlossen ist." },
  },
  {
    id: "test-ak-eintrag-neuigkeit-1",
    art: "neuigkeit",
    titel: "[TEST] Beispielmeldung: Ein Anbieter ändert seine Preise",
    kurz: "Platzhalter für eine Meldung, die die meisten betrifft.",
    kategorie: "Werkzeuge",
    datum: "2026-12-02",
    inhalt: "Diese Meldung ist erfunden. Sie zeigt, wie ein Eintrag mit Einordnung aussieht.",
    daten: { bedeutung: "hoch", wasTun: "Bei echten Meldungen steht hier, was zu tun ist — etwa: Prüfen Sie, ob Ihr Tarif betroffen ist.", quelle: "https://example.com/meldung" },
  },
  {
    id: "test-ak-eintrag-neuigkeit-2",
    art: "neuigkeit",
    titel: "[TEST] Beispielmeldung: Neue Funktion bei einem Werkzeug",
    kurz: "Platzhalter für eine Meldung am Rand.",
    kategorie: "Werkzeuge",
    datum: "2026-11-18",
    daten: { bedeutung: "niedrig", wasTun: "", quelle: "" },
  },
  {
    id: "test-ak-eintrag-vorteil-1",
    art: "vorteil",
    titel: "[TEST] Drei Monate zum halben Preis",
    kurz: "Erfundenes Angebot, um die Seite auszuprobieren.",
    kategorie: "Werkzeuge",
    inhalt: "Gilt nur für Neukunden. Dieses Angebot gibt es nicht wirklich.",
    daten: { anbieter: "Muster AG (erfunden)", code: "TEST-OKUN", url: "https://example.com/angebot", gueltigBis: "31.12.2027" },
  },
];

async function legeBibliothekAn() {
  for (const [position, e] of EINTRAEGE.entries()) {
    const felder = {
      art: e.art,
      titel: e.titel,
      kurz: e.kurz ?? null,
      kategorie: e.kategorie ?? null,
      tags: e.tags ?? "",
      inhalt: e.inhalt ?? null,
      daten: JSON.stringify(e.daten),
      datum: e.datum ? new Date(`${e.datum}T12:00:00Z`) : null,
      lektionId: e.lektionId ?? null,
      sichtbar: true,
      istTest: true,
      position,
    };
    await prisma.akademieEintrag.upsert({ where: { id: e.id }, update: felder, create: { id: e.id, ...felder } });
  }
}

// ——— Spiele ———

type Testspiel = {
  schluessel: string;
  art: string;
  titel: string;
  auftrag: string;
  /** Hängt an dieser Lektion — oder, wenn leer, als freie Challenge am Produkt. */
  lektionId?: string;
  xp: number;
  konfig: Record<string, unknown>;
};

const SPIELE: Testspiel[] = [
  {
    schluessel: "test-ak-spiel-reihenfolge",
    art: "reihenfolge",
    titel: "[TEST] Vom Gespräch zum Angebot",
    auftrag: "Ein Betrieb will Angebote mit KI-Hilfe schneller schreiben. Bringen Sie die Schritte in die Reihenfolge, in der sie sinnvoll aufeinander folgen.",
    lektionId: "test-ak-lek-2-1",
    xp: 15,
    konfig: {
      schritte: [
        { text: "Gesprächsnotizen von Namen und Adressen befreien", warum: "Was nicht hineingeht, kann nicht hinausgelangen — darum zuerst." },
        { text: "Notizen von der KI ordnen lassen: Wunsch, Rahmen, offene Fragen", warum: "Erst die Ordnung, dann die Ableitung." },
        { text: "Leistungen aus dem Wunsch ableiten lassen", warum: "Geht erst, wenn klar ist, was der Kunde will." },
        { text: "Die Leistungsliste selbst prüfen", warum: "Hier entscheidet sich, ob das Angebot stimmt — bevor Text daraus wird." },
        { text: "Angebotstext entwerfen lassen, Preise von Hand eintragen", warum: "Text aus einer geprüften Liste; Preise erfindet die KI nicht." },
        { text: "Entwurf gegenlesen und freigeben", warum: "Kein Angebot geht ungelesen hinaus." },
      ],
    },
  },
  {
    schluessel: "test-ak-spiel-zuordnung",
    art: "zuordnung",
    titel: "[TEST] Wer macht was?",
    auftrag: "Ein kleiner Assistent soll Kundenanfragen vorbereiten. Ordnen Sie jede Aufgabe dem Teil zu, der sie übernehmen soll.",
    xp: 15,
    konfig: {
      faecher: [
        {
          name: "KI entwirft",
          beschreibung: "Vorarbeit, die jemand danach ansieht",
          karten: [
            { text: "Anfrage zusammenfassen", warum: "Reine Vorarbeit — schnell, und Fehler fallen beim Lesen auf." },
            { text: "Antwortentwurf schreiben", warum: "Ein Entwurf, den ein Mensch freigibt." },
            { text: "Fehlende Angaben auflisten", warum: "Die KI sieht, was in der Anfrage nicht steht." },
          ],
        },
        {
          name: "Mensch prüft",
          beschreibung: "Bevor etwas das Haus verlässt",
          karten: [
            { text: "Entwurf vor dem Versand lesen", warum: "Was hinausgeht, verantwortet der Betrieb." },
            { text: "Genannte Termine mit dem Kalender abgleichen", warum: "Die KI kennt den Kalender nicht und rät sonst." },
          ],
        },
        {
          name: "Bleibt beim Menschen",
          beschreibung: "Entscheidungen, die niemand abgibt",
          karten: [
            { text: "Preis und Rabatt festlegen", warum: "Eine Geschäftsentscheidung, keine Formulierungsfrage." },
            { text: "Reklamation annehmen oder ablehnen", warum: "Rechtlich und menschlich heikel — das entscheidet eine Person." },
          ],
        },
      ],
    },
  },
  {
    schluessel: "test-ak-spiel-sicherheit",
    art: "fehlersuche",
    titel: "[TEST] Was hätte nicht in den Chat gehört?",
    auftrag: "Eine Mitarbeiterin bittet ein öffentliches Chat-Modell um Hilfe. Markieren Sie die Abschnitte, die ein Risiko sind.",
    lektionId: "test-ak-lek-1-2",
    xp: 15,
    konfig: {
      gewand: "sicherheit",
      einleitung: "Die folgende Nachricht wurde so in ein frei zugängliches Chat-Modell eingegeben.",
      zeilen: [
        { text: "Ich brauche Hilfe bei einer Antwort an einen verärgerten Kunden.", fehler: false, warum: "Die Aufgabe zu beschreiben verrät nichts." },
        { text: "Es geht um Herrn Thomas Beispielmann, Musterweg 12, 12345 Musterstadt, Kundennummer 48213.", fehler: true, warum: "Name, Adresse und Kundennummer braucht das Modell nicht — „ein Privatkunde“ hätte genügt." },
        { text: "Er hat sich beschwert, dass die Montage zwei Wochen später kam als zugesagt.", fehler: false, warum: "Der Sachverhalt ohne Personenbezug ist unbedenklich." },
        { text: "Unser Einkaufspreis für die Anlage lag bei 4.180 €, verkauft haben wir sie für 7.900 €.", fehler: true, warum: "Kalkulation und Marge sind Betriebsinterna und für die Antwort unnötig." },
        { text: "Damit du den Verlauf siehst, hier unser Zugang zum Kundenportal: benutzer „buero“, Passwort „Sommer2026!“.", fehler: true, warum: "Zugangsdaten gehören nie in einen Chat — auch nicht „nur kurz“." },
        { text: "Bitte schreibe eine sachliche Entschuldigung mit einem neuen Terminvorschlag.", fehler: false, warum: "Eine klare Aufgabe, nichts Vertrauliches." },
      ],
    },
  },
  {
    schluessel: "test-ak-spiel-debugging",
    art: "fehlersuche",
    titel: "[TEST] Warum liefert der Ablauf Unsinn?",
    auftrag: "Ein automatischer Ablauf fasst eingehende E-Mails zusammen und legt Aufgaben an. Seit gestern stimmt das Ergebnis nicht. Markieren Sie die Schritte, in denen der Fehler stecken kann.",
    xp: 15,
    konfig: {
      gewand: "fehler",
      einleitung: "So ist der Ablauf eingerichtet:",
      zeilen: [
        { text: "Auslöser: jede neue E-Mail im Postfach „anfragen@“.", fehler: false, warum: "Der Auslöser tut, was er soll." },
        { text: "Schritt 1: Der Text der E-Mail wird an das Modell gegeben — gekürzt auf die ersten 200 Zeichen.", fehler: true, warum: "Nach 200 Zeichen fehlt meist das Anliegen. Das Modell fasst dann die Anrede zusammen." },
        { text: "Schritt 2: Auftrag an das Modell: „Fasse zusammen.“", fehler: true, warum: "Ohne Format und ohne Zweck liefert das Modell jedes Mal etwas anderes — nichts, worauf der nächste Schritt bauen kann." },
        { text: "Schritt 3: Aus der Antwort wird das Feld „Fälligkeit“ gelesen und als Datum gespeichert.", fehler: true, warum: "Ein Feld „Fälligkeit“ hat niemand verlangt. Der Schritt liest etwas, das die Antwort gar nicht enthält." },
        { text: "Schritt 4: Die Aufgabe wird im Aufgabenprogramm angelegt und der Büroleitung zugewiesen.", fehler: false, warum: "Das Anlegen selbst ist in Ordnung — es bekommt nur falsche Angaben." },
      ],
    },
  },
  {
    schluessel: "test-ak-spiel-entscheidung",
    art: "entscheidung",
    titel: "[TEST] Drei Entscheidungen im ersten Quartal",
    auftrag: "Sie führen einen Betrieb mit zwölf Leuten und wollen KI einführen. Drei Entscheidungen stehen an — jede kostet etwas und bewirkt etwas.",
    xp: 20,
    konfig: {
      kennzahlen: [
        { name: "Budget", start: 6000, einheit: "€" },
        { name: "Gewonnene Zeit", start: 0, einheit: "h im Monat" },
        { name: "Risiko", start: 0, einheit: "Punkte" },
      ],
      runden: [
        {
          lage: "Womit fangen Sie an?",
          optionen: [
            { text: "Mit dem größten Zeitfresser: der Angebotserstellung im Büro.", folge: "Das Büro merkt die Entlastung nach zwei Wochen. Der Rest des Betriebs sieht, dass es geht.", punkte: 100, w1: -1500, w2: 22, w3: 1 },
            { text: "Mit allem zugleich — jeder bekommt einen Zugang und probiert selbst.", folge: "Viele Zugänge, wenig Wirkung. Nach einem Monat nutzen drei Leute das Werkzeug, jeder anders.", punkte: 30, w1: -2900, w2: 6, w3: 4 },
            { text: "Mit einer eigenen KI-Entwicklung durch eine Agentur.", folge: "Das Budget ist fast aufgebraucht, bevor die erste Stunde gespart ist.", punkte: 10, w1: -5200, w2: 0, w3: 2 },
          ],
        },
        {
          lage: "Ein Mitarbeiter fragt, ob er Kundendaten in das Chat-Modell kopieren darf.",
          optionen: [
            { text: "Eine kurze Regel aufschreiben: was hinein darf, was nicht — und sie allen erklären.", folge: "Eine Stunde Arbeit. Seitdem fragt niemand mehr, und niemand rät.", punkte: 100, w1: -200, w2: 0, w3: -3 },
            { text: "Verbieten, das Werkzeug überhaupt für Kundenvorgänge zu nutzen.", folge: "Sicher — aber die Zeitersparnis aus dem Büro ist damit zum großen Teil wieder weg.", punkte: 45, w1: 0, w2: -12, w3: -3 },
            { text: "Jeder entscheidet selbst, er kennt seine Vorgänge am besten.", folge: "Zwei Wochen später liegt eine Kundenliste mit Adressen in einem privaten Konto.", punkte: 0, w1: 0, w2: 2, w3: 6 },
          ],
        },
        {
          lage: "Nach zwei Monaten läuft die Angebotserstellung gut. Was jetzt?",
          optionen: [
            { text: "Messen, was es gebracht hat, und den nächstgrößten Zeitfresser angehen.", folge: "Sie wissen, was eine Stunde Einrichtung bringt — und entscheiden die nächste Runde mit Zahlen.", punkte: 100, w1: -900, w2: 14, w3: 0 },
            { text: "Das restliche Budget in ein teureres Werkzeug stecken.", folge: "Das neue Werkzeug kann mehr. Gebraucht wird davon bisher nichts.", punkte: 25, w1: -2400, w2: 1, w3: 1 },
            { text: "Nichts — es läuft ja.", folge: "Es läuft. Die übrigen Zeitfresser laufen auch weiter.", punkte: 40, w1: 0, w2: 0, w3: 0 },
          ],
        },
      ],
    },
  },
  {
    schluessel: "test-ak-spiel-reparatur",
    art: "prompt_reparatur",
    titel: "[TEST] Der zu kurze Auftrag",
    auftrag: "Dieser Prompt liefert jedes Mal etwas anderes — und selten das Gewünschte. Finden Sie heraus, woran es liegt, und wählen Sie die Fassung, die es behebt.",
    lektionId: "test-ak-lek-1-1",
    xp: 15,
    konfig: {
      prompt: "Schreib was über unsere neue Wärmepumpe für die Website.",
      ziel: "Ein kurzer Text für die Startseite, der Hausbesitzern erklärt, warum sich ein Beratungstermin lohnt.",
      maengel: [
        { text: "Es fehlt, für wen der Text ist", zutrifft: true, warum: "Hausbesitzer lesen anders als Installateure — ohne Zielgruppe rät das Modell." },
        { text: "Es fehlt, was der Text bewirken soll", zutrifft: true, warum: "„Was über“ ist kein Ziel. Der Text soll zu einem Beratungstermin führen." },
        { text: "Es fehlen Länge und Form", zutrifft: true, warum: "Startseite heißt: kurz. Ohne Angabe kommt ein Aufsatz." },
        { text: "Der Prompt ist zu höflich formuliert", zutrifft: false, warum: "Höflichkeit schadet nicht — und fehlt hier ohnehin." },
        { text: "Es fehlt die Anweisung, auf Deutsch zu antworten", zutrifft: false, warum: "Ein deutscher Auftrag bekommt eine deutsche Antwort." },
      ],
      fassungen: [
        {
          text: "Schreibe einen Text für die Startseite eines Heizungsbetriebs über unsere neue Wärmepumpe.\n\nZielgruppe: Hausbesitzer ohne Fachwissen.\nZiel: Sie sollen einen Beratungstermin vereinbaren.\nForm: höchstens 80 Wörter, eine Überschrift, ein Satz mit der Aufforderung am Ende.\nKeine technischen Kennzahlen.",
          punkte: 100,
          warum: "Zielgruppe, Zweck, Form und eine Grenze — alles, was vorher fehlte.",
        },
        {
          text: "Schreibe bitte einen wirklich guten, professionellen und überzeugenden Text über unsere neue Wärmepumpe für die Website.",
          punkte: 15,
          warum: "Mehr Adjektive, aber keine einzige zusätzliche Angabe.",
        },
        {
          text: "Schreibe einen Text über unsere neue Wärmepumpe für die Website. Er soll 80 Wörter lang sein.",
          punkte: 45,
          warum: "Die Länge steht jetzt da. Für wen und wozu, weiß das Modell weiter nicht.",
        },
      ],
    },
  },
];

async function legeSpieleAn(produktId: string) {
  for (const [position, sp] of SPIELE.entries()) {
    const felder = {
      art: sp.art,
      titel: sp.titel,
      auftrag: sp.auftrag,
      lektionId: sp.lektionId ?? null,
      produktId: sp.lektionId ? null : produktId,
      konfig: JSON.stringify(sp.konfig),
      xp: sp.xp,
      schwelle: 70,
      aktiv: true,
      position,
    };
    await prisma.akademieAufgabe.upsert({
      where: { schluessel: sp.schluessel },
      update: felder,
      create: { schluessel: sp.schluessel, ...felder },
    });
  }
}

// ——— Kompetenzbaum ———

const KOMPETENZEN: { id: string; titel: string; beschreibung: string; nach: string[]; spiele: string[] }[] = [
  {
    id: "test-ak-kompetenz-1",
    titel: "[TEST] Aufträge präzise formulieren",
    beschreibung: "Einem Sprachmodell so sagen, was man will, dass es nicht raten muss.",
    nach: [],
    spiele: ["test-ak-spiel-reparatur"],
  },
  {
    id: "test-ak-kompetenz-2",
    titel: "[TEST] Vertrauliches erkennen",
    beschreibung: "Wissen, was in ein öffentliches Werkzeug gehört — und was nicht.",
    nach: [],
    spiele: ["test-ak-spiel-sicherheit"],
  },
  {
    id: "test-ak-kompetenz-3",
    titel: "[TEST] Abläufe ordnen und Fehler finden",
    beschreibung: "Einen Ablauf in die richtige Reihenfolge bringen und sehen, wo er bricht.",
    nach: ["test-ak-kompetenz-1"],
    spiele: ["test-ak-spiel-reihenfolge", "test-ak-spiel-debugging"],
  },
  {
    id: "test-ak-kompetenz-4",
    titel: "[TEST] Arbeit zwischen Mensch und KI aufteilen",
    beschreibung: "Entscheiden, was die KI entwirft, was ein Mensch prüft und was niemand abgibt.",
    nach: ["test-ak-kompetenz-1", "test-ak-kompetenz-2"],
    spiele: ["test-ak-spiel-zuordnung"],
  },
  {
    id: "test-ak-kompetenz-5",
    titel: "[TEST] KI im Betrieb einführen",
    beschreibung: "Die Reihenfolge der Einführung so wählen, dass sie sich rechnet und niemanden gefährdet.",
    nach: ["test-ak-kompetenz-3", "test-ak-kompetenz-4"],
    spiele: ["test-ak-spiel-entscheidung"],
  },
];

async function legeKompetenzenAn(produktId: string) {
  for (const [position, k] of KOMPETENZEN.entries()) {
    const felder = {
      produktId,
      titel: k.titel,
      beschreibung: k.beschreibung,
      voraussetzungen: JSON.stringify(k.nach),
      position,
    };
    await prisma.akademieKompetenz.upsert({ where: { id: k.id }, update: felder, create: { id: k.id, ...felder } });
    await prisma.akademieAufgabe.updateMany({ where: { schluessel: { in: k.spiele } }, data: { kompetenzId: k.id } });
  }
}

async function entfernen() {
  const produkt = await prisma.akademieProdukt.findUnique({ where: { schluessel: PRODUKT } });
  const lektionIds = KAPITEL.flatMap((k) => k.lektionen.map((l) => l.id));

  const eintragIds = EINTRAEGE.map((e) => e.id);
  await prisma.akademieMerker.deleteMany({ where: { art: "eintrag", zielId: { in: eintragIds } } });
  await prisma.akademieArbeitsbuchStand.deleteMany({ where: { eintragId: { in: eintragIds } } });
  await prisma.akademieKarte.deleteMany({ where: { eintragId: { in: eintragIds } } });
  await prisma.akademieEintrag.deleteMany({ where: { id: { in: eintragIds } } });
  await prisma.akademieKompetenz.deleteMany({ where: { id: { in: KOMPETENZEN.map((k) => k.id) } } });
  const spielSchluessel = SPIELE.map((sp) => sp.schluessel);
  await prisma.akademieVersuch.deleteMany({ where: { aufgabe: { schluessel: { in: spielSchluessel } } } });
  await prisma.akademieAufgabe.deleteMany({ where: { schluessel: { in: spielSchluessel } } });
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

  await spieleReferenzenEin();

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

  await legeBibliothekAn();
  const produkt = await prisma.akademieProdukt.findUniqueOrThrow({ where: { schluessel: PRODUKT } });
  await legeSpieleAn(produkt.id);
  await legeKompetenzenAn(produkt.id);

  console.log("Testinhalte angelegt: Produkt „[TEST] KI-Masterclass“ (unsichtbar, nicht kaufbar).");
  console.log(`Bibliothek: ${EINTRAEGE.length} Testeinträge — nur für Konten mit dem Testprodukt sichtbar.`);
  console.log(`Spiele: ${SPIELE.length} Testspiele — eines je Mechanik, die Fehlersuche in beiden Gewändern.`);
  console.log("Zugang geben: /admin/akademie → „Zugang schenken“.");
}

(process.argv[2] === "entfernen" ? entfernen() : anlegen())
  .catch((fehler) => {
    console.error(fehler);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
