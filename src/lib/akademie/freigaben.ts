/**
 * Schalter für die Academy.
 *
 * Alles ist an, solange es niemand abschaltet. Eine fehlende Zeile heißt
 * „läuft" — nicht „wartet auf Erlaubnis". Was rechtlich geprüft werden muss,
 * prüft der Betrieb selbst und legt den Schalter um; die Software hält hier
 * nichts zurück.
 *
 * Bewusst eine Tabelle und keine Umgebungsvariable: Der Schalter gehört dem
 * Betrieb, nicht dem Deployment, und wer ihn umlegt, soll in der Zeile
 * stehen.
 */

export const FREIGABEN = [
  // Verkauf
  { schluessel: "oeffentlicher_verkauf", label: "Produkte öffentlich kaufbar", gruppe: "Verkauf" },
  { schluessel: "kasse", label: "Kasse (Stripe)", gruppe: "Verkauf" },
  { schluessel: "team_sitze", label: "Zusätzliche Sitze für Teams", gruppe: "Verkauf" },
  // Lernen
  { schluessel: "uebungen", label: "Übungen", gruppe: "Lernen" },
  { schluessel: "musterloesungen", label: "Musterlösungen anzeigen", gruppe: "Lernen" },
  { schluessel: "aktivitaets_xp", label: "XP für Aktivität", gruppe: "Lernen" },
  { schluessel: "skilltree", label: "Kompetenzbaum", gruppe: "Lernen" },
  { schluessel: "projekte_privat", label: "Private Projekte", gruppe: "Lernen" },
  // Bewertetes Lernen
  { schluessel: "bewertete_aufgaben", label: "Bewertete Aufgaben", gruppe: "Bewertet" },
  { schluessel: "projekt_review", label: "Projektbewertung durch Menschen", gruppe: "Bewertet" },
  { schluessel: "abschlusspruefung", label: "Abschlussprüfung", gruppe: "Bewertet" },
  { schluessel: "zertifikat", label: "Leistungszertifikat", gruppe: "Bewertet" },
  { schluessel: "zertifikat_verifikation", label: "Öffentliche Verifikation", gruppe: "Bewertet" },
  // Betreuung
  { schluessel: "ki_tutor", label: "KI-Tutor", gruppe: "Betreuung" },
  { schluessel: "externe_ki", label: "Externe KI-Verarbeitung", gruppe: "Betreuung" },
  // Zugangsschutz
  { schluessel: "geraetebindung", label: "Geräte-Slots", gruppe: "Zugang" },
  { schluessel: "geraetecode", label: "Bestätigung neuer Geräte per E-Mail", gruppe: "Zugang" },
  { schluessel: "eine_wiedergabe", label: "Nur eine Wiedergabe gleichzeitig", gruppe: "Zugang" },
  { schluessel: "wasserzeichen", label: "Wasserzeichen im Video", gruppe: "Zugang" },
] as const;

export type Freigabeschluessel = (typeof FREIGABEN)[number]["schluessel"];

/**
 * Technische Abhängigkeiten — keine rechtlichen.
 *
 * Ein Zertifikat ohne Prüfung hätte nichts zu bescheinigen, ein Verkauf ohne
 * Kasse keine Zahlung. Wer das eine anschaltet und das andere vergisst, soll
 * es sehen statt es zu erfahren.
 */
const BRAUCHT: Partial<Record<Freigabeschluessel, Freigabeschluessel[]>> = {
  zertifikat: ["abschlusspruefung"],
  zertifikat_verifikation: ["zertifikat"],
  abschlusspruefung: ["bewertete_aufgaben"],
  ki_tutor: ["externe_ki"],
  oeffentlicher_verkauf: ["kasse"],
  geraetecode: ["geraetebindung"],
};

export function istFreigabe(wert: string): wert is Freigabeschluessel {
  return FREIGABEN.some((f) => f.schluessel === wert);
}

/**
 * Läuft diese Fähigkeit?
 *
 * `abgeschaltet` sind die Schlüssel, für die eine Zeile mit `aktiv = false`
 * steht. Alles andere gilt als an.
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
