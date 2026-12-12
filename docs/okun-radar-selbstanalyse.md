# OKUN Radar — Selbstanalyse

Das Radar ohne Gespräch: Ein Betrieb kauft es über die Website, füllt es
allein aus und bekommt seinen Bericht. Dieselben Fragen und dieselbe Rechnung
wie im Closing-Gespräch (siehe `docs/okun-radar.md`) — das Radar im Gespräch
bleibt, wie es ist, und kostenlos.

## 1. Was der Käufer bekommt

1. **Eckdaten** — Name und Größe des Betriebs (Pflicht), dazu Branche,
   Geschäftsmodell, Bereiche, größte Baustelle und Ziel in eigenen Worten.
2. **Potenzialcheck** — die Fragen des Katalogs zum Ankreuzen. Folgefragen
   erscheinen nur mit ihrer Voraussetzung. Jede Frage lässt sich überspringen;
   Übersprungenes senkt die Aussagekraft, statt still durchzugehen.
3. **Abläufe im Detail** — ein bis drei Abläufe, zu jedem die Ablauf-Fragen
   des Katalogs. Der zuerst gewählte ist der Hauptablauf.
4. **Bericht** — am Bildschirm und als PDF:
   - Gesamtbild in einem Satz und einem Absatz
   - Digitaler Reifegrad und Optimierungspotenzial (0–100), fünf Dimensionen
     (0–5) mit je einem Satz, was der Wert bedeutet
   - Stärken und Hinweise aus den einzelnen Antworten
   - bis zu drei Handlungsfelder: die eigenen Angaben, die das Feld stützen,
     erste Schritte zum Abhaken, woran man Fortschritt erkennt, wann sich
     Hilfe lohnt
   - jeder Ablauf für sich eingeordnet (Reibung gering, mittel, hoch)
   - widersprüchliche Angaben und offene Kernfragen zum Nachprüfen
   - Vergleich mit der vorherigen Analyse
   - alle eigenen Angaben im Überblick
5. **Wiederholen** — beliebig oft. Eine neue Analyse übernimmt die Eckdaten;
   der Bericht zeigt die Veränderung zur vorherigen. Eine abgeschlossene
   Analyse lässt sich zum Ändern wieder öffnen; ihr bisheriger Bericht bleibt
   lesbar, bis der neue steht.

Jede Angabe wird sofort gespeichert. Wer unterbricht, macht an der offenen
Stelle weiter.

## 2. Was anders ist als im Gespräch — und warum

| | Im Gespräch | Selbstanalyse |
|---|---|---|
| Wer führt | der Berater | niemand; eine Antwort, ein Klick |
| Abläufe im Detail | einer | bis zu drei |
| Achse „Passung zu OKUN Systems“ | ja | **nein** — das ist eine Vertriebsfrage |
| Stufe A/B/C mit „wir machen Ihnen ein Angebot“ | ja | **nein** — stattdessen ein Gesamtbild des Betriebs |
| Handlungsempfehlungen | erklärt der Berater | stehen im Bericht |
| Freitext-Deutung durch KI | ja, wenn eingerichtet | **nein** — eigene Worte stehen wörtlich im Bericht |
| Widersprüche | sieht nur der Berater | stehen zum Nachprüfen im Bericht |

**In die Gesamtwerte geht nur der Hauptablauf ein** — genau wie im Gespräch,
damit beide Fassungen dasselbe rechnen. Weitere Abläufe stehen mit ihrem
eigenen Befund daneben.

### Das Gesamtbild

Vier Fälle, in dieser Reihenfolge geprüft (Schwellen aus dem Katalog):

| Gesamtbild | Wann |
|---|---|
| „Das Bild ist noch nicht vollständig“ | weniger als 60 % der Kernfragen verwertbar beantwortet — dann auch keine Zahlen, nur Einordnungen |
| „Gut aufgestellt — kein dringender Handlungsbedarf erkennbar“ | Optimierungspotenzial unter 35 |
| „Deutlicher Handlungsbedarf — und klar benennbar, wo“ | Optimierungspotenzial ab 60, oder zwei Felder mit je mindestens drei Belegen |
| „Solide Basis mit einzelnen Ansatzpunkten“ | alles dazwischen |

### Was unverändert gilt

- **Keine erfundenen Zahlen.** Kein Euro-Betrag, keine Einsparquote, kein
  Branchenvergleich. Ein Test prüft die Empfehlungstexte darauf.
- **Ein ehrliches „gut aufgestellt“ ist ein reguläres Ergebnis.** Dann nennt
  der Bericht kein Handlungsfeld, bietet kein Gespräch an und zeigt keinen
  Haken zur Ansprache.
- **Ohne Beleg kein Feld.** Ein Handlungsfeld steht nur da, wenn mindestens
  zwei Antworten es stützen.

## 3. Verkauf

Verkauft wird über dieselbe Kasse wie die Kurse (siehe
`docs/akademie/verkauf-und-zugang.md`). Ein Produkt hat seit dieser Fassung
eine **Art**: „Kurs“ oder „Radar“. Sie steht ab dem Anlegen fest.

1. **Anlegen:** Verwaltung → OKUN Academy → Reiter „Radar“ → „Radar-Produkt
   anlegen“. Es entsteht mit 49,00 €, unsichtbar und nicht kaufbar. Name,
   Untertitel, Beschreibung und Preis ändern Sie in der Übersicht wie bei
   jedem Produkt.
2. **Freischalten:** in der Übersicht „sichtbar“ und „kaufbar“ ankreuzen.
   Dann steht „Radar“ in der Kopfzeile der Website, und die Seite `/radar`
   zeigt das Angebot mit Kaufformular. Ohne sichtbares Radar-Produkt gibt es
   weder Punkt noch Seite.
3. **Kauf:** Stripe meldet die Zahlung; Konto, Kauf und Berechtigung
   entstehen wie beim Kurs. Die Zugangs-Mail nennt das Radar und führt nach
   der Anmeldung zu „Meine Analysen“.
4. **Anmelden:** Wer nur das Radar hat, landet im Radar. Portalkunden und
   Academy-Käufer finden es als Punkt in ihrer Leiste.

Ein Radar-Kauf öffnet nicht die Academy, ein Kurs nicht das Radar.
Erstattung und zurückgegebene Lastschrift beenden den Zugang; die Analysen
bleiben gespeichert. Einen Zugang verschenken lässt sich wie bei Kursen
(Übersicht → „Zugang verschenken“, Produkt „Radar“).

## 4. Verwaltung

Reiter „Radar“ unter Verwaltung → OKUN Academy:

- **Angebot** — ob ein Radar-Produkt angelegt, sichtbar und kaufbar ist
- **Kennzahlen** — Zugänge, laufende und abgeschlossene Analysen, Kontakt erlaubt
- **Analysen** — Betrieb, Konto, Stand, Gesamtbild; die Einzelansicht zeigt
  den Bericht zum Lesen und das PDF
- **Radar selbst ausprobieren** — die Verwaltung kommt ohne Kauf hinein; die
  Seite ist dann als Vorschau gekennzeichnet

### Ansprache nur mit Erlaubnis

Im Bericht kann der Betrieb ankreuzen: „OKUN Systems darf mich zu diesem
Ergebnis per E-Mail ansprechen.“ Der Haken ist nicht vorangekreuzt, wird mit
Zeitpunkt gespeichert und lässt sich dort wieder entfernen. Er erscheint nur,
wenn das Gesamtbild Ansatzpunkte oder Handlungsbedarf zeigt, und gilt für
genau diesen Bericht: Wird die Analyse geändert und neu abgeschlossen, ist
die Erlaubnis zurückgesetzt und wird neu gefragt.

In der Verwaltung steht bei jeder Analyse „erlaubt“ oder „nicht erlaubt“.
Einsehen kann die Verwaltung alle Analysen — zur Unterstützung. **Ansprechen
zu einem Ergebnis nur, wo „erlaubt“ steht.**

Die Einzelansicht zeigt zusätzlich die Einordnung, wie sie im Gespräch
entstünde (Stufe A/B/C, Passung). Der Käufer sieht sie nie.

## 4a. Was im Browser ankommt

Die Fragen und Antworttexte, das entstehende Bild, der fertige Bericht.
Nicht: die Gewichte der Antworten, die Absicht hinter einer Frage, die
Schwellen. Die Bausteine der Oberfläche binden Katalog und Bewertung nur als
Typen ein; ein Test wacht darüber, und der Browser-Durchlauf prüft die
ausgelieferten Skripte.

## 5. Laufende Kosten

Keine. Die Selbstanalyse ruft keine KI und keinen fremden Dienst: Bewertung,
Bericht und Vergleich sind reine Funktionen des Fragenkatalogs. Das PDF
entsteht auf dem eigenen Server mit derselben Strecke wie alle Druckbögen.
Ein Test prüft, dass die Dateien der Selbstanalyse weder einen KI-Dienst
nennen noch eine eigene Verbindung öffnen.

## 6. Dateien

### Rechnen (ohne Datenbank, ohne Oberfläche)

| Datei | Inhalt |
|---|---|
| `src/lib/radar/selbst.ts` | Stand, Weg durch die Analyse, Prüfung der Eingaben, Bericht, Empfehlungen je Handlungsfeld, Lesarten je Dimension, Vergleich |
| `src/lib/radar/selbst-html.ts` | der Bericht als Druckbogen |

Katalog (`catalog.ts`), Bewertung (`engine.ts`) und Live-Bild (`live.ts`)
werden unverändert mitbenutzt.

### Daten und Server

| Datei | Inhalt |
|---|---|
| `src/lib/radar/selbst-dienst.ts` | Zugang (`hatRadar`), Angebot, Speichern, Abschließen, Wiederöffnen, Abhaken, Kontakt-Erlaubnis, Sicht der Verwaltung |
| `src/app/(radar)/radar/aktionen.ts` | Server-Aktionen des Käufers; jede prüft Anmeldung und Zugang selbst |
| `src/app/api/radar/selbst/[id]/pdf/route.ts` | PDF für das eigene Konto und die Verwaltung |

### Oberfläche

| Datei | Inhalt |
|---|---|
| `src/app/(marketing)/radar/page.tsx`, `…/willkommen/page.tsx` | Seite auf der Website mit Kaufformular; Seite nach der Zahlung |
| `src/app/(radar)/layout.tsx` | Rahmen des Käuferbereichs, Zugangsprüfung |
| `src/app/(radar)/radar/analysen/page.tsx` | Einstieg: beginnen, fortsetzen, Berichte |
| `src/app/(radar)/radar/analyse/[id]/page.tsx`, `…/bericht/page.tsx` | Analyse und Bericht |
| `src/components/radar/selbst/Selbstanalyse.tsx` | der geführte Weg; nutzt `Fragekarte` und `LiveDashboard` des Gesprächs |
| `src/components/radar/selbst/Selbstbericht.tsx` | der Bericht; in der Verwaltung nur zum Lesen |
| `src/app/(admin)/admin/akademie/radar/…` | Reiter „Radar“ und Einzelansicht |

### Geändert, nicht neu

| Datei | Änderung |
|---|---|
| `prisma/schema.prisma` | `AkademieProdukt.art` (Vorgabe „kurs“), Tabelle `RadarSelbstanalyse` — beides nur hinzugefügt |
| `src/lib/akademie/zugriff.ts` | `meineBerechtigungen` zählt nur Kurse |
| `src/lib/akademie/angebot.ts`, `api/akademie/angebot` | Academy-Angebot nur Kurse; die Antwort nennt zusätzlich, ob ein Radar sichtbar ist |
| `src/app/api/stripe/akademie-checkout/route.ts` | Rückwege nach der Kasse je nach Art; keine Sitze beim Radar |
| `src/lib/akademie/kauf.ts`, `src/lib/email.ts` | Zugangs-Mail und Anmeldeziel je nach Art |
| `src/app/api/login/route.ts`, `src/app/(client)/layout.tsx` | wer nur das Radar hat, landet im Radar |
| `src/proxy.ts` | `/radar` und `/radar/willkommen` öffentlich; ohne Anmeldung merkt sich die Weiterleitung das Ziel unter `/radar/` |
| `src/components/marketing/site-header.tsx`, `layout/sidebar.tsx`, Academy-Leiste | Punkt „Radar“, wo er hingehört |
| Verwaltung → OKUN Academy | Art am Produkt, Reiter „Radar“ |
| `src/app/globals.css` | Nebentexte der gemeinsamen Radar-Bausteine sind **nur im Bereich der Selbstanalyse** heller, damit sie ohne Vorleser lesbar sind |
| `src/lib/radar/skala.ts`, `radar-chart.tsx` | die Skala des Diagramms liegt in einer eigenen Datei. Vorher holte das Diagramm sie aus dem Katalog — und damit den ganzen Katalog samt Gewichten in den Browser, auch auf der Kundenseite des Gesprächs. Am Verhalten ändert sich nichts |
| Verwaltung: Prüfungen, Übungen, Kompetenzen, Bibliothek | die Produktauswahl führt dort nur Kurse |

## 7. Datenbank

`RadarSelbstanalyse` — eine Zeile je Analyse eines Kontos: Status
(`laeuft`, `abgeschlossen`), Katalogfassung, Eckdaten, Antworten und Abläufe
als JSON, der eingefrorene Bericht, abgehakte Schritte, Kontakt-Erlaubnis mit
Zeitpunkt. Eine eigene Tabelle und keine Zeile in `RadarSession`: Die gehört
zu einem Closing-Gespräch, einem Berater und einer Firma im CRM.

Der Bericht wird beim Abschluss gerechnet und gespeichert. Was jemand gelesen
und ausgedruckt hat, bleibt dasselbe, auch wenn sich später Texte oder
Schwellen ändern. Verglichen werden nur Analysen mit derselben Katalogfassung.

## 8. Tests

`npm run test:radar` führt beide Reihen aus: die Bewertung (`tests/radar.ts`)
und die Selbstanalyse (`tests/radar-selbst.ts`) — Katalog und Texte, Eckdaten,
Weg durch die Analyse, Bericht, Vergleich, Grenzen (kein Verkaufston, keine
Zahlen mit Einheit, keine KI, kein Netz).

Im Browser geprüft (lokal, mit signiertem Stripe-Ereignis statt echter
Zahlung): Produkt anlegen und freischalten, Website, Kauf, Anmeldung, die
ganze Analyse mit Tastatur, Überspringen, Unterbrechen und Fortsetzen, Bericht,
Abhaken, Kontakt-Erlaubnis, PDF, fremde Konten, Wiederholen und Vergleichen,
Angaben ändern, Verwaltung, zurückgegebene Lastschrift, unsichtbar schalten;
Barrierefreiheit (axe, WCAG 2 A/AA) auf allen Seiten und Schritten.

## 9. Erweitern

- **Fragen, Antworten, Schwellen:** im Katalog (`catalog.ts`). Die
  Selbstanalyse übernimmt sie von selbst; bei einer inhaltlichen Änderung
  `KATALOG_VERSION` erhöhen — ältere Berichte werden dann nicht mehr Punkt für
  Punkt verglichen.
- **Empfehlungen und Lesarten:** `EMPFEHLUNGEN` und `DIMENSION_LESART` in
  `selbst.ts`. Der Test verlangt je Feld drei bis fünf Schritte und lässt
  keine Prozente, Beträge oder Zusagen durch.
- **Mehr Abläufe:** `MAX_ABLAEUFE` in `selbst.ts`.
- **Preis:** in der Verwaltung, nicht im Code.
