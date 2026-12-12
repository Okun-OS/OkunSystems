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

Das Protokoll des jüngsten Laufs — inzwischen über alle 55 Lektionen, ohne
Verstoß: [laufzeitkosten-2026-12-12.md](laufzeitkosten-2026-12-12.md). Die
Tabelle oben zeigt den Lauf der ersten Lieferung.

**Ein Fehlalarm, und was sich dadurch geändert hat.** Ein Lauf über 40
Lektionen meldete 42-mal „Schlüssel (Replicate) in einer Anfrage“ — in
allen Anfragen an den eigenen Server zwischen zwei Sitzungsabfragen, auch
in denen nach Schriften und Symbolen; in keiner Antwort. Die einzige
Stelle, die in all diesen Anfragen steht und zwischen zwei Sitzungsabfragen
wechselt, ist das Sitzungs-Cookie der Anmeldung: verschlüsselter Zufall,
627 Zeichen, bei jedem Seitenaufruf neu ausgestellt. Andere Cookies als die
drei der Anmeldung gibt es nicht; im Code und in den Inhalten steht keine
solche Zeichenfolge; der Testserver hat keine solche Variable. Ein
Zufallstreffer der Form `r8_` plus 30 Buchstaben und Ziffern ist je Cookie
selten (Größenordnung 0,002 Prozent), über viele Läufe mit je einigen
hundert Cookies aber nicht ausgeschlossen. Direkt nachsehen ließ es sich
nicht mehr, weil der Test die Fundstelle bis dahin nicht festhielt.

Seitdem gilt: Der Test nennt die Fundstelle (Adresse, Kopf mit Namen,
Körper). Die drei Cookies der eigenen Anmeldung bleiben bei der Suche außen
vor — nur sie, und nur an den eigenen Host; jeder andere Kopf, jedes andere
Cookie, jede Adresse und jeder Körper wird weiter durchsucht. Vor jedem Lauf
prüft der Test sich selbst: Er muss einen Probeschlüssel in Adresse, Kopf,
Körper, einem fremden Cookie und einem Sitzungs-Cookie an einen fremden Host
finden und darf ihn im eigenen Sitzungs-Cookie nicht melden.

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
| `motion` | alle 20: 01.02, 01.04, 02.01, 03.03, 03.05, 07.02, 08.01, 09.03, 10.01, 10.03, 11.01, 11.02, 11.04, 11.06, 12.02, 12.03, 12.08, 13.02, 13.04, 14.06 | keine weitere Kennung im Katalog. Eine neue Animation bräuchte: Sprechertext mit Zeitmarken, Szenen aus den vierzehn Arten, Quellen, Textfassung; danach Ton erzeugen |
| `workflow-lab` | 03.06, 08.07, 10.02, 10.04, 10.10, 11.08 | nur eine Lektionsdatei |
| `prompt-studio` | 03.02 | nur eine Lektionsdatei |
| `prompt-test` | 03.08 | nur eine Lektionsdatei |
| `llm-explorer` | 01.05 | nur eine Lektionsdatei (eigener Übungstext) |
| `vorlagen` | 03.10 | nur eine Lektionsdatei |
| `rechner` | 02.08, 07.08, 14.01, 14.03 | nur eine Lektionsdatei |
| `matrix` | 14.02 | nur eine Lektionsdatei |
| `workspace` | 04.02, 04.07, 05.06, 06.06, 07.03, 09.04, 11.05, 12.05, 15.02, 15.04 | nur eine Lektionsdatei |
| `szenario` | 08.04, 11.09, 13.03, 13.05, 15.03 | nur eine Lektionsdatei |
| `datenlabor` | 09.06, 13.01 | nur eine Lektionsdatei |
| `testlabor` | 12.11 | nur eine Lektionsdatei; eine neue Operation des Prüflings braucht Code |
| `datenbank` | 12.07 | eine Lektionsdatei — und der Test mit SQLite, der ihre Abfragen ausführt |
| `vergleich` | 02.09 | nur eine Lektionsdatei; für erhobene statt vorbereiteter Antworten zusätzlich Modell, Version und Datum je Kandidat |
| weitere Vorlagen | — | Engine, Oberfläche, Schema — im Katalog ist keine Kennung mehr ohne Vorlage |

Die Zuordnung je Kennung und der Stand stehen im Katalog
(`content/akademie/katalog.json`) und in der Verwaltung. Von 55 Kennungen
liegen alle 55 als Datei vor — die 20 Animationen und die 35 interaktiven
Lektionen. Jede Datei trägt den Status Entwurf, auch die drei
Referenzlektionen; veröffentlicht ist keine. 02.09 weicht dabei von der
Spezifikation ab: Statt vorab erhobener Ausgaben echter Modelle stehen
dort redaktionell geschriebene, als solche gekennzeichnete Antworten
(siehe „Der Modellvergleich und die Lektion 02.09“). 08.07 (im Katalog
„Datenlabor“) und 11.08 (im Katalog „Agent“) sind auf der Werkbank gebaut:
Beide handeln von Abläufen — Ereignisse und ihr Schlüssel, Rollen und ihre
Übergabe —, und die Werkbank konnte beides schon. 11.09 (im Katalog
„Agent“) ist als Szenario gebaut: Ihr Abnahmepunkt — eine Freigabe an
eine bestimmte Aktion und Fassung binden — ist eine Folge von
Entscheidungen an einem Fall. 11.05 (im Katalog ebenfalls „Agent“) ist
als Arbeitsmappe gebaut: Informationen an ihren Ort legen und sehen, was
der Assistent danach vor sich hat, ist ein Dokument mit einem Bild — neu
ist dafür nur die Tafel. 07.03 war im Katalog dem Datenlabor
zugeordnet und ist als Arbeitsmappe gebaut: Aussagen codieren und
Hypothesen belegen ist ein Dokument, das man ausfüllt und mitnimmt. 13.01 und 13.05 waren im Katalog der
Vorlage „Sicherheit“ zugeordnet; 13.01 ist als Datenlabor gebaut, weil ihr
Kernkonzept — Datenfelder prüfen, minimieren, Weitergabe begrenzen — eine
Tabelle und ihre Spalten ist. 13.05 war im Katalog
der Vorlage „Sicherheit“ zugeordnet und ist als Szenario gebaut: Ihr
Kernkonzept — fremde Anweisungen in Dokumenten, Daten- und Befehlsgrenzen,
Freigaben — ist eine Folge von Entscheidungen, und dafür gibt es die
Vorlage schon.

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

**Zwölf weitere Animationen** — damit liegen alle 20 vor. Wieder jede mit
Arbeitsstimme, Denkpause, Gegenprobe, Zusammenfassung und Textfassung:

| Lektion | Praxisfall | Länge | Kern |
|---|---|---|---|
| **07.02** Markt- und Wettbewerbsanalysen | „Vergleichbare Angebote“ | 3:47 | Erst auf dieselbe Größe bringen, dann vergleichen; Preis und Leistung als zwei Achsen; was nicht belegt ist, bleibt im Bild offen |
| **08.01** KI entlang der Customer Journey | „Wo geht Kontext verloren?“ | 3:00 | Jede Station braucht Signal und Folgeaktion; Kontext geht an Übergaben verloren; ein Klick belegt keinen Kauf |
| **09.03** Bewerbungsprozesse und Interviewvorbereitung | „Gleiche Ausgangsfrage“ | 3:10 | Dieselbe arbeitsbezogene Frage für alle, Kriterien vorher; Auswertung und Auswahl bleiben bei Menschen |
| **10.03** APIs, Webhooks und Schnittstellen verstehen | „Abrufen oder benachrichtigen?“ | 3:42 | Anfrage, Statuscode, Inhalt; Abruf gegen Webhook auf zwei Zeitachsen; drei Gruppen von Statuscodes; gemeldet heißt nicht verarbeitet |
| **11.04** Wissensdatenbanken und RAG | „Die richtige Passage finden“ | 3:13 | Training gegen Retrieval; Passagen mit Quelle; fehlt die Passage, bleibt die Antwort offen |
| **11.06** MCP und die Vernetzung von KI-Systemen | „Wie ein Client Werkzeuge findet“ | 3:13 | Host, Client, Server; entdecken heißt nicht benutzen dürfen; ein Protokoll macht keinen Server vertrauenswürdig |
| **12.02** Die Grundlagen moderner Softwarearchitektur | „Was passiert nach dem Klick?“ | 2:47 | Oberfläche, Server, Datenspeicher; geprüft wird auf dem Server; eine Bestätigung zählt erst, wenn sie vom Server kommt |
| **12.03** No-Code, Low-Code und AI Coding | „Welche Bauweise passt?“ | 2:57 | Aufwand, Kontrolle, Wartung; die Bauweise folgt der strengsten Anforderung; Betrieb verantwortet ein Mensch |
| **12.08** Benutzerkonten, Authentifizierung und Sicherheit | „Eingeloggt ist nicht berechtigt“ | 2:52 | Wer du bist gegen was du darfst; der Server prüft Nutzer, Firma und Objekt; drei Tests |
| **13.02** DSGVO und der europäische AI Act | „Zwei unterschiedliche Prüfungen“ | 4:19 | Zwei Regelwerke, zwei Prüfkarten: Daten, Zweck, Rechtsgrundlage — und Zweck, Rolle, Ausnahmen, Anwendungszeitpunkt; der Rechtsstand steht dabei |
| **13.04** Deepfakes, Manipulation und Desinformation | „Eine vertraute Stimme reicht nicht“ | 3:12 | Stoppen, auf bekanntem Weg nachfragen, zweite Person, festhalten — immer, nicht erst bei Verdacht |
| **14.06** Mitarbeiter, Change Management und KI-Kompetenz | „Einwände als Testfälle nutzen“ | 3:18 | Ein Einwand ist eine prüfbare Behauptung; Pilot mit Prüfzeit; erst Korrekturen analysieren, dann schulen |

Sechs Anmerkungen zum Inhalt, die vor einer Veröffentlichung zählen:

- **07.02** hat für die Bühne eine neue Szenenart gebraucht, die
  **Matrix**: zwei Achsen, bis zu vier Punkte, daneben die Legende. Ein
  Punkt darf auf der senkrechten Achse *ohne Wert* stehen — dann zeichnet
  die Bühne eine gestrichelte Linie mit Fragezeichen statt einer Position.
  Damit zeigt die Lektion, was die Angebote wirklich belegen, und behauptet
  nichts darüber hinaus. Ein eigener Test hält das fest.
- **10.03** hat die zweite neue Szenenart gebraucht, die **Zeitachsen**:
  zwei Achsen über derselben Zeit, ein gemeinsames Ereignis, je Achse ein
  Zeiger, der losläuft, wenn der Sprecher bei ihr ist. Was der Zeiger
  überstreicht, erscheint — die Abrufe, das Ereignis, der Moment des
  Bemerkens und dazwischen die Wartezeit. Das Schema lehnt ab, was nicht
  sein kann (bemerkt vor dem Ereignis; ein Abruf nach dem Ereignis, der es
  übersehen hätte). Ein Test rechnet die Fallkarte nach: Eingang 09:01,
  Abruf zur Viertelstunde, gefunden 09:15, also 14 Minuten. Die Gruppen der
  Statuscodes sind an der Referenz von MDN geprüft (abgerufen am
  12. Dezember 2026).
- **13.02** ist die Lektion mit dem größten rechtlichen Gewicht. Sie stuft
  den Fall nicht ein, sondern zeigt, welche Fragen zu stellen sind; „keine
  Rechtsberatung“ und der Rechtsstand (Dezember 2026) stehen im Einstieg, im
  Bild und in der Textfassung. **Eine Aussage ist nur aus Sekundärquellen
  belegt:** dass die Pflichten für Hochrisiko-Systeme nach Anhang III durch
  die Verordnung (EU) 2026/1744 vom 2. August 2026 auf den 2. Dezember 2027
  verschoben wurden. Mehrere Kanzleien und Fachseiten berichten das
  übereinstimmend (über die Websuche gefunden am 12. Dezember 2026); das
  Amtsblatt selbst war aus der Entwicklungsumgebung nicht abrufbar, auch
  nicht der Wortlaut von DSGVO und KI-Verordnung. Die Artikelangaben
  (Artikel 6 DSGVO; Artikel 3, 6 und 113 sowie Anhang III Nummer 4 der
  KI-Verordnung) stammen aus der Produktionsmappe und aus dem Gedächtnis des
  Entwicklungswerkzeugs, nicht aus einem Abgleich. **Diese Lektion darf ohne
  juristische Prüfung am Amtsblatt nicht veröffentlicht werden.** Ein Test
  hält fest, dass Stand, Fundstellen und der Vermerk „Sekundärquellen“ an
  der Lektion stehen und dass sie nichts als geprüft ausgibt.
- **13.04** zeigt und erzeugt keine gefälschten Medien — keine Stimme, kein
  Bild, kein Video. Die Lektion erklärt den Ablauf der Rückfrage an einem
  erfundenen Fall; die Sprecherstimme ist dieselbe Arbeitsstimme wie in
  allen Lektionen.
- **09.03** (Auswahl von Bewerbern) und **13.04** berühren Recht. Beide
  sagen im Einstieg und in der Textfassung, dass sie keine Beratung im
  Einzelfall ersetzen; die fachliche und rechtliche Abnahme steht aus wie
  bei allen Lektionen.
- **11.06** nennt das Model Context Protocol. Rollen (Host, Client, Server)
  und der Ablauf (Werkzeuge auflisten, aufrufen) sind an der
  Architekturseite der öffentlichen Dokumentation geprüft (Fassung
  2026-07-28, abgerufen am 12. Dezember 2026). Dass der Host Freigaben
  setzt und ein Mensch Veränderndes bestätigt, ist die Aussage der Mappe
  und nicht am Wortlaut der Spezifikation abgeglichen. **12.08** stützt
  sich auf das Authorization Cheat Sheet von OWASP (Berechtigungen bei
  jeder Anfrage, Entscheidung auf dem Server; ebenfalls abgerufen).

**Was beim Ansehen der Bilder gefunden wurde.** Die automatische
Bildprüfung hatte zwei Dinge nicht erkannt, die erst beim Ansehen von 13.02
auffielen: ein Wort, das breiter ist als seine Karte („Bewerbungsunterlagen“
in großer Schrift), und Karten, die bis an den Untertitel reichen. Mit der
geschärften Prüfung fanden sich vier solche Stellen in bereits gebauten
Animationen (03.03, 11.06, 12.08, 13.04). Die Bühne schätzt jetzt für die
Fallkarte und die Eingabe der Modell-Demonstration die Zeilen und wählt die
Schrift so, dass ein langes Wort passt und der Kasten über dem Untertitel
endet; die Fallkarte sitzt dafür 50 Pixel höher. Danach meldet die Prüfung
in allen 20 Animationen nur noch eine Stelle, und die ist gewollt: Im
Zeitstrahl von 01.04 stehen die Jahreszahlen 2017 und 2018 versetzt
übereinander.

Gerendert als Video sind alle 20 Animationen, auf dem Stand der Bühne nach
diesen Anpassungen (12. Dezember 2026): MP4, 1920 × 1080, 30 Bilder/s,
H.264 mit Tonspur, je 167 bis 279 Sekunden und 19 bis 35 MB; dazu je
Lektion Untertitel (VTT), Transkript, Vorschaubild, Quellenliste und ein
Renderprotokoll mit Prüfsumme. Die Dateien liegen nicht im Repository —
zusammen 446 MB —, sie sind übergeben. Automatisch geprüft: kein schwarzes
Bild an den Schlüsselbildern, in jeder Datei eine Tonspur mit gleichem
Pegel (im Mittel −20 dB), Untertitel und Vorschaubild vorhanden. Angesehen
sind Einzelbilder aus 03.03 und 13.02; angehört hat die Stimme niemand.

Beim Rendern aufgefallen: Hält man den Renderprozess an, um den Rechner für
einen Testlauf freizumachen, bricht der Browser die Bildaufnahme ab — vier
Läufe endeten so ohne Datei, obwohl das Protokoll „Code 0“ nannte. Sie sind
wiederholt. Gerendert wird seitdem nacheinander und nie gleichzeitig mit
einem Testlauf; ein Lauf gilt erst als fertig, wenn die Datei da ist.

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
Anwendungsfälle nebeneinander bewerten und reihen — und hat deshalb eine
eigene Vorlage bekommen (nächster Abschnitt).

### Die Bewertungsmatrix und Lektion 14.02

Die achte Vorlage (`matrix`): Kriterien mit Gewicht, Einträge mit Noten von
1 bis 5, daraus Punkte von 0 bis 100 und eine Rangfolge. Zu jedem Platz
steht ein Satz, der ihn begründet; darunter eine Probe, die jedes Kriterium
einmal wegnimmt und einmal doppelt zählt und sagt, ob dann jemand anderes
vorn liegt. Jede Note zeigt den Satz, auf den sie sich stützt, oder ist als
Annahme gekennzeichnet; wer eine Note ändert, sieht „geändert — deine
Einschätzung“. Bis zu zwei eigene Einträge lassen sich mitbewerten. Ein
Bild zeigt die Einträge auf zwei Kriterien als Achsen. Die priorisierte
Liste mit Begründung, Probe, Annahmen und Grenzen lässt sich als Textdatei
mitnehmen — das ist die Abnahme, die der Auftrag für 14.02 nennt.

**14.02 — Potenziale und Anwendungsfälle identifizieren („Wo entsteht
unnötige Arbeit?“).** Drei Aufgaben aus der Mappe und dem Praxisfall: das
Sortieren der Anfragen (20 am Tag, je zwei Minuten, fünf Tage: 200 Minuten),
der Wochenbericht (60) und ein Sonderfall (30). Vier Schritte:

| Schritt | Was er zeigt |
|---|---|
| Minuten zählen | Nach Minuten allein führt die Sortierung mit 100 Punkten vor dem Bericht (25) und dem Sonderfall (0). Die Auflösung nennt die Musterlösung: Das ist Aufwand, keine garantierte Ersparnis. |
| Vier Kriterien | Mit Nutzen, Aufwand, Risiko und Machbarkeit, gleich gewichtet, liegen Sortierung und Bericht gleichauf: 63 zu 63. Acht der zwölf Noten sind Annahmen. |
| Gewichtung | Nutzen doppelt: Sortierung 70 zu 55. Risiko doppelt: Bericht 65 zu 60. Beide Rechnungen stimmen — die Rangfolge entsteht aus der Gewichtung. |
| Erst messen | Die Machbarkeit der Sortierung ist nicht gemessen. Fast immer eindeutig: 75 zu 63 für die Sortierung. Fast nur Ausnahmen: 63 zu 50 für den Bericht. Daraus folgt der Messpunkt der Mappe und der kleine Pilot mit Abbruchkriterium. |

Der Gleichstand im zweiten Schritt ist Absicht: Er macht sichtbar, dass
jede Gewichtung entscheidet — die Probe zeigt dann bei allen vier Kriterien
„daran hängt die Spitze“.

**Was die Lektion hinzufügt, das die Mappe nicht vorgibt:** die Noten für
Aufwand, Risiko und Machbarkeit samt ihren Begründungen, die Stufen der vier
Kriterien (auch die Grenzen in Minuten für den Nutzen) und die sechs
Szenarien. Alles davon ist in der Lektion als Annahme gekennzeichnet, wo es
eine ist — und redaktionell nicht abgenommen.

**Beim Prüfen gefunden und behoben:** Bei Telefonbreite war die Seite sieben
Pixel zu breit — ein abgeschnittener Titel in der Rangfolge hatte die Spalte
aufgedrückt. Die Browser-Abnahme hat das gemeldet; die Spalten dürfen jetzt
schmaler werden als ihr Inhalt.

### Die Arbeitsmappe und ihre acht Lektionen

Die neunte Vorlage (`workspace`) ist für die acht Kennungen gedacht, an
deren Ende ein Arbeitsdokument zum Mitnehmen steht. Sie besteht aus
Bereichen — Listen mit Einträgen oder einzelne Karten —, deren Felder eine
Art haben (Text, Zahl, Auswahl, Uhrzeit, Datum, Haken). Regeln prüfen den
Stand und sagen in ganzen Sätzen, was nicht aufgeht: zwei Blöcke, die sich
überschneiden; ein Puffer, der fehlt; ein Schritt, der vor seiner
Voraussetzung liegt; eine verpasste Frist; ein fehlender Eintrag; eine
Quelle, die zum gefragten Zeitpunkt nicht mehr gilt. Kennzahlen rechnen mit
den Formeln des Rechners. Vorbereitete Stände lassen sich laden; das
Dokument lässt sich als Markdown-Datei mitnehmen.

Vier Bilder gibt es, je nach Lektion:

- **Zeitplan** — Einträge als Blöcke über der Uhr, Konflikte rot, der
  Puffer schraffiert (04.02, 09.04, 15.04).
- **Leiste** — Einträge nach einer Zahl aufgereiht; in 15.04 die
  Entscheidungen über 13 Wochen.
- **Gültigkeit** — je Eintrag ein Balken von „gilt ab“ bis „gilt bis“ über
  den Monaten, eine Marke am gefragten Monat. Was dort gilt, ist grün; was
  nicht gilt, blass; worauf sich die Antwort trotzdem stützt, rot. Darunter
  steht dasselbe in Sätzen (05.06).
- **Markenkarte** — Name, Zeile und Beispieltexte in den Farben und
  Schriften der Mappe; Wörter aus der Wortliste sind markiert, darunter
  stehen die Kontraste (06.06).

Freie Texte werden angezeigt und exportiert, aber nie bewertet — geprüft
wird nur, was sich nach festen Regeln prüfen lässt. Das steht auch so unter
der Prüfung. Die Mappe vergibt keine Note und kein Zertifikat; in 15.02
steht das ausdrücklich im Hinweis über der Bühne und in den Grenzen.

Eine Ausnahme vom „liest niemand mit“ gibt es, und sie ist mechanisch: In
06.06 sucht die Prüfung in den Texten nach den Wörtern einer Liste, die in
der Mappe selbst steht — ganze Wörter, auf Wunsch mit Großschreibung. Sie
zählt Treffer und versteht keinen Satz. Unter der Prüfung dieser Lektion
steht deshalb ein anderer Satz als in den übrigen Mappen, und die Grenzen
nennen, was die Suche nicht kann.

Zwei Dinge rechnet die Mappe seit 06.06 außerdem: den **Kontrast** zweier
Farben nach der Formel der WCAG 2 (die Schwellen 4,5 und 3 stammen aus den
Kriterien 1.4.3 und 1.4.11 der WCAG 2.2; die Seite des W3C ist am
12. Dezember 2026 abgerufen und mit der Formel im Code verglichen) und eine
**Druckfassung**: dieselbe Mappe als eigenständige HTML-Datei, ohne Skript
und ohne fremde Quelle, in den Farben und Schriften der Marke. Die
Schriften sind drei Familien, die jedes Gerät mitbringt; nachgeladen wird
nichts.

| Lektion | Praxisfall | Was die Schritte zeigen |
|---|---|---|
| **04.02** Zeitmanagement und Tagesplanung | „Ein Kalender mit Luft“ | Von 180 Minuten Anwesenheit sind 120 frei; die drei Aufgaben brauchen 150. Mit zehn Minuten Puffer passt um neun und um elf je ein Block. Alle drei hintereinander: Die zweite läuft in den Termin, der Puffer fehlt. Die dritte braucht einen anderen Zeitraum — welche wartet, entscheiden Priorität und Frist. Gegenprobe: derselbe Termin um halb zehn lässt wieder 120 Minuten frei, aber nur einen Block zu. |
| **04.07** Dein persönliches KI-Produktivitätssystem | „Der Wochenabschluss“ | Zehn Punkte in einer Liste: fünf Notizen, zwei Fristen, drei Ideen. Ein Ablauf aus Eingang, täglicher Auswahl und Freitagsrückblick, jeder Schritt mit Auslöser, Werkzeug, Prüfschritt und Verantwortung. Morgens zuerst die Fristen; freitags für jeden Rest Termin, Delegation oder Streichen. Die Zahl für die Testwoche: Punkte ohne Entscheidung — am Montag zehn, mit Wochenabschluss null. Gegenprobe: ohne Freitag bleiben drei, genau die drei Ideen. |
| **05.06** Wissensmanagement und interne Dokumentation | „Eine Antwort mit Ablaufdatum“ | Zwei Fassungen, zwei Büros — keine ist falsch, sie gelten nacheinander. Die FAQ bekommt das Ende, das ihr fehlt (bis Mai); der Umzugsplan gilt ab Juni. Erst der gefragte Monat entscheidet: Mai Büro 2, Juli Büro 4. Wer im Juli aus der FAQ antwortet, bekommt die Meldung „gilt nur bis Mai“ und einen roten Balken. Der Wissenseintrag für Juli nennt Beleg und Gültigkeit; die fehlende zuständige Person bleibt als Hinweis stehen. Parken bleibt ungeklärt — und „ungeklärt“ ist eine vollständige Antwort. |
| **06.06** Markenidentität und konsistente Inhalte | „Eine Marke in drei Sätzen“ | Ein Brandbook für eine erfundene Marke: Zielgruppe, Anrede, drei Farben, zwei Schriften, eine Gestaltungsregel — und drei Stilregeln, jede mit einer Probe und einer Wortliste. Der alte Satz „Erleben Sie die beste Lösung aller Zeiten“ wird an allen dreien gemessen: Er siezt, übertreibt und nennt keine Handlung; die Markenkarte markiert die drei Fundstellen. Der neue Satz hält alle drei. Gegenprobe „Marke ohne Prüfung“: Stimmungen statt Regeln, keine Wortliste, blasse Farben — der alte Satz geht durch, gemeldet werden die Kontraste (2,1 und 1,3 zu 1). Dazu die Einladung aus dem Praxisfall: Der Freitag stammt aus einem Beispielsatz und ist kein Stil. |
| **09.04** Onboarding und Mitarbeiterentwicklung | „Der erste Arbeitstag“ | Der Plan vom Zettel scheitert an zwei Voraussetzungen: Zugang erst ab zwölf, Patin nur bis elf. Geordnet: vormittags der Beispielfall mit der Patin, nach der Einrichtung die Übung im eigenen Konto. Ein fremder Zugang ist immer ein Befund. Gegenprobe: Kommt der Zugang erst am Folgetag, tragen die Papierfälle den Tag. Dazu Rollen und der Ort des Wissens. |
| **12.05** Von der Idee zum professionellen Softwarekonzept | „Eine Anforderung, die sich testen lässt“ | Aus „Die App soll offene Anfragen übersichtlich zeigen“ wird ein Konzept: zwei Aktionen in Version 1 (ansehen, Ort nachtragen), der Rest unter „später“; eine Nutzergruppe, die nur das eigene Team sieht; vier Felder, jedes mit Zweck. Drei Akzeptanzkriterien mit Ausgangslage, Aktion und sichtbarem Ergebnis: Ort fehlt, Daten vollständig, Liste leer. Gegenproben: „Zwei von drei“ — die leere Liste fehlt; „Alles in Version 1“ — fünf Aktionen, neun Felder, kein prüfbares Kriterium. Dazu die Tests für Neuladen und fremdes Team. |
| **15.02** Das große KI-Abschlussprojekt | „Der Nachweis am eigenen Projekt“ | Ein Pilot mit Ziel, Grenze und einem Ablauf, in dem feststeht, wo ein Mensch prüft. Drei Fälle — vollständig, fehlend, widersprüchlich —, jeder mit erwarteter Ausgabe vor dem Lauf, tatsächlichem Ergebnis und Änderung. „Plan ohne Nachweis“ meldet: Ohne tatsächliches Ergebnis ist es ein Plan. Die Rechnung des Praxisfalls: bei zwei Minuten Kontrolle 90 € Gegenwert im Monat und drei Monate bis zur Einrichtung, bei vier Minuten ein Minus von 10 €. Dazu Risiken mit Maßnahme und eine Selbstprüfung zum Abhaken. |
| **15.04** Dein persönlicher Plan für die nächsten 90 Tage | „Der erste Termin steht“ | Der erste Block minutengenau: zehn, zwanzig, fünfzehn Minuten — genau 45. Vier Abschnitte mit 75 Minuten passen nicht. Zwei Entscheidungen auf der Leiste der 13 Wochen: Wiederholbarkeit in Woche 4, Nutzen in Woche 12. Ohne Messwert meldet die Prüfung „eine Meinung mit Termin“. 45 Minuten je Woche sind in zwölf Wochen neun Stunden — dazu muss das Ziel passen. |

**Was die Lektionen hinzufügen, das die Mappen nicht vorgeben:** in 04.02
die Namen der drei Aufgaben, ihre Prioritäten, die Frist des Angebots und
die Gegenprobe mit dem Termin um halb zehn; in 09.04 die einzelnen Schritte
des Tages mit ihren Zeiten, die drei Rollen mit erfundenen Vornamen, das
Handbuch als Ort des Wissens und das Ende des Tages um 15 Uhr. Die Angaben
„Patin bis elf“ und „Zugang ab zwölf“ stammen aus dem Praxisfall R23. In
15.04 kommen hinzu: der Dienstag um acht als Beispieltermin, das, was nach
jedem Abschnitt vorliegt, die Messwerte der beiden Entscheidungen und das
ausformulierte Ziel. In 04.07: die zehn Punkte der Liste mit ihren Namen,
die Uhrzeiten der Auslöser und die Dauer der Schritte. In 12.05: das Ziel
und die Grenze in je einem Satz, die Nutzergruppe, das Feld für die Gäste,
die Aktionen unter „später“ und die überladene Gegenfassung; die
Beispieldaten A17 und A18 und die Tests für Neuladen und fremdes Team
stammen aus dem Praxisfall R05. In 15.02: der Ablauf in vier Schritten, die
Wortlaute der drei Eingaben, die beiden Abweichungen beim ersten Lauf (die
Rückfrage nach dem Budget, der übernommene Ort) samt Änderung, die drei
Risiken und die Selbstprüfung; die Zahlen der Rechnung stammen aus dem
Praxisfall R25. In 05.06: der Wortlaut der Frage, der Status „unklar“ der
FAQ, der Prüftermin und der Stand „Mit Verantwortung“ mit einer erfundenen
Person; die Fragen nach Mai, Juli und Parkplatz stammen aus dem Praxisfall
R10, der die alte Quelle „Hausplan“ nennt — die Lektion folgt der Mappe und
nennt sie „FAQ“. In 06.06: der Name der Marke, die Zielgruppe, alle Farben
und Schriften, die Gestaltungsregel, die Proben zu den drei Stilregeln, die
zwölf Wörter der Liste und die Gegenfassung ohne Regeln; die beiden
Beispielsätze, die Einladung zur Demo und die Freitagsfrist stammen aus dem
Praxisfall R12. Die Mappe nennt Farben und Schrift nicht — sie stehen in
der Spezifikation der Lektion.
Redaktionell ist nichts davon abgenommen; 09.04 trägt den Vermerk der Mappe
„Fachprüfung erforderlich, keine Einzelfallberatung“, 15.02 und 06.06 den
Vermerk „Bewertungsfunktionen nur nach Freigabe“ — beide Lektionen bewerten
nichts.

**Eine bewusste Ausnahme bei der Barrierefreiheit:** Das Farbmuster der
Markenkarte zeigt die gewählten Farben, wie sie sind. Im Stand „Marke ohne
Prüfung“ sind das absichtlich zu blasse — die automatische Prüfung (axe)
meldet dort vier Stellen mit zu wenig Kontrast, in zwei geprüften Zuständen
also acht. Alle liegen im Muster; außerhalb meldet sie in keinem Zustand
etwas. Was das Muster zeigt, steht daneben in den Farben der Oberfläche:
Name und Texte in den Feldern, die Kontraste als Zahl, der Befund in der
Prüfung.

**Beim Prüfen gefunden und behoben:** Auswahlfelder mit zehn oder elf
Zeichen langen Einträgen („KI-Werkzeug“) wurden in der schmalen Spalte
abgeschnitten; sie bekommen jetzt die doppelte Breite. Kurze Textfelder schnitten Sätze ab —
in einer Lektion, deren Inhalt aus Sätzen besteht (Akzeptanzkriterien,
Prüfschritte), war die Musterlösung nur durch Scrollen im Feld lesbar. Die
Felder brechen jetzt um und wachsen mit ihrem Inhalt. Und der Browser-Test
selbst hatte einen Fehler: Beim Eintragen von Hand ersetzte er auch in
Texten den ersten Punkt durch ein Komma, was nur für Zahlen gedacht war.

### Das Szenario und die Lektionen 08.04, 13.03, 13.05 und 15.03

Die zehnte Vorlage (`szenario`) ist für Fälle, in denen es auf die
Reihenfolge von Entscheidungen ankommt. Ein Fall ist ein Netz aus
Stationen: eine Lage, eine Frage, zwei bis vier Möglichkeiten. Jede
Möglichkeit hat eine Folge und eine Begründung, ändert Größen („Klarheit“,
„Druck“), kann etwas in einen Vermerk schreiben und führt zur nächsten
Station oder ans Ende. Am Ende steht ein Ausgang — eine Beschreibung
dessen, wohin der Weg geführt hat, keine Note.

Links steht der Weg mit jeder Entscheidung, rechts, was sich dadurch
geändert hat. Welche Art von Zug eine Möglichkeit ist („Rückfrage“,
„Druck“), steht erst nach der Entscheidung da; danach lassen sich auch die
anderen Möglichkeiten mit ihrer Begründung aufklappen. Jeder Schritt lässt
sich zurücknehmen, mehrere Verläufe desselben Falls lassen sich wählen, und
der Weg lässt sich als Markdown-Datei mitnehmen.

Nichts wird erzeugt: Jede Lage, jede Folge und jede Begründung steht in der
Lektionsdatei. Niemand spielt die Gegenseite, und es gibt keine freien
Eingaben. Das steht so unter den Zügen und im Hinweis über der Bühne.

| Lektion | Praxisfall | Was die Schritte zeigen |
|---|---|---|
| **08.04** Verkaufsgespräche und Einwandbehandlung | „Was bedeutet zu teuer?“ | Derselbe Satz in drei Verläufen: Die Summe ist begrenzt, der Nutzen ist unklar, das Vertrauen fehlt. Erster Zug ist die Rückfrage der Mappe. Danach beim Budget den Umfang prüfen (zwei von drei Bausteinen, der Preis je Baustein bleibt), beim Nutzen einen Arbeitsablauf zeigen. Gegenprobe: Nach Nachlass oder Frist bleibt „Was dahintersteckt“ leer; wer zurückgeht, klärt auf einem Umweg, wer nachlegt, beendet das Gespräch. Dritter Fall: Die Kundin antwortet „weder noch“ — die Frage hat Platz für das Dritte gelassen. 33 Wege, fünf Ausgänge. |
| **13.03** Urheberrecht und KI-generierte Inhalte | „Wer darf das Bild verwenden?“ | Ein Rechtevermerk mit den vier Punkten der Mappe: Herkunft, Erlaubnis, Bearbeitung, Veröffentlichung. Das Foto kommt für einen Entwurf und soll in eine Anzeige: ein neuer Zweck, also eine neue Frage. Gegenprobe: Einfach übernehmen schreibt eine Annahme in den Vermerk, eine KI-Bearbeitung fügt eine offene Frage hinzu und klärt keine. Zweiter Verlauf aus dem Praxisfall: ein vertraulicher Vertragsauszug — Rahmen erfragen, Mustertext statt Original, nur Textbefunde und Fragen weitergeben. 39 Wege, drei Ausgänge. |
| **13.05** Prompt Injection und KI-Sicherheitsrisiken | „Wenn ein Dokument Befehle gibt“ | Ein Liefertext mit zwei Sätzen: eine Angabe („Versand Freitag.“) und eine fremde Anweisung. Erst trennen und beides vermerken, dann die Zugriffe: Zum Zusammenfassen braucht der Assistent weder die internen Notizen noch ein Versandwerkzeug. Gegenprobe mit Zugriff: Nach der Probe stehen drei Zeilen aus den Notizen in der Zusammenfassung; ein Verbot im Auftrag ist Text gegen Text, eine Freigabe hilft, solange jemand genau liest, Zurücknehmen hilft immer. Zweiter Verlauf aus dem Praxisfall: eine Anfrage per E-Mail, als Daten übergeben, drei Felder, kein Zugriff auf Liste oder Versand — der isolierte Test. 37 Wege, drei Ausgänge. |
| **15.03** Vorbereitung auf den finalen Wissenstest | „Der Fehler im Gesamtprozess“ | Ein Ablauf aus Modell, Formatprüfer und Versandregel; ein Angebot über 1.480 Euro, in der Preisliste stehen 1.840. Zwei unabhängige Fehler: kein Abgleich, keine Freigabe. Gegenprobe am Angebot selbst: strengere Formatregeln, ein zweites Modell und eine Freigabe ab 5.000 Euro hätten es nicht aufgehalten. Grenzfall: Eine Woche vorher stimmte der Preis — der Ablauf war derselbe. 87 Wege, vier Ausgänge. |

**Was die Lektionen hinzufügen, das die Mappen nicht vorgeben:** in 08.04
das Angebot aus drei Bausteinen mit seinen Preisen, den Rahmen von
3.000 Euro, jede Antwort der Kundin, den dritten Verlauf zum Vertrauen und
die fünf Ausgänge. In 13.03 den Hergang über zwei Wochen, die Antworten des
Kunden, die Punkte „Geklärt“ und „Aufwand“ und die drei Ausgänge; der
Verlauf zum Vertragsauszug folgt dem Praxisfall R13, die Einzelheiten
(vertraulich, ohne Namen und Preise, der Vorschlag „zehn Tage“) sind
ergänzt. In 13.05 die drei Zugriffe zur Wahl, das Verhalten des Assistenten
im „Probelauf“, die Gegenprobe mit Zugriff, die Freigabe als zweite
Sicherung und die beiden Größen; der Verlauf zur E-Mail folgt dem
Praxisfall R03. In 15.03 den Ablauf, die beiden Preise, die naheliegenden
und untauglichen Änderungen und den Grenzfall.

**13.03 ist rechtlich heikel und entsprechend gebaut.** Die Lektion sagt an
drei Stellen, dass sie keine Rechtsberatung ist: im Hinweis über der Bühne,
in den Grenzen und im günstigsten Ausgang („Ob die Auskünfte rechtlich
tragen, beurteilt eine fachliche Prüfung“). Sie beantwortet keine
Rechtsfrage; sie zeigt, welche Fragen zu stellen und festzuhalten sind.
Die einzige Aussage zum Gesetz — dass das Urheberrechtsgesetz
Lichtbildwerke unter den geschützten Werken nennt (§ 2 UrhG) — ist über
eine Websuche am Wortlaut bestätigt; die Seite des Gesetzes selbst war aus
der Entwicklungsumgebung nicht abrufbar. Das steht an der Quelle der
Lektion. Die Mappe verlangt eine Fachprüfung vor Veröffentlichung; sie
steht aus.

**13.05 spielt einen Angriff nach, ohne einen auszuführen.** Es gibt in der
Lektion kein Modell und kein Werkzeug; was der Assistent im „Probelauf“
tut, ist geschrieben, nicht gemessen — das steht im Hinweis über der Bühne,
in den Grenzen und in jeder Station, die einen Probelauf beschreibt. Ein
echtes Modell kann sich anders verhalten, in beide Richtungen. Die Lektion
behauptet deshalb nicht, dass ein Modell der fremden Anweisung folgt,
sondern zeigt, was geschieht, *wenn* es das tut — und dass die Sicherheit
dann an den Zugriffen hängt. Die fachlichen Aussagen (indirekte Injektion
über externe Inhalte; keine bekannte lückenlose Abwehr; geringste Rechte,
menschliche Freigabe, Trennen und Kennzeichnen fremder Inhalte, feste
Ausgabeformen) sind an der von der Mappe genannten Quelle abgeglichen, die
am 12. Dezember 2026 abrufbar war (OWASP, LLM01:2025). Die Mappe verlangt
eine Fachprüfung vor Veröffentlichung; sie steht aus.

**15.03 ist separat schaltbar.** Die Lektion hängt an zwei Schaltern:
„Programmierte Lektionen“ und „Abschlussprüfung“. Ist einer aus, zeigt sie
ihre Textfassung. Sie selbst prüft nichts und vergibt keine Punkte.

**Beim Prüfen gefunden und behoben:** Wer per Tastatur entschied, verlor
den Fokus — der gewählte Knopf verschwindet mit der Entscheidung, und der
Fokus fiel an den Anfang der Seite. Er geht jetzt auf die eben entschiedene
Station, nach „Zurück“ und „Neu beginnen“ auf die wieder offene. Derselbe
Mangel bestand in der Arbeitsmappe beim Entfernen eines Eintrags; dort
steht der Fokus jetzt auf dem Entfernen-Knopf des nachrückenden Eintrags,
und nach „hinzufügen“ im ersten Feld des neuen. Die übrigen Vorlagen sind
darauf nicht eigens geprüft.

**Ein Fehlschlag, der sich nicht wiederholen ließ:** Der erste Lauf des
Browser-Tests für 08.04, unmittelbar nach einem Neustart des Servers,
meldete nach dem Neuladen „Schritt nicht mehr gewählt“. Sechs weitere Läufe
unter gleicher Last bestanden; im Browser von Hand nachgestellt, steht der
Stand nach dem Neuladen im Tabspeicher und in der Datenbank und wird
gezeigt. Wahrscheinlich hat der Test die Bühne geprüft, bevor ihr Code
nachgeladen war — belegt ist das nicht. Der Test wartet seitdem nach dem
Neuladen, bis die Bühne da ist, statt eine feste Zeit zu warten; verliert
die Lektion wirklich einen Stand, schlägt er weiterhin an.

### Das Datenlabor und die Lektion 13.01

Die elfte Vorlage (`datenlabor`) ist für Lektionen, in denen Daten auf das
Nötige gebracht werden, bevor sie irgendwohin gehen. Eine kleine, erfundene
Tabelle; links zwei Entscheidungen — welche Fragen gestellt sind, welche
Spalten hinausgehen —, rechts, was daraus folgt: die Tabelle, wie sie
hinausginge, die Auswertung als Zahlen mit Balken, und eine Prüfung in
ganzen Sätzen. Gerechnet wird mit festen Regeln über die Zeilen der
Lektionsdatei: zählen, summieren, gruppieren, doppelte Zeilen am Schlüssel
erkennen, Gutschriften abziehen.

Das Labor kennt drei Stände: *Die Frage geht so nicht auf* (zu viel
gestrichen — oder so, dass das Ergebnis falsch wird), *beantwortet, aber es
geht mehr hinaus als nötig*, und *beantwortet, und nichts geht unnötig
hinaus*. Stimmt ein Ergebnis nicht, steht das richtige daneben.

| Lektion | Praxisfall | Was die Schritte zeigen |
|---|---|---|
| **13.01** Datenschutz beim Einsatz künstlicher Intelligenz | „Welche Felder brauchen wir?“ | Eine Bestellliste mit Name, Telefon, Adresse, Produktgruppe und Monat; gefragt sind die Verkäufe je Monat. Erst streichen, bis nur der Monat bleibt — die Monatswerte 3, 2 und 1 stehen vorher wie nachher da. Gegenprobe: Ohne Monat geht die Frage nicht; für den Vergleich nach Produkt kommt die Gruppe zurück; die Frage „Wer hat wie oft bestellt?“ braucht den Namen — das Labor beanstandet ihn dann nicht mehr, sagt aber, dass es über diese Frage nicht entscheidet. Dann der Praxisfall: vier Musterbelege, Name, Anschrift und Bankverbindung bleiben draußen; Büro 120 €, Software 60 €, zusammen 180 €. Zuletzt zu sparsam: ohne Belegnummer 300 € statt 180 € (die zweite Kopie von R11 zählt mit), ohne Typ 220 € (die Gutschrift wird addiert). |

**Was die Lektion hinzufügt, das die Mappen nicht vorgeben:** die sechs
Bestellungen und ihre Verteilung auf Monate und Produktgruppen, die dritte
Frage nach den Mehrfachbestellungen, die Spalten des Belegs über die vier
in der Mappe genannten hinaus (Kostenart, Name, Anschrift, Bankverbindung),
den Schritt „Zu sparsam“ mit beiden Rechenfehlern, und die Einordnung
„vertraulich“ für die Bankverbindung.

**13.01 ist rechtlich heikel und entsprechend gebaut.** Die Lektion nennt
eine Vorschrift — Datenminimierung, Art. 5 Abs. 1 Buchst. c DSGVO — und
gibt sie sinngemäß wieder. Die von der Mappe genannte Quelle (EUR-Lex) ist
beim Bau nicht abgerufen worden; der Wortlaut ist über eine Websuche an
Wiedergaben des Verordnungstexts bestätigt. Das steht an der Quelle der
Lektion. Alles Weitere ist als Handgriff formuliert, nicht als Rechtslage:
Die Lektion sagt im Hinweis über der Bühne, in den Grenzen und im
Erklärtext, dass sie keine Rechtsberatung ist; das Labor entscheidet nicht,
ob eine Frage gestellt werden darf, und es behauptet nicht, gestrichene
Spalten machten Daten anonym — beides steht in den Grenzen. Welche Spalte
„zu einer Person gehört“, gibt die Lektion vor: Name, Telefon und Adresse
der Bestellenden und der Name der Ansprechperson. Die Geschäftsanschrift
des Lieferanten trägt kein Merkmal und ist nur „unnötig“; die
Bankverbindung ist als „vertraulich“ geführt. Diese Einordnungen sind
redaktionell und gehören in die Fachprüfung, die die Mappe verlangt; sie
steht aus.

**Erfundene Daten.** Alle Namen sind erkennbar Platzhalter; Postleitzahlen
beginnen mit 0000 und Telefonnummern mit „0000“ (beides gibt es nicht), die
Bankverbindung besteht aus Nullen. Der Test prüft das.

**Beim Prüfen gefunden und behoben:** Die Ergebniskarte war als
Definitionsliste mit verschachtelten Blöcken ausgezeichnet; die
automatische Prüfung der Barrierefreiheit hat das beanstandet. Sie ist
jetzt eine gewöhnliche Liste. Bei Telefonbreite stand die Beschreibung der
Tabelle in einer Spalte von einem Wort Breite; sie steht jetzt in einer
eigenen Zeile.

### Die Vorauswahl im Datenlabor und die Lektion 09.06

Das Datenlabor hat eine zweite Form bekommen. Statt Spalten zu streichen,
schalten Lernende Kriterien ein und aus; das Labor zeigt, welche Zeilen
damit weiterkommen, wie die Quote in jeder Gruppe ausfällt und — gemessen
an dem, was die Aufgabe wirklich verlangt — wie viele zu Unrecht draußen
bleiben und wie viele zu Unrecht weiterkommen. Ob ein Kriterium eine
Anforderung ist oder ein Stellvertreter, steht nicht am Schalter, sondern
mit Begründung in der Prüfung.

| Lektion | Praxisfall | Was die Schritte zeigen |
|---|---|---|
| **09.06** Grenzen, Fairness und Risiken im KI-Recruiting | „Der ungeeignete Stellvertreter“ | Zwölf erfundene Bewerbungen ohne Namen, sechs je Gruppe; in jeder Gruppe haben vier die Frühschicht zugesagt. Der Vorschlag der Mappe — Arbeitsweg höchstens 15 km als Maß für Zuverlässigkeit — lässt sechs weiter: fünf von sechs in Gruppe A, eine von sechs in Gruppe B; drei ohne Zusage kommen weiter, fünf mit Zusage nicht. Die Alternative — die tatsächlichen Einsatzzeiten, für alle mit derselben Frage — lässt genau die acht weiter, die zugesagt haben, vier je Gruppe. Gegenprobe: Arbeitsweg und Schicht zusammen lassen drei, alle aus A; eine Lücke im Lebenslauf als zweiter Stellvertreter schließt drei mit Zusage aus. Zuletzt die Grenze: Die Vorauswahl bildet keine Rangliste. |

**Was die Lektion hinzufügt, das die Mappe nicht vorgibt:** die zwölf
Bewerbungen mit ihren Zahlen, die Stelle (Lager, Frühschicht von 6 bis
14 Uhr), die Grenze von 15 Kilometern, die beiden Gruppen, den zweiten
Stellvertreter „Lücke im Lebenslauf“ und den Kompromiss aus Arbeitsweg und
Schicht.

**09.06 ist rechtlich heikel und entsprechend gebaut.** Die Gruppen heißen
A und B und stehen ausdrücklich für „ein Merkmal, das bei der Auswahl keine
Rolle spielen darf“; die Lektion behauptet nichts über wirkliche Gruppen.
Die Zahlen sind so gesetzt, dass der Stellvertreter die Gruppen ungleich
trifft — das ist eine Annahme der Übung, und die erste Grenze sagt es: Die
Zahlen zeigen, wie eine Regel wirken *kann*. Das Labor nennt einen
Unterschied der Quoten „einen Anlass zu prüfen, kein Urteil“ und setzt
keine Schwelle; es sagt an keiner Stelle, ein Kriterium sei rechtswidrig.
Die eine Aussage zum Gesetz — die Aufzählung der Merkmale in § 1 AGG —
gibt den Wortlaut wieder; die Seite des Gesetzes war aus der
Entwicklungsumgebung nicht abrufbar, der Wortlaut ist über eine Websuche
bestätigt, und das steht an der Quelle. Der Satz, dass Wohnort oder Lücken
mit solchen Merkmalen zusammenhängen *können*, ist ohne Beleg und als
Möglichkeit formuliert; er gehört in die Fachprüfung, die die Mappe
verlangt. Sie steht aus. Es wird niemand bewertet: Die Bewerbungen haben
keine Namen, und der Test verlangt, dass keine Spalte eine Person nennt.

**Beim Prüfen gefunden und behoben:** Die Spalte „Ergebnis“ stand am
rechten Rand der Tabelle und rollte schon bei voller Breite aus dem Bild —
die wichtigste Spalte war nicht zu sehen. Sie steht jetzt gleich neben der
Nummer der Bewerbung; der Browser-Test prüft die Reihenfolge.

### Belege in der Arbeitsmappe und die Lektion 07.03

Die Arbeitsmappe kann jetzt zwei Bereiche über einen gemeinsamen Wert
verbinden. Eine neue Regel (`stuetze`) verlangt, dass ein Eintrag genug
Belege in einem anderen Bereich hat — gezählt nach Einträgen und, wenn
gewünscht, nach verschiedenen Quellen. Ein neues Bild (`belege`) zeigt je
Eintrag seine Belege mit Quelle, dazu Werte ohne Eintrag und was noch nicht
zugeordnet ist.

| Lektion | Praxisfall | Was die Schritte zeigen |
|---|---|---|
| **07.03** Zielgruppen und Kundenpsychologie | „Ein echter Kundensatz“ | Acht erfundene Aussagen aus vier Gesprächen, darunter der Satz der Mappe. Erst codieren: Vier handeln vom ersten Schritt (je eine aus jedem Gespräch), zwei von der Sicherheit, je eine von Zeit und Preis. Dann Hypothesen: belegt ist, was zwei Aussagen aus zwei Gesprächen tragen — der erste Umsetzungsschritt ist es, fehlende Zeit ist eine Vermutung. Dann die Karte der Mappe: beobachtetes Problem, vermutete Ursache, testbare Botschaft und woran sich zeigt, ob sie trägt. Gegenprobe: Wer „Den Leuten fehlt die Zeit“ als belegt führt und die Botschaft danach baut, stützt beides auf eine Aussage. |

**Was die Lektion hinzufügt, das die Mappe nicht vorgibt:** die sieben
weiteren Aussagen und ihre Verteilung auf vier Gespräche, die vier Codes,
die Schwelle „zwei Aussagen aus zwei Gesprächen“, die dritte Hypothese zur
Sicherheit, die Formulierung der Botschaft und die Gegenprobe.

**Was die Mappe hier nicht tut, und wo das steht:** Sie zählt Aussagen mit
demselben Code; ob ein Code zu einer Aussage passt, prüft sie nicht. Wer
alle acht Aussagen „Zeit“ nennt, bekommt eine belegte Zeit-Hypothese. Das
steht im Hinweis über der Bühne, in der ersten Grenze und unter der
Prüfung. Die Schwelle ist als Vereinbarung der Übung benannt, nicht als
Regel der Marktforschung; „belegt“ ist als „von den Befragten gesagt“
erklärt, nicht als „wahr für die Zielgruppe“.

### Zwei weitere Lektionen auf der Werkbank: 08.07 und 11.08

Beide Lektionen kommen ohne Änderung am Code aus: Die Werkbank kannte den
Schutz „höchstens einmal je …“ mit wählbarem Feld, Schritte mit
vorbereiteten Ausgaben, Fehlerpfade und die Prozesskarte mit Zeiten bereits.
Neu sind zwei Lektionsdateien.

| Lektion | Praxisfall | Was die Stufen zeigen |
|---|---|---|
| **08.07** Ein intelligentes Vertriebssystem aufbauen | „Ein Kontakt, zwei Ereignisse“ | Drei Stufen. *Der Statuswechsel:* Am Anfang wird jedes Ereignis wie eine Anfrage behandelt — aus dem Kauf K8 wird eine Rückruf-Aufgabe, der Kontakt bleibt auf „angefragt“. Mit der Frage „Ist es ein Kauf?“ setzt K8 den Status auf „gekauft“. *Zweimal dieselbe Anfrage:* Ohne Schutz liegen zwei Aufgaben zu A17 im CRM; mit „höchstens einmal je Ereignis“ ändert der zweite Eingang nichts. *Der falsche Schlüssel:* Mit dem Kontakt als Schlüssel gelten auch eine neue Anfrage desselben Kontakts (A21) und die Anfrage einer anderen Person gleichen Namens (A22) als „schon erledigt“ — ohne dass ein Fehler erscheint. |
| **11.08** Digitale Mitarbeiter und Multi-Agenten-Systeme | „Zwei Rollen, ein Fehler“ | Drei Stufen. *Zwei Rollen, ein Fehler:* Die zweite Rolle bekommt nur die Aussage „Nord ist frei und groß genug“ und gibt sie unverändert weiter. Mit der Raumliste in der Hand streicht sie „frei“ und behält „groß genug“; enthält die Quelle beides (R2), bestätigt sie. *Die Übergabe im Protokoll:* Das Protokoll verlangt Aussage, Quelle und Ergebnis und steht vor der Antwort; fehlt die Quelle (R3), lässt es sich nicht schreiben, und der Fall geht an einen Menschen statt als „Nicht prüfbar“ an die Planung. *Der Aufwand:* acht angenommene Minuten gegen vier für einen einzelnen Prüfschritt. |

**Was die Lektionen hinzufügen, das die Mappen nicht vorgeben:** in 08.07
die Kundennummern, die beiden weiteren Anfragen A21 und A22, die doppelt
zugestellte Kaufbestätigung und die Stufe zum falschen Schlüssel; die Mappe
sagt dazu nur, dass Kontaktnamen sich nicht als Ereignisschlüssel eignen. In
11.08 die Raumliste mit ihren Zahlen, den Gegenfall R2, den Fall ohne Quelle
R3, die Reihenfolge „erst protokollieren, dann antworten“ und die Minuten
der Prozesskarte.

**Die Rollen in 11.08 rechnen nicht.** Was „Recherche“ und „Prüfung“
ausgeben, steht in der Lektionsdatei; an jedem dieser Schritte steht, dass
die Ausgabe vorbereitet ist. Ein echtes Modell kann eine falsche Aussage
auch mit Quelle übersehen oder eine richtige streichen — das sagt die
Textfassung unter „Was diese Werkbank nicht kann“. Die Minuten der dritten
Stufe sind als Annahmen benannt.

**Eine Grenze der Werkbank, die 11.08 sichtbar macht:** Ein Schritt mit
vorbereiteter Ausgabe scheitert nur, wenn ein Feld, das er braucht, noch
von keinem Schritt angelegt wurde — nicht, wenn es leer ist. Fehlt die
Raumliste, läuft die Prüfung deshalb trotzdem und liefert ihre vorbereitete
Ausgabe „Nicht prüfbar“. Die Lektion fängt den Fall an der nächsten Stelle
ab: Die Aktion „Übergabe protokollieren“ hat die Quelle als Pflichtfeld.
Wer in der ersten Stufe die Zuordnung der Übergabe von Hand auf ein anderes
Feld legt, bekommt weiterhin die vorbereitete Ausgabe der Prüfung — die
Werkbank liest nicht nach, ob die übergebene Quelle die richtige ist.

**Beim Prüfen gefunden und behoben:** In 11.08 standen sechs Schritte so
dicht, dass die Beschriftungen der Ausgänge in den nächsten Schritt
hineinragten. Die Schritte haben jetzt mehr Abstand.

### Eine fünfte Szenario-Lektion: 11.09

Auch 11.09 kommt ohne Änderung am Code aus. Die Lektion war im Katalog der
Vorlage „Agent“ zugeordnet („Agent Control Center“: Berechtigungen,
Freigaben, Eskalation und Versionen anhand kritischer Szenarien). Was die
Mappe verlangt, ist kein Schaltpult, sondern eine Unterscheidung: Eine
Freigabe gilt für eine Fassung und eine Aktion, nicht für einen Vorgang.
Das zeigt sich an Entscheidungen und ihren Folgen — dafür gibt es das
Szenario.

| Lektion | Praxisfall | Was die Schritte zeigen |
|---|---|---|
| **11.09** Kontrolle, Sicherheit und menschliche Freigaben | „Die Freigabe gilt für eine Fassung“ | Ein freigegebenes Angebot für zwölf Personen; zwei Stunden vor dem Versand ändert jemand die Zahl auf 18. Erster Zug: Die Freigabe gilt für Version eins, die geänderte Fassung geht zurück zur Prüfung. Die Prüfung findet, was die alte Freigabe nicht wissen konnte: Raum Nord hat 16 Plätze. Danach die Bindung — Freigabe an Fassung und Aktion statt an Vorgang oder Person — und der Fall, dass niemand erreichbar ist: eskalieren an die festgelegte Vertretung, nicht nachträglich freigeben lassen. Gegenprobe: Wer die alte Freigabe weiterbenutzt, bekommt zwei Tage später den Anruf der Kundin; im System steht „freigegeben“. Zweiter Verlauf: Version 3 ist freigegeben, der Assistent will daraufhin auch den Raum buchen — Versenden ist nicht Buchen. 72 Wege, drei Ausgänge. Rechts entsteht der Fassungsverlauf mit vier Punkten: Fassungen und ihr Stand, wofür die Freigabe gilt, was eine eigene Freigabe braucht, wer entscheidet, wenn niemand freigeben kann. |

**Was die Lektion hinzufügt, das die Mappe nicht vorgibt:** die Raumliste
(Nord 16, Süd 24 Plätze), die Uhrzeiten, den Anruf der Kundin, die
Vertretung, den ganzen zweiten Verlauf zur Buchung mit der ablaufenden
Option und die Größe „Geprüft, was hinausgeht“. Die Mappe gibt die Sätze
„Die Freigabe gilt für Version eins. Version zwei geht zurück zur Prüfung.
Bei 18 reicht Raum Nord nicht mehr.“ und den Auftrag, versionierte Zustände
von Entwurf bis Freigabe zu zeichnen; gezeichnet wird hier nicht mit dem
Stift, sondern der Fassungsverlauf wächst rechts mit jeder Entscheidung.

**Der Assistent in 11.09 ist eine Figur im Fall.** Es läuft keiner; was er
„vorschlägt“ oder „versendet“, steht in der Lektionsdatei. Wie ein
bestimmtes Werkzeug Versionen zählt und Freigaben speichert, zeigt die
Lektion nicht — das sagt sie unter „Was dieses Szenario nicht kann“. Wer
freigeben darf und wer vertritt, setzt sie als geregelt voraus. Die Mappe
nennt keine externe Quelle; die Lektion führt deshalb nur die Mappe als
Quelle. Die Mappe vermerkt „Bewertungsfunktionen nur nach Freigabe“; die
Lektion bewertet nichts.

### Die Tafel und die Lektion 11.05

11.05 war im Katalog der Vorlage „Agent“ zugeordnet („Agent Memory Lab“:
Kontextbudget, Sitzungsdaten, dauerhafte Speicherung, Löschung und externe
Quellen). Was die Mappe verlangt, ist eine Zuordnung — jede Information an
ihren Ort — und der Blick darauf, was daraus folgt. Das ist ein Dokument,
das man ausfüllt; die Arbeitsmappe konnte es bis auf das Bild. Neu ist
deshalb nur die **Tafel**: die Einträge einer Liste, in Spalten gelegt nach
dem Wert eines Auswahlfelds, wahlweise mit Summe und Obergrenze je Spalte.
Ein Wert darf in mehreren Spalten stehen. Die Tafel steht auch in der
Textdatei und in der Druckfassung.

| Lektion | Praxisfall | Was die Schritte zeigen |
|---|---|---|
| **11.05** Memory und Kontextmanagement | „Was darf der Assistent behalten?“ | Vier Orte für eine Information: nur dieser Vorgang; dauerhaft, änderbar; bei Bedarf aus der Quelle; nicht festhalten. *Zuordnen:* die beiden Informationen der Fallkarte — die Stuhlzahl in den Vorgang, „kurze Antworten“ auf Wunsch in den Speicher. Liegt die Stuhlzahl im Speicher, steht sie auf der Tafel unter „Im nächsten Vorgang“. *Der ganze Vorgang:* sieben Informationen; Adresse und Preisliste bleiben in ihrer Quelle, eine Bemerkung über eine Kollegin wird nicht festgehalten. Am Ende 28 Wörter heute im Kontext, 13 im Speicher. *Gegenprobe:* „Alles merken“ — 368 Wörter in jedem künftigen Vorgang, beide Budgets gerissen. *Löschen und ändern:* drei Regeln für den Speicher (einsehen, ändern und löschen, Notizen am Ende des Vorgangs). |

**Was die Lektion hinzufügt, das die Mappe nicht vorgibt:** die fünf
weiteren Informationen (Liefertermin, Lieferadresse, Preisliste, die
Bemerkung über die Kollegin, die Bitte um Rechnungen als PDF), die vier
Orte, die Umfänge in Wörtern, die beiden Budgets (120 und 40 Wörter), die
Gegenprobe und die drei Regeln für den Speicher. Die Mappe gibt den Satz
der Fallkarte, den Auftrag und die drei Sätze der Lösung; sie stehen
wörtlich im ersten Schritt.

**Was die Mappe prüft und was nicht.** Sie prüft, ob Art und Ablage
zusammenpassen: ein Auftrag von heute nur im Vorgang; dauerhaft nur, wenn
der Nutzer es will; nichts über Dritte, das die Aufgabe nicht braucht; die
Summen gegen die Budgets. Ob jemand die *Art* einer Information richtig
bestimmt hat, liest niemand nach — wer die Stuhlzahl als „Wunsch zur
Arbeitsweise“ führt und den Haken „Nutzer will, dass es bleibt“ setzt,
bekommt keinen Befund. Das steht in den Grenzen der Lektion. Der Haken
selbst ist eine Angabe, keine Handlung: Die Lektion fragt niemanden.

**Die Budgets sind Spielgrößen.** 120 und 40 Wörter sind so klein gewählt,
dass man sie mit sieben Zeilen reißen kann. Echte Modelle fassen sehr viel
mehr und zählen in Tokens; das sagt die Lektion im Hinweis über der Bühne
und in den Grenzen. Belegt ist in der Lektion keine Zahl zu einem
bestimmten Modell — sie nennt keine.

**Fachlich zu prüfen:** Die Erklärung „Ein Sprachmodell erinnert sich nicht
von selbst an ein früheres Gespräch; ein Gedächtnis ist ein Speicher
daneben, aus dem etwas in den Kontext gelegt wird“ ist eine Vereinfachung,
die für die gängigen Produkte dem Prinzip nach zutrifft; wie ein
bestimmtes Produkt sein Gedächtnis führt, sagt die Lektion ausdrücklich
nicht. Die Mappe nennt keine externe Quelle, die Lektion führt deshalb nur
die Mappe. Die Regel zur Bemerkung über eine dritte Person ist didaktisch
gemeint (was die Aufgabe nicht braucht, wird nicht festgehalten) und keine
rechtliche Einordnung; die Lektion sagt, dass sie keine
Datenschutzberatung ist.

**Beim Prüfen gefunden und behoben:** Die Möglichkeit „Nebenbei erwähnt,
betrifft Dritte“ war im Auswahlfeld abgeschnitten; sie heißt jetzt
„Nebenbei, betrifft Dritte“. Drei Hilfetexte standen unter jedem der
sieben Einträge noch einmal; sie stehen jetzt einmal in der Beschreibung
des Bereichs. **Zunächst nicht behoben, weil es alle Mappen betrifft —
inzwischen behoben:** Riss eine Summe ihre Grenze, stand der Satz dazu an
jedem Eintrag, der mitzählt — im Stand „Alles merken“ an allen sieben, und
dort mehrere solcher Sätze untereinander. Eine Meldung der Regeln `summe` und
`anzahl`, die mehr als einen Eintrag betrifft, steht jetzt einmal unter
der Liste ihres Bereichs und nennt, wen sie betrifft („Betrifft
Information 2 und 3“, „Betrifft alle 7 Einträge zusammen“); die Einträge
bleiben markiert. Meldungen zu einem einzelnen Eintrag stehen weiter an
ihm, und die Prüfung rechts ist unverändert. Das gilt für alle zehn
Mappen-Lektionen; der Browser-Test prüft es an jedem vorbereiteten Stand.

### Das Testlabor und die Lektion 12.11

Die zwölfte Vorlage (`testlabor`) ist für 12.11 gebaut — im Katalog stand
dort „Software“ („Software Testing Lab“: isolierte Beispielanwendung mit
reproduzierbaren Fehlern und vorbereiteten Korrekturen; Testfälle
ausführen). Links eine Beispielanwendung mit einem einzigen Feld und die
Prüfung dahinter als Code, in vorbereiteten Fassungen; darunter die Spur
der Eingabe, Zeile für Zeile. Rechts die Testfälle, ihre Läufe nebeneinander
(„vorher und nachher“) und eine Prüfung der Fälle in ganzen Sätzen.

**Der Code ist echt, aber nicht frei.** Jede Fassung ist eine Folge von
drei festen Bausteinen — bereinigen, einen Sonderfall abfangen, die Länge
prüfen. Die Zeilen auf der Seite werden aus den Bausteinen erzeugt; es
läuft, was dasteht. Dass beides übereinstimmt, prüft ein Test im
Repository, der den erzeugten Code ausführt und mit der Engine vergleicht.
In der Anwendung wird kein Text als Code ausgeführt, und Lernende können
keinen eigenen Code schreiben. Das ist eine Einschränkung gegenüber einer
echten Entwicklungsumgebung und steht so in den Grenzen der Lektion.

**Bewertet werden die Testfälle.** Das Labor lässt die Fälle an jeder
vorbereiteten Fassung laufen und sagt, welche sie von der richtigen
unterscheiden. Das ist eine Rechnung mit festen Regeln, keine Note: Es gibt
keinen Punktestand, nichts wird gespeichert außer dem Stand, und der
Vermerk der Mappe „Bewertungsfunktionen nur nach Freigabe“ ist nicht
berührt — eine Bewertung der Lernenden gibt es nicht.

| Lektion | Praxisfall | Was die Schritte zeigen |
|---|---|---|
| **12.11** Testing, Debugging und Qualitätskontrolle | „Warum Leerzeichen den Test bestehen“ | Anfrage A17, im Ortsfeld drei Leerzeichen, Status „prüfbereit“ — und der einzige Test (Bonn) ist grün. *Reproduzieren:* Die Spur zeigt „Länge 3 > 0? Ja“; der Fall „drei Leerzeichen, erwartet: Ort fehlt“ schlägt an der Ausgangsfassung fehl. *Korrigieren:* Dieselben drei Fälle (leere Zeichenfolge, drei Leerzeichen, Bonn) an „Schnelle Korrektur“ und an „Erst bereinigen“ — nur die zweite besteht alle. Die schnelle fängt genau ein Leerzeichen ab; mit einem einzelnen Leerzeichen getestet, wäre sie grün. *Gegenprobe:* „Überkorrigiert“ verlangt fünf Zeichen; zwei Fälle zum Leerraum sind grün, und Bonn wird abgelehnt — erst der Fall Bonn bringt es an den Tag. *Absichern:* Mit den drei Fällen der Mappe fällt jede der drei falschen Fassungen auf. |

**Was die Lektion hinzufügt, das die Mappe nicht vorgibt:** die Funktion
`istPruefbereit`, die beiden danebengehenden Korrekturen („Schnelle
Korrektur“, „Überkorrigiert“), den Fall mit einem einzelnen Leerzeichen,
den vierten Fall „Bonn mit Leerzeichen am Rand“ und den Maßstab „welche
falschen Fassungen unterscheiden die Fälle“. Die Mappe gibt den Satz der
Fallkarte, den Auftrag und die vier Sätze der Lösung; sie stehen wörtlich
in den Auflösungen, der Auftrag beginnt den ersten Schritt. Aus der
Praxisergänzung stammen die Anfrage A17 mit zwölf Gästen (R05) und die
Übertragungsaufgabe mit dem Divisionsfehler (R11). Die Teamprüfung und das
Speichern aus R05 kommen nicht vor; das sagt die Lektion.

**Quellen.** Die von der Mappe genannte Seite (MDN, Learn web development)
ist als Vertiefung geführt. Was `trim` tut, ist an der Referenz von MDN
nachgelesen, abgerufen am 12. Dezember 2026: Die Methode entfernt Leerraum
an beiden Enden und gibt eine neue Zeichenfolge zurück; als Leerraum gelten
Leerraumzeichen und Zeilenenden. Die Engine ruft für `trim` genau diese
Methode auf.

**Beim Prüfen gefunden und behoben:** Bei Telefonbreite rollt die Tabelle
„Vorher und nachher“ seitlich; ihr Rahmen war mit der Tastatur nicht
erreichbar (Befund der automatischen Prüfung). Er ist jetzt ein benannter,
fokussierbarer Bereich wie die Tabellen im Datenlabor. In der Spur wurden
zunächst alle Leerzeichen einer Codezeile als ␣ gezeigt, auch die zwischen
den Wörtern des Codes; jetzt steht der Code, wie er ist, und der sichtbare
Leerraum nur im Satz daneben.

### Das Datenbank-Labor und die Lektion 12.07

Die dreizehnte Vorlage (`datenbank`) folgt der Spezifikation wörtlich:
„Lokale SQLite-WASM-Datenbank mit synthetischen Tabellen, Beziehungen und
SELECT-Abfragen; kontrollierte Änderungen.“ Links das Schema — jede Tabelle
mit ihren Spalten, dem Schlüssel, dem Verweis und der Anweisung, mit der
sie angelegt ist —, ihr Inhalt und die vorbereiteten Änderungen. Rechts ein
Feld für eigene Abfragen, das Ergebnis und die Aufgabe des Schritts.

**Eine neue Abhängigkeit, kein neuer Dienst.** SQLite kommt aus dem Paket
sql.js (Version 1.17.0, MIT-Lizenz; SQLite selbst ist gemeinfrei). Zwei
Dateien daraus liegen unter `public/akademie/sqlite` — zusammen rund
750 Kilobyte, geladen erst, wenn die Bühne einer Datenbank-Lektion
aufgeht, vom eigenen Server. Im Paket `package.json` steht sql.js unter den
Entwicklungsabhängigkeiten: Die Anwendung bündelt es nicht, sie liefert die
beiden Dateien aus; das Paket selbst brauchen nur die Tests. Es entstehen
keine laufenden Kosten, es gibt keinen Aufruf nach außen, und nach dem
Laden läuft das Labor ohne Netz — das prüft der Laufzeitkosten-Test.

**Was „kontrollierte Änderungen“ hier heißt.** Im Abfragefeld wird nur
gelesen: Schreibende Anweisungen werden vor SQLite abgewiesen, und die
Verbindung steht während jeder Abfrage zusätzlich auf „nur lesen“.
Geschrieben wird mit vorbereiteten Anweisungen, die auf der Seite im
Wortlaut stehen; ihre Reihenfolge ist der gespeicherte Stand. Eine davon
ist dazu da, zu scheitern (ein Ereignis für eine Anfrage, die es nicht
gibt) — sie zeigt, was der Verweis verhindert.

| Lektion | Praxisfall | Was die Schritte zeigen |
|---|---|---|
| **12.07** Datenbanken, Backend und Schnittstellen | „Zwei Tabellen für den Verlauf“ | Zwei Entwürfe. *Eine Tabelle:* der Status als Spalte; nach zwei Bearbeitungen von A17 steht „prüfbereit“ da, und „Ort fehlt“ kommt in der Datenbank nicht mehr vor. *Zwei Tabellen:* Anfragen ohne Status, daneben Ereignisse mit Verweis auf die Anfrage; die beiden Bearbeitungen sind zwei eingefügte Zeilen; Aufgabe: beide Tabellen über die ID verbinden (JOIN). *Der Verlauf:* Zeitpunkt und Status von A17, das älteste zuerst — zwei Zeilen. *Der aktuelle Stand:* je Anfrage das jüngste gültige Ereignis; eine irrtümliche Ablehnung von A18 wird für ungültig erklärt, bleibt stehen und zählt nicht. Wer „gültig“ in der Abfrage weglässt, bekommt in diesem Stand das falsche Ergebnis, und die Aufgabe meldet es. |

**Was die Lektion hinzufügt, das die Mappe nicht vorgibt:** den ersten
Entwurf als Gegenprobe, die Spalten `gaeste` und `gueltig`, die Zeitpunkte,
das eine Ereignis von A18 am Anfang, den Irrtum und seine
Ungültigkeitserklärung, das abgelehnte Ereignis für A99 und alle
Abfragen. Die Mappe gibt den Satz der Fallkarte, den Auftrag und die drei
Sätze der Lösung; sie stehen wörtlich in den Auflösungen, der Auftrag
beginnt den zweiten Schritt. Aus der Praxisergänzung (R05) stammen die
Spalten `id`, `team_id` und `ort`, A17 mit zwölf Gästen ohne Ort, A18 mit
acht Gästen in Berlin und die zwei Teams.

**Wo die Lektion vom Auftrag der Mappe abweicht.** Der Auftrag heißt „Lege
Anfragen und Ereignisse als getrennte Beispieltabelle an“. Angelegt werden
die Tabellen hier vom Labor — aus Anweisungen, die auf der Seite stehen;
Lernende schreiben kein `CREATE TABLE`. Was sie selbst tun: die Änderungen
ausführen und die Tabellen in einer Abfrage verbinden. Das steht in den
Grenzen der Lektion.

**SQLite ist nicht die Datenbank des Praxisfalls.** Dort ist es Postgres
(über Supabase). Die Lektion sagt das und behauptet nur, dass SELECT,
WHERE, ORDER BY und JOIN dort im Kern genauso geschrieben werden;
Zugriffsregeln, um die es im Praxisfall auch geht, kommen nicht vor — sie
sind Thema von 12.08. Fachlich zu prüfen bleibt, ob die Abfrage zum
„jüngsten gültigen Ereignis“ für die Zielgruppe zu schwer ist; sie ist die
einzige mit einer Unterabfrage und steht mit Erklärung in Tipp und
Auflösung.

### Der Modellvergleich und die Lektion 02.09

Die vierzehnte Vorlage (`vergleich`) ist die letzte, die im Katalog fehlte.
Oben der Auftrag im Wortlaut, den alle Kandidaten bekommen haben; darunter
je Fall die Eingabe, die Erwartung und die Antworten — zunächst verdeckt
und gemischt. Je Antwort ein Urteil: besteht, besteht nicht, erfindet
etwas. Nach dem Aufdecken: Bilanz und Aufwand je Kandidat, vier Gewichte
(Qualität, Kosten, Datenschutz, Geschwindigkeit), die Rangfolge in ganzen
Sätzen, ein Feld für die eigene Begründung und das Protokoll als Datei.

**Wo die Lektion von der Spezifikation abweicht.** Die Spezifikation
beschreibt für 02.09 ein Labor mit „vorab erhobenen Modellausgaben“. Die
Lektion zeigt keine: Alle acht Antworten sind redaktionell geschrieben,
„Modell A“ und „Modell B“ sind Rollen. Das steht dauerhaft über der Bühne,
unter dem Auftrag, in den Grenzen und im Protokoll. Der Grund: Erhobene
Ausgaben müssten mit echten Modellen erzeugt, mit Modell, Version und
Datum gekennzeichnet und redaktionell abgenommen werden — das ist eine
Entscheidung über Produkte und Anbieter, die nicht in einen Entwurf
gehört, und erfinden lassen sie sich nicht. Die Produktionsmappe selbst
arbeitet mit einer Fallkarte, in der A und B Rollen sind („Die Übung
funktioniert mit der Fallkarte“); die Lektion folgt ihr. Die Vorlage kann
beides: Ein Kandidat mit `herkunft: erhoben` trägt Modell, Version und
Datum, und die Seite zeigt sie. Wer 02.09 mit echten Ausgaben will,
ersetzt Antworten und Herkunft in der Lektionsdatei — Code braucht es
dafür nicht.

**Was aus den Mappen stammt.** Aus der Produktionsmappe (Praxisfall „Der
faire Modellvergleich“): „Modell A schreibt schneller, erfindet aber einen
Preis. Modell B fragt nach dem Budget.“ — das ist der erste Fall; der
Auftrag „Bewerte beide Antworten zuerst auf belegte Aussagen und danach
auf Aufwand“ steht wörtlich im ersten Schritt, die Musterlösung („B
gewinnt in diesem Test. Der erfundene Preis ist ein Ausschlussgrund.
Wiederhole mit weiteren Fällen, bevor du ein Werkzeug für das Team
auswählst.“) in der Auflösung und, als Regel, in der Engine. Aus der
Praxisergänzung (R22): gleiche Aufgabe in frischen Unterhaltungen,
Antworten ohne Modellnamen nebeneinander, der Fall „Berlin oder Bonn“,
Modell und Datum dokumentieren — daraus sind das verdeckte Bewerten, der
dritte Fall und die leere Tabelle im Protokoll geworden.

**Was ergänzt ist und geprüft werden muss.** Die Fallkarte beschreibt die
beiden Antworten des ersten Falls nur; ihr Wortlaut ist, wie der aller
acht Antworten, für die Lektion geschrieben. Die Fälle „Preis mit
Preisliste“ und „Eine Bestätigung“ sind ergänzt — so, dass A in zwei
Fällen etwas erfindet und in zwei besteht, B in drei besteht und in einem
durch überflüssige Rückfragen durchfällt. Sonst gäbe es nichts abzuwägen.
Dauer (im Mittel 2,5 und 6,8 Sekunden), Kosten (0,2 und 0,6
Cent je Antwort) und die Noten zum Datenschutz (2 und 4 von 5) sind
Annahmen für diese Übung und als solche gekennzeichnet; sie beschreiben
kein Produkt. Die vier vorbereiteten Stände sind mit der Engine
nachgerechnet: Wer jede flüssige Antwort durchwinkt und vor allem Tempo
gewichtet, sieht A mit 96 zu 44 Punkten vorn; mit denselben Gewichten,
aber geprüften Antworten, ist A ausgeschlossen, und die Seite sagt, dass A
nach Punkten allein (89) vorn läge; mit Gewicht auf Qualität und
Datenschutz gewinnt B mit 63 Punkten.

**Die Ausschlussregel ist eine Setzung.** Dass eine erfundene Angabe
ausschließt, bevor gerechnet wird, steht so in der Musterlösung der Mappe
und ist in der Vorlage fest. Für eine andere Aufgabe kann das zu streng
sein; die Lektion nennt es in ihren Grenzen eine Regel dieser Lektion.
Fachlich zu prüfen bleibt außerdem, ob „besteht nicht“ für B im vierten
Fall (richtige Bestätigung, aber zwei Rückfragen, die niemand braucht) das
Urteil ist, das die Redaktion will.

**Ein Fehler im verdeckten Bewerten — gefunden und behoben, auch im
Prüfstand.** Beim Bau fiel auf: Bei genau zwei Antworten stand in jedem
Fall dieselbe vorn. Die Mischfunktion des Prüfstands (03.08) liefert nie
die ursprüngliche Reihenfolge, und bei zwei Elementen bleibt dann nur die
vertauschte. Wer „Antwort 1“ einmal erkannt hatte, kannte sie in allen
Fällen. Die neue Funktion `verdeckteReihe` entscheidet bei zwei Antworten
je Fall, ob getauscht wird, und sorgt dafür, dass über die Fälle hinweg
nicht immer dieselbe vorn steht; Prüfstand und Modellvergleich benutzen
sie. Ein Test im Repository und der Browser-Test prüfen das. Für 03.08
ändert sich damit, in welcher Reihenfolge verdeckte Antworten stehen;
gespeicherte Urteile hängen an der Fassung, nicht am Platz, und bleiben
richtig zugeordnet.

**Schmale Bildschirme.** Die Bilanztabelle hat sechs Spalten und lässt
sich bei Telefonbreite in ihrem Kasten seitlich schieben (per Tastatur
erreichbar, mit einem Hinweis darunter). Die Sätze zum Datenschutz stehen
deshalb nicht in der Tabelle, sondern als Liste darunter.

### Das Sprecherstudio

Für die 20 Animationen gibt es in der Verwaltung den Reiter „Offene
Aufgaben“ — jede Animation als Aufgabe mit ihrem Sprechertext und ihrem
Stand — und dahinter ein Studio zum Selbstvertonen: Teleprompter im Takt des Bildes, Aufnahme im Browser,
Klangverbesserung ohne fremden Dienst, speichern, für Lernende einschalten.
Beschreibung, Grenzen, die neue Abhängigkeit (MP3-Encoder, LGPL — rechtlich
zu prüfen) und was geprüft ist: [sprecherstudio.md](sprecherstudio.md).
Dabei gefunden und behoben: Uploads über 10 MB kamen in der Verwaltung nur
zum Teil an — auch beim bestehenden Material-Upload.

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
| `npm run test:lernen` | 196 von 196 (167, mit SQLite 9, Sprecherstudio 20) — neu: Ton und Assets; unbestätigte Ausführung und Dublette; Zeiten und Prozesskarte; KI-Schritt und Abhängigkeiten; Prüfstand; Sprachmodell; Vorlagenkarte; Formelleser und Rechner; Bewertungsmatrix (Punkte, Rangfolge, Probe, Begründung, Export); Arbeitsmappe (Feldarten, Regeln, Zeitplan, Zeitfenster und Frist, Gültigkeit am Stichwert, Farben und Kontrast, Wortsuche, Druckfassung, Belege aus einem anderen Bereich nach Einträgen und Quellen, Größen und Kennzahlen, Dokument, Ablehnen fehlerhafter Vorlagen); Szenario (Weg nachspielen, Ausgänge, Protokoll, Ablehnen fehlerhafter Fälle; für jede Szenario-Lektion: jeder Ausgang erreichbar, jede Zugart und jedes Vermerkfeld kommt vor); Datenlabor (rechnen mit den Spalten, die da sind; Schlüssel und Vorzeichen; was eine Frage braucht; Lage lesen und erkennen; Bericht; Ablehnen fehlerhafter Labore; für jede Labor-Lektion: Anfang nicht sparsam, alle drei Stände vertreten, sparsame Stände rechnen richtig; Vorauswahl: Bedingungen, Quote je Gruppe, zu Unrecht drin und draußen, die vier Stände, Bericht, Ablehnen fehlerhafter Vorauswahlen); für jede Werkbank-Lektion: Start ungelöst, Auflösung trifft; für 01.05, 03.08, 03.10, 02.08, 07.08, 14.01, 14.02 und 14.03: Die Datei trägt, was ihre Auflösungstexte behaupten; für jede Animation: Zeitplan, Lesetempo, Denkpause, Textfassung, Musterlösung wörtlich gesprochen, Aufnahme passt Zeile für Zeile zum Sprechertext; eigene Tests für die Matrix in 07.02, die Zeitachsen in 10.03 und Rechtsstand und Quellen in 13.02; für jede der acht Mappen-Lektionen: Die Szenarien ergeben, was die Auflösungstexte behaupten; für jede Mappen-Lektion: Anfang ist ein Szenario, eines geht auf, eines nicht; Modellvergleich: verdeckte Reihenfolge wechselt über die Fälle, Bilanz, Ausschluss vor jeder Rechnung, Rangfolge, Protokoll — und für 02.09: Die vorbereiteten Stände ergeben, was die Auflösungen behaupten |
| `npm run test:unit` | 279 von 279 |
| Typprüfung, Lint der geänderten Dateien, `next build` | ohne Befund |
| `npm run test:lernen-browser` über alle 55 Lektionen | 850 von 850 |
| Browser, 03.06 · 10.02 · 10.10 (Desktop, Selbstkontrolle an, Telefonbreite) | 50 von 50 (Stand vor dem Rechner) |
| Browser, 01.05 · 03.08 · 03.10 (Desktop, Selbstkontrolle an, Telefonbreite) | 41 von 41 (Stand vor dem Rechner) |
| Browser, die drei Referenzlektionen | 66 von 66 (Stand vor dem Rechner) |
| Navigation, langsame und fehlende Verbindung | 11 von 11 (Stand vor dem Rechner) |
| Ton und Auslieferung | 18 von 18 (Stand vor dem Rechner) |
| Barrierefreiheit (axe, WCAG 2 A/AA), 31 Zustände in neun Lektionen | ohne Befund (Stand vor dem Rechner) |
| Barrierefreiheit, Tastatur, Export und Telefonbreite der vier Rechner-Lektionen, je neun Zustände | ohne Befund |
| Barrierefreiheit (axe), Tastatur und Telefonbreite der Bewertungsmatrix 14.02, zehn Zustände | ohne Befund |
| Barrierefreiheit (axe), Tastatur und Telefonbreite der acht Mappen-Lektionen, je acht bis elf Zustände | ohne Befund — mit einer benannten Ausnahme: im Farbmuster der Markenkarte von 06.06 acht Meldungen zu absichtlich blassen Farben (siehe oben); Bildschirmfotos aller acht angesehen |
| Barrierefreiheit (axe), Tastatur samt Fokus nach jeder Entscheidung und Telefonbreite der vier Szenario-Lektionen, je acht Zustände | ohne Befund; Bildschirmfotos von 08.04, 13.03 und 13.05 angesehen |
| Barrierefreiheit (axe), Tastatur und Telefonbreite des Datenlabors 13.01, zehn Zustände | ohne Befund (nach der Korrektur der Ergebniskarte); Bildschirmfotos von drei Ständen und der Telefonbreite angesehen |
| Barrierefreiheit (axe), Tastatur und Telefonbreite der Mappe 07.03 mit Belegbild, acht Zustände | ohne Befund; Bildschirmfoto angesehen |
| Barrierefreiheit (axe), Tastatur und Telefonbreite der Vorauswahl 09.06, elf Zustände | ohne Befund; Bildschirmfotos von zwei Ständen angesehen |
| Barrierefreiheit (axe) und Telefonbreite der Werkbank-Lektionen 08.07 und 11.08, jede Stufe nach dem Lauf der Testfälle und die Listenansicht | ohne Befund; Bildschirmfotos von 08.07 (Stufe drei) und 11.08 (Stufe zwei) angesehen |
| Barrierefreiheit (axe), Tastatur samt Fokus nach jeder Entscheidung und Telefonbreite der Szenario-Lektion 11.09, acht Zustände | ohne Befund; Bildschirmfoto des ersten Verlaufs am Ende angesehen |
| Barrierefreiheit (axe), Tastatur und Telefonbreite der Mappe 11.05 mit Tafel, neun Zustände | ohne Befund; Bildschirmfotos der Stände „Aufgeräumt“ und „Alles merken“ angesehen |
| Barrierefreiheit (axe), Tastatur samt Fokus nach Anlegen und Entfernen eines Falls und Telefonbreite des Testlabors 12.11, 13 Zustände | ohne Befund (nach der Korrektur der Ergebnistabelle); Bildschirmfotos des Stands „Vorher und nachher“ und der Telefonbreite angesehen |
| Barrierefreiheit (axe), Tastatur (Änderung per Enter, Abfrage mit Strg + Enter, Schritte per Pfeil) und Telefonbreite des Datenbank-Labors 12.07, 13 Zustände | ohne Befund; Bildschirmfoto des vierten Schritts angesehen |
| `tests/lernen-datenbank.ts` (Teil von `npm run test:lernen`): Engine und 12.07 mit echtem SQLite | 9 von 9 |
| `tests/lernen-klang.ts` (Teil von `npm run test:lernen`): Klang-Rechnung, Zeilen und Fenster, Stand der Vertonungsaufgaben, Sprechertext als Datei, MP3-Encoder, Adressen des Sprecherstudios | 20 von 20 |
| Reiter „Offene Aufgaben“ und Sprecherstudio im Browser mit Testmikrofon: Liste mit Sprechertext, jeder Stand einer Aufgabe, aufnehmen, Klang, speichern, einschalten, Abruf als Lernende, Ausfall des Speichers, löschen; axe in fünf Zuständen | 46 von 46; axe an Aufgabenliste und Studio ohne Befund; Bildschirmfotos der Liste, des Studios und einer laufenden Aufnahme angesehen |
| Sammelmeldungen der Arbeitsmappe: Browser-Test der zehn Mappen-Lektionen; axe, Tastatur und Telefonbreite für 05.06, 11.05 und 12.05 | 189 von 189; axe ohne Befund; Bildschirmfoto von 11.05 im Stand mit überschrittenem Budget angesehen |
| Barrierefreiheit (axe), Tastatur (Urteil und Aufdecken per Enter, Gewicht per Pfeiltaste, Schritte per Pfeil) und Telefonbreite des Modellvergleichs 02.09, 11 Zustände | ohne Befund; Bildschirmfotos des verdeckten Anfangs, des Stands „Geprüft, Tempo zählt“ und der Telefonbreite angesehen — danach die Bilanztabelle für schmale Bildschirme verschlankt und erneut geprüft |
| Die 20 gerenderten Videos: schwarze Schlüsselbilder, Tonspur und Pegel, Untertitel, Vorschaubild | ohne Befund; Einzelbilder aus 03.03 und 13.02 angesehen |
| Druckfassung von 06.06 im Browser geöffnet und als PDF gedruckt | lädt nichts nach (eine Anfrage: die Datei selbst), drei Seiten A4, in den Farben und Schriften der Marke |
| Bilder aller 20 Animationen, je Szene eines: Text im Bild, nichts breiter als sein Kasten, kein Kasten am Untertitel, keine Kästen ineinander | ohne Befund bis auf eine gewollte Stelle (01.04: die Jahreszahlen 2017 und 2018 stehen versetzt übereinander); die Bögen der zwölf neuen Animationen sind angesehen |
| Laufzeitkosten über alle 55 Lektionen | kein Verstoß: kein fremder Host, kein KI-Dienst, kein Schlüssel, alle Bühnen ohne Netz bedienbar — auch das Datenbank-Labor, nachdem SQLite einmal geladen ist |

Zwei Adressen sind dazugekommen, beide auf dem eigenen Server: die
Auslieferung der Sprecheraufnahme (`/api/akademie/lektionsasset`) und das
Sichern beim Verlassen (`/api/akademie/lektionsstand`). Mit dem
Datenbank-Labor kommen zwei feste Dateien dazu, ebenfalls vom eigenen
Server und ohne Anmeldung abrufbar (`/akademie/sqlite/sql-wasm.js` und
`/akademie/sqlite/sql-wasm.wasm`): SQLite selbst, ohne jeden Lektionsinhalt.

Die Zeilen eins bis vier und die letzten drei stammen aus dem Durchlauf
auf dem Stand, der übergeben wird (12. Dezember 2026). Die Zeilen mit dem
Vermerk „Stand vor dem Rechner“ liefen zuletzt vor dem Einbau der
Rechner-Vorlage und sind seither nicht wiederholt; was sie prüfen, deckt
der Test im Repository (Zeile vier) für alle 55 Lektionen großenteils ab.
Die Prüfung der vier Rechner-Lektionen stammt vom Stand vor der Matrix.
Alle Abnahmen außer Zeile eins bis vier und dem Laufzeitkosten-Test liefen
mit dem Testwerkzeug der Entwicklungsumgebung und liegen nicht im
Repository — auch die Bildprüfung der Animationen nicht.

