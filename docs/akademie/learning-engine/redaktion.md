# Learning Engine — Anleitung für Redaktion und Verwaltung

Wie eine programmierte Lektion entsteht, geprüft, veröffentlicht und wieder
zurückgenommen wird. Nichts davon braucht eine Änderung am Code — solange
die Lektion eine der vorhandenen Vorlagen nutzt (`motion`, `prompt-studio`,
`workflow-lab`, `prompt-test`, `llm-explorer`, `vorlagen`, `rechner`,
`matrix`, `workspace`, `szenario`, `datenlabor`).

## Der Weg in fünf Schritten

1. **Datei schreiben.** Eine JSON-Datei je Lektion, am einfachsten als Kopie
   der Referenz mit derselben Vorlage. Was hineingehört, steht in
   [inhaltsschema.md](inhaltsschema.md).
2. **Aufnehmen.** Verwaltung → OKUN Academy → Inhalte → Lektion öffnen →
   „Programmierte Lektion“. Datei aus dem Repository wählen oder den Inhalt
   einfügen, „Prüfen und als Entwurf aufnehmen“. Stimmt etwas nicht, steht
   jede Stelle mit Grund da und nichts wird gespeichert.
3. **Ansehen.** „Vorschau“ zeigt die Fassung so, wie Lernende sie sähen —
   ohne dass etwas gespeichert wird. Bei einer Werkbank lässt sich die
   Vorschau mit und ohne Selbstkontrolle ansehen.
4. **Abhaken.** Redaktion, Technik, Recht. Jedes Häkchen hält fest, wer es
   gesetzt hat und wann. Offene Punkte gehören in „Offene Mängel und
   Notizen“.
5. **Veröffentlichen.** Der Knopf ist erst mit allen drei Häkchen aktiv.
   Lernende sehen die neue Fassung sofort; die bisherige gilt als abgelöst
   und bleibt stehen.

Der Katalog unter Verwaltung → OKUN Academy → „programmierte Lektionen“
zeigt alle 55 Kennungen mit ihrem Stand. Der Stand wird abgelesen, nicht
eingetragen. **Fertig zählt eine Lektion erst mit veröffentlichter Fassung
an einer Kurslektion** — eine Testlektion zählt nicht.

## Zurück

- **Eine ältere Fassung wieder zeigen:** bei der abgelösten Fassung „Wieder
  veröffentlichen“. Ihre Häkchen sind noch da.
- **Die programmierte Fassung ganz herausnehmen:** „Veröffentlichung
  zurücknehmen“. Die Lektion zeigt dann wieder, was sie vorher hatte —
  Video, PDF oder Text.
- **Alle programmierten Lektionen auf einmal abschalten:** Schalter
  „Programmierte Lektionen“ unter OKUN Academy. Gelöscht wird dabei nichts.

Gelöscht wird nie eine Fassung. An einer veröffentlichten Fassung lässt sich
kein Häkchen mehr ändern — sie ist, was abgenommen wurde.

## Was Lernende sehen, wenn die Interaktion aus ist

Die Reihenfolge, in der die Lektionsseite entscheidet:

1. Schalter an und eine Fassung veröffentlicht → die programmierte Lektion.
2. sonst das, was die Lektion selbst hat: Video, PDF oder ihr Text.
3. Hat eine Textlektion keinen eigenen Text, steht dort die Textfassung aus
   der veröffentlichten Lektionsdatei (`alternative`).

Deshalb ist `alternative` Pflicht und muss für sich allein stehen können.
Die Seite „Programmierte Lektion“ sagt oben in einem Satz, was Lernende im
Augenblick sehen und was sie ohne die programmierte Fassung sähen.

## Eine Lektion ändern

Datei ändern, `version` um eins erhöhen, neu aufnehmen. Es entsteht eine neue
Fassung als Entwurf; die veröffentlichte bleibt, bis die neue veröffentlicht
ist. Die Häkchen gelten je Fassung — eine geänderte Lektion wird neu
geprüft.

Was Lernende in einer Lektion gebaut haben, bleibt bei einer neuen Fassung
erhalten, solange die Engine dieselbe ist. Fehlt in der neuen Fassung eine
Stufe oder ein Baustein, auf den sich ein gespeicherter Stand bezieht,
beginnt dieser Teil im Ausgangszustand.

## Animationen: Ton, Video, Untertitel, Sprechertext

Die Animation läuft im Browser direkt aus der Datei — scharf in jeder Größe,
mit Kapiteln, Untertiteln, Denkpausen und Standbildern für alle, die
Bewegung reduziert haben. Nennt die Datei eine Sprecheraufnahme
(`content.ton`), läuft sie mit: Der Ton gibt den Takt vor, das Bild folgt
ihm. Wer den Ton nicht möchte, schaltet ihn mit dem Knopf „Ton“ oder der
Taste M ab; Untertitel und Transkript bleiben vollständig. Lässt sich die
Aufnahme nicht laden, läuft die Animation stumm weiter.

### Die Sprecheraufnahme

Sie ist eine einzige Audiodatei über die ganze Länge der Animation und liegt
unter `content/akademie/assets/<Kennung>/sprecher.mp3`. In der Lektionsdatei
steht sie zweimal: unter `assets` (`id`, `kind: "audio"`, `path`) und als
`content.ton` mit derselben `id`. Ausgeliefert wird sie nur an angemeldete
Personen mit Zugang zur Lektion — nie über eine öffentliche Adresse.

Es gibt zwei Wege zu dieser Datei:

**Eine Person spricht.** Der Sprechertext mit Zeitmarken lässt sich auf der
Seite „Programmierte Lektion“ herunterladen. Die Zeitmarken gelten für das
Bild: Wer aufnimmt, spricht entlang dieser Marken. Die fertige Aufnahme
ersetzt die Datei unter demselben Namen; danach die Lektion neu importieren.

**Eine Arbeitsstimme aus dem Text.** Das Skript
`scripts/akademie/sprecher-erzeugen.py` liest die Sprecherzeilen der Datei,
erzeugt jede Zeile mit einer lokalen Sprachsynthese und setzt sie genau an
ihre Zeitmarke:

```
python scripts/akademie/sprecher-erzeugen.py \
  --lektion content/akademie/lektionen/01.04.json \
  --stimme <Weg zur Stimmdatei>.onnx
```

- Das läuft **einmal, auf dem Rechner der Redaktion** — nicht auf dem Server
  und nie, während jemand lernt. Im Betrieb wird nur die fertige Datei
  abgespielt; es gibt keinen Aufruf einer Sprachsynthese.
- Voraussetzungen: Python mit dem Paket `piper-tts`, eine Stimmdatei und
  ffmpeg. Das Skript ruft keinen Dienst im Netz auf.
- Passt eine Zeile nicht in ihre Lücke, spricht das Skript sie etwas
  schneller; reicht auch das nicht, bricht es ab und nennt die Zeilen. Dann
  die Szene in der Datei verlängern oder den Satz kürzen. `--nur-pruefen`
  zeigt das, ohne eine Datei zu schreiben.
- Neben der Aufnahme entsteht `sprecher.json`: je Zeile Soll- und Ist-Zeit,
  die verwendete Stimme und das Tempo.
- **Aussprache.** Namen und Fachwörter, die die Stimme falsch liest, stehen
  in `content/akademie/aussprache.json` — links das Wort, rechts, wie es
  gesprochen werden soll. Die Liste gilt für alle Lektionen. Untertitel und
  Transkript zeigen weiterhin die richtige Schreibung.
- **Rechte.** Vor einer Veröffentlichung gehört die Lizenz der verwendeten
  Stimme ins Freigabeprotokoll (Recht). Die Aufnahme zu 01.04 ist mit der
  Stimme „Thorsten“ entstanden; ihre Modellkarte nennt den Datensatz
  Thorsten-Voice unter CC0 und als Ausgangspunkt des Trainings eine
  englische Stimme. Ob das für den geplanten Einsatz genügt, ist eine
  rechtliche Prüfung, keine technische — bis dahin gilt die Aufnahme als
  Arbeitsstimme.

### Das Video

Für ein Video zum Herunterladen oder als Rückfallebene gibt es das
Renderskript. Es läuft auf dem Rechner der Redaktion, einmal je Fassung:

```
OKUN_RENDER_EMAIL=… OKUN_RENDER_PASSWORT=… \
node scripts/akademie/render-lektion.mjs \
  --basis https://<Adresse der Academy> --lektion <Lektions-ID> --fassung <Nummer> \
  --aus ./render
```

Es entstehen: MP4 (1920 × 1080), Untertitel (VTT), Sprechertext,
Vorschaubild, die Lektionsdatei und ein Begleitzettel mit Prüfsumme. Hat die
Lektion eine Sprecheraufnahme, holt das Skript sie selbst und legt sie unter
das Bild. `--ton <Datei>` nimmt stattdessen eine andere Aufnahme,
`--ohne-ton` rendert stumm. `--untertitel` brennt die Untertitel ins Bild,
`--von` und `--bis` rendern einen Ausschnitt.

- Die **Lektions-ID** steht in der Adresse der Verwaltungsseite der Lektion,
  nicht zu verwechseln mit der Kennung (`01.04`).
- Das Konto muss ein Verwaltungskonto ohne zweiten Faktor sein. Die
  Zugangsdaten stehen nur in der Umgebung dieses einen Aufrufs.
- Voraussetzungen: Node und ffmpeg.
- Weicht die Aufnahme um mehr als anderthalb Sekunden von der Bildlänge ab,
  warnt das Skript — dann die Szenendauern in der Datei an die Aufnahme
  anpassen und neu rendern.

**Das Video in den Kurs bringen.** In der Learning Library als Video der
Lektion hochladen; die VTT-Datei in der Verwaltung der Lektion unter
„Untertitel und Transkript“ einfügen. Das Video läuft dann durch dieselbe
geschützte Auslieferung wie jedes andere Video und ist zugleich die
Rückfallebene, wenn die programmierte Fassung zurückgenommen wird.

## Regeln für den Inhalt

Was das Schema nicht prüfen kann und deshalb die Redaktion prüft:

- **Du-Form**, Fachbegriffe beim ersten Vorkommen erklärt.
- **Die Lernwelt:** Talvera Teamevents GmbH ist erfunden. Namen sind
  erfunden, Adressen enden auf `.example`. Keine echten Personen, Firmen,
  Kontaktdaten.
- **Vorbereitete Ausgaben:** Jede trägt ihre Herkunft. Ein redaktionell
  geschriebenes Beispiel heißt `synthetisch`; eine echte Modellausgabe
  braucht Modell mit Version, Datum und den Prompt im Wortlaut.
- **Keine erfundenen Zahlen als Messung.** Demonstrationen in Animationen
  tragen den Hinweis, dass sie schematisch sind.
- **Quellen** für jede historische, technische oder rechtliche Aussage, mit
  Stand.
- **Das Häkchen „Recht“** ist bei Lektionen mit dem Waage-Zeichen im Katalog
  (13.01, 13.02, 13.03, 13.05, 15.03) eine fachliche Prüfung, kein Formular.
- **Keine Bewertung ohne Freigabe.** Die Anzeige „erreicht“ in der Werkbank
  hängt am Schalter „Selbstkontrolle in Lektionen“ und ist aus, bis die
  rechtliche Prüfung des Gesamtangebots vorliegt.

## Prüfen, bevor es hinausgeht

Drei Dinge lassen sich ohne Menschen prüfen und sollten vor jedem Häkchen
„Technik“ laufen:

```
npm run test:lernen
```

prüft jede Lektionsdatei im Repository: gültig, im Katalog, jede Auflösung
trifft ihr Ziel, kein Sprechertext zu schnell.

```
OKUN_TEST_EMAIL=… OKUN_TEST_PASSWORT=… \
node scripts/akademie/laufzeitkosten-test.mjs \
  --basis https://<Adresse> --lektionen <ID>,<ID>,… --aus ./bericht
```

öffnet jede Lektion im Browser, bedient sie, sperrt KI-Dienste und
schreibt mit, was das Netz berührt. Mit `--gegenprobe` beweist der Test, dass
er einen verbotenen Aufruf bemerkt.

```
OKUN_TEST_EMAIL=… OKUN_TEST_PASSWORT=… \
npm run test:lernen-browser -- --basis https://<Adresse> --lektionen <ID>,<ID>,…
```

öffnet jede Lektion im Browser und vergleicht, was auf der Seite steht, mit
dem, was die Engine für die Lektionsdatei ausrechnet: wo jeder Testfall der
Werkbank landet, welche Bilanz der Prüfstand zählt, welche Fortsetzung im
Explorer vorn liegt. Dazu: Telefonbreite, sofortiges Neuladen, Fehler in
der Konsole. Der Test liest die Dateien aus dem Repository — er passt also
nur, wenn dort dieselbe Fassung liegt, die in der Verwaltung aufgenommen
ist. Er bedient die Lektionen und verändert dabei den Lernstand des Kontos;
dafür ein Testkonto nehmen.

Beide Browser-Tests brauchen ein Konto mit Zugang zu den Lektionen und ohne
zweiten Faktor. Die Zugangsdaten stehen nur in der Umgebung des einen
Aufrufs.

## Eine Animation selbst vertonen

Die Entwürfe sprechen mit einer synthetischen Arbeitsstimme. Ersetzen lässt
sie sich im Sprecherstudio der Verwaltung — am Teleprompter, ohne Schnitt,
ohne Datei hin- und herzuschicken: [sprecherstudio.md](sprecherstudio.md).
Eine gespeicherte Aufnahme ändert für Lernende nichts, bis sie eingeschaltet
wird.

## Was Code braucht

- eine neue Vorlage — es gibt vierzehn: Animation, Prompt Studio,
  Werkbank, Prüfstand, LLM Explorer, Vorlagenbibliothek, Rechner,
  Bewertungsmatrix, Arbeitsmappe, Szenario, Datenlabor, Testlabor,
  Datenbank-Labor, Modellvergleich,
- eine neue Szenenart in Animationen,
- eine neue Schrittart oder Regelart.

Der Katalog zeigt je Kennung, ob ihre Vorlage steht.
