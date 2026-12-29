import { jaNein, liste, optionLabel, zeichen, type Daten } from "./bibliothek";

/**
 * Ein Werkzeug, wie die Seiten es zeigen.
 *
 * Die Angaben zum Datenschutz sind dreiwertig: ja, nein, nicht bekannt.
 * „Nicht bekannt" ist keine Lücke, die man mit „nein" oder gar „ja"
 * auffüllen dürfte — wer sich darauf verlässt, soll sehen, dass es
 * niemand geprüft hat.
 */

export type Werkzeug = {
  anbieter: string;
  url: string;
  preis: string;
  preisLabel: string;
  preisHinweis: string;
  einsatz: string[];
  staerken: string[];
  schwaechen: string[];
  sitz: string;
  euHosting: Dreiwert;
  avv: Dreiwert;
  datenschutzHinweis: string;
  empfohlen: boolean;
  stand: string;
  partner: { text: string; url: string; code: string } | null;
};

export type Dreiwert = "ja" | "nein" | "unbekannt";

const PREIS = [
  { wert: "kostenlos", label: "Kostenlos" },
  { wert: "freemium", label: "Kostenlos mit Bezahlstufe" },
  { wert: "bezahlt", label: "Kostenpflichtig" },
];

function dreiwert(wert: string): Dreiwert {
  return wert === "ja" || wert === "nein" ? wert : "unbekannt";
}

export function dreiwertLabel(wert: Dreiwert): string {
  return wert === "ja" ? "Ja" : wert === "nein" ? "Nein" : "Nicht bekannt";
}

export function alsWerkzeug(daten: Daten, mitPartner: boolean): Werkzeug {
  const partnerText = zeichen(daten, "partnerText");
  const partnerUrl = zeichen(daten, "partnerUrl");
  const preis = zeichen(daten, "preis");
  return {
    anbieter: zeichen(daten, "anbieter"),
    url: zeichen(daten, "url"),
    preis,
    preisLabel: optionLabel(PREIS, preis),
    preisHinweis: zeichen(daten, "preisHinweis"),
    einsatz: liste(daten, "einsatz"),
    staerken: liste(daten, "staerken"),
    schwaechen: liste(daten, "schwaechen"),
    sitz: zeichen(daten, "sitz"),
    euHosting: dreiwert(zeichen(daten, "euHosting")),
    avv: dreiwert(zeichen(daten, "avv")),
    datenschutzHinweis: zeichen(daten, "datenschutzHinweis"),
    empfohlen: jaNein(daten, "empfohlen"),
    stand: zeichen(daten, "stand"),
    // Ein Angebot ohne Text oder ohne Adresse ist keins.
    partner:
      mitPartner && partnerText && partnerUrl
        ? { text: partnerText, url: partnerUrl, code: zeichen(daten, "partnerCode") }
        : null,
  };
}
