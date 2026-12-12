# Learning Engine — das Inhaltsschema

Eine programmierte Lektion ist eine JSON-Datei. Dieses Dokument beschreibt,
was in ihr stehen darf. Maßgeblich ist der Code:
`src/lib/akademie/lernen/schema.ts`. Was dort nicht besteht, wird nicht
aufgenommen — die Verwaltung nennt beim Import jede Stelle, an der es hängt.

Beispiele, die bestehen und laufen:

| Datei | Vorlage | Was sie zeigt |
|---|---|---|
| `content/akademie/lektionen/01.04.json` | `motion` | 14 Szenen, Zeitstrahl, drei Demonstrationen, Denkpause |
| `content/akademie/lektionen/03.02.json` | `prompt-studio` | sechs Bausteine, drei Vergleichsfälle, Regeln, Platzhalter |
| `content/akademie/lektionen/10.04.json` | `workflow-lab` | fünf Stufen, neun Testfälle, Auflösungen mit erwartetem Ergebnis |

Der Dateiname ist die Kennung: `10.04.json` enthält `"id": "10.04"`.

## 1. Der Kopf — für jede Lektion gleich

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `id` | ja | Kennung wie `10.04` |
| `moduleId` | ja | die ersten zwei Ziffern der Kennung; weicht sie ab, wird die Datei abgewiesen |
| `type` | ja | `animated_video` (Vorlage `motion`) oder `interactive` (alle anderen) |
| `template` | ja | `motion`, `prompt-studio`, `workflow-lab`, `prompt-test`, `llm-explorer` oder `vorlagen` — unbekannte Vorlagen werden abgewiesen |
| `version` | ja | Zähler der Datei, ab 1. Die Redaktion erhöht ihn bei jeder inhaltlichen Änderung |
| `status` | ja | `draft`, `review` oder `approved` — eine Angabe der Redaktion; veröffentlicht wird in der Verwaltung |
| `locale` | ja | `de-DE` |
| `title` | ja | Titel der Lektion |
| `workingTitle` | nein | Arbeitstitel aus dem Redaktionsindex |
| `practiceCase` | nein | der Praxisfall, in einer Zeile |
| `minutes` | ja | Richtzeit, 1–60 |
| `learningObjectives` | ja | 1–5 Sätze in Du-Form („Du unterscheidest …“) |
| `sections` | ja | 2–8 Abschnitte, siehe unten; genau einer vom Typ `stage` |
| `assets` | nein | Dateien der Lektion: `id`, `kind` (`audio`, `video`, `image`, `vtt`), `path` relativ zu `content/akademie/assets/`. Beim Import muss jede Datei dort liegen |
| `runtimeAi` | ja | muss `false` sein. `true` oder ein fehlendes Feld weist das Schema ab |
| `completionPolicy` | ja | `self_mark` (wer fertig ist, sagt es selbst) oder `end_reached` |
| `featureFlags` | nein | Schalter, die alle an sein müssen; Standard `["interaktive_lektionen"]`. Unbekannte Schalter weist der Import ab |
| `sources` | ja | bis zu 30 Quellen: `title`, wahlweise `url` und `note` (Stand, Fundstelle) |
| `review` | ja | `editorial`, `technical`, `legal` — der Stand, den die Datei von sich behauptet. Das Freigabeprotokoll führt die Verwaltung |
| `alternative` | ja | die vollständige Erklärung als Text, mindestens 400 Zeichen. Sie steht da, wenn die Interaktion abgeschaltet ist |
| `next` | nein | Kennung der Lektion, die im Kurs folgt |
| `content` | ja | der Inhalt der Vorlage, siehe Abschnitt 3 |

### Abschnitte

Jede Lektion geht denselben Weg: Problem, Erklärung, selbst machen,
übertragen.

| `type` | Felder | Wozu |
|---|---|---|
| `intro` | `title`, `problem`, `body` | Einstieg mit dem Problem, an dem die Lektion hängt |
| `explain` | `title`, `body` | Erklärung; Überschriften mit `#`, Listen mit `-`, fett mit `**…**` |
| `stage` | `title`, wahlweise `instruction` | die Bühne: Animation oder Lernumgebung |
| `transfer` | `title`, `question`, wahlweise `hint` | Übertragung auf den eigenen Fall, mit einem Feld für die eigene Antwort |

## 2. Drei Versionen, die nichts miteinander zu tun haben

| Version | Wo | Wer erhöht sie |
|---|---|---|
| Inhalt | `version` in der Datei; `fassung` in der Datenbank | Redaktion; die Fassung zählt die Verwaltung bei jedem Import |
| Engine | `src/lib/akademie/lernen/versionen.ts` | Entwicklung, wenn sich ändert, wie ein gespeicherter Stand zu lesen ist |
| Nutzerstand | mit dem Stand gespeichert | niemand — es ist die Engineversion zum Zeitpunkt des Speicherns |

Passt ein gespeicherter Stand nicht zur heutigen Engine, wird er nicht
geladen; die Lektion beginnt im Ausgangszustand. Exportierte Abläufe und
Prompts tragen ihre eigene Schemanummer (`"schema": 1`).

## 3. Der Inhalt je Vorlage

### 3.1 `motion` — animiertes Erklärvideo

```json
{ "fps": 30, "ton": "sprecher", "szenen": [ … ] }
```

`ton` ist wahlweise: die `id` eines Assets der Art `audio` — die
Sprecheraufnahme über die ganze Länge. Fehlt das Feld, läuft die Animation
stumm mit Untertiteln. Die Aufnahme liegt unter
`content/akademie/assets/<Kennung>/`, wird nur angemeldeten Personen mit
Zugang zur Lektion ausgeliefert und nie öffentlich. Wie sie entsteht, steht
in `redaktion.md`. Für die Aussprache von Namen und Fachwörtern gibt es eine
gemeinsame Liste: `content/akademie/aussprache.json`.

Jede Szene hat `id` (einmalig), `dauer` in Sekunden, wahlweise `kapitel`
(beginnt ein Kapitel) und `sprecher`: Zeilen mit `at` (Sekunde in der Szene)
und `text`. Aus dem Sprechertext entstehen Untertitel, Transkript und
VTT-Datei — es gibt keine zweite Quelle.

| `art` | Eigene Felder |
|---|---|
| `titel` | `titel`, wahlweise `kennung`, `untertitel` |
| `definition` | `begriff`, `erklaerung`, wahlweise `beispiel`, `ton` |
| `fallstudie` | `ueberschrift`, `nachricht`, wahlweise `absender`, `markierung` (muss in der Nachricht vorkommen), `notizen` mit `at` |
| `frage` | `ueberschrift`, `frage`, wahlweise `hinweis`; `haltepunkt: true` hält die Animation an |
| `zeitstrahl` | `ueberschrift`, `von`, `bis`, `epochen` (`von`, `bis`, `titel`, `ton`), `ereignisse` (`jahr`, `titel`, `text`, `at`, wahlweise `ton`), `spuren` |
| `demo_regel` | `ueberschrift`, `eingabe`, `regeln` (`wenn`, `dann`), `sonst`, `fazit` |
| `demo_klassifikator` | `ueberschrift`, `eingabe`, `beispiele` (`text`, `label`; auch keine — dann zeigt die Szene, dass nur die Anweisung vorliegt), wahlweise `anweisung` (Pflicht ohne Beispiele), `verteilung` (`label`, `anteil`; Summe 1), `fazit`, `hinweis` |
| `demo_generator` | `ueberschrift`, `eingabe`, `ausgabe`, `fazit`, `hinweis` |
| `netzwerk` | `ueberschrift`, `schichten` (Knoten je Schicht), `eingang`, `ausgang`, `fazit` |
| `vergleich` | `ueberschrift`, wahlweise `etikett` (die kleine Zeile über dem Urteil jeder Spalte, höchstens 28 Zeichen; ohne Angabe „Am Satz“), 2–3 `spalten` (`titel`, wahlweise `zeit`, `kern`, `urteil`, `ton`) |
| `prozess` | `ueberschrift`, 2–4 `schritte` (`titel`, `text`, `ton`), `fazit` |
| `zusammenfassung` | `ueberschrift`, 2–5 `punkte`, wahlweise `ausblick` |
| `matrix` | `ueberschrift`, `achseX` (`titel`, `links`, `rechts`), `achseY` (`titel`, `unten`, `oben`), 2–4 `punkte` (`titel`, `x` und `y` von 0 bis 1, wahlweise `notiz`, `ton`), `fazit`. `y: null` heißt: Die Lage auf der senkrechten Achse ist nicht belegt — der Punkt bekommt eine gestrichelte Linie mit Fragezeichen statt eines Platzes |
| `zeitachsen` | `ueberschrift`, 2–6 `marken` (in gleichem Abstand, für beide Achsen), `ereignis` (`text`, `x` von 0 bis 1), genau zwei `achsen` (`titel`, wahlweise `notiz`, `ton`, `ab` — die Sekunde, in der ihr Zeiger losläuft —, `punkte` — wann sie von sich aus etwas tut —, `bemerkt` mit `x` und `text`, wahlweise `warten`), wahlweise `lauf` (Sekunden je Durchlauf des Zeigers, sonst 6), `fazit` |

`ton` ist eine von vier festen Farben: `regel`, `lernen`, `tief`,
`generativ`. Es gibt keine freien Farben — das Bild bleibt im OKUN-Design.

`hinweis` ist an beiden Demonstrationen Pflicht, die wie eine Modellausgabe
aussehen: Dort steht, dass die Darstellung schematisch ist und keine Messung.

**Textlängen.** Die Bühne passt die Schrift an, wo Texte unterschiedlich
lang sein dürfen: die Nachricht der Fallstudie, die Eingabe der
Modell-Demonstration, der Kern der Vergleichsspalten, vier Prozessschritte
und die Punkte der Zusammenfassung. Bei der Fallstudie und der Eingabe der
Modell-Demonstration schätzt sie dafür die Zeilen: Ein langes Wort muss als
Ganzes in den Kasten passen, und der Kasten endet über dem Untertitel — auch
wenn der zwei Zeilen hat. Das verhindert Überläufe, ersetzt aber nicht den
Blick auf die Bilder — kurze Texte bleiben das Ziel.

Geprüft wird außerdem: keine doppelte Szenenkennung; keine Sprecherzeile
beginnt nach dem Ende ihrer Szene; jedes Ereignis liegt im Zeitstrahl; bei
den Zeitachsen bemerkt keine Achse das Ereignis, bevor es eintritt, zwischen
Ereignis und Bemerken liegt kein Zeitpunkt, an dem sie es schon hätte
bemerken müssen, und jeder Zeiger kommt vor dem Ende der Szene an. Der
Test `tests/lernen.ts` prüft für jede Animation zusätzlich: keine Zeile
schneller als 3,4 Wörter je Sekunde, Denkpause und Zusammenfassung
vorhanden, die Punkte der Zusammenfassung stehen in der Textfassung, die
Musterlösung der Produktionsmappe wird wörtlich gesprochen — und die
Sprecheraufnahme passt Zeile für Zeile zum Sprechertext.

### 3.2 `prompt-studio`

| Feld | Inhalt |
|---|---|
| `bausteine` | 3–8 Bausteine: `key`, `label`, `leitfrage`, `erklaerung`, wahlweise bis zu drei `regeln` |
| `kriterien` | 2–6 Kriterien der Vergleichsmatrix: `key`, `label`, `frage` |
| `fall` | der Praxisfall: `titel`, `lage`, `naiv` (der ungeübte Auftrag), `texte` je Baustein, `variablen` (`name`, `label`, `wert`), `offeneFragen` (`text`, `geklaertDurch`, `geraten`) |
| `vergleiche` | 3–6 Fälle, je 2–4 `fassungen`: `name`, `texte` je Baustein, `ausgabe`, `herkunft`, `hinweise` je Kriterium |
| `eigener` | `anleitung` und `grenzen` für den eigenen Prompt |

**Regeln** sind bewusst grob und jede hat ihren Hinweistext:
`zahl` (im Text steht eine Zahl), `ausschluss` (ein Wort wie „kein“, „nicht“,
„ohne“), `frage` (ein Fragezeichen). Gewertet wird der Text mit gefüllten
Platzhaltern. Das Studio versteht nicht, was jemand schreibt, und sagt das
auch.

**Herkunft** jeder vorbereiteten Ausgabe, eine von zwei Formen:

```json
{ "art": "synthetisch", "datum": "2026-12-11", "hinweis": "Redaktionell geschriebenes Beispiel …" }
{ "art": "modell", "modell": "<Modell und Version>", "datum": "2026-12-01", "prompt": "<der Prompt im Wortlaut>" }
```

Eine Modellausgabe ohne Modell, Datum oder Prompt wird abgewiesen. Erzeugt
wird sie einmal bei der Produktion; im Betrieb ruft nichts ein Modell auf.

Platzhalter schreibt man als `{{name}}` — dieselbe Schreibweise wie in der
Prompt Library.

### 3.3 `workflow-lab`

| Feld | Inhalt |
|---|---|
| `welt` | `firma` und `hinweis` (dass die Firma erfunden ist) |
| `felder` | die Datenfelder des Szenarios: `key`, `label`, `art` (`text`, `zahl`) |
| `aktionen` | simulierte Aktionen: `key`, `label`, `pflicht` (Felder, ohne die sie fehlschlägt), `ergebnis` (Protokolltext mit `{{feld}}`) |
| `schritte` | wahlweise: Teilschritte, die in einem echten Ablauf ein Sprachmodell erledigen würde — `key`, `label`, `braucht` (Felder, die ein früherer Schritt geliefert haben muss), `liefert`, wahlweise `hinweis` (Pflichthinweis, wenn das Ergebnis wie eine Modellausgabe aussieht) |
| `testfaelle` | `id`, `titel`, `daten`; wahlweise `vorbereitet` (`kategorie` und `sicherheit` für „Einordnen“; `schritte`: je Teilschritt die Werte, die er für diesen Testfall liefert), `freigabe`, `stoerung` (`aktion`, `fehlversuche`, wahlweise `wirkt`) |
| `stufen` | 1–8 Stufen: `titel`, `einfuehrung`, `auftrag`, `palette` (erlaubte Schrittarten), `start` (Ablauf), `testfaelle` (in dieser Reihenfolge; der erste ist vorausgewählt), `erwartet`, `aufloesung` (`text`, `workflow`), wahlweise `tipp`, `erweitert`, `zeiten`, `zeitziel`, `vergleich` |

**Störungen.** `stoerung` lässt eine Aktion die ersten Male nicht antworten.
Ohne `wirkt` passiert dabei nichts; mit `wirkt: true` wird die Aktion
ausgeführt, nur die Bestätigung bleibt aus. Wiederholt ein Ablauf dann
blind, legt er doppelt an — das Ergebnis des Laufs heißt `doppelt`. Ist die
Aktion auf `einmalJe` gestellt, sieht sie vor jedem neuen Versuch nach und
verknüpft, was schon da ist.

**Zeiten.** Mit `zeiten: true` wird die Stufe zur Prozesskarte: Jeder
Schritt außer dem Auslöser bekommt `minutenWarten` (Wartezeit davor) und
`minutenAktiv` (Bearbeitung), der Lauf zählt beides zur Durchlaufzeit
zusammen. `vergleich` (`titel`, `gesamt`, `aktiv`) stellt einen festen Wert
daneben, zum Beispiel den Ist-Prozess. `zeitziel` (`gesamtBis`, `gesamtAb`,
`aktivBis`, `aktivAb`, in Minuten) ist das Ziel der Stufe; angezeigt und
abgeglichen wird es nur bei eingeschalteter Selbstkontrolle.

`erweitert: true` zeigt die Einstellungen gegen Dubletten und
Zeitüberschreitung auch in Stufen mit kleiner Palette (sonst erst ab fünf
Schrittarten).

Ein Ablauf (`start`, `aufloesung.workflow`) besteht aus `knoten` und
`kanten`. Acht Schrittarten:

| `art` | Ausgänge | Einstellungen |
|---|---|---|
| `trigger` | `weiter` | — |
| `transform` | `weiter` | `zuordnungen`: `ziel`, `quelle`; mit `fest: true` ist die Quelle ein Text mit `{{feld}}` |
| `klassifikation` | `weiter` | `zielfeld`; schreibt das vorbereitete Ergebnis des Testfalls — es rechnet kein Modell |
| `ki` | `weiter`, `fehler` | `schritt`: Schlüssel eines Teilschritts. Schreibt dessen vorbereitete Werte ins Datenpaket — es rechnet kein Modell. Fehlt ein Feld aus `braucht`, schlägt der Schritt fehl: Sein Zwischenergebnis hat noch niemand geliefert |
| `bedingung` | `ja`, `nein` | `feld`, `operator`, `wert` |
| `aktion` | `weiter`, `fehler` | `aktion`; wahlweise `einmalJe` (Schutz vor Dubletten), `wiederholungen` |
| `freigabe` | `freigegeben`, `abgelehnt` | `wer` |
| `fehler` | — | fängt einen Fehler ab |

`erwartet` nennt je Testfall das Ergebnis: den Schlüssel einer Aktion oder
`fehler`, `abgefangen`, `wartet`, `schon_erledigt`, `nichts`, `doppelt`.
Wahlweise mit `daten` (`feld`, `wert`): Dann muss am Ende des Laufs
zusätzlich dieses Feld diesen Wert haben — für Abläufe, in denen dieselbe
Aktion Verschiedenes ablegen kann. Eine Stufe, in der nur beobachtet wird,
lässt `erwartet` leer. Der Test `tests/lernen.ts` verlangt von jeder
Lektionsdatei: Start und Auflösung jeder Stufe sind lauffähig; hat die Stufe
ein `erwartet` oder ein `zeitziel`, verfehlt der Startzustand es und die
Auflösung trifft es vollständig.

Geprüft wird außerdem: Jedes Pflichtfeld einer Aktion und jedes Feld eines
Teilschritts ist ein Feld des Szenarios; jeder genannte Testfall und jeder
genannte Teilschritt existiert; vorbereitete Werte gehören zu Feldern, die
der Teilschritt liefert; jedes erwartete Ergebnis ist eine Aktion oder ein
Laufende.

### 3.4 `prompt-test` — der Prüfstand

Mehrere Fassungen eines Prompts gegen mehrere Testfälle. Wer lernt, urteilt
selbst je Feld: besteht oder besteht nicht. Die Seite zählt die eigenen
Urteile und zeigt Regressionen — Fälle, die eine Fassung bestand und ihre
Nachfolgerin nicht mehr.

| Feld | Inhalt |
|---|---|
| `aufgabe` | was der Prompt leisten soll |
| `varianten` | 2–5 Fassungen in der Reihenfolge ihrer Entstehung: `id`, `name`, `prompt`, wahlweise `aenderung` |
| `faelle` | 2–8 Testfälle: `id`, `titel`, `eingabe`, `erwartet`, wahlweise `warum` (erscheint mit der Auflösung) |
| `ausgaben` | je Paar aus Fassung und Testfall eine vorbereitete Antwort: `variante`, `fall`, `text`, `besteht` und `begruendung` (das Urteil der Redaktion, erscheint mit der Auflösung) |
| `herkunft` | eine Angabe für alle Antworten, in derselben Form wie im Prompt Studio |
| `schritte` | 1–4 Schritte: `id`, `titel`, `kurz`, `einfuehrung`, `auftrag`, `aufloesung`, wahlweise `tipp`; `varianten` und `faelle` wählen aus, was der Schritt zeigt |
| `eigene` | `einfuehrung`, `auftrag`, `grenzen`, wahlweise ein `beispiel` (`eingabe`, `erwartet`) für eigene Testfälle |

Geprüft wird: keine doppelte Fassung, kein doppelter Testfall; jede Ausgabe
gehört zu einer Fassung und einem Testfall; für jedes Paar, das ein Schritt
zeigt, gibt es eine Ausgabe. Ob die eigenen Urteile mit denen der Redaktion
übereinstimmen, zeigt die Seite nur bei eingeschalteter Selbstkontrolle.
Eigene Testfälle haben keine Antworten — hier antwortet kein Modell; das
Testprotokoll (Markdown) lässt dafür Spalten für Ergebnis, Modell und Datum.

### 3.5 `llm-explorer`

Ein Zählmodell über einem kleinen Übungstext, das im Browser rechnet: Tokens,
Kontextfenster, Verteilung über das nächste Token, Ziehen mit Temperatur
und Seed. Es ist kein Sprachmodell und ruft keines auf.

| Feld | Inhalt |
|---|---|
| `hinweis` | die Abgrenzung zum echten Sprachmodell; steht dauerhaft über der Bühne |
| `korpus` | 12–200 Sätze: der Übungstext, aus dem gezählt wird |
| `teile` | Wortteile für den vereinfachten Tokenizer (für Wörter, die im Übungstext nicht vorkommen) |
| `fuellwoerter` | Wörter ohne Thema (der, und, für …): Sie verschieben keine Verteilung |
| `beispiel` | `text` (der Satzanfang), `zusatz` (ein Satz, der sich davor einschalten lässt), `tokenprobe` (der Text der ersten Station) |
| `fenster` | `start` und `max` des Kontextfensters in Tokens |
| `seed` | Startwert des Zufalls |
| `abschnitte` | für `tokens`, `kontext`, `verteilung`, `sampling` je `einfuehrung`, `auftrag`, `aufloesung`, wahlweise `tipp` |

Wie gerechnet wird: Gezählt wird, welches Token auf die letzten ein bis
zwei folgt und welche Tokens im selben Satz stehen wie die Inhaltswörter im
Fenster; beides wird verrechnet und auf 1 gebracht. Die Temperatur
potenziert jede Wahrscheinlichkeit mit 1/T und normiert neu; bei 0 bleibt
das Maximum. Derselbe Seed ergibt dieselbe Folge. Was außerhalb des
Fensters liegt, zählt nicht.

Wer den Übungstext ändert, ändert die Zahlen. Der Test `tests/lernen.ts`
hält fest, was die Lektion 01.05 behauptet: welche drei Fortsetzungen vorn
liegen, dass der Zusatz die Reihenfolge dreht und ab welcher Fenstergröße
er wirkungslos ist. Schlägt er nach einer Änderung fehl, stimmen Übungstext
und Auflösungstexte nicht mehr zusammen.

### 3.6 `vorlagen` — die Vorlagenbibliothek

Von mehreren Fassungen derselben Vorlage zur Vorlagenkarte und zu einer
eigenen kleinen Bibliothek.

| Feld | Inhalt |
|---|---|
| `kategorien` | 2–8 Kategorien, aus denen eine Karte wählt |
| `fassungen` | 2–4 Fassungen, wie sie verstreut liegen: `von`, `ort`, `text`, `auffaellig` (erscheint mit der Auflösung) |
| `muster` | die Musterkarte: `kennung` (Form `P-01`), `titel`, `kategorie`, `zweck`, `text` mit `{{Platzhaltern}}`, `variablen` (`name`, `beschreibung`, `beispiel`), `abnahme` (`titel`, `werte` je Variable, `erwartung`) |
| `aenderung` | ein Änderungsvorschlag zur Musterkarte: `von`, `text`, `begruendung` |
| `ziel` | so viele vollständige eigene Karten sind das Ziel (Standard 3) |
| `schritte` | für `fassungen`, `karte`, `aenderung`, `bibliothek` je `einfuehrung`, `auftrag`, `aufloesung`, wahlweise `tipp` |
| `grenzen` | was die Bibliothek nicht kann |

Geprüft wird: Die Kategorie der Musterkarte steht in der Liste; der
Abnahmetest nennt nur Variablen der Karte. Die Seite prüft an eigenen
Karten, ob etwas fehlt (Kennung, Titel, Kategorie, Zweck, Prompt,
Beschreibung der Variablen, Abnahmetest). Sie führt keine Vorlage aus.
Eigene Karten liegen im Lernstand der Lektion (höchstens 12 Karten mit je
10 Versionen) und lassen sich als Markdown oder JSON mitnehmen oder einzeln
in die Prompt Library legen.

### 3.7 `rechner`

Eingaben, Kennzahlen mit Formel und sichtbarem Rechenweg, vorbereitete
Szenarien, Annahmen. Für Lektionen, in denen etwas ausgerechnet und die
Rechnung an einer Annahme geprüft wird (14.03, 07.08, 02.08) — oder eine
Einstufung mit offener Gewichtung entsteht (14.01).

| Feld | Inhalt |
|---|---|
| `hinweis` | was diese Rechnung nicht ist — steht dauerhaft über dem Rechner („keine Prognose“, „keine Preisauskunft“) |
| `eingaben` | 2–16 Größen: `key`, `label`, `einheit`, `min`, `max`, `schritt`, `wert` (Ausgangswert), wahlweise `hilfe` und `stufen` (je Wert von `min` bis `max` eine Beschriftung — „nicht belegt“, „wiederholbar“ …) |
| `kennzahlen` | 1–16 Ergebnisse in Rechenreihenfolge: `key`, `label`, `einheit`, `formel`, `nachkomma`, `erklaerung`, wahlweise `ohneWert` (der Satz, der statt einer Zahl steht, wenn sich nichts rechnen lässt) und `betont` |
| `annahmen` | 1–8 Sätze: worauf die Rechnung beruht |
| `szenarien` | 2–6 vorbereitete Lagen zum Laden: `id`, `titel`, `beschreibung`, `werte` je Eingabe |
| `vergleiche` | bis zu vier Balkenbilder: `kennzahl`, `titel`, wahlweise `gut` (`hoch` oder `niedrig` — der beste Wert wird grün) |
| `profil` | wahlweise: `titel` und 2–8 `eingaben`, die als Balken untereinander stehen; der niedrigste Wert ist markiert — für Einstufungen, bei denen das Muster mehr sagt als der Durchschnitt (14.01) |
| `schritte` | 1–4 Schritte mit `einfuehrung`, `auftrag`, `aufloesung`, wahlweise `tipp`; `fokus` nennt die Eingaben und Kennzahlen, die der Schritt hervorhebt |

**Formeln.** Eine Formel ist nur Rechnen: Zahlen (mit Punkt als
Dezimalzeichen), Namen von Eingaben und von Kennzahlen, die weiter oben
stehen, `+ - * /`, Klammern, Vergleiche (`> < >= <= == !=`) und sechs
Funktionen: `min(a, b, …)`, `max(a, b, …)` (zwei oder mehr Angaben),
`wenn(bedingung, dann, sonst)`, `runde(x)`, `auf(x)`, `ab(x)`. Das Wort `leer` steht für „nicht
berechenbar“. Mehr gibt es nicht — eine Formel kann nichts aufrufen, nichts
lesen und nichts verändern; sie wird von einem eigenen kleinen Leser
verstanden, nicht als Programm ausgeführt.

```json
{ "key": "amortisation", "label": "Rechnerische Amortisation", "einheit": "Monate",
  "formel": "wenn(netto > 0, start / netto, leer)", "nachkomma": 1,
  "ohneWert": "Der Start amortisiert sich rechnerisch nicht: Nach dem Betrieb bleibt nichts übrig.",
  "erklaerung": "Einmalige Einrichtung geteilt durch den monatlichen Gegenwert — nur, wenn der über null liegt." }
```

Was sich nicht rechnen lässt, ist kein Wert und keine Null: Eine Division
durch null, ein fehlender Wert oder `leer` ergeben „nicht berechenbar“ und
stecken alles an, was darauf aufbaut. An der Stelle steht dann der Satz aus
`ohneWert`. Neben jedem Ergebnis steht sein Rechenweg in den Zahlen von
jetzt („100 × 3 ÷ 60“).

Geprüft wird beim Einlesen: Jede Formel ist lesbar; sie nennt nur Eingaben
und frühere Kennzahlen (so gibt es keinen Kreis); Namen sind eindeutig und
keine Funktionsnamen; Ausgangswerte und Szenarien liegen im Bereich ihrer
Eingabe; `stufen` beschriften jeden Wert genau einmal; `vergleiche`,
`profil` und `fokus` nennen nur, was es gibt.

Eingaben nimmt die Seite mit Komma oder Punkt an („3,5“, „1.900,50“),
bringt sie in den erlaubten Bereich und sagt es, wenn sie dabei etwas
geändert hat. Die Rechnung lässt sich als Markdown-Datei mitnehmen:
Eingaben, Ergebnisse mit Rechenweg, Annahmen und der Satz, dass sie keine
Prognose ist.

**Der Test als Sicherung.** `tests/lernen.ts` rechnet für jede
Rechner-Lektion nach, was ihre Auflösungstexte behaupten — bei 14.03 etwa
fünf Stunden, 150 Euro, 90 Euro, drei Monate und das Minus von 10 Euro bei
vier Minuten Prüfung. Wer eine Zahl in der Datei ändert, ohne den Text
anzupassen, sieht den Test scheitern.

### 3.8 `matrix` — die Bewertungsmatrix

Mehrere Möglichkeiten nach gewichteten Kriterien bewerten und reihen: Noten
von 1 bis 5 je Kriterium, Gewichte von 0 bis 5, daraus Punkte von 0 bis 100,
eine Rangfolge mit Begründung und eine Probe, wie fest die Spitze steht. Für
Lektionen, in denen etwas priorisiert und die Priorisierung an ihrer
Gewichtung geprüft wird (14.02).

| Feld | Inhalt |
|---|---|
| `hinweis` | was diese Bewertung nicht ist — steht dauerhaft über der Matrix („keine Prognose und keine Entscheidung“) |
| `kriterien` | 2–6 Kriterien: `key`, `label`, `richtung` (`hoch`: eine hohe Note ist gut; `niedrig`: eine niedrige — Aufwand, Risiko), `gewicht` am Anfang (0–5), `frage`, wahlweise fünf `stufen` (wofür jede Note steht) |
| `kandidaten` | 2–6 Einträge: `id`, `titel`, `beschreibung`, `werte` (je Kriterium eine Note von 1 bis 5), `belege` (je Kriterium der Satz, auf den sich die Note stützt), `annahmen` (die Kriterien, deren Note nicht belegt ist) |
| `eigene` | wie viele eigene Einträge Lernende anlegen dürfen (0–3, sonst 1) |
| `bild` | wahlweise: `titel` und zwei Kriterien `x` und `y` — die Einträge als Punkte auf zwei Achsen |
| `szenarien` | 2–6 vorbereitete Lagen: `id`, `titel`, `beschreibung`, wahlweise `gewichte` und `werte` je Eintrag — jede nennt nur, was vom Anfang abweicht |
| `grenzen` | 1–8 Sätze: was eine solche Bewertung nicht leisten kann — stehen unter der Matrix und im Export |
| `schritte` | 1–4 Schritte mit `einfuehrung`, `auftrag`, `aufloesung`, wahlweise `tipp`; `fokus` nennt die Kriterien und Einträge, die der Schritt hervorhebt |

**Die Rechnung.** Jede Note wird auf 0 bis 1 gebracht — bei `richtung:
"niedrig"` umgekehrt —, mit dem Gewicht ihres Kriteriums multipliziert, und
die Summe durch die Summe der Gewichte geteilt: Das ergibt 0 bis 100 Punkte.
Verglichen wird, was man sieht — die auf ganze Punkte gerundete Zahl;
gleiche Punkte teilen sich den Rang. Hat kein Kriterium Gewicht, gibt es
keine Punktzahl: Dann steht da ein Satz, keine Rangfolge mit Nullen.

**Die Begründung.** Zu jedem Platz steht, bei welchen Kriterien der Eintrag
die meisten Punkte holt und bei welchen er die meisten liegen lässt — bei
Gleichstand alle, damit die Begründung nicht an der Reihenfolge der
Kriterien hängt.

**Die Probe.** Für jedes Kriterium rechnet die Matrix zweimal neu: einmal
ohne dieses Kriterium, einmal mit doppeltem Gewicht. Liegt in einem der
beiden Fälle jemand anderes vorn als jetzt, „hängt die Spitze an diesem
Kriterium“. So wird sichtbar, dass eine Rangfolge keine Eigenschaft der
Einträge ist, sondern aus der Gewichtung entsteht.

**Belege und Annahmen.** Jede Note braucht ihren Beleg oder die Kennzeichnung
als Annahme — das prüft der Test für jede Matrix-Lektion. Ändert jemand eine
Note, gilt der Beleg der Vorlage dafür nicht mehr: Die Karte sagt „geändert
— deine Einschätzung“, und so steht es auch im Export.

**Eigene Einträge.** Die Bezeichnung eines eigenen Eintrags ist freier Text
(höchstens 60 Zeichen). Sie wird angezeigt und exportiert, aber nie
ausgewertet; gerechnet wird nur mit den Noten.

**Der Export** ist eine Markdown-Datei: Gewichtung mit Anteilen, Rangfolge
mit Punkten, Begründung und Noten samt Beleg oder Kennzeichnung, die Probe,
die Liste der Annahmen und die Grenzen.

Geprüft wird beim Einlesen: Kriterien und Einträge sind eindeutig benannt;
jeder Eintrag hat für jedes Kriterium eine Note und nennt kein unbekanntes;
`stufen` sind genau fünf; `bild` nennt zwei verschiedene Kriterien;
Szenarien und `fokus` nennen nur, was es gibt. Der Test verlangt außerdem,
dass der Anfangszustand eines der Szenarien ist — damit die Oberfläche von
Beginn an ein Szenario als geladen zeigt.

**Der Test als Sicherung.** `tests/lernen.ts` rechnet für 14.02 nach, was
die Auflösungstexte behaupten: 200, 60 und 30 Minuten; 100, 25 und 0 Punkte
nach Minuten allein; der Gleichstand von 63 zu 63 bei vier Kriterien; 70 zu
55 und 65 zu 60 bei doppeltem Gewicht; 75 zu 63 und 63 zu 50 je nach der
einen ungemessenen Note.

### 3.9 `workspace` — die Arbeitsmappe

Ein Dokument aus Bereichen, das Lernende ausfüllen: ein Tagesplan, ein
Einarbeitungsplan, ein Briefing. Regeln prüfen den Stand und sagen in ganzen
Sätzen, was nicht aufgeht; ein Zeitplan zeigt Einträge mit Beginn und Dauer
als Blöcke über der Uhr. Für Lektionen, an deren Ende ein Arbeitsdokument
zum Mitnehmen steht (04.02, 04.07, 05.06, 06.06, 07.03, 09.04, 12.05,
15.02, 15.04).

| Feld | Inhalt |
|---|---|
| `hinweis` | was diese Mappe nicht ist — steht dauerhaft über der Bühne |
| `bereiche` | 1–6 Bereiche: `id`, `titel`, wahlweise `beschreibung`, `art` (`liste`: beliebig viele Einträge; `karte`: genau einer), wahlweise `eintrag` (wie ein Eintrag heißt) und `hoechstens`; dazu 1–8 `felder` |
| `felder` | je Feld `key`, `label` (höchstens 40 Zeichen — die ganze Frage gehört in `hilfe`), `art`, wahlweise `pflicht`, `hilfe`, `platzhalter`, `einheit`, `min`, `max`, `schritt`, `optionen` |
| `anfang` | der Stand, mit dem die Lektion beginnt: je Bereich seine Einträge |
| `regeln` | bis zu 24 Regeln, jede mit `id`, `bereich`, `meldung` und wahlweise `stufe` (`fehler` oder `hinweis`) — Arten siehe unten |
| `groessen` | Zahlen aus dem Stand: `anzahl` oder `summe` eines Feldes, wahlweise nur für Einträge, auf die `wenn` zutrifft, oder nur für eingeplante (`geplant`) |
| `fest` | feste Werte für Formeln — etwa die Länge des Zeitfensters |
| `kennzahlen` | bis zu acht Kennzahlen mit Formel wie im Rechner (3.7); sie dürfen Größen, feste Werte und frühere Kennzahlen nennen |
| `zeitplan` | wahlweise: `titel`, `bereich`, `start`, `dauer`, `name`, `von`, `bis`; dazu `puffer` (Minuten und Bedingung — steht schraffiert hinter dem Block) und `farbe` (ein Feld und je Wert einer der vier Töne) |
| `leiste` | wahlweise: `titel`, `bereich`, `feld` (eine Zahl), `name`, `von`, `bis`, `einheit` — die Einträge als nummerierte Punkte auf einer Leiste, etwa Entscheidungen nach Wochen |
| `gueltigkeit` | wahlweise: `titel`, `stich` (Bereich und Feld des Stichwerts — eine Karte, ein Auswahlfeld) und 1–3 `reihen` mit `bereich`, `von`, `bis`, wahlweise `name` und `stuetzt` (ein Haken: „Darauf stützt sich die Antwort“) — je Eintrag ein Balken von „gilt ab“ bis „gilt bis“, eine Marke am Stichwert |
| `belege` | wahlweise: `titel`, `bereich`, `feld`, `name` (die Einträge, die gestützt werden — etwa Hypothesen mit ihrem Code), `in` (`bereich`, `feld`, `name`, wahlweise `quelle` — die Belege, etwa Aussagen mit Code, Wortlaut und Gespräch), `mindestens` und wahlweise `quellen` (ab wann ein Eintrag als gestützt gezeichnet wird) — je Eintrag die Belege mit demselben Wert |
| `tafel` | wahlweise: `titel`, `bereich`, `feld` (ein Auswahlfeld), `name`, wahlweise `summe` (`feld` — eine Zahl —, `einheit`) und 2–5 `spalten` mit `id`, `titel`, wahlweise `beschreibung`, `werte` (die Möglichkeiten des Auswahlfelds, die in dieser Spalte liegen), wahlweise `hoechstens` (Obergrenze der Summe) und `leer` (was dasteht, solange nichts darin liegt) — die Einträge einer Liste, in Spalten gelegt |
| `marke` | wahlweise: `titel`, `name` und wahlweise `zeile` (je Bereich und Feld einer Karte), `farben` (`bereich`, `hinter`, `text`, `akzent` — drei Farbfelder), wahlweise `schrift` (`bereich`, `kopf`, `text` — zwei Auswahlfelder), `proben` (`bereich`, `feld`, wahlweise `name` — Texte, die auf der Karte stehen) und `woerter` (eine Wortliste, deren Treffer in den Proben markiert werden) — die Marke als Karte in ihren Farben und Schriften |
| `szenarien` | 2–6 vorbereitete Stände, jeder vollständig |
| `grenzen` | 1–8 Sätze: was eine solche Mappe nicht leisten kann |
| `export` | `datei` (Name der Markdown-Datei) und `knopf` (seine Beschriftung); wahlweise `druck` mit `datei` (Name einer HTML-Datei) und `knopf` — eine zweite Fassung zum Drucken |
| `schritte` | 1–4 Schritte mit `einfuehrung`, `auftrag`, `aufloesung`, wahlweise `tipp`; `fokus` nennt die Bereiche, die der Schritt hervorhebt |

**Feldarten.** `text` (ein kurzer Text ohne Zeilenumbruch, bis 160 Zeichen
— das Feld bricht um und wächst mit, statt einen Satz abzuschneiden), `lang` (mehrere
Zeilen, bis 1.200), `zahl`, `wahl` (aus `optionen`), `zeit` (HH:MM), `datum`
(JJJJ-MM-TT; den 30. Februar gibt es nicht), `haken`, `farbe` (`#rrggbb`).
Was nicht in die Art
seines Feldes passt, wird leer — nie ein Fehler. Freie Texte werden
angezeigt und exportiert, aber nie bewertet. Die eine Ausnahme ist
mechanisch und steht dann unter der Prüfung: Die Regel `woerter` sucht in
einem Text nach den Wörtern einer Liste, die in der Mappe selbst steht.

**Regelarten.**

| `art` | Prüft | Eigene Felder |
|---|---|---|
| `braucht` | Einträge, auf die `wenn` zutrifft, haben `feld` ausgefüllt — oder, wenn genannt, stattdessen `oder` („gilt ab“ oder „gilt bis“) | `feld`, wahlweise `oder`, `wenn` |
| `stuetze` | Einträge, auf die `wenn` zutrifft, haben genug Belege in einem anderen Bereich: Einträge dort, deren Feld denselben Wert trägt — und, wenn verlangt, aus genug verschiedenen Quellen. Ein Eintrag ohne Wert wird nicht gemeldet | `feld`, `in` (`bereich`, `feld`, wahlweise `quelle` und `nur`), `mindestens`, wahlweise `quellen`, `name`, `wenn` |
| `anzahl` | wie viele Einträge es gibt (auf die `wenn` zutrifft) | `mindestens` und/oder `hoechstens`, wahlweise `wenn` |
| `summe` | die Summe eines Zahlenfeldes | `feld`, `mindestens` und/oder `hoechstens`, wahlweise `wenn` |
| `eindeutig` | kein Wert kommt doppelt vor (Groß- und Kleinschreibung zählt nicht) | `feld` |
| `zeitplan` | Blöcke liegen im Fenster, überschneiden sich nicht, und zwischen zwei Blöcken, auf die `pufferWenn` zutrifft, liegt der Puffer | `start`, `dauer`, `name`, wahlweise `von`, `bis`, `puffer`, `pufferWenn` |
| `zeitfenster` | Einträge, auf die `wenn` zutrifft, beginnen frühestens um … und enden spätestens um … | `start`, `dauer`, `name`, `wenn`, `fruehestens` und/oder `spaetestens` |
| `frist` | ein eingeplanter Eintrag endet vor der Uhrzeit in seinem Feld `frist` | `start`, `dauer`, `name`, `frist` |
| `kontrast` | zwei Farben eines Eintrags stehen im Verhältnis von mindestens … zu 1 (Formel der WCAG 2); fehlt eine Farbe, schweigt die Regel | `vorder`, `hinter`, `mindestens` (1–21), wahlweise `wenn` |
| `woerter` | ein Text gegen eine Wortliste aus einem anderen Bereich: `verboten` meldet jedes Wort der Liste, das im Text vorkommt; `verlangt` meldet einen Text, in dem keines vorkommt | `feld`, `modus`, `liste` (`bereich`, `feld`, wahlweise `genau` und `nur`), wahlweise `name`, `wenn` |
| `gilt` | Einträge, auf die `wenn` zutrifft, gelten am Stichwert: Er liegt zwischen `von` und `bis` des Eintrags; ein leeres Ende ist offen | `von`, `bis`, `stich` (Bereich und Feld), wahlweise `name`, `wenn` |

Wo eine Meldung steht: rechts in der Prüfung jede; am Eintrag die, die ihn
allein betrifft. Eine Meldung von `anzahl` oder `summe`, die mehrere
Einträge zugleich betrifft, steht einmal unter der Liste des Bereichs und
nennt die Einträge; an ihnen selbst bleibt die Markierung.

Eine Bedingung (`wenn`) nennt ein Feld und, was für es gelten soll: `ist`,
`nicht` oder `gefuellt`; mit `und` kommt eine zweite Bedingung an ein
weiteres Feld dazu (tiefer geht es nicht). Pflichtfelder sind Regeln, die
niemand schreiben muss. Bei `zeitplan`, `zeitfenster` und `frist` nennt
jeder Befund die betroffenen Blöcke mit Namen und Uhrzeit, bei `gilt` den
Eintrag und sein Ende oder seinen Anfang („gilt nur bis Mai“), gefolgt von
der `meldung`; bei den übrigen steht die `meldung` der Regel.

**Belege.** Die Regel `stuetze` und das Bild `belege` verbinden zwei
Bereiche über einen gemeinsamen Wert — etwa den Code, den eine Aussage
trägt und auf den sich eine Hypothese stützt. Gezählt werden die Einträge
mit demselben Wert und, wenn ein Feld für die Quelle genannt ist, die
verschiedenen Quellen darunter: Zwei Aussagen derselben Person sind zwei
Belege aus einer Quelle. Der Befund nennt beides („hat einen Beleg aus
einer Quelle“), gefolgt von der `meldung`. Sind beide Felder Auswahlfelder,
brauchen sie dieselben Möglichkeiten. Das Bild zeigt je Eintrag seine
Belege mit Quelle — grün gefasst, wenn es genug sind, gelb, wenn es zu
wenige sind —, dazu Werte, zu denen es Belege gibt, aber keinen Eintrag,
und wie viele Belege noch keinen Wert tragen. Ob ein Wert zu einem Beleg
*passt*, prüft niemand: Die Mappe zählt, was zugeordnet ist. Das gehört in
die `grenzen` der Lektion.

**Tafel.** Das Bild `tafel` legt die Einträge einer Liste nach dem Wert
eines Auswahlfelds in Spalten. Eine Spalte nimmt einen oder mehrere Werte
auf, und ein Wert darf in mehreren Spalten stehen — so liegt, was
„dauerhaft“ gespeichert ist, zugleich unter „heute im Kontext“ und unter
„im nächsten Vorgang“. Jede Möglichkeit des Felds braucht mindestens eine
Spalte; sonst verschwände ein Eintrag von der Tafel, und die Datei wird
abgelehnt. Mit `summe` zählt jede Spalte ein Zahlenfeld zusammen; hat sie
dazu `hoechstens`, steht ein Balken da, und über der Grenze wird die Spalte
rot. Das Bild selbst meldet nichts: Soll die Überschreitung ein Befund
sein, braucht es eine Regel `summe` mit derselben Grenze. Einträge, an
denen die Prüfung etwas findet, sind auf der Tafel gefasst wie ihr Befund
(rot für Fehler, gelb für Hinweise); was noch keinen Wert hat, steht
darunter als „noch nicht zugeordnet“. Die Tafel steht auch im Dokument zum
Mitnehmen und in der Druckfassung.

**Gültigkeit.** Der Stichwert steht im Feld einer Karte — etwa der Monat,
nach dem gefragt wird. `von`, `bis` und der Stichwert brauchen dieselbe
Skala: Auswahlfelder mit denselben Möglichkeiten in derselben Reihenfolge
(verglichen wird nach der Reihenfolge), Zahlen, Uhrzeiten oder Daten. Ein
Eintrag ganz ohne `von` und `bis` hat keine Gültigkeit: Die Regel `gilt`
meldet ihn nicht — dafür gibt es `braucht` mit `oder`. Ohne Stichwert
schweigt die Regel. Das Bild (`gueltigkeit`) verlangt ein Auswahlfeld als
Skala; es zeigt, was am Stichwert gilt (grün), was nicht (blass) und worauf
sich die Antwort trotzdem stützt (rot), und nennt dasselbe in Sätzen.

Ein Eintrag ohne Beginn oder Dauer ist nicht eingeplant: Er steht nicht im
Zeitplan und stört ihn nicht — die Liste darunter nennt ihn.

**Kontrast.** Gerechnet wird nach der Formel der WCAG 2: die relative
Helligkeit beider Farben, dann (heller + 0,05) : (dunkler + 0,05) — von 1
(gleich) bis 21 (Schwarz auf Weiß). Die Schwellen setzt die Lektion; üblich
sind 4,5 für Fließtext und 3 für Bedienelemente (WCAG 2.2, Kriterien 1.4.3
und 1.4.11). Angezeigt wird abgerundet auf eine Stelle, damit „4,5:1“ nie
dasteht, wenn es knapp darunter liegt. Als Größe (`art: kontrast`, mit
`feld` und `gegen`) geht der Kontrast auch in Kennzahlen ein; solange eine
Farbe fehlt, ist er 0.

**Wortlisten.** Die Liste steht in einem Bereich der Mappe und gehört damit
zum Dokument: Lernende sehen sie, ändern sie und nehmen sie mit. Gesucht
werden ganze Wörter und Wendungen — „beste“ trifft „die beste Lösung“,
nicht „Bestellung“; Umlaute zählen als Buchstaben. Groß- und
Kleinschreibung zählt nur bei Einträgen, deren Haken (`genau`) gesetzt ist
— sonst träfe „Sie“ jedes „sie“. Überlappende Treffer zählen einmal, die
längere Wendung gewinnt. Mit `nur` nimmt eine Regel bloß einen Teil der
Liste (etwa die Einträge einer Art). Leere Texte und eine leere Liste
meldet die Regel nicht: Ohne Liste wird nichts geprüft. Die Suche zählt
Treffer; sie versteht keinen Satz. Das gehört in die `grenzen` der Lektion.

**Die Markenkarte** zeigt Name, Zeile und Proben in den Farben und
Schriften der Mappe und markiert die Treffer der Wortliste; darunter stehen
die beiden Kontraste. Schriften sind Auswahlfelder, deren Möglichkeiten aus
einer festen Liste stammen — `Serifenlos`, `Serife`, `Schreibmaschine` —,
drei Familien, die jedes Gerät mitbringt. Es wird nichts nachgeladen; eine
andere Schrift lehnt das Schema ab. Das Muster zeigt die gewählten Farben,
wie sie sind, auch zu blasse — was es zeigt, steht daneben als Text in den
Farben der Oberfläche.

**Der Export** ist eine Markdown-Datei: jeder Bereich (Listen als Tabelle,
Karten als Aufzählung), die Kennzahlen, das Ergebnis der Prüfung und die
Grenzen. Die **Druckfassung** (`export.druck`) ist dasselbe als
eigenständige HTML-Datei: ohne Skript, ohne Bild, ohne fremde Quelle; jeder
Text ist maskiert; Farbfelder erscheinen als Farbfläche mit ihrem Wert. Hat
die Mappe eine Markenkarte, trägt die Seite deren Farben und Schriften —
nur geprüfte Farbwerte und die festen Schriftfamilien gelangen in den Stil.

Geprüft wird beim Einlesen: Bereiche, Felder, Regeln und Größen sind
eindeutig benannt; jede Regel nennt Felder, die es gibt und die von der
richtigen Art sind (Beginn ist `zeit`, Dauer ist `zahl`); Fenster enden nach
ihrem Anfang; Stichwert und Spanne haben dieselbe Skala; ein Kontrast steht
zwischen zwei Farbfeldern; eine Wortliste steht in einer Liste, ihr Feld ist
ein Text; die Markenkarte nennt Felder der richtigen Art; Formeln sind lesbar; `anfang` und Szenarien nennen nur
Bereiche und Felder, die es gibt. Der Test verlangt außerdem für jede
Mappen-Lektion: Der Anfang ist eines der Szenarien; mindestens ein Szenario
geht auf und mindestens eines nicht; kein vorbereiteter Wert wird beim
Einlesen verändert; die Textfassung nennt jede Grenze.

### 3.10 `szenario` — der verzweigte Fall

Ein vorbereiteter Fall, durch den Lernende sich entscheiden: ein
Verkaufsgespräch, eine Rechtefrage, ein Prozess mit zwei Fehlern. Der Fall
ist ein Netz aus Stationen; jede schildert eine Lage und bietet zwei bis
vier Möglichkeiten, jede Möglichkeit hat eine Folge, eine Begründung und
führt zur nächsten Station oder ans Ende. Für 08.04, 11.09, 13.03, 13.05 und 15.03.

| Feld | Inhalt |
|---|---|
| `hinweis` | was dieses Szenario nicht ist — steht dauerhaft über der Bühne |
| `groessen` | bis zu vier Größen, die sich unterwegs ändern: `key`, `label`, `start`, `min`, `max`, `gut` (`hoch` oder `niedrig`), wahlweise `erklaerung` |
| `zugarten` | bis zu acht Arten von Zügen: `key`, `label`, `ton` (`gut`, `neutral`, `heikel`) — die Marke an einer Entscheidung und die Zählung daneben |
| `vermerktitel`, `vermerk` | der Vermerk, der sich unterwegs füllt: sein Titel und bis zu sechs Felder mit `key` und `label` |
| `verlaeufe` | 2–4 Verläufe: `id`, `titel`, `beschreibung`, `start` (die erste Station) — derselbe Fall mit verschiedenen Ausgangslagen |
| `stationen` | 2–24 Stationen: `id`, `titel`, wahlweise `quelle` (wer spricht oder was vorliegt), `lage`, `frage` und 2–4 `moeglichkeiten` |
| `moeglichkeiten` | je Möglichkeit `id`, `text`, wahlweise `art` (eine Zugart), `wirkung` (Größe → Zuschlag oder Abzug, −5 bis 5), `folge`, `begruendung`, wahlweise `notiz` (bis zu drei Einträge für den Vermerk: `feld`, `text`), `weiter` (die nächste Station oder `null` für das Ende) |
| `ausgaenge` | 2–8 Ausgänge: `id`, `titel`, `text`, wahlweise `wenn` (bis zu vier Bedingungen). Der erste Ausgang, dessen Bedingungen alle zutreffen, gilt; der letzte hat keine |
| `grenzen` | 1–8 Sätze: was ein solches Szenario nicht leisten kann |
| `export` | `datei` (Name der Markdown-Datei) und `knopf` |
| `schritte` | 1–4 Schritte mit `einfuehrung`, `auftrag`, `aufloesung`, wahlweise `tipp` |

**Bedingungen eines Ausgangs.** Jede nennt genau eines: eine `groesse`,
eine `zugart` (wie oft sie gewählt wurde) oder `vermerk: true` (wie viele
Felder gefüllt sind) — dazu `mindestens` und/oder `hoechstens`. Ein Ausgang
ist eine Beschreibung dessen, wohin der Weg geführt hat, keine Note.

**Was die Oberfläche zeigt.** Links der Weg: Station für Station, mit der
eigenen Entscheidung, ihrer Folge und der Begründung. Welche Art von Zug
eine Möglichkeit ist, steht erst da, wenn entschieden ist — vorher würde es
die Antwort verraten. Nach der Entscheidung lassen sich die anderen
Möglichkeiten mit ihrer Begründung aufklappen. Rechts die Größen, der
Vermerk und die Züge. Jeder Schritt lässt sich zurücknehmen; der Weg lässt
sich als Markdown-Datei mitnehmen. Nach einer Entscheidung liegt der Fokus
auf der eben entschiedenen Station, nach „Zurück“ auf der wieder offenen.

**Nichts wird erzeugt.** Jede Lage, jede Folge und jede Begründung steht in
der Lektionsdatei. Kein Modell spielt die Gegenseite; freie Eingaben gibt
es nicht.

Geprüft wird beim Einlesen: Größen, Zugarten, Vermerkfelder, Verläufe,
Stationen und Ausgänge sind eindeutig benannt; jede Möglichkeit führt zu
einer Station, die es gibt, und nennt nur Größen, Zugarten und
Vermerkfelder, die es gibt; kein Weg führt im Kreis; jede Station ist von
einem Verlauf aus erreichbar; jeder Verlauf hat mindestens zwei Wege und
keinen mit mehr als elf Entscheidungen; jeder Weg endet mit einem Ausgang.
Der Test verlangt außerdem für jede Szenario-Lektion: Jeder Ausgang wird
von mindestens einem Weg erreicht; jede Zugart und jedes Vermerkfeld kommt
auf einem Weg vor; in jedem Verlauf gibt es einen Weg, auf dem der Vermerk
vollständig wird, und einen, auf dem er es nicht wird; die Textfassung
nennt jede Grenze.

### 3.11 `datenlabor` — die Tabelle und ihre Fragen

Eine kleine, erfundene Tabelle — und die Frage, was davon hinausgehen muss.
Lernende entscheiden je Spalte, ob sie mitgeht, und je Frage, ob sie
gestellt ist. Das Labor rechnet daraus, was hinausgeht, was sich damit
beantworten lässt und was unnötig mitgeht. Für Lektionen, in denen Daten vor
einer Weitergabe auf das Nötige gebracht werden (13.01). In einer zweiten
Form ist die Tabelle eine **Vorauswahl**: Kriterien lassen sich ein- und
ausschalten, und das Labor zählt, wer weiterkommt und wie die Quote je
Gruppe ausfällt (09.06) — siehe unten.

| Feld | Inhalt |
|---|---|
| `hinweis` | was dieses Labor nicht ist — steht dauerhaft über der Bühne |
| `tabellen` | 1–3 Tabellen: `id`, `titel`, `beschreibung`, `ziel` (wohin die Daten gehen sollen), `zeile` (wie eine Zeile heißt, Einzahl und Mehrzahl), 2–8 `spalten`, 2–12 `zeilen`, dazu entweder 1–4 `auswertungen` oder eine `auswahl` |
| `spalten` | je Spalte `key`, `label`, `art` (`text` oder `zahl`), wahlweise `merkmal` (`person`: eine Angabe zu einer Person; `vertraulich`), `einheit`, `erklaerung` |
| `zeilen` | je Zeile ein Wert je Spalte, in der Reihenfolge der Spalten — Zahlen als Zahl, alles andere als Text |
| `auswertungen` | die Fragen, die sich an die Tabelle stellen lassen: `id`, `kurz`, `frage`, `gruppe` (0–2 Spalten; keine heißt: eine einzige Zahl), `mass` (`anzahl` oder `summe`), bei Summen `feld`; wahlweise `eindeutig`, `vorzeichen`, `braucht`, `einheit`, `hinweis`, `ohneSchluessel`, `ohneVorzeichen` |
| `auswahl` | macht die Tabelle zur Vorauswahl: `wofuer` (wofür ausgewählt wird), `gruppe` (die Spalte, nach der die Quoten verglichen werden), `name` (die Spalte, die eine Zeile benennt) und 2–5 `kriterien` |
| `szenarien` | 2–8 vorbereitete Stände: `id`, `titel`, `beschreibung`, `tabelle`, dazu `gestrichen` (Spalten) und `gefragt` (Auswertungen) — oder bei einer Vorauswahl `aktiv` (die Spalten der eingeschalteten Kriterien). Der erste ist der Anfang |
| `grenzen` | 1–8 Sätze: was ein solches Labor nicht leisten kann |
| `export` | `datei` (Name der Markdown-Datei) und `knopf` |
| `schritte` | 1–4 Schritte mit `einfuehrung`, `auftrag`, `aufloesung`, wahlweise `tipp`; `tabelle` nennt die Tabelle, an der ein Schritt arbeitet — beim Wechsel des Schritts wechselt die Bühne mit |

**Was eine Frage braucht.** Zum Beantworten: die Spalten ihrer `gruppe`, bei
Summen das `feld` und alles unter `braucht`. Fehlt davon eine, lässt sich
die Frage nicht beantworten, und das Labor nennt die fehlende Spalte. Zum
*richtigen* Beantworten außerdem: den Schlüssel (`eindeutig` — die Spalten,
an denen doppelte Zeilen erkannt werden; die erste zählt) und die Spalte
für das Vorzeichen (`vorzeichen`: eine Spalte und die Werte, bei denen
abgezogen wird — etwa „Gutschrift“). Fehlt der Schlüssel, zählt die doppelte
Zeile mit; fehlt das Vorzeichen, wird alles addiert. Das Labor rechnet dann
trotzdem, zeigt das Ergebnis als falsch und stellt das richtige daneben —
gerechnet mit allen Spalten. Die Sätze dazu stehen wahlweise in der Lektion
(`ohneSchluessel`, `ohneVorzeichen`); sonst schreibt das Labor einen
allgemeinen.

**Die Prüfung** kennt drei Stände. *Die Frage geht so nicht auf:* Eine
gestellte Frage lässt sich nicht oder nicht richtig beantworten — oder es
ist keine gestellt. *Beantwortet, aber es geht mehr hinaus als nötig:* Jede
Frage geht auf, doch mindestens eine Spalte geht mit, die keine gestellte
Frage braucht. *Beantwortet, und nichts geht unnötig hinaus.* Eine unnötige
Spalte mit Merkmal ist ein Befund, eine ohne Merkmal ein Hinweis; sparsam
ist der Stand in beiden Fällen nicht. Braucht eine gestellte Frage eine
Angabe zu einer Person, beanstandet das Labor die Spalte nicht — es sagt
aber dazu, dass es nicht entscheidet, ob die Frage gestellt werden darf.
Ein `hinweis` an der Auswertung steht da, sobald sie gestellt ist.

**Gerechnet wird** über die Zeilen in ihrer Reihenfolge; die Gruppen stehen
in der Reihenfolge ihres ersten Vorkommens. Zahlen werden auf zwei Stellen
gerundet und deutsch geschrieben. Die Lage jeder Tabelle — was gestrichen
und was gefragt ist — bleibt beim Wechsel der Tabelle stehen und wird mit
dem Stand der Lektion gespeichert. Entspricht eine Lage genau einem
vorbereiteten Stand, ist dieser als geladen markiert.

**Der Export** ist eine Markdown-Datei: die gestellten Fragen, die Tabelle,
wie sie hinausginge, die Auswertung (mit dem richtigen Ergebnis, wo das
gerechnete nicht stimmt), die Prüfung und die Grenzen.

Geprüft wird beim Einlesen: Tabellen, Spalten, Auswertungen und Stände sind
eindeutig benannt; jede Zeile hat so viele Werte wie die Tabelle Spalten,
Zahlen stehen in Zahlenspalten; jede Auswertung nennt Spalten, die es gibt,
eine Summe hat eine Zahlenspalte, eine Anzahl weder Zahlenspalte noch
Vorzeichen; jeder Stand nennt eine Tabelle, Spalten und Fragen, die es gibt;
keine zwei Stände sind gleich; jede Tabelle hat einen Stand. Der Test
verlangt außerdem für jede Labor-Lektion: Der Anfang ist nicht schon
sparsam; unter den Ständen ist jeder der drei Stände der Prüfung vertreten;
jede Tabelle hat einen sparsamen Stand, und der rechnet richtig; die
Textfassung nennt die Fallkarte und jede Grenze.

**Die Vorauswahl.** Ein Kriterium nennt eine `spalte`, einen `text` („Arbeitsweg
höchstens 15 km“), eine `bedingung` (`ist`: ein Text; `hoechstens` oder
`mindestens`: eine Zahl), seine `art` und eine `begruendung`. Die Art ist
entweder `anforderung` — das, was die Aufgabe wirklich verlangt — oder
`stellvertreter`: ein Merkmal, das etwas anderes misst, als es anzeigen
soll. Am Schalter steht die Art nicht; sie steht mit der Begründung in der
Prüfung, sobald das Kriterium eingeschaltet ist. Die Spalte der Gruppen ist
nie ein Kriterium und lässt sich nicht einschalten.

Eine Zeile kommt weiter, wenn sie jedes eingeschaltete Kriterium erfüllt.
Das Labor zählt je Gruppe, wie viele weiterkommen (in ganzen Prozent), und
vergleicht das Ergebnis mit den Anforderungen selbst: wie viele Zeilen die
Anforderung erfüllen und trotzdem nicht weiterkommen, und wie viele
weiterkommen, ohne sie zu erfüllen — gleich, was eingeschaltet ist. Vier
Stände: *Es findet keine Vorauswahl statt* (nichts eingeschaltet), *ein
Stellvertreter entscheidet mit*, *die Anforderung wird nicht ganz geprüft*
(kein Stellvertreter, aber auch nicht jede Anforderung) und *nur die
Anforderung entscheidet*. Ein Unterschied in den Quoten ist immer nur ein
Hinweis — „ein Anlass zu prüfen, kein Urteil“. Im letzten Stand sagt die
Prüfung dazu, dass die Vorauswahl keine Rangliste bildet. In der Tabelle
steht das Ergebnis jeder Zeile gleich neben ihrem Namen, mit dem Kriterium,
an dem sie scheitert. Der Export nennt Kriterien, jede Zeile mit Ergebnis,
die Quoten, die Prüfung und die Grenzen.

Beim Einlesen wird für eine Vorauswahl zusätzlich geprüft: Die Spalten für
Gruppe, Name und Kriterien gibt es; je Spalte höchstens ein Kriterium; die
Gruppe ist kein Kriterium; eine Grenze steht an einer Zahlenspalte, ein
Textvergleich an einer Textspalte; mindestens ein Kriterium ist eine
Anforderung; es gibt mindestens zwei Gruppen; ein Stand streicht keine
Spalten und stellt keine Fragen. Der Test verlangt für jede Vorauswahl: Der
Anfang ist nicht schon sachlich; unter den Ständen sind einer mit
Stellvertreter und ein sachlicher, und der sachliche lässt niemanden zu
Unrecht drin oder draußen; jedes Kriterium ist in einem Stand eingeschaltet;
keine Spalte nennt eine Person.

**Was das Labor nicht tut.** Es beurteilt keine Rechtsgrundlage und keinen
Zweck; es anonymisiert nicht; welche Spalte zu einer Person gehört, gibt die
Lektion vor — ebenso, welches Kriterium eine Anforderung ist. Es wählt
niemanden aus, reiht niemanden und sagt nicht, ob ungleiche Quoten eine
Benachteiligung sind. Das gehört in `hinweis` und `grenzen` — der Test verlangt, dass
der Hinweis sagt, was das Labor *nicht* ist.

### 3.12 `testlabor` — der Prüfling und seine Testfälle

Für Lektionen, in denen ein Fehler als Testfall festgehalten, eine Korrektur
vorher und nachher geprüft und mit einem Regressionstest abgesichert wird.
Für 12.11.

| Feld | Inhalt |
|---|---|
| `hinweis` | was das Labor nicht ist — steht dauerhaft über der Bühne |
| `pruefling` | `funktion` und `parameter` (Namen, wie sie im Code stehen), `ja` und `nein` (die beiden Ergebnisse in Worten), `anforderung` (ein Satz) |
| `anwendung` | die Beispielanwendung um das eine Feld: `titel`, `beschreibung`, bis zu vier `zeilen` (`label`, `wert`), `feld` (Beschriftung), wahlweise `platzhalter` |
| `fassungen` | 2–5 Fassungen des Prüflings: `id`, `titel`, `beschreibung`, `rolle` (`fehler`, `soll` oder `falsch`), `schritte` (1–4 Operationen) und — außer bei `soll` — `luecke`: der Satz, was Testfällen fehlt, die diese Fassung nicht finden |
| `faelleMax` | wie viele Testfälle das Labor fasst (2–8) |
| `szenarien` | 2–6 vorbereitete Stände: `fassung` (die gewählte), `eingabe` (was im Feld der Anwendung steht), `faelle` (`eingabe`, `erwartet`: wahr, falsch oder offen) und `gelaufen` (an welchen Fassungen die Fälle gelaufen sind, in der Reihenfolge der Läufe). Der erste ist der Anfang |
| `grenzen` | 1–8 Sätze: was ein solches Labor nicht leisten kann |
| `export` | `datei` und `knopf` für das Testprotokoll |
| `schritte` | 1–4 Schritte mit Einführung, Auftrag, Auflösung |

**Der Prüfling ist kein freier Code.** Eine Fassung ist eine Folge fester
Operationen auf einer Zeichenfolge:

| Operation | Was sie tut | Als Code |
|---|---|---|
| `trim` | entfernt Leerraum an Anfang und Ende; danach wird mit dem bereinigten Wert weitergearbeitet (höchstens einmal) | `const bereinigt = ort.trim();` |
| `ungleich` mit `wert` | ein Sonderfall: Ist der Wert genau dieser Text, lautet das Ergebnis sofort „nein“ | `if (ort === " ") return false;` |
| `laenge` mit `vergleich` (`groesser`, `mindestens`) und `wert` | die Prüfung; sie steht am Ende jeder Fassung und gibt das Ergebnis zurück | `return ort.length > 0;` |

Die Codezeilen auf der Seite werden aus diesen Operationen erzeugt
(`alsCode`), und dieselben Operationen laufen (`laufe`). Ein Test im
Repository führt den erzeugten Code tatsächlich aus und vergleicht ihn für
jede Fassung an 19 Eingaben mit der Engine; in der Anwendung selbst wird
kein Text als Code ausgeführt. Eine neue Operation braucht Code.

**Rollen.** Genau eine Fassung ist `soll` — sie setzt die Anforderung um,
und an ihr werden Erwartungen gemessen. Mindestens eine ist `fehler` (der
Fehler der Fallkarte); `falsch` sind Korrekturen, die danebengehen. Eine
Fassung, die sich an keiner Probeeingabe anders verhält als die richtige,
wird abgelehnt: Sie wäre kein Fehler.

**Was das Labor bewertet.** Nicht den Code und nicht die Lernenden, sondern
die Testfälle — an allen vorbereiteten Fassungen, auch an denen, die nie
gewählt wurden:

- *Widerspruch:* Eine Erwartung, die der `soll`-Fassung widerspricht, ist
  ein Fehler; der Fall zählt für alles Weitere nicht.
- *Reproduziert:* An der Fassung `fehler` schlägt mindestens ein Fall fehl.
- *Abgesichert:* An jeder Fassung `falsch` schlägt mindestens einer fehl.
  Besteht eine falsche Fassung alle Fälle, steht ihr Satz `luecke` da.

Daraus der Stand: „noch kein Testfall mit Erwartung“, „eine Erwartung
widerspricht der Anforderung“, „die Fälle haben eine Lücke“ oder „die Fälle
sichern die Korrektur ab“. Fälle ohne Erwartung und doppelte Eingaben sind
Hinweise.

**Läufe.** Ergebnisse stehen erst da, wenn die Fälle an einer Fassung
ausgeführt wurden; jede Fassung, an der sie gelaufen sind, bekommt eine
Spalte — so stehen vorher und nachher nebeneinander. Jede Änderung an einem
Fall verwirft die Läufe. Die Bewertung der Fälle ist davon unabhängig und
steht immer da.

**Freie Eingaben.** Lernende tippen in das Feld der Anwendung und in die
Eingaben der Fälle (höchstens 40 Zeichen). Ausgewertet wird nur mit den
Operationen oben; Leerzeichen werden als ␣ sichtbar gemacht, damit man
sieht, was ankommt. Das gehört in die `grenzen`: kein eigener Code, vier
vorbereitete Fassungen, Testfälle bleiben Stichproben.

### 3.13 `datenbank` — das Datenbank-Labor

Für Lektionen, in denen Tabellen, eine Beziehung und Abfragen an einer
echten, aber winzigen Datenbank geübt werden. Für 12.07.

| Feld | Inhalt |
|---|---|
| `hinweis` | was das Labor nicht ist — steht dauerhaft über der Bühne |
| `entwuerfe` | 1–3 Entwürfe; jeder ist eine eigene kleine Datenbank: `id`, `titel`, `beschreibung`, `tabellen`, `aenderungen`, `abfragen` |
| `entwuerfe[].tabellen` | 1–3 Tabellen: `name`, `titel`, wahlweise `beschreibung`, 2–7 `spalten` (`name`, `typ`: `text` oder `zahl`, wahlweise `schluessel`, `leer`, `verweis` auf Tabelle und Spalte, `erklaerung`) und bis zu zwölf `zeilen` |
| `entwuerfe[].aenderungen` | bis zu acht vorbereitete Änderungen: `id`, `titel`, `beschreibung`, `sql` (eine bis drei Anweisungen: INSERT, UPDATE oder DELETE; sie gelten zusammen oder gar nicht) und wahlweise `scheitert` (die Datenbank soll sie ablehnen) |
| `entwuerfe[].abfragen` | bis zu sechs vorbereitete Abfragen zum Laden ins Feld: `id`, `titel`, `sql` |
| `szenarien` | 2–8 vorbereitete Stände: `entwurf`, `angewandt` (die ausgeführten Änderungen in ihrer Reihenfolge), `abfrage` (was im Feld steht), `gelaufen` (die zuletzt ausgeführte Abfrage oder nichts). Der erste ist der Anfang |
| `grenzen` | 1–8 Sätze: was ein solches Labor nicht leisten kann |
| `export` | `datei` und `knopf` für das Protokoll |
| `schritte` | 1–4 Schritte mit Einführung, Auftrag, Auflösung; jeder nennt seinen `entwurf` und wahlweise eine `aufgabe` (`frage`, `muster` — die Musterabfrage —, `reihenfolge`) |

**Die Datenbank ist SQLite, im Browser.** Sie wird als WebAssembly geladen
— zwei Dateien des Pakets sql.js, die unter `public/akademie/sqlite` liegen
und vom eigenen Server kommen; daneben die Lizenz und eine Datei
`herkunft.json` mit Paket und Version. Ein Test vergleicht die Dateien Byte
für Byte mit dem installierten Paket. Die Datenbank lebt nur im
Arbeitsspeicher; gespeichert wird die *Lage* (Entwurf, ausgeführte
Änderungen, Abfrage), und aus ihr wird die Datenbank bei jedem Rechnen neu
aufgebaut und wieder geschlossen.

**Das Schema entsteht aus der Lektionsdatei.** Aus jeder Tabelle wird eine
`CREATE TABLE`-Anweisung erzeugt: `text` wird `TEXT`, `zahl` wird `INTEGER`;
die Schlüsselspalte bekommt `PRIMARY KEY`, jede andere `NOT NULL`, wenn sie
nicht `leer` sein darf; ein `verweis` wird `REFERENCES tabelle(spalte)`.
Diese Anweisung steht auf der Seite und legt die Tabelle an. Verweise prüft
die Datenbank selbst (`PRAGMA foreign_keys = ON`). Eine Tabelle, auf die
verwiesen wird, steht in der Datei vor der, die verweist.

**Freie Eingaben sind Abfragen in SQL.** Sie werden von SQLite ausgewertet,
unter vier Regeln, die geprüft werden, bevor die Abfrage SQLite erreicht:
eine einzige Anweisung; sie beginnt mit `SELECT` (oder `WITH`); keine
schreibenden oder verwaltenden Wörter (`INSERT`, `UPDATE`, `DELETE`, `DROP`,
`CREATE`, `ALTER`, `PRAGMA`, `ATTACH` …) und nichts Rekursives; höchstens
sechs Tabellennennungen und 800 Zeichen. Zusätzlich steht die Verbindung
während jeder Abfrage auf „nur lesen“ (`PRAGMA query_only`) — eine
Anweisung, die an der Wortprüfung vorbeikäme, änderte trotzdem nichts.
Gelesen werden höchstens 50 Zeilen. Fehlermeldungen von SQLite stehen als
deutscher Satz da, mit der Meldung im Wortlaut dahinter.

**Aufgaben messen am Ergebnis.** Hat ein Schritt eine `aufgabe`, läuft ihre
Musterabfrage auf derselben Datenbank; verglichen wird das Ergebnis der
eigenen Abfrage mit dem der Musterabfrage — gleich viele Spalten, dieselben
Zeilen, mit `reihenfolge` auch in derselben Folge. Spaltennamen und der
Wortlaut der Abfrage zählen nicht. Das Urteil ist „richtig“, „anders“ (mit
dem Grund: Zahl der Spalten, Zahl der Zeilen, Reihenfolge, Inhalt) oder
„offen“. Es gibt keinen Punktestand. Eine Abfrage kann in einem Stand
zufällig dasselbe liefern und trotzdem etwas anderes fragen — das gehört in
die `grenzen`.

**Was das Schema der Lektionsdatei nicht prüfen kann.** Die Prüfung beim
Einlesen sieht Namen, Schlüssel, Verweise, Zeilen und die Form der
Anweisungen — sie startet keine Datenbank. Ob jede vorbereitete Abfrage und
jede Musterabfrage wirklich läuft und jede Änderung tut, was sie ankündigt,
prüft erst `tests/lernen-datenbank.ts` (Teil von `npm run test:lernen`), das
für jede Datenbank-Lektion jeden vorbereiteten Stand mit SQLite aufbaut.
Eine neue Lektion dieser Vorlage ist deshalb erst geprüft, wenn dieser Test
gelaufen ist.

### 3.14 `vergleich` — der Modellvergleich

Für Lektionen, in denen die Antworten mehrerer Kandidaten auf dieselben
Eingaben erst beurteilt und dann gegen ihren Aufwand abgewogen werden. Für
02.09.

| Feld | Inhalt |
|---|---|
| `hinweis` | was der Vergleich nicht ist — steht dauerhaft über der Bühne |
| `aufgabe` | wofür die Antworten gedacht sind |
| `auftrag` | der Auftrag im Wortlaut, den alle Kandidaten bekommen haben — derselbe für alle |
| `kandidaten` | 2–4 Kandidaten: `id`, `name`, wahlweise `beschreibung`, `kosten` (Cent je Antwort), `datenschutz` (`note` von 1 schwach bis 5 stark und der `satz`, auf den sie sich stützt) und `herkunft` |
| `kandidaten[].herkunft` | `art: "vorbereitet"` — redaktionell geschrieben — oder `art: "erhoben"` mit `modell`, `version` und `datum` (JJJJ-MM-TT). Alle Kandidaten einer Lektion haben dieselbe Art |
| `faelle` | 1–6 Fälle: `id`, `titel`, `eingabe`, `erwartet`, wahlweise `warum` |
| `antworten` | je Kandidat und Fall genau eine: `kandidat`, `fall`, `text`, `sekunden` (die Dauer), das `urteil` der Redaktion (`besteht`, `nicht`, `erfunden`) und seine `begruendung` |
| `szenarien` | 2–6 vorbereitete Stände: `verdeckt`, `urteile` (Schlüssel „Kandidat:Fall“) und `gewichte` (`qualitaet`, `kosten`, `datenschutz`, `tempo`, je 0 bis 10). Der erste ist der Anfang |
| `grenzen` | 1–8 Sätze: was ein solcher Vergleich nicht leisten kann |
| `export` | `datei` und `knopf` für das Protokoll |
| `schritte` | 1–4 Schritte mit Einführung, Auftrag, Auflösung |

**Woher die Antworten stammen, steht auf der Seite.** Unter dem Auftrag
steht entweder, dass alle Antworten redaktionell vorbereitet sind und von
keinem Modell stammen — oder je Kandidat Modell, Version und Datum der
Erhebung. Dieselbe Angabe steht im Protokoll. Gemischt geht nicht: Die
Prüfung der Lektionsdatei lehnt einen Vergleich aus erhobenen und
geschriebenen Antworten ab. Erhobene Antworten werden einmal in der
Redaktion erzeugt und stehen dann als Text in der Datei; die Lektion ruft
kein Modell auf.

**Verdeckt bewerten.** Solange verdeckt bewertet wird, heißen die Antworten
„Antwort 1“, „Antwort 2“ …, ihre Dauer steht nicht da, und die Reihenfolge
wechselt von Fall zu Fall. Sie ist berechnet, nicht gewürfelt — nach dem
Neuladen steht jede Antwort, wo sie stand —, und sie ist so gebaut, dass
über die Fälle hinweg nicht immer derselbe Kandidat vorn steht. Bilanz,
Gewichte und Rangfolge bleiben zu, und die Auflösung nennt keine Namen.
Aufdecken und wieder verdecken lässt die Urteile stehen.

**Drei Urteile, eines davon schließt aus.** Je Antwort: „besteht“,
„besteht nicht“ oder „erfindet etwas“. Ein Kandidat mit einer erfundenen
Angabe ist ausgeschlossen, bevor gerechnet wird; kein Gewicht holt ihn
zurück. Er steht mit seinen Punkten am Ende der Rangfolge, und wenn er nach
Punkten allein vorn läge, sagt die Seite das dazu. Diese Regel ist eine
Setzung der Vorlage — sie gehört in die `grenzen` jeder Lektion.

**Die Punkte.** Je Kriterium 0 bis 100: Qualität ist der Anteil der
bestandenen unter den beurteilten Fällen; bei Kosten und Geschwindigkeit
bekommt der Günstigste und der Schnellste 100, die anderen im Verhältnis
dazu (die Dauer ist das Mittel über die Antworten des Kandidaten); beim
Datenschutz zählt die Note, von 1 (0 Punkte) bis 5 (100 Punkte). Die Punkte
eines Kandidaten sind das mit den vier Gewichten gewichtete Mittel. Der
Stand ist „offen“ (nicht alles beurteilt oder alle Gewichte null), „kein
Kandidat übrig“, „gleichauf“ (gerundet dieselben Punkte) oder
„entschieden“. Gezählt wird das eigene Urteil, nicht das der Redaktion; die
Auflösung zeigt, wo beide voneinander abweichen. Es gibt keine Note für
Lernende.

**Die Begründung ist frei und wird nicht ausgewertet.** Sie steht im
Protokoll und ändert nichts an der Rangfolge.

**Das Protokoll** (Markdown) enthält den Auftrag im Wortlaut, die
Kandidaten mit Herkunft, die Fälle, die eigenen Urteile, Bilanz und
Aufwand, die Gewichte, die Rangfolge mit ihren Sätzen, die Begründung — und
eine leere Tabelle für den eigenen Test mit den Spalten Fall, Modell,
Version, Datum, Urteil und Dauer.

**Was die Prüfung der Lektionsdatei sieht.** Jeder Kandidat hat zu jedem
Fall genau eine Antwort mit einer Dauer über null; vorbereitete Stände
nennen nur Antworten, die es gibt, und keine zwei Stände sind gleich. Ob
ein Urteil der Redaktion stimmt und ob Kosten, Dauer und Note zutreffen,
sieht sie nicht — das ist Redaktion.

## 4. Was eine Lektionsdatei nicht kann

- Kein Code, kein HTML, keine Skripte. Texte werden als Text gezeigt.
- Keine Adressen von KI-Diensten und keine Schlüssel. Es gibt kein Feld
  dafür.
- Keine neue Vorlage. Eine Vorlage ist Code (Engine, Oberfläche, Schema)
  und kommt über die Entwicklung.
