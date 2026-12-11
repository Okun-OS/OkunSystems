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
| `template` | ja | `motion`, `prompt-studio` oder `workflow-lab` — unbekannte Vorlagen werden abgewiesen |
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
| `demo_klassifikator` | `ueberschrift`, `eingabe`, `beispiele` (`text`, `label`), `verteilung` (`label`, `anteil`; Summe 1), `fazit`, `hinweis` |
| `demo_generator` | `ueberschrift`, `eingabe`, `ausgabe`, `fazit`, `hinweis` |
| `netzwerk` | `ueberschrift`, `schichten` (Knoten je Schicht), `eingang`, `ausgang`, `fazit` |
| `vergleich` | `ueberschrift`, 2–3 `spalten` (`titel`, wahlweise `zeit`, `kern`, `urteil`, `ton`) |
| `prozess` | `ueberschrift`, 2–4 `schritte` (`titel`, `text`, `ton`), `fazit` |
| `zusammenfassung` | `ueberschrift`, 2–5 `punkte`, wahlweise `ausblick` |

`ton` ist eine von vier festen Farben: `regel`, `lernen`, `tief`,
`generativ`. Es gibt keine freien Farben — das Bild bleibt im OKUN-Design.

`hinweis` ist an beiden Demonstrationen Pflicht, die wie eine Modellausgabe
aussehen: Dort steht, dass die Darstellung schematisch ist und keine Messung.

Geprüft wird außerdem: keine doppelte Szenenkennung; keine Sprecherzeile
beginnt nach dem Ende ihrer Szene; jedes Ereignis liegt im Zeitstrahl. Der
Test `tests/lernen.ts` prüft zusätzlich, dass keine Zeile schneller als
3,4 Wörter je Sekunde gelesen werden müsste.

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

## 4. Was eine Lektionsdatei nicht kann

- Kein Code, kein HTML, keine Skripte. Texte werden als Text gezeigt.
- Keine Adressen von KI-Diensten und keine Schlüssel. Es gibt kein Feld
  dafür.
- Keine neue Vorlage. Eine Vorlage ist Code (Engine, Oberfläche, Schema)
  und kommt über die Entwicklung.
