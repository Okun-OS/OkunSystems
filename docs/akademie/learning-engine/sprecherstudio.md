# Sprecherstudio — Animationen selbst vertonen

Die 20 Animationen laufen als Entwurf mit einer synthetischen Arbeitsstimme.
Im Sprecherstudio der Verwaltung lässt sich der Sprechertext jeder Animation
selbst einsprechen: am Teleprompter, im Takt des Bildes, direkt im Browser.

**Wo:** Verwaltung → OKUN Academy → Reiter **„Offene Aufgaben“**
(`/admin/akademie/vertonen`). Dort steht jede Animation als Aufgabe, mit
ihrem Sprechertext; „Vertonen“ öffnet das Studio dieser Animation
(`/admin/akademie/vertonen/<Kennung>`, etwa `…/03.03`). Dasselbe Studio
erreicht man aus dem Katalog der Lektionen und an einer Lektion unter
„Fassungen“.

## Offene Aufgaben

Der Reiter zeigt, was noch vertont werden muss; die Zahl am Reiter ist die
Zahl der offenen Aufgaben. Je Animation: Kennung, Titel, Länge, Zeilen und
Wörter, der Stand, der nächste Schritt in einem Satz — und der ganze
Sprechertext zum Aufklappen, nach Kapiteln, mit der Zeilennummer aus dem
Studio und dem Beginn im Bild. Jeden Sprechertext gibt es als Textdatei,
alle zusammen in einer Datei zum Üben oder Ausdrucken.

| Stand | Bedeutung |
|---|---|
| offen | nichts aufgenommen — Lernende hören die Arbeitsstimme |
| angefangen | eine Aufnahme ist gespeichert, aber es fehlen Zeilen. Ist sie trotzdem eingeschaltet, steht das dabei: Dort bleibt es für Lernende still |
| aufgenommen, noch nicht eingeschaltet | alle Zeilen sind gesprochen; es fehlt das Einschalten |
| Sprechertext geändert | es gibt Aufnahmen, aber keine passt mehr zum Text — bitte neu aufnehmen |
| erledigt | eine vollständige Aufnahme ist eingeschaltet; die Aufgabe steht unter „Erledigt“ |

Die Liste liest die Lektionsdateien, nicht den Kurs. Sie steht also auch,
bevor eine Animation an einer Lektion des Kurses aufgenommen und
veröffentlicht ist — vertont werden kann vorher.

## Der Ablauf

1. **Mikrofon freigeben.** Der Pegel sollte beim Sprechen zwischen den beiden
   Marken ausschlagen (−18 bis −6 dB). Aufgenommen wird unbearbeitet — Echo-,
   Rausch- und Pegelautomatik des Browsers sind aus.
2. **Aufnehmen.** Jede Zeile des Sprechertexts hat ein Fenster: von ihrem
   Beginn im Bild bis zum Beginn der nächsten. Nach drei Sekunden Vorlauf
   (in denen der Raum gemessen wird — bitte still sein) steht die Zeile groß
   da, die Wörter laufen in ruhigem Tempo mit, ein Balken zeigt das Fenster.
   - *Zeile für Zeile:* Die Aufnahme endet von selbst am Ende des Fensters;
     die nächste Zeile ist dann gewählt.
   - *Am Stück:* ab der gewählten Zeile bis zum Ende oder bis „Aufnahme
     beenden“. Wer mitten in einer Zeile abbricht, behält für diese Zeile,
     was vorher dort lag, und macht ab ihr weiter.
   - Tastatur im Teleprompter: Leertaste startet und beendet, Pfeiltasten
     wählen die Zeile, Escape bricht ab. Schriftgröße und Vollbild sind
     Knöpfe darunter.
   - „Letzte Aufnahme zurücknehmen“ stellt den Stand davor wieder her.
3. **Prüfen.** Am Sprechertext steht je Zeile: gesprochen (mit Dauer und
   Luft bis zum Ende des Fensters), noch nicht gesprochen, oder „läuft in die
   nächste Zeile“ — dann wäre das letzte Wort angeschnitten und die Zeile
   gehört neu aufgenommen. Jede Zeile lässt sich einzeln anhören.
4. **Klang wählen.** Drei Stufen, jede bringt die Aufnahme auf die Lautheit
   der anderen Lektionen (−18 LUFS, höchster Ausschlag −2 dBFS):
   - *Nur Lautstärke* — sonst nichts.
   - *Klar* — Rumpeln weg (Hochpass 75 Hz), gleichmäßiges Rauschen gemindert,
     Pegel ausgeglichen, Verständlichkeit leicht gehoben.
   - *Klar, kräftig* — dasselbe, stärker.
   „Mit der Animation ansehen“ spielt die Lektion mit der Aufnahme, wie
   Lernende sie sähen.
5. **Speichern.** Gespeichert werden die fertige Tonspur (MP3, mono, 48 kHz,
   96 kbit/s) und die unbearbeitete Arbeitskopie (WAV). Mit der Arbeitskopie
   lassen sich später einzelne Zeilen neu aufnehmen, ohne dass der Rest
   leidet. **Speichern ändert nichts für Lernende.**
6. **Einschalten.** Unter „Gespeicherte Aufnahmen“ lässt sich eine Aufnahme
   „für Lernende einschalten“. Je Lektion ist höchstens eine eingeschaltet.
   Ausschalten führt zurück zur Tondatei der Lektion; gelöscht wird dabei
   nichts. Eine eingeschaltete Aufnahme lässt sich nicht löschen.

## Was dahinter gilt

- **Kein KI-Dienst, kein fremder Server.** Aufnahme, Klangrechnung und
  MP3-Kodierung laufen im Browser. Das Studio spricht mit genau einer
  Schnittstelle des eigenen Servers (speichern, Arbeitskopie laden); ein
  Test prüft das. „Klar“ ist Signalverarbeitung — Filter, eine Rauschminderung
  nach Frequenzen, ein Kompressor, ein Begrenzer —, kein Modell.
- **Eine Aufnahme gehört zur Animation, nicht zu einem Platz im Kurs.**
  Aufgenommen wird am Sprechertext der Lektionsdatei. Jede Lektion, die
  diese Animation zeigt, spielt die eingeschaltete Aufnahme — auch eine,
  die erst später in den Kurs aufgenommen wird. Das Studio nennt, wo die
  Animation veröffentlicht ist.
- **Eine Aufnahme gilt für ihren Sprechertext.** Sie trägt eine Kennung aus
  allen Zeilen und ihren Zeiten. Ändert eine spätere Fassung der Lektion ein
  gesprochenes Wort oder einen Beginn, passt die Aufnahme nicht mehr: Lernende
  hören dann wieder die Tondatei der Lektion, und die Verwaltung sieht den
  Hinweis. Änderungen an Bildtexten oder Kapitelnamen berühren sie nicht.
- **Die Lektion wird nie stumm.** Fehlt die Aufnahme im Speicher oder
  antwortet er nicht, läuft die Tondatei der Lektion.
- **Wo die Dateien liegen:** im vorhandenen Speicher (R2) unter
  `akademie/sprecher/<Kennung>/`, ausgeliefert an Lernende nur über die
  geschützte Adresse der Lektion — an Konten, die die Lektion sehen dürfen —,
  an die Verwaltung über die Schnittstelle des Studios. Dazu eine
  neue Tabelle `AkademieSprecheraufnahme` (kein bestehendes Feld geändert).
- **Fehlende Zeilen bleiben still.** Eine Aufnahme lässt sich speichern und
  einschalten, auch wenn Zeilen fehlen; die Liste nennt, wie viele. Die
  Untertitel laufen weiter.

## Was das Studio nicht kann

- „Klar“ mindert gleichmäßiges Rauschen (Lüfter, Raum). Hall, Tastatur,
  Straßenlärm oder ein Hund bleiben in der Aufnahme. Ein ruhiger Raum und
  eine Handbreit Abstand zum Mikrofon bringen mehr.
- Es schneidet nicht nach Gehör: Wer früher oder später einsetzt als das
  Bild, hört das in der Vorschau. Der Befund je Zeile nennt den Einsatz.
- Der Deckel von −2 dBFS gilt für die Abtastwerte; zwischen ihnen kann der
  Pegel einige Zehntel höher liegen (gemessen bis −1,8 dBFS).
- Jede Animation hat ihre Zeiten. Das Studio passt die Aufnahme dem Bild an,
  nicht das Bild der Aufnahme: Wer für eine Zeile mehr Zeit braucht, als ihr
  Fenster hat, braucht eine neue Fassung der Lektionsdatei.
- Aufgenommen wird mit 48 kHz. Ein Browser, der das nicht öffnet, bekommt
  eine Meldung statt einer schlechteren Aufnahme.
- Die Verwaltung hat eine feste Seitenleiste; auf dem Telefon ist das Studio
  wie die übrige Verwaltung nicht bedienbar. Geprüft ist es ab 1024 px Breite.

## Neue Abhängigkeit

`wasm-media-encoders` 0.7.0 (MIT) — der MP3-Encoder LAME als WebAssembly.
LAME selbst steht unter der GNU LGPL. Die Datei `mp3.wasm` liegt unverändert
unter `public/akademie/klang/`, mit Lizenz des Pakets und einer Notiz zur
Herkunft; ein Test vergleicht sie mit dem installierten Paket. Geladen wird
sie nur im Studio der Verwaltung, nicht von Lernenden. **Ob die LGPL für
diesen Einsatz etwas verlangt, gehört in die rechtliche Prüfung.**

## Nebenbei behoben

Anfragen über 10 MB kamen bei den Schnittstellen der Verwaltung nur zum
Teil an: Der vorgeschaltete Proxy der Anwendung reicht höchstens 10 MB
weiter. Das betraf auch den bestehenden Material-Upload der Lektionen, der
40 MB zusagt. Beide Schnittstellen (`/api/akademie/admin/sprecher` und
`/api/akademie/admin/material`) laufen jetzt am Proxy vorbei; sie prüfen
Anmeldung und Rolle selbst, bevor sie etwas lesen.

## Geprüft

- `tests/lernen-klang.ts` (Teil von `npm run test:lernen`), 20 Tests — dazu
  gehören der Stand einer Aufgabe in allen Fällen und der Sprechertext als
  Datei für alle 20 Animationen (701 Zeilen). Im Einzelnen:
  Filter, Lautheit nach ITU-R BS.1770 (die Filter stimmen bei 48 kHz mit den
  Zahlen der Norm überein), Begrenzer, Kompressor, Rauschminderung an
  berechneten Signalen, Befund je Zeile, Einsetzen und Zurücknehmen, WAV,
  Zeilen und Fenster aller 20 Animationen, Kennung des Sprechertexts, der
  Encoder (MP3 mit festem Durchsatz, Länge aus der Größe), die Adressen des
  Studios.
- Gegen ffmpeg nachgemessen (nicht im Repository): Die Lautheitsmessung
  stimmt auf 0,1 LUFS überein; die fertige Tonspur misst nach der
  MP3-Kodierung −18,4 LUFS — wie die Tondateien der Arbeitsstimme. An einer
  Testaufnahme mit Rauschen, Brummen und Rumpeln steigt der Rauschabstand
  durch die Rauschminderung allein von 9 auf 18 (Klar) und 20 dB (kräftig).
- Im Browser (Chromium, Testmikrofon aus einer Datei; nicht im Repository),
  46 Prüfpunkte: der Reiter mit seiner Zahl, die Liste der 20 Aufgaben mit
  Sprechertext, die Textdateien, jeder Stand einer Aufgabe (die Angaben
  einer gespeicherten Aufnahme wurden dafür im Test von Hand vervollständigt
  — 34 Zeilen am Testmikrofon einzusprechen prüft nichts zusätzlich);
  aufnehmen Zeile für Zeile und am Stück, Abbruch mitten in
  einer Zeile, Tastatur, Zurücknehmen, Klang rechnen, Vorschau mit Animation,
  speichern, abrufen (ganz und in Stücken), einschalten, Abruf als Lernende,
  Ausfall des Speichers, Arbeitskopie laden, ausschalten, löschen.
  Barrierefreiheit (axe, WCAG 2 A/AA): die Aufgabenliste und das Studio in
  fünf Zuständen ohne Befund. Die Übersichtsseite der Academy-Verwaltung,
  die den Reiter jetzt auch trägt, hat ältere Befunde (Kontraste, zwei
  Auswahlfelder ohne Namen); sie sind nicht Teil dieser Arbeit und nicht
  behoben.

**Nicht geprüft:** ein echtes Mikrofon und eine echte Stimme — wie „Klar“
klingt, hat niemand gehört; Safari und Firefox; der echte Speicher (R2) —
geprüft ist gegen einen Speicher zum Ausprobieren, der dieselben Anfragen
annimmt; die Produktionsumgebung.
