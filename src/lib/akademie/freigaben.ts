/**
 * Schalter für die Academy.
 *
 * Jeder Schalter hier hat eine Wirkung im Code — einer, an dem nichts hängt,
 * ist eine Behauptung in der Verwaltung, die niemand einlöst.
 *
 * Die meisten sind an, solange sie niemand abschaltet: Eine fehlende Zeile
 * heißt „läuft". Ausgenommen ist, was laufend Geld kostet oder Daten Dritter
 * berührt — das ist aus, bis es jemand bewusst einschaltet. Was rechtlich
 * geprüft werden muss, prüft der Betrieb selbst und legt den Schalter um.
 *
 * Bewusst eine Tabelle und keine Umgebungsvariable: Der Schalter gehört dem
 * Betrieb, nicht dem Deployment, und wer ihn umlegt, soll in der Zeile
 * stehen.
 */

export const FREIGABEN = [
  // Verkauf
  { schluessel: "oeffentlicher_verkauf", label: "Produkte öffentlich kaufbar", gruppe: "Verkauf", standard: true },
  { schluessel: "kasse", label: "Kasse (Stripe)", gruppe: "Verkauf", standard: true },
  { schluessel: "team_sitze", label: "Zusätzliche Sitze für Teams", gruppe: "Verkauf", standard: true },
  { schluessel: "partnerangebote", label: "Partnerangebote und Mitgliedervorteile (als Werbung gekennzeichnet)", gruppe: "Verkauf", standard: true },
  // Lernen
  { schluessel: "uebungen", label: "Übungen und Challenges", gruppe: "Lernen", standard: true },
  { schluessel: "musterloesungen", label: "Musterlösung nach dem Bestehen zeigen", gruppe: "Lernen", standard: true },
  { schluessel: "aktivitaets_xp", label: "XP und Stufen anzeigen", gruppe: "Lernen", standard: true },
  { schluessel: "skilltree", label: "Kompetenzbaum", gruppe: "Lernen", standard: true },
  { schluessel: "projekte_privat", label: "Persönliches Portfolio", gruppe: "Lernen", standard: true },
  // Aus heißt: Diese Lektionen erscheinen in ihrer Textfassung — nichts verschwindet.
  { schluessel: "interaktive_lektionen", label: "Programmierte Lektionen (Animationen und interaktive Lernumgebungen)", gruppe: "Lernen", standard: true },
  // Bewertetes Lernen
  { schluessel: "bewertete_aufgaben", label: "Punkte und Bestehen bei Übungen", gruppe: "Bewertet", standard: true },
  { schluessel: "projekt_review", label: "Projektbewertung durch Menschen", gruppe: "Bewertet", standard: true },
  // Bewertungsfunktionen erst nach Freigabe: Ohne diesen Schalter zeigt eine Lernumgebung Folgen und Auflösung, aber kein „erreicht“.
  { schluessel: "lektion_selbstkontrolle", label: "Lernumgebungen zeigen an, ob ein Übungsziel erreicht ist", gruppe: "Bewertet", standard: false },
  { schluessel: "abschlusspruefung", label: "Abschlussprüfung", gruppe: "Bewertet", standard: true },
  { schluessel: "zertifikat", label: "Leistungszertifikat", gruppe: "Bewertet", standard: true },
  { schluessel: "zertifikat_verifikation", label: "Öffentliche Verifikation", gruppe: "Bewertet", standard: true },
  // KI — kostet laufend Geld
  { schluessel: "externe_ki", label: "KI-Verarbeitung (Bewertung von Freitext-Übungen)", gruppe: "KI", standard: true },
  { schluessel: "ki_tutor", label: "KI-Tutor", gruppe: "KI", standard: false },
  { schluessel: "playground", label: "AI Playground", gruppe: "KI", standard: false },
  // Zugangsschutz
  { schluessel: "geraetebindung", label: "Geräte-Slots", gruppe: "Zugang", standard: true },
  { schluessel: "geraetecode", label: "Bestätigung neuer Geräte per E-Mail", gruppe: "Zugang", standard: true },
  { schluessel: "eine_wiedergabe", label: "Nur eine Wiedergabe gleichzeitig", gruppe: "Zugang", standard: true },
  { schluessel: "wasserzeichen", label: "Wasserzeichen im Video", gruppe: "Zugang", standard: true },
  { schluessel: "personalisierte_downloads", label: "Heruntergeladene PDFs tragen den Namen des Lernenden", gruppe: "Zugang", standard: true },
  // Kostet Datenverkehr: Jedes Byte Video läuft dann durch den eigenen Server statt direkt aus dem Speicher.
  { schluessel: "medien_ueber_server", label: "Videos nur über den eigenen Server (keine weiterreichbare Adresse; kostet Datenverkehr)", gruppe: "Zugang", standard: false },
  // Betrieb
  { schluessel: "erinnerungen", label: "Lernerinnerungen per E-Mail (nur auf Wunsch des Lernenden)", gruppe: "Betrieb", standard: false },
  { schluessel: "team_fortschritt", label: "Sitzkäufer sehen den Fortschritt ihrer Sitze", gruppe: "Betrieb", standard: false },
] as const;

export type Freigabeschluessel = (typeof FREIGABEN)[number]["schluessel"];

/**
 * Technische Abhängigkeiten — keine rechtlichen.
 *
 * Ein Zertifikat ohne Prüfung hätte nichts zu bescheinigen, ein Verkauf ohne
 * Kasse keine Zahlung, ein Tutor ohne KI keine Antwort. Wer das eine
 * anschaltet und das andere vergisst, soll es sehen statt es zu erfahren.
 */
const BRAUCHT: Partial<Record<Freigabeschluessel, Freigabeschluessel[]>> = {
  zertifikat: ["abschlusspruefung"],
  zertifikat_verifikation: ["zertifikat"],
  abschlusspruefung: ["bewertete_aufgaben", "uebungen"],
  musterloesungen: ["uebungen"],
  ki_tutor: ["externe_ki"],
  playground: ["externe_ki"],
  oeffentlicher_verkauf: ["kasse"],
  geraetecode: ["geraetebindung"],
  projekt_review: ["projekte_privat"],
  team_fortschritt: ["team_sitze"],
  lektion_selbstkontrolle: ["interaktive_lektionen"],
};

export function istFreigabe(wert: string): wert is Freigabeschluessel {
  return FREIGABEN.some((f) => f.schluessel === wert);
}

/** Wie ein Schalter steht, solange ihn niemand angefasst hat. */
export function standardVon(schluessel: Freigabeschluessel): boolean {
  return FREIGABEN.find((f) => f.schluessel === schluessel)?.standard ?? true;
}

/**
 * Welche Schalter gerade aus sind.
 *
 * `gesetzt` sind die Zeilen aus der Datenbank. Wo keine steht, gilt der
 * Standard des Schalters — und der ist nicht für alle gleich.
 */
export function abgeschalteteAus(
  gesetzt: ReadonlyMap<string, boolean> | ReadonlyArray<{ schluessel: string; aktiv: boolean }>
): Set<string> {
  const karte =
    gesetzt instanceof Map
      ? gesetzt
      : new Map((gesetzt as ReadonlyArray<{ schluessel: string; aktiv: boolean }>).map((z) => [z.schluessel, z.aktiv]));
  const aus = new Set<string>();
  for (const f of FREIGABEN) {
    const stand = karte.has(f.schluessel) ? karte.get(f.schluessel) : f.standard;
    if (!stand) aus.add(f.schluessel);
  }
  return aus;
}

/**
 * Läuft diese Fähigkeit?
 *
 * `abgeschaltet` ist das Ergebnis von `abgeschalteteAus`. Nicht nur der
 * eigene Schalter zählt, sondern auch die, auf denen er aufsitzt.
 */
export function istAktiv(
  schluessel: Freigabeschluessel,
  abgeschaltet: ReadonlySet<string>
): boolean {
  if (abgeschaltet.has(schluessel)) return false;
  return (BRAUCHT[schluessel] ?? []).every((v) => istAktiv(v, abgeschaltet));
}

/** Was fehlt, damit diese Fähigkeit laufen würde. */
export function fehlendeVoraussetzungen(
  schluessel: Freigabeschluessel,
  abgeschaltet: ReadonlySet<string>
): Freigabeschluessel[] {
  return (BRAUCHT[schluessel] ?? []).filter((v) => !istAktiv(v, abgeschaltet));
}

/** Was ein Abschalten mitnimmt: alles, was darauf aufsitzt. */
export function haengtDaran(schluessel: Freigabeschluessel): Freigabeschluessel[] {
  return FREIGABEN.map((f) => f.schluessel).filter(
    (s) => s !== schluessel && !istAktiv(s, new Set([schluessel]))
  );
}
