# OKUN Academy — Gap-Analyse

Stand: 9. Dezember 2026, geprüft am Quellcode (Branch `claude/closing-call-connection-issue-lfjuex`).

Vier Kategorien: **vorhanden** (gebaut und geprüft), **teilweise** (ein Teil
steht, der Rest fehlt), **fehlt**, **nicht verifiziert** (gebaut, aber unter
echten Bedingungen nicht geprüft — meist, weil hier weder ein KI-Schlüssel
noch ein Mailversand liegt).

## Was steht

| Bereich | Stand | Anmerkung |
|---|---|---|
| Produkte, Preise, Sichtbarkeit | vorhanden | `/admin/akademie` |
| Stripe-Kasse | nicht verifiziert | Weiterleitung und Webhook gebaut; echte Zahlung nie durchlaufen |
| Konto nach Zahlung, Zugangsdaten per Mail | nicht verifiziert | Verbuchung geprüft; Mailversand in Railway nicht eingerichtet |
| Team-Sitze kaufen und verteilen | vorhanden | `/akademie/sitze` |
| Kursübersicht, Fortschritt | vorhanden | |
| Video mit Wiedereinstieg | vorhanden | nur mit den Bedienelementen des Browsers |
| Drei Übungsarten | nicht verifiziert | Regeln und Auswertung geprüft; die KI-Bewertung selbst nie live gelaufen |
| XP und Stufen | vorhanden | gerechnet, nicht gezählt |
| Prüfung, Zeugnis, öffentliche Prüfung, PDF | vorhanden | |
| Geräteplätze, Gerätecode, eine Wiedergabe | vorhanden | Code nur, wenn Mailversand steht |
| Verdachtsliste | vorhanden | |

## Die 21 Punkte

| # | Bereich | Stand | Was fehlt |
|---|---|---|---|
| 1 | Videoplayer: Kapitel, Zeitmarken, Untertitel, Transkript, Vorschau, Tempo | **vorhanden** (Block B) | Eigener Player. Untertitel und Transkript kommen aus einer hochgeladenen VTT-/SRT-Datei — eine automatische Verschriftlichung gibt es nicht. |
| 2 | Video-, PDF-, Text- und interaktive Lektionen | **vorhanden** (Block B) | Video, PDF und Text. Interaktiv sind die Übungen unter der Lektion. PDF-Auslieferung lokal nicht geprüft (kein Speicherzugang). |
| 3 | Folien, Arbeitsblätter, Downloads, Links, Prompts je Lektion | **vorhanden** (Block B, C) | Materialien je Lektion; dazu Einträge der Bibliothek, die einer Lektion zugeordnet sind. |
| 4 | Notizen mit Zeitmarken, Lesezeichen, Favoriten | **vorhanden** (Block B, C) | Notizen an der Videostelle, gemerkte Lektionen, Stellen und Bibliothekseinträge. |
| 5 | Prompt Library | **vorhanden** (Block C) | Suche, Kategorien, Merken, Platzhalter ausfüllen, eigene Prompts mit Ständen. |
| 6 | Prompt Studio | **vorhanden** (Block C) | Rahmen mit frei festlegbaren Feldern; baut den Prompt ohne KI-Aufruf. |
| 7 | Grafischer Kompetenzbaum | **vorhanden** (Block E) | Kompetenzen mit Voraussetzungen, in der Verwaltung gepflegt; gezeichnet als Baum mit Fortschritt je Knoten. Voraussetzungen sind eine empfohlene Reihenfolge, keine Sperre. |
| 8 | Challenge Engine mit verschiedenen Lernspielen | **vorhanden** (Block D) | Fünf gerechnete Mechaniken neben den drei mit KI-Auswertung: Reihenfolge (Workflow Builder), Zuordnung (Agent Architect), Fehlersuche (Security Detective, Debugging Challenge), Entscheidung (Business Simulator), Prompt Repair. Ohne Modellaufruf, darum ohne laufende Kosten. Inhalte: nur Testspiele. |
| 9 | Animationen (Modulabschluss, Level, XP, Auszeichnungen, Zeugnis) | **vorhanden** (Block E) | Würdigung als Karte am Rand, ohne Wartezeit; Stufe und XP in der Seitenleiste; Auszeichnungen gerechnet, nicht verliehen. Abschaltbar in den Einstellungen, und aus, wenn das Gerät keine Bewegung will. Töne gibt es keine. |
| 10 | AI Tool Directory | **vorhanden** (Block C) | Finder nach Zweck, Vergleich von bis zu drei, Partnerangebote als Werbung gekennzeichnet. Inhalte: nur Testeinträge. |
| 11 | Workflow Library | **vorhanden** (Block C) | Abläufe mit Schritten und Prompts je Schritt. |
| 12 | Ausfüllbare Arbeitsbücher mit PDF-Export | **vorhanden** (Block F) | Als Eintragsart der Bibliothek: Abschnitte und Fragen in der Verwaltung, fünf Antwortformen, speichert von selbst, PDF mit Namen und Seitenzahl. |
| 13 | KI-Portfolio, Projektverwaltung | **vorhanden** (Block F) | Projekte in drei Teilen, privat bis zur Einreichung; Bewertung durch einen Menschen in der Verwaltung; Portfolio als PDF. Keine Benachrichtigung per Mail — der Stand steht im Portal. |
| 14 | AI Skill Profile | **vorhanden** (Block G) | Selbsteinschätzung je Kompetenz, beliebig oft wiederholbar; die erste bleibt als „vorher“ stehen. Daneben, was in Übungen nachgewiesen ist. Nur für die Person selbst sichtbar. |
| 15 | Personalisierte Lernpfade | **vorhanden** (Block G) | Gerechnet, nicht von einer KI: aus Baum, Einstufung, gesehenen Lektionen und verfügbarer Zeit je Woche. Eine Empfehlung, keine Sperre. „Ihr nächster Schritt“ auf dem Dashboard. |
| 16 | AI Tutor mit Kurswissen und Videostellen | **vorhanden, nicht gegen das echte Modell geprüft** (Block I) | Sucht zuerst die passenden Kursstellen; nur die gehen an das Modell. Antwort mit Belegen, bei Videos an die Sekunde. Findet sich nichts, wird nicht gefragt. 25 Fragen je Person und Tag, jeder Aufruf protokolliert. Schalter standardmäßig aus. Hier nur mit einem Ersatzmodell geprüft — kein API-Schlüssel in dieser Umgebung. |
| 17 | AI Playground | **vorhanden, nicht gegen das echte Modell geprüft** (Block I) | Auftrag ausführen, auf Wunsch neben einem kleineren Modell. 15 Läufe je Person und Tag; der Vergleich zählt doppelt. Nichts wird gespeichert außer dem Verbrauch. Schalter standardmäßig aus. |
| 18 | KI-Lexikon, AI Update Center | **vorhanden** (Block C) | Lexikon mit Querverweisen; Updates von Hand gepflegt, mit „neu seit dem letzten Besuch". Kein automatischer Nachrichteneinzug. |
| 19 | Globale Volltextsuche | **vorhanden** (Block H) | Palette mit Strg/⌘+K über Lektionen, Gesprochenes im Video (mit Sprung an die Stelle), Materialien, Übungen, Bibliothek und Eigenes. Im Wortlaut der Bibliotheks-Prompts wird bewusst nicht gesucht. Einfache Textsuche in der Datenbank, kein Suchindex — reicht für einige tausend Einträge. |
| 20 | Wiederholung, Lernerinnerungen | **vorhanden; Mailversand nicht verifiziert** (Block J) | Karteikasten mit fünf Fächern und wachsenden Pausen (1, 3, 7, 16, 35 Tage). Karten sind die Begriffe des Lexikons und eigens geschriebene Lernkarten; eine Karte zu einer Lektion erscheint erst, wenn die Lektion abgeschlossen ist. Höchstens 8 neue Karten am Tag, 25 je Sitzung. Erinnerungen nur auf Wunsch des Lernenden, frühestens nach 7 Tagen ohne Lernen, höchstens wöchentlich, nach 30 Tagen nicht mehr; Abmeldelink ohne Anmeldung. Schalter standardmäßig aus. Der Versand braucht den Mailschlüssel und einen täglichen Zeitplan — beides richtet der Betreiber ein; bis dahin Probelauf und Anstoß von Hand in der Verwaltung. Hier nur als Probelauf geprüft, es ist keine Nachricht verschickt worden. |
| 21 | Sicherheit, Lizenz, Kopierschutz | **vorhanden, mit benannten Grenzen** (Block K) | Anmeldung gedrosselt, Videos nur gegen Prüfung je Abruf, Downloads als persönliches Exemplar mit Tagesgrenze, PDF-Erstellung gebremst. Kein DRM — siehe unten, was das heißt. |

## Schalter ohne Funktion

Diese Freigaben standen in der Verwaltung, ohne dass etwas an ihnen hing.
Das widerspricht dem Grundsatz, nichts als fertig auszugeben, was nur ein
Schalter ist:

| Schalter | Befund |
|---|---|
| `wasserzeichen` | Der Player zeigt das Wasserzeichen immer; der Schalter wird nicht gelesen. — **behoben (A, B)** |
| `externe_ki` | Soll jede Verarbeitung durch ein KI-Modell abschalten. Die Übungen rufen das Modell auf, ohne ihn zu lesen. — **behoben (A)**; Spiele brauchen ihn nicht. |
| `ki_tutor` | Nichts dahinter. — **behoben (I)**; ebenso `playground`. Beide standardmäßig aus. |
| `projekte_privat`, `projekt_review` | Nichts dahinter. — **behoben (F)** |
| `musterloesungen` | Nichts dahinter. — **behoben (D)**: Lösung nach dem Bestehen oder nach drei Fehlversuchen, in der Prüfung nie. |
| `skilltree`, `aktivitaets_xp` | Werden nicht gelesen. — **behoben (A)** |
| `bewertete_aufgaben` | Nur als Voraussetzung der Prüfung wirksam. — **behoben (A)**: aus heißt Rückmeldung ohne Punkte und ohne Bestehen. |
| `erinnerungen` | Zeigte nur ein Häkchen in den Einstellungen, verschickt wurde nichts. — **behoben (J)**; standardmäßig aus. |
| `team_fortschritt` | Nichts dahinter. — **behoben (K)**; standardmäßig aus, und nur mit Zustimmung der lernenden Person wirksam. |

## Sicherheit und Kopierschutz im Einzelnen

| Mechanismus | Stand | Befund |
|---|---|---|
| Geräteplätze mit Tauschsperre | vorhanden | |
| Gerätecode per Mail | nicht verifiziert | Setzt sich selbst aus, solange kein Mailversand steht. |
| Eine Wiedergabe gleichzeitig | vorhanden — **jetzt auch am Video selbst (K)** | Bisher sah das zweite Gerät nur einen Hinweis, die Videoadresse stand trotzdem in der Seite. Jetzt wird der Abruf des Videos abgewiesen, solange ein anderes Gerät spielt. |
| Wasserzeichen im Bild | teilweise | Liegt als Schicht über dem Video. Hält Gelegenheitsnutzer ab, nicht jemanden, der den Bildschirm aufnimmt und es herausschneidet. In der Videodatei selbst steht es nicht. |
| Medienadresse | **vorhanden (K)** | Die Seite kennt nur noch die eigene Adresse `/api/akademie/video/…`. Jeder Abruf prüft Anmeldung, Berechtigung, Gerät und Wiedergabeplatz. Danach zwei Wege, je nach Schalter `medien_ueber_server`: **aus (Standard)** — Weiterleitung auf eine signierte Adresse, die je nach Länge der Lektion 30 bis 180 Minuten gilt; wer sie aus dem Netzwerkprotokoll des Browsers kopiert, kann sie so lange weitergeben. Läuft sie mitten im Ansehen ab, holt der Abspieler eine neue und spielt an derselben Stelle weiter. **an** — die Bytes laufen durch den eigenen Server; es gibt keine weiterreichbare Adresse, dafür kostet jeder Abruf ausgehenden Datenverkehr (bei Railway zuletzt etwa 0,05 $ je GB — vor dem Einschalten prüfen). Dann auch: Zählung der ausgelieferten Menge und eine Tagesgrenze (das Zehnfache der Datei, mindestens 1 GB je Lektion und Tag). |
| DRM (Widevine, FairPlay) | fehlt | Braucht einen Videodienst; bewusst nicht Teil dieses Plans. **Ohne DRM gilt: Wer ein Video sehen darf, kann es auch mitschneiden oder — mit etwas Aufwand — herunterladen.** Verhindert wird das Weiterreichen der Adresse, das parallele Laden und das massenhafte Ziehen; nicht die Kopie durch den, der bezahlt hat. |
| Schutz von Downloads | **vorhanden (K)** | Materialien gehen nur über die eigene Adresse hinaus, mit Prüfung je Abruf (seit B). Neu: höchstens 30 Downloads in zehn Minuten und 150 am Tag je Konto; jeder Download wird festgehalten (wer, was, wann). |
| Personalisierte PDFs | **vorhanden (K)** | Eine heruntergeladene PDF trägt in der Fußzeile jeder Seite und in den Dateieigenschaften, für wen sie ist: Name, Adresse, Datum. Schalter `personalisierte_downloads`, standardmäßig an. Dateien über 25 MB und solche, die sich nicht bearbeiten lassen (verschlüsselt, beschädigt), gehen unverändert hinaus. Namen mit Zeichen außerhalb Westeuropas erscheinen mit Fragezeichen. Kein Kopierschutz: Wer die Zeile entfernen will, kann das. |
| Schutz gegen Massenexport | **vorhanden (K)** | PDF-Erstellung (Arbeitsbuch, Portfolio, Zeugnis): höchstens 6 in der Minute und 80 am Tag je Konto, zwei gleichzeitig auf dem Server, sechs in der Warteschlange. Das öffentliche Zeugnis-PDF wird eine Viertelstunde gemerkt — vorher ließ jeder Aufruf den Server einen Browser starten. Diese Bremsen leben im Arbeitsspeicher und gelten je Serverprozess. |
| Drosselung der Anmeldung | **vorhanden (K)** | Fünf Fehlversuche in einer Viertelstunde sperren ein Konto für das Netz, aus dem sie kamen — nicht für alle, sonst könnte jeder den Besitzer aussperren. Gespeichert werden nur Prüfsummen von Adresse und IP, höchstens einen Tag. Gilt für beide Anmeldewege. Hält niemanden auf, der aus sehr vielen Netzen zugleich rät; dagegen hilft die Bestätigung per Code. |
| Verdachtsliste | vorhanden — **erweitert (K)** | Zählt jetzt auch Tage, an denen ein Video auffällig oft geladen wurde (nur, wenn Videos über den eigenen Server laufen). |
| Fortschritt für Sitzkäufer | **vorhanden (K)**, Schalter aus | Nur wenn die Person, die lernt, es in ihren Einstellungen freigibt — und dann nur: Lektionen abgeschlossen, zuletzt gelernt, Prüfung bestanden. Vor dem Einschalten rechtlich prüfen (Beschäftigtendatenschutz). |

### Beim Bauen gefunden und behoben

Drei Lücken in der Anmeldung des ganzen Portals, nicht nur der Academy:

- **Deaktivierte Konten konnten sich weiter anmelden.** Das Anmeldeformular
  prüfte die Deaktivierung nicht; nur der zweite, vom Formular nicht benutzte
  Weg tat es. Behoben. Offen bleibt: Eine bereits laufende Sitzung eines
  deaktivierten Kontos gilt bis zu 30 Tage weiter — die Sitzung wird nicht
  bei jedem Aufruf gegen die Datenbank geprüft.
- **Die Bestätigung per Code ließ sich umgehen.** Der zweite Anmeldeweg
  (`/api/auth/callback/credentials`) ist von außen erreichbar und verlangte
  keinen Code. Konten mit eingeschaltetem Code werden dort jetzt abgewiesen.
- **Groß- und Kleinschreibung der Adresse** entschied über Anmeldung und
  „Passwort vergessen“. Wer sein Konto nach einem Kauf mit einem
  Großbuchstaben in der Adresse bekam, konnte sich mit der kleingeschriebenen
  nicht anmelden. Behoben, für beides.

Dazu: Der Anmeldecode kommt jetzt aus dem Zufall des Betriebssystems,
„Passwort vergessen“ verschickt höchstens einen Link in zwei Minuten, und
die Anmeldung antwortet bei unbekannten Adressen nicht mehr schneller als
bei bekannten.

## Was sich hier nicht prüfen lässt

- **KI-Aufrufe.** In der Entwicklungsumgebung liegt kein Schlüssel. Geprüft
  ist, was vor und nach dem Aufruf passiert; das Verhalten des Modells nicht.
- **Mailversand.** In Railway fehlen `RESEND_API_KEY` und `EMAIL_FROM`.
- **Zahlung.** Kein Stripe-Schlüssel; der Webhook ist nie von Stripe selbst
  aufgerufen worden.
- **Der echte Speicher.** Videoauslieferung, persönliche Exemplare und
  Downloads sind hier gegen einen nachgebauten Speicher geprüft, der sich wie
  der echte ansprechen lässt — nicht gegen R2 selbst.
- **Die Besucheradresse hinter Railway.** Die Drosselung der Anmeldung
  verlässt sich auf die Kopfzeile `x-real-ip`, die der Eingang von Railway
  laut dessen Dokumentation setzt. Ob das in der eigenen Umgebung stimmt,
  zeigt erst der Betrieb: Stünde dort für alle Besucher dieselbe Adresse,
  träfe eine Sperre nach fünf Fehlversuchen das Konto für alle.
- **Automatische Untertitel und Vorschaubilder aus dem Video.** Dafür müsste
  das Video serverseitig verarbeitet werden; das gibt es nicht. Untertitel
  und Transkript entstehen aus einer hochgeladenen Untertiteldatei.

## Plan

Die Reihenfolge folgt einem Gedanken: zuerst, was jede Lektion besser macht,
dann, was die Academy von einem Videokurs unterscheidet, zuletzt, was Geld
kostet, solange es läuft.

| Block | Inhalt | KI-Kosten |
|---|---|---|
| **A · Fundament** | Schalter bekommen Funktion oder einen ehrlichen Standard; KI-Nutzung wird protokolliert und begrenzt; Seitenleiste; Einstellungen | keine |
| **B · Lektion als Arbeitsumgebung** | Eigener Player (Kapitel, Zeitmarken, Tempo, Untertitel, Transkript, Vorschau), PDF- und Textlektionen, Materialien, Notizen, Lesezeichen | keine |
| **C · Bibliothek** | Eine Katalog-Infrastruktur für Prompt Library, Prompt Studio, Tool Directory, Workflow Library, Lexikon, Updates, Vorteile | keine |
| **D · Spielmechaniken** | Prompt Repair, Workflow Builder, Security Detective, Debugging Challenge, Business Simulator, Agent Architect — deterministisch ausgewertet | keine |
| **E · Kompetenzbaum und Animationen** | Grafischer Baum mit Voraussetzungen; Animationen, abschaltbar | keine |
| **F · Arbeitsbücher und Portfolio** | Ausfüllen im Portal, PDF-Export; Projektbereich mit Einreichung | keine |
| **G · Skill Profile und Lernpfade** | Einstufung vorher/nachher; empfohlene Reihenfolge | keine |
| **H · Suche** | Eine Suche über alles, als Palette | keine |
| **I · Tutor und Playground** | Mit Tagesgrenzen und Kostenprotokoll; Schalter standardmäßig aus | **ja** |
| **J · Wiederholung und Erinnerungen** | Karteikarten; Erinnerungsmails | keine (Mail) |
| **K · Sicherheit** | Anmelde-Drosselung, Medien nur gegen Berechtigung je Abruf, Download-Schutz, Export-Drossel | keine |

### Grundsätze beim Bauen

- **Eine Infrastruktur, viele Ansichten.** Prompts, Tools, Workflows,
  Lexikon, Updates und Vorteile sind dasselbe: Einträge mit Kategorie, Text
  und Zusatzangaben. Sie bekommen eine Tabelle, eine Verwaltung, eine Suche,
  ein Merken — und je eine eigene Ansicht.
- **Spiele ohne Modell.** Fünf der sechs gewünschten Spiele lassen sich
  auswerten, ohne ein KI-Modell zu fragen: Reihenfolge, Zuordnung,
  Fehlersuche und Budget-Entscheidung haben eine richtige Antwort. Das hält
  die laufenden Kosten bei null und die Bewertung nachvollziehbar.
- **Kosten sichtbar.** Jeder KI-Aufruf wird mit Zweck und Verbrauch
  protokolliert. Was Geld kostet, hat eine Tagesgrenze je Person und ist
  abgeschaltet, bis es jemand einschaltet.
- **Testinhalte sind gekennzeichnet.** Alles, was zum Ausprobieren angelegt
  wird, trägt sichtbar „Testinhalt" und lässt sich in einem Zug entfernen.
