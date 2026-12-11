# Learning Engine — Anleitung für Redaktion und Verwaltung

Wie eine programmierte Lektion entsteht, geprüft, veröffentlicht und wieder
zurückgenommen wird. Nichts davon braucht eine Änderung am Code — solange
die Lektion eine der vorhandenen Vorlagen nutzt (`motion`, `prompt-studio`,
`workflow-lab`).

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

## Animationen: Video, Untertitel, Sprechertext

Die Animation läuft im Browser direkt aus der Datei — scharf in jeder Größe,
mit Kapiteln, Untertiteln, Denkpausen und Standbildern für alle, die
Bewegung reduziert haben. Im Browser hat sie keinen Ton.

Für ein Video mit Ton gibt es das Renderskript. Es läuft auf dem Rechner
der Redaktion, einmal je Fassung:

```
OKUN_RENDER_EMAIL=… OKUN_RENDER_PASSWORT=… \
node scripts/akademie/render-lektion.mjs \
  --basis https://<Adresse der Academy> --lektion <Lektions-ID> --fassung <Nummer> \
  --aus ./render --ton sprecher.wav
```

Es entstehen: MP4 (1920 × 1080), Untertitel (VTT), Sprechertext,
Vorschaubild, die Lektionsdatei und ein Begleitzettel mit Prüfsumme.
`--ton` ist freiwillig; ohne entsteht ein stummes Video. `--untertitel`
brennt die Untertitel ins Bild, `--von` und `--bis` rendern einen Ausschnitt.

- Die **Lektions-ID** steht in der Adresse der Verwaltungsseite der Lektion,
  nicht zu verwechseln mit der Kennung (`01.04`).
- Das Konto muss ein Verwaltungskonto ohne zweiten Faktor sein. Die
  Zugangsdaten stehen nur in der Umgebung dieses einen Aufrufs.
- Voraussetzungen: Node und ffmpeg.

**Sprecheraufnahme.** Der Sprechertext mit Zeitmarken lässt sich auf der
Seite „Programmierte Lektion“ herunterladen. Die Zeitmarken gelten für das
Bild: Wer aufnimmt, spricht entlang dieser Marken. Weicht die Aufnahme um
mehr als anderthalb Sekunden von der Bildlänge ab, warnt das Skript — dann
die Szenendauern in der Datei an die Aufnahme anpassen und neu rendern.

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

## Was Code braucht

- eine neue Vorlage (zum Beispiel Rechner, Szenario, Datenlabor),
- eine neue Szenenart in Animationen,
- eine neue Schrittart oder Regelart.

Der Katalog zeigt je Kennung, ob ihre Vorlage steht.
