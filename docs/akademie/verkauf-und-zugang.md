# Academy: Kaufen über die Website, Zugang, Verwaltung

Website, Kundenportal, Academy und Verwaltung sind eine Anwendung mit einer
Datenbank, einer Anmeldung und einer Verwaltung. Dieses Dokument beschreibt
den Weg vom Besuch der Website bis zum Zugang — und was dafür eingestellt
sein muss.

## Der Weg

1. **Website.** In der Kopfzeile steht „Academy“, sobald in der Verwaltung
   ein Produkt auf „sichtbar“ steht (Testprodukte zählen nicht). Die Seite
   `/academy` zeigt jedes sichtbare Produkt mit Name, Untertitel,
   Beschreibung, Kapiteln, Lektionen und Preis — alles aus der Verwaltung.
   Steht kein Produkt auf „sichtbar“, gibt es weder den Punkt noch die Seite.
2. **Kaufseite** `/akademie/kaufen/<Schlüssel>` — öffentlich. Kaufen lässt
   sich, wenn das Produkt zusätzlich „kaufbar“ ist und die Schalter „Produkte
   öffentlich kaufbar“ und „Kasse (Stripe)“ an sind (beide stehen ab Werk auf
   an). Der Preis kommt aus der Datenbank, nie aus dem Browser.
3. **Kasse bei Stripe** — Karte oder SEPA-Lastschrift, Einmalzahlung.
4. **Stripe meldet die Zahlung** an `/api/stripe/webhook` (Ereignis
   `checkout.session.completed`, mit Signatur). Erst dann entsteht der
   Zugang: ein Konto mit der Adresse aus der Kasse (Rolle Kunde,
   Startpasswort), der Kauf mit dem bezahlten Betrag, die Berechtigung für
   das Produkt. Gibt es zu der Adresse schon ein Konto — etwa einen
   Portalkunden —, kommt die Berechtigung auf dieses Konto. Dasselbe
   Ereignis ein zweites Mal ändert nichts.
5. **E-Mail mit den Zugangsdaten** an die Adresse aus der Kasse; bei einem
   bestehenden Konto der Hinweis, dass der Zugang dort liegt.
6. **Anmelden** über „Kundenportal“ auf der Website. Wer nur die Academy
   gekauft hat, landet in der Academy; Portalkunden finden sie als Punkt in
   ihrem Portal.

**Lastschrift:** Stripe meldet den Abschluss der Kasse sofort, das Geld erst
Tage später. Der Zugang entsteht beim Abschluss. Gibt die Bank die
Lastschrift zurück (`checkout.session.async_payment_failed`), wird der Kauf
als storniert geführt und die Berechtigung widerrufen; das Konto bleibt.

## Zwei Arten von Produkten

Ein Produkt ist ein **Kurs** oder das **Radar** zur Selbstanalyse. Beide
laufen über dieselbe Kasse, dasselbe Konto und dieselbe Verwaltung; getrennt
wird beim Zugang: Ein Kurs öffnet die Academy, das Radar den Bereich
`/radar`. Das Radar hat seine eigene Seite auf der Website (`/radar`) und
seinen eigenen Punkt in der Kopfzeile. Einzelheiten:
`docs/okun-radar-selbstanalyse.md`.

## Verwalten

Alles unter Verwaltung → OKUN Academy: Produkte mit Preis, „sichtbar“ und
„kaufbar“; die Schalter; die Liste der Käufe; Erstatten (widerruft den
Zugang); Zugänge einzelner Konten, Geräte, verschenkte Zugänge. Der Reiter
„Offene Aufgaben“ führt die Vertonungen.

## Was eingestellt sein muss

Nur die Namen — die Werte gehören in die Einstellungen des Betriebs
(Railway), nie ins Repository:

| Wofür | Einstellung |
|---|---|
| Kasse und Zahlungsmeldung | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` |
| Adressen in Kasse und Mail | `NEXTAUTH_URL` (die Adresse der Website) |
| Zugangs-Mail | `RESEND_API_KEY`, wahlweise `EMAIL_FROM` |
| Aufnahmen und Material | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL` |

Ob sie gesetzt sind, zeigt die Systemprüfung der Verwaltung
(`/api/admin/health`); die Academy-Übersicht warnt, wenn kein Mailversand
eingerichtet ist — dann bekäme ein Käufer sein Passwort nicht.

In Stripe braucht der Webhook-Endpunkt (`<Website>/api/stripe/webhook`) die
Ereignisse `checkout.session.completed` und, für zurückgegebene
Lastschriften, `checkout.session.async_payment_failed`.

## Vor dem ersten echten Verkauf

1. In der Verwaltung das Produkt anlegen oder prüfen: Name, Beschreibung,
   Preis, Lernbereich; erst „sichtbar“, dann „kaufbar“.
2. Mit Stripe im Testmodus einmal kaufen (Testkarte) und prüfen: Mail kommt
   an, Anmeldung führt in die Academy, der Kauf steht in der Verwaltung.
3. Einmal erstatten und prüfen, dass der Zugang endet.
4. Rechtstexte für den Verkauf digitaler Inhalte (AGB, Widerruf,
   Beschriftung des Kaufknopfs) von jemandem prüfen lassen, der das darf.
   Das System stellt dazu nichts bereit.

## Geprüft und nicht geprüft

Lokal durchgespielt (Chromium; nicht im Repository), 21 Prüfpunkte: Kopfzeile
und Academy-Seite ohne Anmeldung, Kaufseite, Seite nach der Zahlung; ein
signiertes Stripe-Ereignis erzeugt Konto, Kauf und Zugang; ohne Signatur
nichts; doppelt zugestellt nichts Zweites; Anmeldung führt in die Academy,
nicht ins leere Portal und nicht in die Verwaltung; der Kauf steht in der
Verwaltung; eine gescheiterte Zahlung storniert und widerruft; unsichtbar
geschaltet verschwinden Punkt, Seite und Kaufseite; Telefonbreite;
Barrierefreiheit der Academy-Seite (axe) ohne Befund.

**Nicht geprüft:** die Kasse bei Stripe selbst und eine echte Zahlung — in
der Entwicklungsumgebung gibt es keinen Stripe-Zugang; der Versand der
Zugangs-Mail; die Einstellungen der Produktion.
