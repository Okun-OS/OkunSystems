# Learning Engine — Abnahmebericht der Referenzlektionen

Stand: 11. Dezember 2026. Gegenstand: die drei Referenzlektionen 01.04,
03.02 und 10.04 samt dem Fundament, auf dem sie laufen. Geprüft wurde in
einer lokalen Testumgebung mit dem Testprodukt „[TEST] KI-Masterclass“.
**Nichts davon ist veröffentlicht, nichts ist im echten Kurs aufgenommen,
keine Kaufbarkeit ist geändert.**

Der Bericht trennt drei Dinge: was gebaut ist, was geprüft ist und mit
welchem Ergebnis, und was offen bleibt.

> **Nachtrag.** Nach der ersten Lieferung sind die offenen Punkte
> abgearbeitet und weitere Lektionen dazugekommen. Was sich dadurch geändert
> hat, steht in [Abschnitt 9](#9-nachtrag-offene-punkte-und-zweite-welle);
> die Abschnitte 4, 5 und 7 sind auf dem neuen Stand. Die Zahlen in den
> Abschnitten 1 bis 3 beschreiben die erste Lieferung.

## 1. Was vorliegt

### 01.04 — Die Geschichte und Evolution der KI („AI Through Time“)

Animiertes Erklärvideo, 4:31 Minuten, 14 Szenen, 518 Wörter Sprechertext,
sieben Kapitel.

- Praxisfall: die Nachricht „Ich komme doch nicht.“ — derselbe Satz an
  einer Wortregel, einem Klassifikator und einem Sprachmodell.
- Zeitstrahl in drei Etappen (Regeln, Lernen, Erzeugen), dazwischen je eine
  Demonstration am Satz; Vergleich der drei Generationen; Zusammenfassung;
  Transferfrage.
- Eine Denkpause hält die Animation an („Weiter, wenn du so weit bist“).
- Im Browser: Kapitel, Untertitel, Transkript, Tempo, Vollbild, Tastatur
  (Leertaste, Pfeile, U, F); Standbilder zum Durchblättern für alle, die
  Bewegung reduziert haben.
- Gerendert: MP4 1920 × 1080, 30 Bilder/s, H.264, 29,8 MB, ohne Ton;
  dazu VTT, Sprechertext, Vorschaubild, Lektionsdatei und Begleitzettel
  mit Prüfsumme. Renderdauer auf der Testmaschine: rund 7 Minuten.

### 03.02 — Die Anatomie eines professionellen Prompts („Prompt Architecture Studio“)

Interaktive Lernumgebung in drei Schritten.

- **Anatomie:** sechs Bausteine (Aufgabe, Adressat, Kontext, Grenzen,
  Format, Prüfkriterium) am Praxisfall zuschalten; daneben zählt mit, was
  ein Modell noch raten müsste.
- **Vergleichen:** drei Fälle, sieben Fassungen, je mit vorbereiteter
  Ausgabe und Herkunft. Fehlende Bausteine stehen als Lücke da. Matrix für
  die eigene Einschätzung nach Faktentreue, Format, Vollständigkeit,
  Anforderungen — ungezählt, unbewertet; Hinweise der Redaktion auf Wunsch.
- **Dein Prompt:** sechs Felder, Platzhalter, feste Regeln mit Erklärung,
  wie geprüft wird; Fassungen sichern und vergleichen; Kopieren, Markdown,
  JSON; Ablage in der bestehenden Prompt Library.
- Kein Knopf führt einen freien Prompt aus, keine Ausgabe gibt sich als
  Antwort eines Modells aus.

### 10.04 — Trigger, Aktionen, Bedingungen und Datenflüsse („Automation Sandbox“)

Werkbank mit fünf Stufen, neun Testfällen, sechs simulierten Aktionen.

- Sieben Schrittarten: Auslöser, Daten zuordnen, Einordnen (vorbereitete
  Daten), Bedingung, Aktion (simuliert), Freigabe, Fehler abfangen.
- Lauf mit wanderndem Datenpaket oder Schritt für Schritt; Protokoll mit
  Eingang, Ausgang, Begründung und simulierter Dauer je Schritt.
- Testfälle: Anfrage, Rechnung, Support; fehlendes Feld; Dublette;
  Zeitüberschreitung mit Wiederholung.
- Fläche zum Verbinden per Klick oder Ziehen; Listenansicht für kleine
  Bildschirme und Tastatur; Export und Import als JSON mit Schemanummer;
  Zurücksetzen je Stufe; Auflösung als eigene, nur lesbare Ansicht.
- Nichts wird verschickt: Jede Aktion schreibt eine Zeile ins Protokoll.

### Fundament

Lektionsrahmen (Lernziele, Einstieg, Erklärung, Bühne, Übertragung, Quellen,
Zurücksetzen), Inhaltsschema, Fassungen mit Freigabe, Katalog der 55
Kennungen, Verwaltung, zwei Schalter, Renderskript, Laufzeitkosten-Test.
Die Dateien stehen in [befund-und-plan.md](befund-und-plan.md).

## 2. Was geprüft wurde

### Automatische Tests

| Prüfung | Ergebnis |
|---|---|
| `npm run test:lernen` — Engines, Schema, Lektionsdateien, Katalog, Schalter, Importliste | 48 von 48 |
| `npm run test:unit` — bestehende Tests des Projekts | 279 von 279 |
| `npm run test:strategie`, `npm run test:radar` | 74 von 74, 56 von 56 |
| Typprüfung (`tsc --noEmit`) | ohne Befund |
| Lint der geänderten und neuen Dateien | ohne Befund (im übrigen Projekt unverändert 68 ältere Befunde) |
| `next build` | läuft durch |

Die Abnahmepunkte des Auftrags sind einzeln als Test vorhanden:

- **Workflow:** korrekte Verzweigung; fehlende Pflichtfelder; ungültige
  Kanten; Schleifenlimit; Wiederholung ohne doppelte Aktion; Dublette;
  Export und Import, auch mit fremden und kaputten Dateien; gleiche Eingabe,
  gleiches Ergebnis.
- **Prompt Studio:** Variablenersetzung; leere Pflichtfelder;
  Versionswechsel; Export; Regeln.
- **Lektionsdateien:** Jede Stufe von 10.04 ist im Startzustand ungelöst,
  jede Auflösung trifft ihr Ziel. Die vollständige Fassung in 03.02 hält
  ihre eigene Grenze ein (höchstens 50 Wörter, kein Preis). Kein
  Sprechertext in 01.04 ist schneller als lesbar.
- **Schema:** `runtimeAi: true`, unbekannte Vorlagen, kaputte Querverweise,
  eine Verteilung ungleich 1 und eine Modellausgabe ohne Prompt werden
  abgewiesen.

### Im Browser (Chromium, lokal)

Durchlauf als Lernende mit 77 Prüfpunkten, alle bestanden:

- **Desktop:** jede der drei Lektionen bedient; Neuladen; Zurücksetzen;
  Export und Import; Fehlerzustände (kaputte Importdatei); Ablage in der
  Prompt Library.
- **Tastatur:** mit Tab zum Schritt, Alt+Pfeil verschiebt, sichtbarer Fokus;
  Pfeiltasten im Reiterband des Studios; Leertaste, Pfeile und U in der
  Animation.
- **Mobil (390 × 844):** kein seitliches Rollen; die Werkbank zeigt von
  selbst die Liste und lässt sich dort ausführen.
- **Reduzierte Bewegung:** Die Animation erscheint als Standbilder; die
  Werkbank zeigt das Ergebnis ohne Laufanimation.
- **Navigation:** Wechsel zwischen den Abschnitten, „Zurück“ und „Vor“ des
  Browsers, sofortiges Verlassen — die eigene Arbeit bleibt.
- **Langsame und fehlende Verbindung:** Die Werkbank lädt gedrosselt ohne
  Fehler; ein Lauf wartet nicht auf das Netz; ohne Verbindung meldet die
  Lektion „nicht gespeichert“ und bleibt bedienbar.

Durchlauf als Verwaltung: Import aus Datei und Textfeld; Fehlerliste bei
ungültiger Datei, fehlendem Asset, doppelter Asset-Kennung, fremder Kennung;
Veröffentlichen gesperrt bis zum dritten Häkchen; Häkchen mit Namen und
Zeit; Vorschau; Renderansicht; Dateien nur mit Anmeldung; Zurücknehmen und
Wiederveröffentlichen.

Schalter: Mit „Programmierte Lektionen“ aus zeigen alle drei Lektionen ihre
vollständige Textfassung und lassen sich abschließen. „Selbstkontrolle in
Lektionen“ schaltet die Anzeige „erreicht“ an und aus.

### Laufzeitkosten

`scripts/akademie/laufzeitkosten-test.mjs` über alle drei Lektionen, 29
KI-Dienste gesperrt:

| Lektion | Anfragen | fremde Hosts | Aufrufe von KI-Diensten | Schlüssel | ohne Netz bedienbar |
|---|---|---|---|---|---|
| 01.04 | 56 | keine | keine | keine | ja |
| 03.02 | 69 | keine | keine | keine | ja |
| 10.04 | 69 | keine | keine | keine | ja |

Alle Anfragen gingen an den eigenen Server: ausgelieferter Code und Schrift,
vorab geladene Seiten der Navigation, die Anmeldung und je Lektion ein bis
zwei Speichervorgänge. Die Gegenprobe (`--gegenprobe`) schleust einen
verbotenen Aufruf ein; der Test bemerkt und sperrt ihn.

Der Test sieht den Browser, nicht den Server. Für den Server gilt: Der Code
der Lektionen darf nur laden, was auf einer Liste steht (Test „Null KI im
Betrieb“); und der Testserver lief ohne `ANTHROPIC_API_KEY` — die einzige
Variable, aus der die Anwendung einen KI-Schlüssel liest.

Das Protokoll des jüngsten Laufs — inzwischen über alle 20 Lektionen, ohne
Verstoß: [laufzeitkosten-2026-12-11.md](laufzeitkosten-2026-12-11.md). Die
Tabelle oben zeigt den Lauf der ersten Lieferung.

### Gewicht

Gemessen in der Testumgebung, entpackte Größe:

- Eine gewöhnliche Videolektion lädt keinen Code der drei Engines.
- Beim Öffnen der Bühne wird nachgeladen: Animation 37 kB, Prompt Studio
  34 kB, Werkbank 46 kB.
- Die Lektionsdateien: 01.04 rund 26 kB, 03.02 rund 25 kB, 10.04 rund
  46 kB.

Ladezeiten auf echten Geräten und in der Produktionsumgebung sind nicht
gemessen.

## 3. Was beim Prüfen gefunden und behoben wurde

- Nach „Zurück“ im Browser und nach einem Wechsel zwischen den Abschnitten
  begann die Bühne mit dem Stand vom Laden der Seite; der nächste Handgriff
  hätte neuere Arbeit überschrieben. Behoben; als Prüfpunkt aufgenommen.
- Wer die Lektion binnen gut einer Sekunde nach der letzten Änderung
  verließ, verlor diese Änderung. Jetzt geht der letzte Stand beim Verlassen
  sofort hinaus.
- Ein winziger negativer Radius in der Zeitstrahl-Animation (Rundungsrest
  einer federnden Kurve) erzeugte Konsolenfehler. Behoben, mit Test.
- Die Werkbank merkte sich „Fläche“ oder „Liste“ über Geräte hinweg; am
  Handy stand dann eine winzige Fläche. Die Ansicht ist jetzt Sache des
  Geräts.
- Deep Blue (1997) trug die Farbe des maschinellen Lernens, obwohl der Text
  es zu den Regeln zählt; Grenzjahre gehörten zur falschen Epoche; eng
  stehende Jahreszahlen überdeckten sich. Behoben.
- Die Regel „im Format steht eine Zahl“ übersah Zahlen aus Platzhaltern.
- Schemafehler kamen auf Englisch. Jetzt deutsch.
- Das Reiterband des Studios ließ sich nicht mit Pfeiltasten bedienen.
- Im Schema stand ein Feld für eine Sprecheraufnahme, das nichts bewirkte.
  Entfernt; der Ton geht über das Renderskript ins Video.
- Die Größenregler der Werkbank lagen über Schritten am rechten Rand. Sie
  stehen jetzt über der Fläche.

## 4. Bekannte Einschränkungen

1. **Die Stimme ist eine Arbeitsstimme.** 01.04 hat jetzt Ton — im Browser
   und im Video. Er stammt aus einer lokalen Sprachsynthese (Stimme
   „Thorsten“), nicht von einer Sprecherin oder einem Sprecher. Geprüft ist,
   was sich messen lässt: Jede Zeile beginnt an ihrer Zeitmarke, Bild und
   Ton laufen zusammen, die Aussprache der Fachwörter ist über eine Liste
   festgelegt. **Nicht geprüft ist, wie sie klingt** — das kann nur ein
   Mensch beurteilen. Die Lizenzkette der Stimme (Datensatz CC0, trainiert
   auf Grundlage einer englischen Stimme) gehört vor einer Veröffentlichung
   in die rechtliche Prüfung. Eine eigene Aufnahme ersetzt die Datei unter
   demselben Namen.
2. **Inhalte sind redaktionell ungeprüft.** Alle Dateien tragen
   `status: draft`. In 01.04 sind Jahreszahlen und Literaturangaben gegen
   die Originale geprüft und mit Fundstelle versehen (dabei eine Aussage
   korrigiert: Die Dartmouth-Konferenz fand 1956 statt, der Begriff stammt
   aus dem Antrag von 1955). Alle Beispielausgaben in 03.02 und 03.06 sind
   und 03.08 sind redaktionell geschrieben und so gekennzeichnet; echte
   Modellausgaben gibt es nicht. Die Prompt-Muster in 03.06, die Fassungen
   in 03.08 und die Musterkarte in 03.10 sind an keinem Modell erprobt. Die
   Zahlen im Explorer von 01.05 stammen aus einem Zählmodell über 45
   Übungssätzen und sind dort als solche ausgewiesen. Die Rechner in 14.03,
   07.08 und 02.08 rechnen mit erfundenen Werten; nachgerechnet ist, dass
   Datei und Auflösungstexte übereinstimmen — nicht, ob die Annahmen für
   einen echten Betrieb taugen.
3. **Rechtliche Prüfung steht aus.** Die Anzeige „erreicht“ und das
   Zeitziel der Prozesskarte sind deshalb aus (Schalter „Selbstkontrolle in
   Lektionen“). Ob interaktive Lektionen den Charakter des Angebots ändern,
   ist nicht Gegenstand dieser Lieferung.
4. **Nur Chromium, nur lokal.** Nicht geprüft: Safari, Firefox, echte
   Telefone, Bildschirmleser, eine fachfremde Testperson, die
   Produktionsumgebung. Das lässt sich in der Entwicklungsumgebung nicht
   nachholen. Die automatische Barrierefreiheitsprüfung (axe, WCAG 2 A/AA)
   über 31 Zustände in neun Lektionen ist ohne Befund; sie ersetzt keinen
   Bildschirmleser.
5. **Anrede.** Entschieden: Der Lernstoff duzt — Lektionen, Übungen, Spiele,
   Notizen, Tutor. Der Rahmen der Plattform (Konto, Geräte, Kauf,
   Einstellungen) siezt weiterhin.
6. **Produktionszeit.** Gemessen ist die Renderdauer: 510 Sekunden für
   4:39 Minuten Video mit Ton. Wie lange eine Redaktion für Sprechertext,
   Szenenplan und Abnahme einer Lektion braucht, lässt sich aus dieser
   Lieferung nicht ableiten.
7. **Zeiten und Störungen sind Annahmen.** Die Minuten in 10.02 und die
   Zeitüberschreitungen in 10.10 sind Eigenschaften der Übung, keine
   Messwerte; beide Lektionen sagen das an Ort und Stelle.

## 5. Was eine weitere Lektion braucht

| Vorlage | Liegt vor | Was eine weitere Lektion braucht |
|---|---|---|
| `motion` | 01.02, 01.04, 02.01, 03.03, 03.05, 10.01, 11.01, 11.02 | 12 weitere Kennungen: Sprechertext mit Zeitmarken, Szenen aus den zwölf Arten, Quellen, Textfassung; danach Ton erzeugen. Zu bauen ist nichts — außer für 10.03 die Szene „Datenpakete“ |
| `workflow-lab` | 03.06, 10.02, 10.04, 10.10 | nur eine Lektionsdatei |
| `prompt-studio` | 03.02 | nur eine Lektionsdatei |
| `prompt-test` | 03.08 | nur eine Lektionsdatei |
| `llm-explorer` | 01.05 | nur eine Lektionsdatei (eigener Übungstext) |
| `vorlagen` | 03.10 | nur eine Lektionsdatei |
| `rechner` | 02.08, 07.08, 14.01, 14.03 | nur eine Lektionsdatei |
| weitere Vorlagen | — | je Vorlage Engine, Oberfläche, Schema: Szenario, Workspace, Datenlabor, Agent, Sicherheit, Vergleich, Datenbank, Software, Matrix — zusammen 23 Kennungen |

Die Zuordnung je Kennung und der Stand stehen im Katalog
(`content/akademie/katalog.json`) und in der Verwaltung. Von 55 Kennungen
liegen 20 als Datei vor; für weitere 12 gibt es die Vorlage (Animationen);
für 23 fehlt sie noch.

## 6. Rückweg

| Stufe | Handgriff | Wirkung |
|---|---|---|
| eine Lektion | „Veröffentlichung zurücknehmen“ oder ältere Fassung „Wieder veröffentlichen“ | sofort, je Lektion |
| alle Lektionen | Schalter „Programmierte Lektionen“ aus | sofort; überall die bisherige Fassung |
| der Code | diesen Branch nicht übernehmen oder zurücknehmen | zwei neue Tabellen bleiben ungenutzt stehen |

Die Datenbankänderung ist additiv: zwei neue Tabellen, kein geändertes Feld,
keine gelöschten Daten. Fortschritt, Zugänge, Geräte und Käufe sind nicht
berührt.

## 7. Freigabeprotokoll

| Kennung | Dateiversion | Technik | Redaktion | Recht | Offene Mängel |
|---|---|---|---|---|---|
| 01.04 | 2 | geprüft wie in Abschnitt 2 und 9, 11.12.2026 | offen | offen | Stimme anhören und entscheiden; Lizenz der Stimme prüfen |
| 01.05 | 1 | geprüft wie in Abschnitt 9, 11.12.2026 | offen | offen | Abgrenzung zum echten Sprachmodell fachlich abnehmen; Übungstext lesen |
| 03.02 | 1 | geprüft wie in Abschnitt 2, 11.12.2026 | offen | offen | Beispielausgaben redaktionell abnehmen; entscheiden, ob echte Modellausgaben erhoben werden |
| 03.06 | 1 | geprüft wie in Abschnitt 9, 11.12.2026 | offen | offen | Beispielausgaben und Prompt-Muster redaktionell abnehmen |
| 03.08 | 1 | geprüft wie in Abschnitt 9, 11.12.2026 | offen | offen | Beispielausgaben und Urteile der Redaktion abnehmen; Abgleich mit dem eigenen Urteil erst nach rechtlicher Prüfung |
| 03.10 | 1 | geprüft wie in Abschnitt 9, 11.12.2026 | offen | offen | Musterkarte und Änderungsvorschlag redaktionell abnehmen |
| 10.01 | 1 | geprüft wie in Abschnitt 9, 11.12.2026 | offen | offen | Stimme anhören; Sprechertext redaktionell abnehmen |
| 10.02 | 1 | geprüft wie in Abschnitt 9, 11.12.2026 | offen | offen | Annahmen zu den Zeiten redaktionell abnehmen |
| 10.04 | 1 | geprüft wie in Abschnitt 2, 11.12.2026 | offen | offen | Selbstkontrolle erst nach rechtlicher Prüfung |
| 10.10 | 1 | geprüft wie in Abschnitt 9, 11.12.2026 | offen | offen | Abschnitt zur Sicherheit fachlich abnehmen |

Das verbindliche Protokoll führt die Verwaltung je Fassung, mit Namen und
Zeit. In der Testumgebung sind die Fassungen ohne Häkchen eingespielt und
als ungeprüfte Testdaten gekennzeichnet.

## 8. Checkliste vor einer Veröffentlichung

- [ ] Branch geprüft und übernommen; Datenbankschema eingespielt
- [ ] Die Lektion im Kurs angelegt (als Textlektion oder mit dem gerenderten Video)
- [ ] Datei an der Kurslektion aufgenommen, Vorschau angesehen
- [ ] `npm run test:lernen` grün
- [ ] `npm run test:lernen-browser` gegen die Zielumgebung grün
- [ ] Laufzeitkosten-Test gegen die Zielumgebung ohne Verstoß
- [ ] Redaktion: Lernziel, Aussagen, Beispiele, Quellen, Sprache
- [ ] Bei Animationen: Video vollständig angesehen, Ton und Untertitel geprüft
- [ ] Durch eine fachfremde Person ausprobiert
- [ ] Recht: Gesamtangebot geprüft; Entscheidung zur Selbstkontrolle
- [ ] Auf einem echten Telefon und in Safari geöffnet
- [ ] Drei Häkchen gesetzt, veröffentlicht
- [ ] Werbeaussagen zählen nur veröffentlichte Lektionen

## 9. Nachtrag: offene Punkte und zweite Welle

Stand: 11. Dezember 2026, nach der ersten Lieferung. Weiterhin gilt:
**nichts veröffentlicht, nichts im echten Kurs, keine Kaufbarkeit geändert.**

### Was aus den offenen Punkten geworden ist

| Punkt der ersten Lieferung | Stand |
|---|---|
| Kein Ton | Erledigt als Arbeitsstimme: Erzeugung aus dem Sprechertext, Ton im Browser, geschützte Auslieferung, Ton im Video. Anhören und Lizenz sind offen (Abschnitt 4, Punkt 1) |
| Jahreszahlen und Quellen in 01.04 | Geprüft, Fundstellen eingetragen, eine Aussage korrigiert |
| Anrede uneinheitlich | Entschieden und umgesetzt: Lernstoff Du, Rahmen Sie |
| Barrierefreiheit nur von Hand | Automatische Prüfung ohne Befund, nachdem Kontraste (260 Stellen) und Überschriftenfolge korrigiert sind |
| Geschützte Auslieferung für Assets fehlt | Gebaut: nur angemeldet, nur mit Zugang zur Lektion, nur Dateien, die die Fassung nennt |
| Toter Link im Verwaltungs-Dashboard | Behoben |
| Lizenz von Remotion ungeklärt | Nachgeschlagen: für Unternehmen ab vier Beschäftigten kostenpflichtig. Die eigene Bühne bleibt, es fällt keine Lizenz an |
| Safari, Firefox, Telefone, Bildschirmleser, Produktion | Unverändert offen — hier nicht prüfbar |
| Rechtliche Prüfung | Unverändert offen — Selbstkontrolle bleibt aus |

### Ton

- `scripts/akademie/sprecher-erzeugen.py` erzeugt aus den Sprecherzeilen
  eine Aufnahme über die ganze Länge. Es läuft einmal bei der Produktion,
  auf dem Rechner der Redaktion, ohne Netz. **Im Betrieb wird nur die
  fertige Datei abgespielt** — der Laufzeitkosten-Test bestätigt das.
- 01.04: 44 Zeilen, größte Abweichung vom Plan 0,04 Sekunden, 279 Sekunden,
  2,8 MB. Eine Szene wurde dafür von 26 auf 34 Sekunden verlängert, weil
  die Jahreszahlen ausgesprochen länger sind als gelesen.
- Im Browser gibt der Ton den Takt vor; das Bild folgt ihm auf etwa
  0,05 Sekunden — geprüft bei Start, Pause, Kapitelsprung, Tempo 1,25 und
  an der Denkpause. Ton aus über Knopf oder Taste M. Fällt die Datei aus,
  läuft die Animation stumm weiter.
- Auslieferung (18 Prüfpunkte, alle bestanden): ohne Anmeldung 401; mit
  Zugang die Datei, auch in Teilen; unbekannte Datei, Lektion ohne Assets
  und ein Ausbruchsversuch aus dem Ordner 404; Schalter aus 403.
- Video mit Ton: 1920 × 1080, 30 Bilder/s, 279 Sekunden, 34 MB; die
  Tonspur im Video ist mit der Aufnahme deckungsgleich (Pausen an denselben
  Stellen, auf die Millisekunde).

### Drei weitere Lektionen auf der Werkbank

**10.10 — Fehlerbehandlung, Sicherheit und Monitoring („Der zweite
Versuch“).** Vier Stufen: der stille Abbruch; Zeitüberschreitung und
begrenzte Wiederholung; ausgeführt ohne Bestätigung — blindes Wiederholen
legt doppelt an, erst nachsehen verknüpft; Fehlersuche im Protokoll. Dazu
ein Abschnitt zu Monitoring und Sicherheit.

**03.06 — Komplexe Aufgaben systematisch zerlegen („Erst extrahieren, dann
schreiben“).** Vier Stufen: die Antwort in einem Zug und was sie verdeckt;
zerlegen in Extraktion und Prüfung mit sichtbaren Zwischenergebnissen;
zwei Fehler in der Reihenfolge finden; Freigabe einbauen und den Plan
exportieren.

**10.02 — Geschäftsprozesse erkennen und analysieren („Den Ist-Prozess
sichtbar machen“).** Drei Stufen: Wartezeit und Bearbeitung eintragen
(125 Minuten, davon fünf Arbeit); das Abtippen streichen (zwei Minuten
gespart) gegen direkte Zuweisung (105 Minuten gespart); der Engpass an
einer Übergabe. Export der Prozesskarte mit Verbesserungsplan.

Dafür ist die Werkbank gewachsen — ohne dass 10.04 sich ändert:

- **Störungen mit Wirkung:** Eine Aktion kann ausgeführt sein, ohne dass
  die Bestätigung ankommt. Der Lauf zeigt jeden Versuch einzeln und nennt
  eine Dublette beim Namen.
- **KI-Schritt:** ein Teilschritt mit vorbereitetem Ergebnis je Testfall
  und mit Abhängigkeiten — er arbeitet erst, wenn ein früherer Schritt
  sein Zwischenergebnis geliefert hat. Es rechnet kein Modell; jede
  Beispielausgabe ist als solche gekennzeichnet.
- **Zeiten je Schritt:** Wartezeit und Bearbeitung, Durchlaufzeit als
  Balken neben einem Vergleichswert, Prozesskarte als Textdatei.

### Drei weitere Vorlagen und ihre Lektionen

**03.08 — Prompts testen, bewerten und optimieren („Ein Testfall reicht
nicht“), Vorlage `prompt-test`.** Vier Fassungen eines Prompts, drei
Testfälle (Normalfall, Leerfall, Grenzfall), zwölf vorbereitete Antworten.
Wer lernt, urteilt je Feld selbst; die Seite zählt die Bilanz und zeigt
Regressionen. Dazu: verdecktes Bewerten ohne Namen und in gemischter
Reihenfolge, eigene Testfälle, Testprotokoll als Markdown mit Spalten für
Modell und Datum.

**01.05 — Wie moderne Sprachmodelle funktionieren („Wie endet der Satz?“),
Vorlage `llm-explorer`.** Vier Stationen: Tokens, Kontextfenster,
Verteilung über das nächste Token, Ziehen mit Temperatur und Seed. Es
rechnet ein Zählmodell über 45 Übungssätzen im Browser — kein Sprachmodell,
kein Aufruf nach draußen; das steht dauerhaft über der Bühne. Die
Abnahmepunkte des Auftrags sind als Tests vorhanden: jede Verteilung ergibt
1; derselbe Seed ergibt denselben Text; unbekannter Kontext wird benannt;
was außerhalb des Fensters liegt, zählt nicht; bei Temperatur 0 bleibt das
Maximum.

**03.10 — Ein eigenes professionelles Prompt-System aufbauen („Die eigene
Vorlagenbibliothek“), Vorlage `vorlagen`.** Drei Fassungen derselben
Vorlage mit markierten Abweichungen; die Musterkarte P-01 mit Variablen,
Beispiel und Abnahmetest; ein Änderungsvorschlag im Wortvergleich mit
Version 1; eine eigene Bibliothek mit Karten, Kategorien, Versionen,
Export und Übernahme in die bestehende Prompt Library.

03.08 und 03.10 waren für das Prompt Studio vorgesehen. Beide haben eine
eigene Vorlage bekommen: Eine Testmatrix und eine Kartenverwaltung in das
Studio von 03.02 zu zwängen, hätte dieses für seine eigene Lektion
schlechter gemacht.

### Die erste weitere Animation

**10.01 — Was Automatisierung wirklich bedeutet („Was läuft
automatisch?“).** 3:42 Minuten, zwölf Szenen aus den vorhandenen
Szenenarten, 39 Sprecherzeilen mit 377 Wörtern, sechs Kapitel, eine
Denkpause. Die Tonspur ist mit demselben Werkzeug und derselben
Arbeitsstimme entstanden wie die von 01.04; keine Zeile musste beschleunigt
werden. Zu bauen war dafür nichts — die Lektion ist eine Datei und eine
Aufnahme. Damit ist der Weg für die übrigen Animationen erprobt; sie
sind Schreibarbeit, keine Entwicklungsarbeit (außer 10.03).

**01.02 — Eine neue technologische Ära („Entwurf oder Entscheidung?“).**
3:48 Minuten, zwölf Szenen, 40 Sprecherzeilen mit 403 Wörtern, sieben
Kapitel, eine Denkpause. Vier technische Wellen und was jede an Arbeit
abnimmt, der Unterschied zwischen Automatisierung und generativer KI, dann
der Praxisfall: eine freie Antwort mit einem Datum, das niemand genannt
hat, gegen eine Antwort, die nur Belegtes enthält. Die Lektion nennt keine
Jahreszahlen und keine Produktivitätszahlen.

Beim Prüfen der Bilder von 01.02 fielen zwei Schwächen der Bühne bei
längeren Texten auf: Eine lange Nachricht in der Fallstudie reichte bis in
den Bereich der Untertitel, und in der Modell-Demonstration schob sich die
Antwort über eine dreizeilige Anfrage. Die Schrift richtet sich dort jetzt
nach der Textlänge; bei vier Prozessschritten mit langen Texten werden die
Kästen etwas höher und die Schrift kleiner. In 10.01 ändert das zwei Szenen
leicht (kleinere Schrift, mehr Abstand); 01.04 bleibt, wie es war. Das für
10.01 gerenderte Video stammt vom Stand davor.

**Fünf weitere Animationen**, jede mit Arbeitsstimme, Denkpause, Gegenprobe,
Zusammenfassung und Textfassung:

| Lektion | Praxisfall | Länge | Kern |
|---|---|---|---|
| **02.01** Die wichtigsten KI-Anbieter und Modelle | „Anbieter, Modell oder App?“ | 3:45 | Vier Ebenen; drei echte Beispiele mit Stand Dezember 2026; warum dieselbe App verschieden antwortet |
| **03.03** Rollen, Kontext, Ziele und Anforderungen | „Rolle mit Grenzen“ | 3:07 | Eine Rolle bestimmt Perspektive und Ton — Fakten kommen aus dem Kontext; Rolle ist keine Qualifikation |
| **03.05** Zero-Shot und Few-Shot Prompting | „Wann Beispiele helfen“ | 3:19 | Ohne Beispiele, mit zwei Zuordnungen, mit Gegenbeispiel; Beispiele prägen auch die Form; keine Garantie |
| **11.01** Was ein KI-Agent wirklich ist | „Wer bestimmt den nächsten Schritt?“ | 3:11 | Antwort gegen Agent; Ziel, Werkzeuge, Prüfung, Abbruchregel, Zustand; der Lauf am Fall |
| **11.02** Chatbots, Workflows und autonome Agenten | „Drei Wege zum selben Ergebnis“ | 3:02 | Wer legt die Schritte fest; Kontrolle gegen Flexibilität; welcher Weg wozu passt |

02.01 nennt echte Anbieter und Produkte. Die Zuordnungen stehen mit Stand im
Bild; als Beispiel dafür, wie schnell sie sich ändern, dient die
Umbenennung der Mistral-App von „Le Chat“ in „Vibe“ (im Netz nachgeschlagen
am 12. Dezember 2026, Fundstelle in den Quellen der Lektion). Vor einer
Veröffentlichung gehört diese Lektion zuerst geprüft — sie veraltet am
schnellsten.

Für diese Lektionen hat die Bühne zwei kleine Erweiterungen bekommen: Der
Vergleich kann die Zeile über dem Urteil benennen (bisher fest „Am Satz“),
und die Klassifikator-Demonstration kann ohne Beispiele auskommen und
stattdessen die Anweisung zeigen. Ein neuer Test prüft jede Animation:
Zeitplan, Lesetempo, Denkpause, Textfassung, die Musterlösung der Mappe im
Wortlaut — und dass die Aufnahme Zeile für Zeile zum Sprechertext passt.

Gerendert als Video sind bisher 01.04 und 10.01 (beide vom Stand vor den
Anpassungen der Bühne). Für die sieben neueren Animationen steht das
Rendern noch aus; im Browser laufen sie mit Ton.

### Die Rechner-Vorlage und drei Lektionen

Eine siebte Vorlage: Eingaben links, Kennzahlen rechts — jede mit ihrer
Formel als Rechenweg in den Zahlen von jetzt —, vorbereitete Szenarien zum
Laden, Balken, die die Szenarien nebeneinander zeigen, und die Annahmen der
Rechnung immer dabei. Was sich nicht rechnen lässt, steht als Satz da und
nicht als Null. Die Rechnung lässt sich als Textdatei mitnehmen.

Die Formeln stehen in der Lektionsdatei und werden von einem eigenen
kleinen Leser verstanden: Grundrechenarten, Klammern, Vergleiche und sechs
Funktionen. Es wird nichts als Programm ausgeführt; der Test prüft, dass
nichts durchkommt, was nach Programm aussieht.

| Lektion | Praxisfall | Was die Schritte zeigen |
|---|---|---|
| **14.03** Wirtschaftlichkeit und KI-ROI berechnen | „Was bleibt nach der Kontrolle?“ | Die Fallkarte ergibt 5 Stunden, 150 Euro Zeitwert, 90 Euro nach Betrieb, 3 Monate. Mit vier statt zwei Minuten Prüfung: minus 10 Euro, keine Amortisation. Wird nur die halbe Zeit genutzt: 18 Monate. Zahlungswirksam: minus 60 Euro — Kapazität ist nicht Geld. |
| **07.08** Marketingdaten analysieren und optimieren | „Welche Anzeige verkauft?“ | A: 60 Cent je Klick, 30 Euro je Kauf. B: 30 Cent, 45 Euro. Ohne Kaufdaten ist die Frage nicht zu beantworten; mit einem Kauf mehr liegt B gleichauf. Klickrate, Kosten je Anfrage, ROAS — und warum ein ROAS von 1 kein Gewinn ist. |
| **14.01** Den eigenen KI-Reifegrad bestimmen | „Was funktioniert ohne dich?“ | Fünf Dimensionen auf fünf benannten Stufen, als Profil. Die Fallkarte ergibt 1,0 von 4, Daten sind nicht belegt. Nach dem Probedurchlauf 2,2 — Daten bleiben bei 0, daraus folgt die nächste Maßnahme. Ein starkes Team mit einer Lücke: 2,6 ungewichtet, 1,9 mit dreifachem Gewicht für Governance — die Zahl ändert sich, das Team nicht. |
| **02.08** Abonnements, APIs und KI-Kosten verstehen | „Was kostet ein Durchlauf?“ | 40 Cent Eingabe, 80 Cent Ausgabe, 1,20 Euro. Eine Annahme ändern: lange Antworten 3,60 Euro, langer Kontext 2,40 Euro. 20 Personen: 24 Euro, das Budget von 20 Euro reicht für 3.333 Aufrufe. |

Zu den Vorgaben der Spezifikation: 14.03 trennt Kapazitätsgewinn und
Kostensenkung in zwei Kennzahlen. 07.08 trägt den Hinweis „keine Prognose
und keine Garantie“ und sagt, dass sich aus den Zahlen nicht ablesen lässt,
was bei mehr Budget geschieht. 02.08 nennt keinen Anbieter und keinen
echten Preis; die Preise sind als erfunden gekennzeichnet und frei
einstellbar — der Test prüft, dass kein Anbietername im Lernstoff steht.
14.01 behauptet keine wissenschaftliche Validierung: Hinweis, Annahmen und
die Auflösung des dritten Schritts sagen, dass Dimensionen und Stufen eine
Arbeitshilfe der Lektion sind und für Vergleiche zwischen Unternehmen nicht
taugen; die Gewichte sind offen einstellbar.

Was über die Fallkarten hinausgeht, ist ergänzt und an Ort und Stelle so
bezeichnet: in 14.03 der genutzte Anteil der frei werdenden Zeit und die
wegfallenden Ausgaben, in 07.08 Einblendungen, Anfragen und der Umsatz je
Kauf, in 02.08 die Zahl der Personen und das Monatsbudget, in 14.01 die
fünf Dimensionen mit ihren Stufen, die Einstufung der Fallkarte und die
beiden weiteren Szenarien. Diese Ergänzungen sind redaktionell nicht
abgenommen.

14.02 (Opportunity Matrix) braucht mehr als einen Rechner — mehrere
Anwendungsfälle nebeneinander bewerten und reihen — und ist im Katalog
deshalb einer eigenen Vorlage zugeordnet, die es noch nicht gibt.

### Nichts geht beim Verlassen verloren

Beim Bau des Browser-Tests fiel auf: Wer innerhalb von gut einer Sekunde
nach der letzten Änderung die Seite neu lud oder den Tab schloss, verlor
diese letzte Änderung. Behoben auf zwei Wegen, die sich ergänzen:

- **Beim Schließen und Wegwechseln** geht der letzte Stand als „Beacon“ an
  eine eigene Adresse (`/api/akademie/lektionsstand/…`) — die eine Art
  Anfrage, die ein Browser beim Verlassen noch zustellt. Dort gelten
  dieselben Prüfungen wie beim gewöhnlichen Speichern, und die Anfrage muss
  von der Academy selbst kommen.
- **Beim Neuladen** hilft das allein nicht: Der Server hat die neue Seite
  schon ausgeliefert, bevor die alte sich verabschiedet. Deshalb liegt der
  jüngste, noch unbestätigte Stand zusätzlich im Speicher des Tabs. Er hat
  beim Laden Vorrang, wird dem Server nachgereicht und gelöscht, sobald
  dieser ihn hat. Er verlässt den Tab nicht und endet mit ihm.

Der Browser-Test lädt jede Lektion unmittelbar nach der letzten Änderung
neu und verlangt, dass der Stand da ist.

### Die Browser-Abnahme liegt im Repository

`npm run test:lernen-browser` (`tests/lernen-browser.ts`) öffnet jede
genannte Lektion, liest ihre Kennung von der Seite, lädt die zugehörige
Datei und prüft, ob die Oberfläche tut, was die Engine für diese Datei
ausrechnet: Die Werkbank muss je Stufe dort landen, wo die Engine landet;
der Prüfstand dieselbe Bilanz zählen; der Explorer dieselbe Verteilung
zeigen. Damit gilt der Test auch für jede künftige Lektionsdatei einer
bekannten Vorlage. Er braucht keine neue Abhängigkeit (Puppeteer ist schon
da) und ein Testkonto.

### Was geprüft wurde

| Prüfung | Ergebnis |
|---|---|
| `npm run test:lernen` | 92 von 92 — neu: Ton und Assets; unbestätigte Ausführung und Dublette; Zeiten und Prozesskarte; KI-Schritt und Abhängigkeiten; Prüfstand; Sprachmodell; Vorlagenkarte; Formelleser und Rechner; für jede Werkbank-Lektion: Start ungelöst, Auflösung trifft; für 01.05, 03.08, 03.10, 02.08, 07.08, 14.01 und 14.03: Die Datei trägt, was ihre Auflösungstexte behaupten; für jede Animation: Zeitplan, Lesetempo, Denkpause, Textfassung, Musterlösung wörtlich gesprochen, Aufnahme passt Zeile für Zeile zum Sprechertext |
| `npm run test:unit` | 279 von 279 |
| Typprüfung, Lint der geänderten Dateien, `next build` | ohne Befund |
| `npm run test:lernen-browser` über alle 20 Lektionen | 272 von 272 |
| Browser, 03.06 · 10.02 · 10.10 (Desktop, Selbstkontrolle an, Telefonbreite) | 50 von 50 (Stand vor dem Rechner) |
| Browser, 01.05 · 03.08 · 03.10 (Desktop, Selbstkontrolle an, Telefonbreite) | 41 von 41 (Stand vor dem Rechner) |
| Browser, die drei Referenzlektionen | 66 von 66 (Stand vor dem Rechner) |
| Navigation, langsame und fehlende Verbindung | 11 von 11 (Stand vor dem Rechner) |
| Ton und Auslieferung | 18 von 18 (Stand vor dem Rechner) |
| Barrierefreiheit (axe, WCAG 2 A/AA), 31 Zustände in neun Lektionen | ohne Befund (Stand vor dem Rechner) |
| Barrierefreiheit, Tastatur, Export und Telefonbreite der vier Rechner-Lektionen, je neun Zustände | ohne Befund |
| Bilder der acht Animationen, je Szene eines, auf Überläufe geprüft und angesehen | ohne Befund, nachdem die Bühne die Schrift an die Textlänge anpasst |
| Laufzeitkosten über alle 20 Lektionen | kein Verstoß: kein fremder Host, kein KI-Dienst, kein Schlüssel, alle Bühnen ohne Netz bedienbar |

Zwei Adressen sind dazugekommen, beide auf dem eigenen Server: die
Auslieferung der Sprecheraufnahme (`/api/akademie/lektionsasset`) und das
Sichern beim Verlassen (`/api/akademie/lektionsstand`).

Die Zeilen eins bis vier und die letzten beiden stammen aus dem Durchlauf
auf dem Stand, der übergeben wird. Die Zeilen mit dem Vermerk „Stand vor
dem Rechner“ liefen zuletzt vor dem Einbau der Rechner-Vorlage und sind
seither nicht wiederholt; was sie prüfen, deckt der Test im Repository
(Zeile vier) für alle 20 Lektionen großenteils ab. Alle Abnahmen außer
Zeile eins bis vier liefen mit dem Testwerkzeug der Entwicklungsumgebung
und liegen nicht im Repository.

