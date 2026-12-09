import { sichereAdresse } from "./lektion";

/**
 * Die Bibliothek: sieben Arten von Einträgen, eine Mechanik.
 *
 * Was eine Art über Titel, Kategorie und Schlagworte hinaus braucht, steht
 * hier als Feldliste. Aus derselben Liste entstehen das Formular in der
 * Verwaltung und die Prüfung beim Speichern — eine neue Art ist dann eine
 * neue Beschreibung und keine neue Verwaltungsseite.
 */

export const ARTEN = ["prompt", "rahmen", "werkzeug", "ablauf", "begriff", "neuigkeit", "vorteil"] as const;
export type Eintragsart = (typeof ARTEN)[number];

export function istEintragsart(wert: string): wert is Eintragsart {
  return (ARTEN as readonly string[]).includes(wert);
}

export type Option = { wert: string; label: string };

export type Spalte = {
  schluessel: string;
  label: string;
  art: "zeile" | "text" | "auswahl" | "ja_nein";
  optionen?: readonly Option[];
  platzhalter?: string;
};

type Feldbasis = { schluessel: string; label: string; hilfe?: string; platzhalter?: string };

export type Feld =
  | (Feldbasis & { art: "zeile" | "text" | "adresse" | "liste" | "ja_nein" })
  | (Feldbasis & { art: "auswahl"; optionen: readonly Option[] })
  | (Feldbasis & { art: "zeilen"; spalten: readonly Spalte[]; einheit: string });

export type Artbeschreibung = {
  art: Eintragsart;
  einzahl: string;
  mehrzahl: string;
  /** Wo Lernende diese Art finden. */
  pfad: string;
  /** Was im Feld „kurz" stehen soll. */
  kurzLabel: string;
  /** Beschriftung des langen Textes — oder null, wenn die Art keinen hat. */
  inhaltLabel: string | null;
  mitDatum: boolean;
  /** Hat jeder Eintrag eine eigene Seite, die beim Öffnen gezählt wird? */
  mitDetailseite: boolean;
  felder: readonly Feld[];
};

const STUFEN: readonly Option[] = [
  { wert: "einsteiger", label: "Einsteiger" },
  { wert: "fortgeschritten", label: "Fortgeschritten" },
  { wert: "profi", label: "Profi" },
];

const DREIWERT: readonly Option[] = [
  { wert: "unbekannt", label: "Nicht bekannt" },
  { wert: "ja", label: "Ja" },
  { wert: "nein", label: "Nein" },
];

export const BESCHREIBUNG: Record<Eintragsart, Artbeschreibung> = {
  prompt: {
    art: "prompt",
    einzahl: "Prompt",
    mehrzahl: "Prompts",
    pfad: "/akademie/prompts",
    kurzLabel: "Wofür dieser Prompt gut ist",
    inhaltLabel: null,
    mitDatum: false,
    mitDetailseite: true,
    felder: [
      {
        schluessel: "text",
        label: "Der Prompt",
        art: "text",
        hilfe:
          "Platzhalter in doppelten geschweiften Klammern, z. B. {{thema}}. Ein Abschnitt zwischen {{#ton}} und {{/ton}} erscheint nur, wenn „ton“ ausgefüllt ist.",
      },
      {
        schluessel: "variablen",
        label: "Platzhalter erklären",
        art: "zeilen",
        einheit: "Platzhalter",
        hilfe: "Freiwillig. Ohne Erklärung steht im Formular nur der Name aus dem Prompt.",
        spalten: [
          { schluessel: "name", label: "Name im Prompt", art: "zeile", platzhalter: "thema" },
          { schluessel: "label", label: "Beschriftung", art: "zeile", platzhalter: "Worum geht es?" },
          { schluessel: "beispiel", label: "Beispiel", art: "zeile", platzhalter: "Angebot für eine Küchenrenovierung" },
          { schluessel: "lang", label: "Mehrzeilig", art: "ja_nein" },
        ],
      },
      { schluessel: "stufe", label: "Niveau", art: "auswahl", optionen: STUFEN },
      { schluessel: "modell", label: "Gedacht für", art: "zeile", platzhalter: "z. B. jedes Chat-Modell" },
      { schluessel: "ergebnis", label: "So sieht ein gutes Ergebnis aus", art: "text" },
      { schluessel: "hinweis", label: "Worauf achten", art: "text" },
    ],
  },
  rahmen: {
    art: "rahmen",
    einzahl: "Prompt-Rahmen",
    mehrzahl: "Prompt-Rahmen",
    pfad: "/akademie/studio",
    kurzLabel: "Wofür dieser Rahmen taugt",
    inhaltLabel: "Erklärung des Rahmens",
    mitDatum: false,
    mitDetailseite: false,
    felder: [
      {
        schluessel: "felder",
        label: "Eingabefelder",
        art: "zeilen",
        einheit: "Feld",
        hilfe: "Aus diesen Feldern baut das Prompt Studio das Formular.",
        spalten: [
          { schluessel: "schluessel", label: "Name in der Vorlage", art: "zeile", platzhalter: "rolle" },
          { schluessel: "label", label: "Beschriftung", art: "zeile", platzhalter: "Rolle" },
          { schluessel: "hilfe", label: "Hilfetext", art: "zeile", platzhalter: "Als wer soll die KI antworten?" },
          {
            schluessel: "art",
            label: "Eingabe",
            art: "auswahl",
            optionen: [
              { wert: "zeile", label: "Eine Zeile" },
              { wert: "text", label: "Mehrere Zeilen" },
              { wert: "auswahl", label: "Auswahl" },
            ],
          },
          { schluessel: "optionen", label: "Auswahlmöglichkeiten (mit Komma)", art: "zeile" },
          { schluessel: "beispiel", label: "Beispiel", art: "text" },
          { schluessel: "pflicht", label: "Pflicht", art: "ja_nein" },
        ],
      },
      {
        schluessel: "vorlage",
        label: "Vorlage",
        art: "text",
        hilfe:
          "Wie aus den Feldern der Prompt wird. {{rolle}} setzt den Wert ein; was zwischen {{#ton}} und {{/ton}} steht, erscheint nur, wenn „ton“ ausgefüllt ist.",
      },
    ],
  },
  werkzeug: {
    art: "werkzeug",
    einzahl: "Werkzeug",
    mehrzahl: "Werkzeuge",
    pfad: "/akademie/werkzeuge",
    kurzLabel: "Was das Werkzeug tut, in einem Satz",
    inhaltLabel: "Einschätzung",
    mitDatum: false,
    mitDetailseite: true,
    felder: [
      { schluessel: "anbieter", label: "Anbieter", art: "zeile" },
      { schluessel: "url", label: "Adresse", art: "adresse", platzhalter: "https://…" },
      {
        schluessel: "preis",
        label: "Preismodell",
        art: "auswahl",
        optionen: [
          { wert: "kostenlos", label: "Kostenlos" },
          { wert: "freemium", label: "Kostenlos mit Bezahlstufe" },
          { wert: "bezahlt", label: "Kostenpflichtig" },
        ],
      },
      { schluessel: "preisHinweis", label: "Preis, genauer", art: "zeile", platzhalter: "ab 20 € im Monat" },
      { schluessel: "einsatz", label: "Wofür es taugt", art: "liste", hilfe: "Je Zeile ein Einsatzzweck. Danach sucht der Finder." },
      { schluessel: "staerken", label: "Stärken", art: "liste" },
      { schluessel: "schwaechen", label: "Schwächen", art: "liste" },
      { schluessel: "sitz", label: "Sitz des Anbieters", art: "zeile", platzhalter: "USA" },
      { schluessel: "euHosting", label: "Verarbeitung in der EU möglich", art: "auswahl", optionen: DREIWERT },
      { schluessel: "avv", label: "Auftragsverarbeitungsvertrag erhältlich", art: "auswahl", optionen: DREIWERT },
      { schluessel: "datenschutzHinweis", label: "Hinweis zum Datenschutz", art: "text" },
      { schluessel: "empfohlen", label: "Empfehlung von OKUN", art: "ja_nein" },
      { schluessel: "stand", label: "Stand der Angaben", art: "zeile", platzhalter: "12/2026" },
      {
        schluessel: "partnerText",
        label: "Partnerangebot: Text",
        art: "zeile",
        hilfe: "Nur ausfüllen, wenn es ein Angebot gibt. Es wird als Werbung gekennzeichnet.",
      },
      { schluessel: "partnerUrl", label: "Partnerangebot: Adresse", art: "adresse" },
      { schluessel: "partnerCode", label: "Partnerangebot: Code", art: "zeile" },
    ],
  },
  ablauf: {
    art: "ablauf",
    einzahl: "Ablauf",
    mehrzahl: "Abläufe",
    pfad: "/akademie/ablaeufe",
    kurzLabel: "Was am Ende steht",
    inhaltLabel: "Einleitung",
    mitDatum: false,
    mitDetailseite: true,
    felder: [
      { schluessel: "dauer", label: "Dauer", art: "zeile", platzhalter: "ca. 20 Minuten" },
      { schluessel: "stufe", label: "Niveau", art: "auswahl", optionen: STUFEN },
      { schluessel: "werkzeuge", label: "Was man braucht", art: "liste" },
      {
        schluessel: "schritte",
        label: "Schritte",
        art: "zeilen",
        einheit: "Schritt",
        spalten: [
          { schluessel: "titel", label: "Schritt", art: "zeile" },
          { schluessel: "text", label: "Was zu tun ist", art: "text" },
          { schluessel: "prompt", label: "Prompt zu diesem Schritt", art: "text" },
        ],
      },
      { schluessel: "ergebnis", label: "Woran man merkt, dass es geklappt hat", art: "text" },
    ],
  },
  begriff: {
    art: "begriff",
    einzahl: "Begriff",
    mehrzahl: "Begriffe",
    pfad: "/akademie/lexikon",
    kurzLabel: "Erklärung in einem Satz",
    inhaltLabel: "Ausführlicher",
    mitDatum: false,
    mitDetailseite: false,
    felder: [
      { schluessel: "beispiel", label: "Beispiel aus dem Alltag", art: "text" },
      { schluessel: "verwandt", label: "Verwandte Begriffe", art: "liste", hilfe: "Je Zeile ein Begriff, so geschrieben wie sein Titel." },
    ],
  },
  neuigkeit: {
    art: "neuigkeit",
    einzahl: "Neuigkeit",
    mehrzahl: "Neuigkeiten",
    pfad: "/akademie/neuigkeiten",
    kurzLabel: "Was passiert ist",
    inhaltLabel: "Einordnung",
    mitDatum: true,
    mitDetailseite: false,
    felder: [
      {
        schluessel: "bedeutung",
        label: "Bedeutung",
        art: "auswahl",
        optionen: [
          { wert: "hoch", label: "Betrifft die meisten" },
          { wert: "mittel", label: "Gut zu wissen" },
          { wert: "niedrig", label: "Am Rand" },
        ],
      },
      { schluessel: "wasTun", label: "Was das für die Arbeit heißt", art: "text" },
      { schluessel: "quelle", label: "Quelle", art: "adresse" },
    ],
  },
  vorteil: {
    art: "vorteil",
    einzahl: "Vorteil",
    mehrzahl: "Mitgliedervorteile",
    pfad: "/akademie/vorteile",
    kurzLabel: "Der Vorteil, in einem Satz",
    inhaltLabel: "Bedingungen",
    mitDatum: false,
    mitDetailseite: false,
    felder: [
      { schluessel: "anbieter", label: "Anbieter", art: "zeile" },
      { schluessel: "code", label: "Code", art: "zeile" },
      { schluessel: "url", label: "Adresse", art: "adresse" },
      { schluessel: "gueltigBis", label: "Gültig bis", art: "zeile", platzhalter: "31.12.2027" },
    ],
  },
};

// ——— Daten lesen ———

export type Zeile = Record<string, string | boolean>;
export type Wert = string | boolean | string[] | Zeile[];
export type Daten = Record<string, Wert>;

const ZEILE_MAX = 300;
const TEXT_MAX = 20000;
const LISTE_MAX = 40;
const ZEILEN_MAX = 40;

function alsZeichen(wert: unknown, max: number): string {
  return typeof wert === "string" ? wert.replace(/\r/g, "").trim().slice(0, max) : "";
}

function alsListe(wert: unknown): string[] {
  const roh = Array.isArray(wert) ? wert : typeof wert === "string" ? wert.split("\n") : [];
  return roh
    .map((x) => alsZeichen(x, ZEILE_MAX).replace(/^[-•]\s*/, ""))
    .filter(Boolean)
    .slice(0, LISTE_MAX);
}

function alsWahl(wert: unknown, optionen: readonly Option[]): string {
  const w = alsZeichen(wert, 60);
  return optionen.some((o) => o.wert === w) ? w : "";
}

function alsJaNein(wert: unknown): boolean {
  return wert === true || wert === "true" || wert === "on" || wert === "ja";
}

function alsZeilen(wert: unknown, spalten: readonly Spalte[]): Zeile[] {
  let roh: unknown = wert;
  if (typeof roh === "string") {
    try {
      roh = JSON.parse(roh);
    } catch {
      roh = [];
    }
  }
  if (!Array.isArray(roh)) return [];
  const zeilen: Zeile[] = [];
  for (const r of roh) {
    if (!r || typeof r !== "object") continue;
    const quelle = r as Record<string, unknown>;
    const zeile: Zeile = {};
    let etwas = false;
    for (const s of spalten) {
      if (s.art === "ja_nein") {
        zeile[s.schluessel] = alsJaNein(quelle[s.schluessel]);
      } else if (s.art === "auswahl") {
        zeile[s.schluessel] = alsWahl(quelle[s.schluessel], s.optionen ?? []);
      } else {
        const text = alsZeichen(quelle[s.schluessel], s.art === "text" ? TEXT_MAX : ZEILE_MAX);
        zeile[s.schluessel] = text;
        if (text) etwas = true;
      }
    }
    // Eine Zeile, in der nichts steht, ist keine.
    if (etwas) zeilen.push(zeile);
    if (zeilen.length >= ZEILEN_MAX) break;
  }
  return zeilen;
}

/**
 * Die Zusatzdaten eines Eintrags in Form bringen.
 *
 * Für das Speichern und für das Lesen dieselbe Funktion: Was in der
 * Datenbank steht, kann älter sein als die Feldliste, und was aus dem
 * Formular kommt, kann alles sein. Heraus kommt nur, was die Art kennt.
 */
export function leseDaten(art: Eintragsart, roh: unknown): Daten {
  let quelle: Record<string, unknown> = {};
  if (typeof roh === "string") {
    try {
      const gelesen: unknown = JSON.parse(roh);
      if (gelesen && typeof gelesen === "object") quelle = gelesen as Record<string, unknown>;
    } catch {
      quelle = {};
    }
  } else if (roh && typeof roh === "object") {
    quelle = roh as Record<string, unknown>;
  }

  const daten: Daten = {};
  for (const f of BESCHREIBUNG[art].felder) {
    const w = quelle[f.schluessel];
    if (f.art === "zeile") daten[f.schluessel] = alsZeichen(w, ZEILE_MAX);
    else if (f.art === "text") daten[f.schluessel] = alsZeichen(w, TEXT_MAX);
    else if (f.art === "adresse") daten[f.schluessel] = sichereAdresse(alsZeichen(w, 500)) ?? "";
    else if (f.art === "liste") daten[f.schluessel] = alsListe(w);
    else if (f.art === "ja_nein") daten[f.schluessel] = alsJaNein(w);
    else if (f.art === "auswahl") daten[f.schluessel] = alsWahl(w, f.optionen);
    else if (f.art === "zeilen") daten[f.schluessel] = alsZeilen(w, f.spalten);
  }
  return daten;
}

/** Zugriffe auf gelesene Daten — damit die Seiten nicht raten, was drinsteht. */
export function zeichen(daten: Daten, schluessel: string): string {
  const w = daten[schluessel];
  return typeof w === "string" ? w : "";
}
export function liste(daten: Daten, schluessel: string): string[] {
  const w = daten[schluessel];
  return Array.isArray(w) ? w.filter((x): x is string => typeof x === "string") : [];
}
export function zeilen(daten: Daten, schluessel: string): Zeile[] {
  const w = daten[schluessel];
  return Array.isArray(w) ? w.filter((x): x is Zeile => typeof x === "object" && x !== null) : [];
}
export function jaNein(daten: Daten, schluessel: string): boolean {
  return daten[schluessel] === true;
}

export function optionLabel(optionen: readonly Option[], wert: string): string {
  return optionen.find((o) => o.wert === wert)?.label ?? "";
}

export function stufenLabel(wert: string): string {
  return optionLabel(STUFEN, wert);
}

/** Was einem Eintrag fehlt, um veröffentlicht zu werden. */
export function fehltZurVeroeffentlichung(
  art: Eintragsart,
  eintrag: { titel: string; kurz: string | null; inhalt: string | null; datum: Date | null },
  daten: Daten
): string[] {
  const fehlt: string[] = [];
  if (!eintrag.titel.trim()) fehlt.push("Titel");
  if (art === "prompt" && !zeichen(daten, "text")) fehlt.push("Der Prompt");
  if (art === "rahmen") {
    if (zeilen(daten, "felder").length === 0) fehlt.push("mindestens ein Eingabefeld");
    if (!zeichen(daten, "vorlage")) fehlt.push("Vorlage");
  }
  if (art === "ablauf" && zeilen(daten, "schritte").length === 0) fehlt.push("mindestens ein Schritt");
  if (art === "begriff" && !eintrag.kurz?.trim()) fehlt.push("Erklärung in einem Satz");
  if (art === "neuigkeit" && !eintrag.datum) fehlt.push("Datum");
  if (art === "vorteil" && !eintrag.kurz?.trim()) fehlt.push("Der Vorteil");
  return fehlt;
}

// ——— Schlagworte, Suche, Filter ———

export function leseTags(roh: string | null | undefined): string[] {
  const gesehen = new Set<string>();
  const tags: string[] = [];
  for (const t of (roh ?? "").split(/[,\n]/)) {
    const tag = t.trim().replace(/^#/, "").slice(0, 40);
    const schluessel = tag.toLowerCase();
    if (!tag || gesehen.has(schluessel)) continue;
    gesehen.add(schluessel);
    tags.push(tag);
    if (tags.length >= 12) break;
  }
  return tags;
}

/** Für die Suche: Groß und klein, Umlaute und Akzente spielen keine Rolle. */
export function fuerSuche(text: string): string {
  return text
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

export type Karte = {
  id: string;
  titel: string;
  kurz: string | null;
  kategorie: string | null;
  tags: string[];
  istTest: boolean;
  gemerkt: boolean;
  /** Kleine Kennzeichen an der Karte — Niveau, Preis, Empfehlung. */
  marken: { text: string; ton: "ruhig" | "betont" | "warn" }[];
  /** Worin zusätzlich gesucht wird, ohne dass es auf der Karte steht. */
  suchtext: string;
  /** Wofür etwas taugt — bei Werkzeugen die Grundlage des Finders. */
  zwecke: string[];
};

/**
 * Suchen und filtern.
 *
 * Jedes Wort der Suche muss vorkommen — irgendwo in Titel, Kurztext,
 * Kategorie, Schlagworten oder Suchtext. Treffer im Titel stehen vorn.
 */
export function filtere(
  karten: Karte[],
  {
    suche = "",
    kategorie = null,
    nurGemerkte = false,
    zweck = null,
  }: { suche?: string; kategorie?: string | null; nurGemerkte?: boolean; zweck?: string | null }
): Karte[] {
  const worte = fuerSuche(suche).split(/\s+/).filter(Boolean);
  const treffer: { karte: Karte; rang: number; platz: number }[] = [];
  karten.forEach((k, platz) => {
    if (kategorie && k.kategorie !== kategorie) return;
    if (nurGemerkte && !k.gemerkt) return;
    if (zweck && !k.zwecke.includes(zweck)) return;
    if (worte.length === 0) {
      treffer.push({ karte: k, rang: 0, platz });
      return;
    }
    const titel = fuerSuche(k.titel);
    const rest = fuerSuche([k.kurz ?? "", k.kategorie ?? "", k.tags.join(" "), k.suchtext].join(" "));
    let rang = 0;
    for (const w of worte) {
      if (titel.includes(w)) rang += 2;
      else if (rest.includes(w)) rang += 1;
      else return;
    }
    treffer.push({ karte: k, rang, platz });
  });
  // Bei gleichem Rang bleibt die Reihenfolge der Verwaltung.
  return treffer.sort((a, b) => b.rang - a.rang || a.platz - b.platz).map((t) => t.karte);
}

/** Die Kategorien einer Liste, in der Reihenfolge ihres ersten Auftretens. */
export function kategorienVon(karten: Karte[]): string[] {
  const k: string[] = [];
  for (const karte of karten) {
    if (karte.kategorie && !k.includes(karte.kategorie)) k.push(karte.kategorie);
  }
  return k;
}

/** Alle Zwecke einer Liste, die häufigsten zuerst. */
export function zweckeVon(karten: Karte[]): string[] {
  const zahl = new Map<string, number>();
  for (const k of karten) for (const z of k.zwecke) zahl.set(z, (zahl.get(z) ?? 0) + 1);
  return [...zahl.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "de")).map(([z]) => z);
}

/** Kennzeichen an der Karte, je Art. */
export function markenFuer(art: Eintragsart, daten: Daten): Karte["marken"] {
  const marken: Karte["marken"] = [];
  if (art === "prompt" || art === "ablauf") {
    const stufe = stufenLabel(zeichen(daten, "stufe"));
    if (stufe) marken.push({ text: stufe, ton: "ruhig" });
  }
  if (art === "ablauf") {
    const dauer = zeichen(daten, "dauer");
    if (dauer) marken.push({ text: dauer, ton: "ruhig" });
    const n = zeilen(daten, "schritte").length;
    if (n > 0) marken.push({ text: `${n} ${n === 1 ? "Schritt" : "Schritte"}`, ton: "ruhig" });
  }
  if (art === "werkzeug") {
    if (jaNein(daten, "empfohlen")) marken.push({ text: "Empfehlung", ton: "betont" });
    const preis = zeichen(daten, "preis");
    if (preis === "kostenlos") marken.push({ text: "Kostenlos", ton: "ruhig" });
    if (preis === "freemium") marken.push({ text: "Kostenlos nutzbar", ton: "ruhig" });
    if (preis === "bezahlt") marken.push({ text: "Kostenpflichtig", ton: "ruhig" });
    if (zeichen(daten, "euHosting") === "ja") marken.push({ text: "EU-Verarbeitung", ton: "ruhig" });
  }
  return marken;
}

// ——— Prompt-Rahmen ———

export type Rahmenfeld = {
  schluessel: string;
  label: string;
  hilfe: string;
  art: "zeile" | "text" | "auswahl";
  optionen: string[];
  beispiel: string;
  pflicht: boolean;
};

export function rahmenfelder(daten: Daten): Rahmenfeld[] {
  const gesehen = new Set<string>();
  const felder: Rahmenfeld[] = [];
  for (const z of zeilen(daten, "felder")) {
    const schluessel = String(z.schluessel ?? "").trim();
    // Ein Feld ohne Namen kann die Vorlage nicht ansprechen; ein doppelter
    // Name hieße zwei Eingaben für eine Stelle.
    if (!/^[\p{L}\p{N}_-]+$/u.test(schluessel) || gesehen.has(schluessel)) continue;
    gesehen.add(schluessel);
    const optionen = String(z.optionen ?? "")
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean);
    const art = z.art === "text" ? "text" : z.art === "auswahl" && optionen.length > 0 ? "auswahl" : "zeile";
    felder.push({
      schluessel,
      label: String(z.label ?? "").trim() || schluessel,
      hilfe: String(z.hilfe ?? "").trim(),
      art,
      optionen,
      beispiel: String(z.beispiel ?? "").trim(),
      pflicht: z.pflicht === true,
    });
  }
  return felder;
}

/** Wie weit ein Rahmen ausgefüllt ist — gezählt werden die Pflichtfelder. */
export function vollstaendigkeit(
  felder: Rahmenfeld[],
  werte: Record<string, string | undefined>
): { erfuellt: number; von: number; fehlt: string[] } {
  const pflicht = felder.filter((f) => f.pflicht);
  const fehlt = pflicht.filter((f) => !werte[f.schluessel]?.trim()).map((f) => f.label);
  return { erfuellt: pflicht.length - fehlt.length, von: pflicht.length, fehlt };
}

// ——— Abrufbremse ———

/** So viele verschiedene Einträge mit eigener Seite darf ein Konto in 24 Stunden öffnen. */
export const ABRUF_GRENZE = 150;

/**
 * Darf noch ein Eintrag geöffnet werden?
 *
 * Gezählt werden verschiedene Einträge, nicht Aufrufe: Wer denselben Prompt
 * zwanzigmal öffnet, arbeitet damit. Wer hundertfünfzig verschiedene an
 * einem Tag öffnet, kopiert die Bibliothek.
 */
export function abrufErlaubt(schonGeoeffnet: ReadonlySet<string>, eintragId: string): boolean {
  return schonGeoeffnet.has(eintragId) || schonGeoeffnet.size < ABRUF_GRENZE;
}
