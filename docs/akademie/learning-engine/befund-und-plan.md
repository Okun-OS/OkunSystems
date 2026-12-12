# Learning Engine — Befund und Plan

Stand: 11. Dezember 2026. Grundlage: der Entwicklungsauftrag „OKUN Academy —
Learning Engine“, der Redaktionsindex (117 Lektionen) und die
Produktionsmappen zu 01.04, 03.02 und 10.04.

Dieses Dokument beantwortet drei Fragen: Was ist da? Was wird wie gebaut?
Was ist entschieden und was offen?

## 1. Befund

### Was die Academy schon hat

| Bereich | Stand im Repository | Folge für die Learning Engine |
|---|---|---|
| Stack | Next.js 16 (App Router), React 19, Tailwind, Prisma 7 auf Postgres | bleibt |
| Lektionen | `LearningLesson` mit `contentType` video, text, pdf; Zusatz je Lektion (`AkademieLektionZusatz`: Text, Kapitel, Untertitel) | Programmierte Inhalte hängen sich an eine Lektion an, der Typ bleibt unberührt |
| Zugang | Berechtigung je Produkt, Geräteplätze, eine Wiedergabe gleichzeitig, Prüfung je Abruf | gilt unverändert auch für programmierte Lektionen |
| Fortschritt | `LessonProgress` (Prozent, abgeschlossen); Video meldet per Puls, Text und PDF per Knopf | wird weiterverwendet, keine zweite Buchführung |
| Schalter | `freigaben.ts`, je Schalter ein Standard, serverseitig | zwei neue Schalter, sonst unverändert |
| Übungen | Fünf Spielmechaniken, serverseitig und ohne KI ausgewertet; Freitext-Übungen mit KI (eigener Schalter) | bleiben; die neuen Labs sind keine Übungen und vergeben keine Punkte |
| Prompt Library | Katalog, eigene Prompts mit Versionen, Vorlagen mit `{{platzhalter}}` | das Prompt Studio der Lektion nutzt dieselbe Platzhalter-Logik und legt eigene Prompts dort ab |
| Verwaltung | Inhalte, Bibliothek, Übungen, Kompetenzen, Prüfungen | neue Seite „Programmierte Lektionen“ |
| Bibliotheken | `zod` und `recharts` sind bereits Abhängigkeiten | Schema mit zod; keine neue Abhängigkeit nötig |
| Tests | `tests/unit.ts` (279 Tests), eigener kleiner Läufer | Engines werden dort getestet |

### Was fehlt

- Ein Lektionstyp jenseits von Video, Text und PDF.
- Versionierte Inhalte mit Entwurf, Vorschau, Freigabe und Rückweg.
- Ein Ort für das, was jemand in einer Lektion baut (Workflow, Prompt).
- Die Engines selbst: Bewegung, Prompt Studio, Workflow.

### Was auffiel

- **Anrede.** Die Oberfläche der Academy siezt (frühere Vorgabe), der Auftrag
  und die Produktionsmappen duzen. Die neuen Lektionen duzen; alles Neue am
  Rahmen ist so formuliert, dass es ohne Anrede auskommt. Ob die übrige
  Oberfläche auf Du umgestellt wird, ist eine offene Entscheidung.
- **Sechs Bausteine.** Der Auftrag nennt sie nicht, die Produktionsmappe
  schon: Aufgabe, Adressat, Kontext, Grenzen, Format, Prüfkriterium. Die
  Mappe gilt.
- **Praxisfälle.** Die Mappen spielen in einer Welt aus Buchungsanfragen
  („Zwölf Gäste, Mai, Ort offen“, „A17 hat zwölf Plätze und keinen Ort“,
  „Ich komme doch nicht“). Die gemeinsame Lernwelt ist deshalb ein fiktiver
  Anbieter von Teamevents, nicht ein beliebiges Unternehmen.
- **Bewertung.** Alle drei Mappen sagen: „Bewertungsfunktionen nur nach
  Freigabe.“ Die Labs zeigen deshalb Folgen und eine Auflösung zum
  Selbstvergleich; die Anzeige „Ziel erreicht“ ist ein eigener Schalter und
  steht aus.

## 2. Architekturentscheidungen

### Der Lektionstyp bleibt, der Inhalt kommt dazu

`contentType` wird nicht erweitert. Mehrere bestehende Stellen behandeln
alles, was nicht PDF oder Text ist, als Video — das alte Kundenportal, die
Verwaltung, die Videoauslieferung. Ein neuer Wert dort wäre ein Eingriff in
Code, der mit der Academy nichts zu tun hat.

Stattdessen: Eine programmierte Lektion ist eine gewöhnliche Lektion, an der
eine **veröffentlichte Inhaltsfassung** hängt (`AkademieLektionsinhalt`). Die
Lektionsseite entscheidet in dieser Reihenfolge:

1. Schalter an und Fassung veröffentlicht → programmierte Lektion.
2. sonst → die Lektion wie bisher (Video, PDF oder Text).

Das liefert die geforderte Rückfallebene ohne Sonderbau: Die „redaktionell
vollständige alternative Erklärung“ ist der Text der Lektion. Ist der
Schalter aus, steht dort eine Textlektion — und Suche und Tutor finden den
Inhalt in jedem Fall.

Die Unterscheidung (discriminated union) liegt im Inhalt selbst, am Feld
`template`: `motion`, `prompt-studio`, `workflow-lab`. Unbekannte Vorlagen
weist das Schema ab; die Lektionsseite fällt dann auf den Text zurück.

### Inhalte sind Konfiguration, nicht Code

Jede Lektion ist eine JSON-Datei unter `content/akademie/lektionen/`, geprüft
gegen ein zod-Schema. `runtimeAi` muss `false` sein — `true` weist das
Schema ab. Die Verwaltung importiert eine Datei als neue Fassung, zeigt
Fehler, eine Vorschau, hält die drei Prüfungen fest (Redaktion, Technik,
Recht) und veröffentlicht. Rückweg: eine ältere Fassung wieder
veröffentlichen.

Drei Versionen laufen getrennt: die Fassung des Inhalts (`version` in der
Datei, `fassung` in der Datenbank), die Version der Engine und die Version,
mit der ein Nutzerstand gespeichert wurde. Passt ein gespeicherter Stand
nicht mehr zur Engine, wird er nicht geladen, sondern die Lektion beginnt
im Ausgangszustand.

### Animationen: eigene Bühne statt Remotion

Der Auftrag schlägt Remotion als Renderprozess vor. Entschieden ist eine
eigene, kleine Bühne nach demselben Prinzip — jedes Bild ist eine reine
Funktion der Zeit — aus zwei Gründen:

- **Lizenz.** Remotion ist für Unternehmen ab vier Beschäftigten
  kostenpflichtig. Das ist vor einer Freigabe nicht einzuführen.
- **Nutzen.** Dieselbe Szenenbeschreibung läuft im Browser als gestochen
  scharfe, wenige Kilobyte große Animation mit Kapiteln, Untertiteln,
  Denkpausen und Standbild-Modus für reduzierte Bewegung — und lässt sich
  mit dem vorhandenen Chromium und ffmpeg zu einem MP4 rendern.

Der Ton ist kein Teil der Bühne: Im Browser läuft die Animation stumm, mit
Untertiteln. Sprechertext und Zeitmarken liegen vor; eine Aufnahme legt das
Renderskript in das Video (`--ton`). Das gerenderte Video wird wie jedes
andere Video der Lektion hochgeladen und ist damit zugleich die Rückfallebene
der Lektion. Ton im Browser, synchron zur Bühne, ist ein möglicher nächster
Schritt, sobald es eine Aufnahme gibt.

### Knoteneditor: eigener statt React Flow

Der Editor ist für sieben Lektionen vorgesehen (03.06, 10.02, 10.04, 10.10,
11.05, 11.08, 11.09). Er ist selbst gebaut: Die Lauf-Animation
(Datenpaket wandert über die Kante), die Listenansicht für Mobil und
Tastatur und das Aussehen im OKUN-Design wären in React Flow Zusatzarbeit
gegen die Bibliothek gewesen. Keine neue Abhängigkeit.

### Null KI-Token im Betrieb

Keine der Engines importiert das KI-Modul. Vorbereitete Beispielausgaben
stehen als Text in der Lektionsdatei, mit Herkunft. Zwei Sicherungen halten
das fest:

- `tests/lernen.ts` führt eine Liste dessen, was der Code der Lektionen
  laden darf. Ein KI-Modul, ein SDK, ein Netzaufruf oder ein Schlüssel aus
  der Umgebung lässt den Test scheitern.
- `scripts/akademie/laufzeitkosten-test.mjs` bedient jede Lektion im
  Browser, sperrt 29 KI-Dienste, schreibt jede Anfrage mit und prüft, dass
  die Bühnen ohne Netz weiterlaufen.

Das Schema hat kein Feld, in dem eine Lektionsdatei einen Dienst oder einen
Schlüssel nennen könnte; `runtimeAi: true` wird abgewiesen.

## 3. Migration

Rein additiv, kein bestehendes Feld ändert sich:

| Neu | Zweck |
|---|---|
| Tabelle `AkademieLektionsinhalt` | Fassungen des programmierten Inhalts je Lektion |
| Tabelle `AkademieLektionsstand` | was jemand in einer Lektion gebaut hat, je Konto und Lektion |
| Schalter `interaktive_lektionen` | programmierte Lektionen an oder aus (aus → Textfassung) |
| Schalter `lektion_selbstkontrolle` | Anzeige „Ziel erreicht“ in Labs; Standard aus |

Rückweg: Schalter `interaktive_lektionen` aus — alle Lektionen verhalten
sich wie vor dieser Änderung. Die Tabellen können bleiben; sie werden dann
nicht gelesen.

## 4. Plan

| Phase | Inhalt | Stand |
|---|---|---|
| 0 | Befund, Referenzdesign | dieses Dokument |
| 1 | Lektionsrahmen, Inhaltsschema, Verwaltung, Bühne, drei Referenzlektionen | gebaut und technisch geprüft; redaktionelle und rechtliche Abnahme offen — siehe [Abnahmebericht](abnahme-referenzlektionen.md) |
| 2 | LLM Explorer (01.05), Prompt-Prüfstand (03.08), Vorlagenbibliothek (03.10); weitere Lektionen auf der Werkbank (03.06, 10.02, 10.10); Ton für Animationen | gebaut und technisch geprüft, alle sechs als Entwurf; redaktionelle und rechtliche Abnahme offen — siehe Abnahmebericht, Abschnitt 9 |
| 3 | Weitere Animationen aus den Szenenvorlagen | alle 20 Animationen liegen vor: die Referenz 01.04 und 19 Entwürfe mit Arbeitsstimme. Dafür sind zwei Szenenarten dazugekommen (Matrix, Zeitachsen). Alle 20 sind als Video gerendert und übergeben (nicht im Repository). Offen: redaktionelle und rechtliche Abnahme, Anhören der Stimme |
| 4 | Weitere Vorlagen: Rechner (14.01, 14.03, 07.08, 02.08 als Entwurf), Bewertungsmatrix (14.02 als Entwurf), Arbeitsmappe (zehn Kennungen als Entwurf: 04.02, 04.07, 05.06, 06.06, 07.03, 09.04, 11.05, 12.05, 15.02, 15.04), Szenario (08.04, 11.09, 13.03, 13.05, 15.03 als Entwurf), Datenlabor (09.06, 13.01 als Entwurf), Testlabor (12.11 als Entwurf), Datenbank-Labor (12.07 als Entwurf), Modellvergleich (02.09 als Entwurf) | acht weitere Vorlagen gebaut; keine Kennung mehr offen. 02.09 arbeitet mit vorbereiteten, gekennzeichneten Antworten statt erhobener Modellausgaben — siehe Abnahmebericht |
| 5 | Barrierefreiheit im Ganzen, rechtliche Freigabe, Import in den Kurs | danach |

Der Umfang je Welle wird erst nach der Abnahme der Referenzen verbindlich.
Was an den Referenzen gemessen wurde und was eine weitere Lektion je Vorlage
braucht, steht im [Abnahmebericht](abnahme-referenzlektionen.md).

### Dateien dieser Lieferung

| Bereich | Dateien |
|---|---|
| Datenmodell | `prisma/schema.prisma`: `AkademieLektionsinhalt`, `AkademieLektionsstand` (beide neu, nichts Bestehendes geändert) |
| Schalter | `src/lib/akademie/freigaben.ts`: `interaktive_lektionen`, `lektion_selbstkontrolle` |
| Engines (reine Funktionen) | `src/lib/akademie/lernen/workflow.ts`, `prompt.ts`, `motion.ts` |
| Schema, Freigabe, Versionen | `src/lib/akademie/lernen/schema.ts`, `pruefung.ts`, `versionen.ts` |
| Datenbank und Dateien | `src/lib/akademie/lernen/dienst.ts` |
| Lektionsrahmen | `src/components/akademie/lernen/Lernraum.tsx` |
| Werkbank | `src/components/akademie/lernen/werkbank/` (Fläche, Liste, Formular, Protokoll) |
| Prompt Studio | `src/components/akademie/lernen/studio/` (Anatomie, Vergleich, eigener Prompt) |
| Bühne | `src/components/akademie/lernen/buehne/` (vierzehn Szenenarten, Spieler) |
| Lektionsseite | `src/app/(akademie)/akademie/lektion/[id]/page.tsx` (erweitert), `lernen-aktionen.ts` |
| Verwaltung | `src/app/(admin)/admin/akademie/lektionsinhalte/` (Katalog), `…/lektion/[id]/programm/` (Aufnehmen, Prüfen, Veröffentlichen, Vorschau, Renderansicht, Dateien) |
| Inhalte | `content/akademie/lektionen/01.04.json`, `03.02.json`, `10.04.json`; `content/akademie/katalog.json` (55 Kennungen) |
| Werkzeuge | `scripts/akademie/render-lektion.mjs`, `scripts/akademie/laufzeitkosten-test.mjs` |
| Tests | `tests/lernen.ts` (`npm run test:lernen`) |
| Testdaten | `prisma/seed-akademie-test.ts`: Kapitel „[TEST] Referenzlektionen“ im Testprodukt |
| Dokumente | dieses, [inhaltsschema.md](inhaltsschema.md), [redaktion.md](redaktion.md), [abnahme-referenzlektionen.md](abnahme-referenzlektionen.md) |

Keine neue Abhängigkeit: `zod`, `recharts` und `puppeteer` waren vorhanden;
ffmpeg braucht nur, wer ein Video rendert.

## 5. Risiken

- **Ton.** Zwanzig Erklärvideos brauchen eine Sprecheraufnahme oder eine
  lizenzierte Stimme. Ohne sie laufen sie als untertitelte Animation.
- **Redaktionelle Prüfung.** Historische Daten, Rechtslektionen und alle
  vorbereiteten Beispielausgaben brauchen eine menschliche Abnahme. Keine
  Fassung lässt sich ohne die drei Häkchen veröffentlichen.
- **Zeit.** 55 Lektionen bis Weihnachten sind nur als Wellen zu schaffen.
  Die Vorlagen sind so gebaut, dass eine weitere Lektion derselben Vorlage
  eine Datei ist, kein Code.
- **Recht.** Ob Labs mit Selbstkontrolle den Charakter des Angebots ändern
  (FernUSG), entscheidet die anwaltliche Prüfung; technisch ist es ein
  Schalter.

## 6. Status je Lektion

Legende: **Referenz** = in der ersten Lieferung umgesetzt · **Entwurf** =
Lektionsdatei liegt vor und ist technisch geprüft, redaktionell und
rechtlich offen · **Vorlage da** = dieselbe Engine, es fehlt die
Lektionsdatei · **offen** = Engine fehlt noch. Den laufenden Stand zeigt die
Verwaltung unter „Lektionsinhalte“.

| ID | Titel | Format | Vorlage | Stand |
|---|---|---|---|---|
| 01.02 | Eine neue technologische Ära | A | motion | **Entwurf** (mit Arbeitsstimme) |
| 01.04 | Die Geschichte und Evolution der KI | A | motion | **Referenz** |
| 01.05 | Wie moderne Sprachmodelle funktionieren | I | llm-explorer | **Entwurf** |
| 02.01 | Die wichtigsten KI-Anbieter und Modelle | A | motion | **Entwurf** (mit Arbeitsstimme) |
| 02.08 | Abonnements, APIs und KI-Kosten verstehen | I | rechner | **Entwurf** |
| 02.09 | Welches KI-Modell für welche Aufgabe? | I | vergleich | **Entwurf** (vorbereitete, gekennzeichnete Antworten statt erhobener Modellausgaben) |
| 03.02 | Die Anatomie eines professionellen Prompts | I | prompt-studio | **Referenz** |
| 03.03 | Rollen, Kontext, Ziele und Anforderungen | A | motion | **Entwurf** (mit Arbeitsstimme) |
| 03.05 | Zero-Shot und Few-Shot Prompting | A | motion | **Entwurf** (mit Arbeitsstimme) |
| 03.06 | Komplexe Aufgaben systematisch zerlegen | I | workflow-lab | **Entwurf** |
| 03.08 | Prompts testen, bewerten und optimieren | I | prompt-test | **Entwurf** (eigene Vorlage statt Prompt Studio) |
| 03.10 | Ein eigenes professionelles Prompt-System aufbauen | I | vorlagen | **Entwurf** (eigene Vorlage statt Prompt Studio) |
| 04.02 | Zeitmanagement und Tagesplanung | I | workspace | **Entwurf** (Arbeitsmappe mit Zeitplan) |
| 04.07 | Dein persönliches KI-Produktivitätssystem | I | workspace | **Entwurf** (Arbeitsmappe: Eingangsliste, Ablauf, Testwoche) |
| 05.06 | Wissensmanagement und interne Dokumentation | I | workspace | **Entwurf** (Arbeitsmappe mit Gültigkeitsbild) |
| 06.06 | Markenidentität und konsistente Inhalte | I | workspace | **Entwurf** (Arbeitsmappe mit Markenkarte, Kontrast, Wortliste und Druckfassung) |
| 07.02 | Markt- und Wettbewerbsanalysen | A | motion | **Entwurf** (mit Arbeitsstimme; neue Szene „Matrix“) |
| 07.03 | Zielgruppen und Kundenpsychologie | I | workspace | **Entwurf** (Arbeitsmappe mit Belegbild: Aussagen codieren, Hypothesen belegen; im Katalog zuvor „datenlabor“) |
| 07.08 | Marketingdaten analysieren und optimieren | I | rechner | **Entwurf** |
| 08.01 | KI entlang der Customer Journey | A | motion | **Entwurf** (mit Arbeitsstimme) |
| 08.04 | Verkaufsgespräche und Einwandbehandlung | I | szenario | **Entwurf** (Szenario mit drei Verläufen: Budget, Nutzen, Vertrauen) |
| 08.07 | Ein intelligentes Vertriebssystem aufbauen | I | workflow-lab | **Entwurf** (Werkbank, drei Stufen: Statuswechsel, doppeltes Ereignis, falscher Schlüssel; im Katalog zuvor „datenlabor“) |
| 09.03 | Bewerbungsprozesse und Interviewvorbereitung | A | motion | **Entwurf** (mit Arbeitsstimme); Fachprüfung nötig |
| 09.04 | Onboarding und Mitarbeiterentwicklung | I | workspace | **Entwurf** (Arbeitsmappe mit Zeitplan und Zeitfenstern); Fachprüfung nötig |
| 09.06 | Grenzen, Fairness und Risiken im KI-Recruiting | I | datenlabor | **Entwurf** (Datenlabor als Vorauswahl: Kriterien, Quote je Gruppe); Rechtsprüfung nötig, keine Rechtsberatung |
| 10.01 | Was Automatisierung wirklich bedeutet | A | motion | **Entwurf** (mit Arbeitsstimme) |
| 10.02 | Geschäftsprozesse erkennen und analysieren | I | workflow-lab | **Entwurf** |
| 10.03 | APIs, Webhooks und Schnittstellen verstehen | A | motion | **Entwurf** (mit Arbeitsstimme; neue Szene „Zeitachsen“) |
| 10.04 | Trigger, Aktionen, Bedingungen und Datenflüsse | I | workflow-lab | **Referenz** |
| 10.10 | Fehlerbehandlung, Sicherheit und Monitoring | I | workflow-lab | **Entwurf** |
| 11.01 | Was ein KI-Agent wirklich ist | A | motion | **Entwurf** (mit Arbeitsstimme) |
| 11.02 | Chatbots, Workflows und autonome Agenten | A | motion | **Entwurf** (mit Arbeitsstimme) |
| 11.04 | Wissensdatenbanken und RAG | A | motion | **Entwurf** (mit Arbeitsstimme) |
| 11.05 | Memory und Kontextmanagement | I | workspace | **Entwurf** (Arbeitsmappe mit Tafel: was der Assistent heute und im nächsten Vorgang vor sich hat; im Katalog zuvor „agent“) |
| 11.06 | MCP und die Vernetzung von KI-Systemen | A | motion | **Entwurf** (mit Arbeitsstimme) |
| 11.08 | Digitale Mitarbeiter und Multi-Agenten-Systeme | I | workflow-lab | **Entwurf** (Werkbank, drei Stufen: zwei Rollen, Übergabe im Protokoll, Aufwand; im Katalog zuvor „agent“) |
| 11.09 | Kontrolle, Sicherheit und menschliche Freigaben | I | szenario | **Entwurf** (Szenario mit zwei Verläufen: die geänderte Zahl, die zweite Aktion; im Katalog zuvor „agent“) |
| 12.02 | Die Grundlagen moderner Softwarearchitektur | A | motion | **Entwurf** (mit Arbeitsstimme) |
| 12.03 | No-Code, Low-Code und AI Coding | A | motion | **Entwurf** (mit Arbeitsstimme) |
| 12.05 | Von der Idee zum professionellen Softwarekonzept | I | workspace | **Entwurf** (Arbeitsmappe: Umfang, Nutzergruppen, Aktionen, Datenmodell, Akzeptanzkriterien) |
| 12.07 | Datenbanken, Backend und Schnittstellen | I | datenbank | **Entwurf** (Datenbank-Labor: SQLite im Browser, zwei Entwürfe, vier Aufgaben) |
| 12.08 | Benutzerkonten, Authentifizierung und Sicherheit | A | motion | **Entwurf** (mit Arbeitsstimme) |
| 12.11 | Testing, Debugging und Qualitätskontrolle | I | testlabor | **Entwurf** (Testlabor: vier Fassungen einer Prüfung, Testfälle vorher und nachher; im Katalog zuvor „software“) |
| 13.01 | Datenschutz beim Einsatz künstlicher Intelligenz | I | datenlabor | **Entwurf** (Datenlabor mit zwei Tabellen: Bestellliste, Musterbelege; im Katalog zuvor „sicherheit“); Rechtsprüfung nötig, keine Rechtsberatung |
| 13.02 | DSGVO und der europäische AI Act | A | motion | **Entwurf** (mit Arbeitsstimme); Rechtsprüfung nötig — Rechtsstand nur aus Sekundärquellen belegt |
| 13.03 | Urheberrecht und KI-generierte Inhalte | I | szenario | **Entwurf** (Szenario mit zwei Verläufen: Foto, Vertragsauszug); Rechtsprüfung nötig, keine Rechtsberatung |
| 13.04 | Deepfakes, Manipulation und Desinformation | A | motion | **Entwurf** (mit Arbeitsstimme); Fachprüfung nötig |
| 13.05 | Prompt Injection und KI-Sicherheitsrisiken | I | szenario | **Entwurf** (Szenario mit zwei Verläufen: Liefertext, Anfrage per E-Mail; im Katalog zuvor „sicherheit“); Fachprüfung nötig |
| 14.01 | Den eigenen KI-Reifegrad bestimmen | I | rechner | **Entwurf** |
| 14.02 | Potenziale und Anwendungsfälle identifizieren | I | matrix | **Entwurf** (eigene Vorlage: Bewertungsmatrix) |
| 14.03 | Wirtschaftlichkeit und KI-ROI berechnen | I | rechner | **Entwurf** |
| 14.06 | Mitarbeiter, Change Management und KI-Kompetenz | A | motion | **Entwurf** (mit Arbeitsstimme) |
| 15.02 | Das große KI-Abschlussprojekt | I | workspace | **Entwurf** (Arbeitsmappe: Projekt, Ablauf, Testfälle, Risiken, Rechnung, Selbstprüfung); keine Bewertung, kein Zertifikat |
| 15.03 | Vorbereitung auf den finalen Wissenstest | I | szenario | **Entwurf** (Szenario mit zwei Verläufen: Vorfall, Grenzfall); hängt zusätzlich am Schalter „Abschlussprüfung“ |
| 15.04 | Dein persönlicher Plan für die nächsten 90 Tage | I | workspace | **Entwurf** (Arbeitsmappe mit Zeitplan und Wochenleiste) |

„Vorlage da“ heißt nicht „fertig“: Jede dieser Lektionen braucht ihren
Sprechertext, ihre Szenen oder ihr Szenario und die redaktionelle Abnahme.
Fertig zählt eine Lektion erst mit veröffentlichter Fassung.
