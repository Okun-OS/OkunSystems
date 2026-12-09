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
| 21 | Sicherheit, Lizenz, Kopierschutz | teilweise | siehe unten |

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

## Sicherheit und Kopierschutz im Einzelnen

| Mechanismus | Stand | Befund |
|---|---|---|
| Geräteplätze mit Tauschsperre | vorhanden | |
| Gerätecode per Mail | nicht verifiziert | Setzt sich selbst aus, solange kein Mailversand steht. |
| Eine Wiedergabe gleichzeitig | vorhanden | |
| Wasserzeichen im Bild | teilweise | Liegt als Schicht über dem Video. Hält Gelegenheitsnutzer ab, nicht jemanden, der den Bildschirm aufnimmt und es herausschneidet. |
| Medienadresse | teilweise | Eine signierte Adresse gilt eine Stunde und funktioniert in dieser Zeit für jeden, der sie hat. Keine Prüfung je Abruf. |
| DRM (Widevine, FairPlay) | fehlt | Braucht einen Videodienst; bewusst nicht Teil dieses Plans. |
| Schutz von Downloads | fehlt | Es gibt noch keine Downloads. |
| Personalisierte PDFs | fehlt | |
| Schutz gegen Massenexport | fehlt | Es gibt noch nichts zu exportieren. |
| Drosselung der Anmeldung | fehlt | Falsche Passwörter werden nicht gezählt. Nur die Zwei-Faktor-Codes sind begrenzt. |
| Verdachtsliste | vorhanden | |

## Was sich hier nicht prüfen lässt

- **KI-Aufrufe.** In der Entwicklungsumgebung liegt kein Schlüssel. Geprüft
  ist, was vor und nach dem Aufruf passiert; das Verhalten des Modells nicht.
- **Mailversand.** In Railway fehlen `RESEND_API_KEY` und `EMAIL_FROM`.
- **Zahlung.** Kein Stripe-Schlüssel; der Webhook ist nie von Stripe selbst
  aufgerufen worden.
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
