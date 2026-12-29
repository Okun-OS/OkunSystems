import type { Rueckmeldung } from "./aufgaben";
import { jaNein, leseNachFeldern, zahl, zeichen, zeilen, type Daten, type Feld, type Zeile } from "./felder";

/**
 * Die Spiele der Academy.
 *
 * Fünf Mechaniken, die ohne Modell auskommen: ordnen, zuordnen, Fehler
 * finden, entscheiden, einen Prompt reparieren. Ausgewertet wird gerechnet,
 * nicht geurteilt — darum kosten sie nichts, antworten sofort und geben auf
 * dieselbe Antwort immer dieselben Punkte.
 *
 * Hier steht nur Rechnung. Was an den Browser geht, enthält die Lösung
 * nicht: Die Karte eines Spiels zeigt die Bausteine gemischt und unter
 * Kennungen, die nichts über ihre richtige Stelle verraten.
 */

const SCHRITT: Feld = {
  schluessel: "schritte",
  label: "Schritte in der richtigen Reihenfolge",
  art: "zeilen",
  einheit: "Schritt",
  hilfe: "So, wie es richtig ist. Lernende sehen die Schritte gemischt.",
  spalten: [
    { schluessel: "text", label: "Schritt", art: "zeile" },
    { schluessel: "warum", label: "Warum an dieser Stelle", art: "text" },
  ],
};

export const SPIELE = [
  {
    schluessel: "reihenfolge",
    name: "Workflow Builder",
    mechanik: "In die richtige Reihenfolge bringen",
    beschreibung: "Die Schritte eines Ablaufs liegen durcheinander und werden geordnet.",
    felder: [SCHRITT] as readonly Feld[],
  },
  {
    schluessel: "zuordnung",
    name: "Agent Architect",
    mechanik: "Zuordnen",
    beschreibung: "Aufgaben werden den Bausteinen zugeordnet, die sie übernehmen sollen.",
    felder: [
      {
        schluessel: "faecher",
        label: "Fächer und was hineingehört",
        art: "zeilen",
        einheit: "Fach",
        hilfe: "Jedes Fach mit den Karten, die richtig dort liegen. Lernende sehen alle Karten gemischt.",
        spalten: [
          { schluessel: "name", label: "Name des Fachs", art: "zeile", platzhalter: "Mensch prüft" },
          { schluessel: "beschreibung", label: "Kurz erklärt", art: "zeile" },
          {
            schluessel: "karten",
            label: "Karten in diesem Fach",
            art: "zeilen",
            einheit: "Karte",
            spalten: [
              { schluessel: "text", label: "Karte", art: "zeile" },
              { schluessel: "warum", label: "Warum hierhin", art: "text" },
            ],
          },
        ],
      },
    ] as readonly Feld[],
  },
  {
    schluessel: "fehlersuche",
    name: "Fehlersuche",
    mechanik: "Die problematischen Stellen finden",
    beschreibung: "Ein Text, ein Ablauf oder eine Unterhaltung — und die Stellen, an denen etwas nicht stimmt.",
    felder: [
      {
        schluessel: "gewand",
        label: "Als welches Spiel",
        art: "auswahl",
        optionen: [
          { wert: "sicherheit", label: "Security Detective — Risiken finden" },
          { wert: "fehler", label: "Debugging Challenge — Fehler finden" },
        ],
      },
      { schluessel: "einleitung", label: "Die Lage", art: "text", hilfe: "Was die Lernenden vor sich haben." },
      {
        schluessel: "zeilen",
        label: "Abschnitte",
        art: "zeilen",
        einheit: "Abschnitt",
        hilfe: "In der Reihenfolge, in der sie zu lesen sind. Mindestens einer mit und einer ohne Problem.",
        spalten: [
          { schluessel: "text", label: "Abschnitt", art: "text" },
          { schluessel: "fehler", label: "Hier steckt ein Problem", art: "ja_nein" },
          { schluessel: "warum", label: "Warum (oder warum nicht)", art: "text" },
        ],
      },
    ] as readonly Feld[],
  },
  {
    schluessel: "entscheidung",
    name: "Business Simulator",
    mechanik: "Entscheiden und die Folgen sehen",
    beschreibung: "Eine Lage, mehrere Möglichkeiten, und jede hat Folgen für Budget, Zeit und Risiko.",
    felder: [
      {
        schluessel: "kennzahlen",
        label: "Kennzahlen",
        art: "zeilen",
        einheit: "Kennzahl",
        hilfe: "Freiwillig, höchstens drei. Jede Option kann sie verändern.",
        spalten: [
          { schluessel: "name", label: "Name", art: "zeile", platzhalter: "Budget" },
          { schluessel: "start", label: "Anfangswert", art: "zahl" },
          { schluessel: "einheit", label: "Einheit", art: "zeile", platzhalter: "€" },
        ],
      },
      {
        schluessel: "runden",
        label: "Runden",
        art: "zeilen",
        einheit: "Runde",
        spalten: [
          { schluessel: "lage", label: "Die Lage", art: "text" },
          {
            schluessel: "optionen",
            label: "Möglichkeiten",
            art: "zeilen",
            einheit: "Möglichkeit",
            spalten: [
              { schluessel: "text", label: "Die Möglichkeit", art: "text" },
              { schluessel: "folge", label: "Was daraus folgt", art: "text" },
              { schluessel: "punkte", label: "Wie gut (0 bis 100)", art: "zahl" },
              { schluessel: "w1", label: "Wirkung auf Kennzahl 1", art: "zahl" },
              { schluessel: "w2", label: "Wirkung auf Kennzahl 2", art: "zahl" },
              { schluessel: "w3", label: "Wirkung auf Kennzahl 3", art: "zahl" },
            ],
          },
        ],
      },
    ] as readonly Feld[],
  },
  {
    schluessel: "prompt_reparatur",
    name: "Prompt Repair",
    mechanik: "Schwächen erkennen, bessere Fassung wählen",
    beschreibung: "Ein schwacher Prompt: Was fehlt ihm — und welche Überarbeitung behebt es?",
    felder: [
      { schluessel: "prompt", label: "Der schwache Prompt", art: "text" },
      { schluessel: "ziel", label: "Was er eigentlich erreichen soll", art: "text" },
      {
        schluessel: "maengel",
        label: "Mögliche Schwächen",
        art: "zeilen",
        einheit: "Schwäche",
        hilfe: "Zutreffende und nicht zutreffende gemischt — sonst wäre alles anzukreuzen die Lösung.",
        spalten: [
          { schluessel: "text", label: "Schwäche", art: "zeile", platzhalter: "Es fehlt, für wen der Text ist" },
          { schluessel: "zutrifft", label: "Trifft zu", art: "ja_nein" },
          { schluessel: "warum", label: "Warum (oder warum nicht)", art: "text" },
        ],
      },
      {
        schluessel: "fassungen",
        label: "Überarbeitete Fassungen zur Wahl",
        art: "zeilen",
        einheit: "Fassung",
        spalten: [
          { schluessel: "text", label: "Fassung", art: "text" },
          { schluessel: "punkte", label: "Wie gut (0 bis 100)", art: "zahl" },
          { schluessel: "warum", label: "Was sie taugt", art: "text" },
        ],
      },
    ] as readonly Feld[],
  },
] as const;

export type Spielart = (typeof SPIELE)[number]["schluessel"];

export function istSpielart(wert: string): wert is Spielart {
  return SPIELE.some((s) => s.schluessel === wert);
}

export function spielFelder(art: Spielart): readonly Feld[] {
  return SPIELE.find((s) => s.schluessel === art)?.felder ?? [];
}

/**
 * Die Einrichtung eines Spiels lesen.
 *
 * Zeilen ohne ihren eigentlichen Text fallen weg — eine Karte, auf der
 * nichts steht, ließe sich weder zuordnen noch erklären.
 */
export function leseSpiel(art: Spielart, roh: unknown): Daten {
  const d = leseNachFeldern(spielFelder(art), roh);
  const mitText = (liste: Zeile[], schluessel = "text") => liste.filter((z) => zeichen(z, schluessel));
  if (art === "reihenfolge") d.schritte = mitText(zeilen(d, "schritte"));
  if (art === "zuordnung") {
    d.faecher = mitText(zeilen(d, "faecher"), "name").map((f) => ({ ...f, karten: mitText(zeilen(f, "karten")) }));
  }
  if (art === "fehlersuche") d.zeilen = mitText(zeilen(d, "zeilen"));
  if (art === "entscheidung") {
    d.runden = zeilen(d, "runden").map((r) => ({ ...r, optionen: mitText(zeilen(r, "optionen")) }));
  }
  if (art === "prompt_reparatur") {
    d.maengel = mitText(zeilen(d, "maengel"));
    d.fassungen = mitText(zeilen(d, "fassungen"));
  }
  return d;
}

/** Wie das Spiel heißt — die Fehlersuche hat zwei Gewänder. */
export function spielName(art: Spielart, daten: Daten): string {
  if (art === "fehlersuche") {
    return zeichen(daten, "gewand") === "fehler" ? "Debugging Challenge" : "Security Detective";
  }
  return SPIELE.find((s) => s.schluessel === art)?.name ?? art;
}

// ——— Mischen ———

function streuwert(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Eine Reihenfolge für n Dinge — für denselben Schlüssel immer dieselbe.
 *
 * Kein Zufall im eigentlichen Sinn: Der Server muss beim Auswerten wissen,
 * in welcher Reihenfolge der Browser die Karten gezeigt hat, ohne sie sich
 * zu merken. Aus dem Schlüssel lässt sie sich jederzeit neu ausrechnen.
 */
export function mische(n: number, schluessel: string): number[] {
  let zustand = streuwert(schluessel) || 1;
  const naechste = () => {
    zustand = (zustand + 0x6d2b79f5) | 0;
    let t = Math.imul(zustand ^ (zustand >>> 15), 1 | zustand);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const folge = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(naechste() * (i + 1));
    [folge[i], folge[j]] = [folge[j], folge[i]];
  }
  // Eine Mischung, die zufällig die richtige Reihenfolge ergibt, wäre die
  // Lösung auf dem Tablett.
  if (n > 1 && folge.every((x, i) => x === i)) folge.push(folge.shift() as number);
  return folge;
}

// ——— Was der Browser bekommt ———

type Baustein = { id: string; text: string };

export type Spielkarte =
  | { art: "reihenfolge"; name: string; elemente: Baustein[] }
  | {
      art: "zuordnung";
      name: string;
      faecher: { id: string; name: string; beschreibung: string }[];
      karten: Baustein[];
    }
  | { art: "fehlersuche"; name: string; einleitung: string; zeilen: Baustein[]; anzahl: number }
  | {
      art: "entscheidung";
      name: string;
      kennzahlen: { name: string; start: number; einheit: string }[];
      runden: { lage: string; optionen: Baustein[] }[];
    }
  | {
      art: "prompt_reparatur";
      name: string;
      prompt: string;
      ziel: string;
      maengel: Baustein[];
      anzahl: number;
      fassungen: Baustein[];
    };

type Karte = { text: string; warum: string; fach: number };

function alleKarten(daten: Daten): Karte[] {
  return zeilen(daten, "faecher").flatMap((f, fach) =>
    zeilen(f, "karten").map((k) => ({ text: zeichen(k, "text"), warum: zeichen(k, "warum"), fach }))
  );
}

function kennzahlen(daten: Daten) {
  return zeilen(daten, "kennzahlen")
    .slice(0, 3)
    .map((k) => ({ name: zeichen(k, "name"), start: zahl(k, "start"), einheit: zeichen(k, "einheit") }))
    .filter((k) => k.name);
}

const gemischt = <T,>(dinge: T[], schluessel: string): { id: string; ding: T; ursprung: number }[] =>
  mische(dinge.length, schluessel).map((ursprung, platz) => ({ id: String(platz), ding: dinge[ursprung], ursprung }));

/** Die Karte eines Spiels — ohne Lösung. */
export function spielkarte(art: Spielart, konfig: unknown, schluessel: string): Spielkarte | null {
  const d = leseSpiel(art, konfig);
  if (spielFehlt(art, d).length > 0) return null;
  const name = spielName(art, d);

  if (art === "reihenfolge") {
    const schritte = zeilen(d, "schritte").map((s) => zeichen(s, "text"));
    return { art, name, elemente: gemischt(schritte, schluessel).map((g) => ({ id: g.id, text: g.ding })) };
  }
  if (art === "zuordnung") {
    return {
      art,
      name,
      faecher: zeilen(d, "faecher").map((f, i) => ({
        id: String(i),
        name: zeichen(f, "name"),
        beschreibung: zeichen(f, "beschreibung"),
      })),
      karten: gemischt(alleKarten(d), schluessel).map((g) => ({ id: g.id, text: g.ding.text })),
    };
  }
  if (art === "fehlersuche") {
    const z = zeilen(d, "zeilen");
    return {
      art,
      name,
      einleitung: zeichen(d, "einleitung"),
      zeilen: z.map((x, i) => ({ id: String(i), text: zeichen(x, "text") })),
      anzahl: z.filter((x) => jaNein(x, "fehler")).length,
    };
  }
  if (art === "entscheidung") {
    return {
      art,
      name,
      kennzahlen: kennzahlen(d),
      runden: zeilen(d, "runden").map((r, i) => ({
        lage: zeichen(r, "lage"),
        optionen: gemischt(zeilen(r, "optionen"), `${schluessel}:${i}`).map((g) => ({
          id: g.id,
          text: zeichen(g.ding, "text"),
        })),
      })),
    };
  }
  const maengel = zeilen(d, "maengel");
  return {
    art,
    name,
    prompt: zeichen(d, "prompt"),
    ziel: zeichen(d, "ziel"),
    maengel: gemischt(maengel, `${schluessel}:m`).map((g) => ({ id: g.id, text: zeichen(g.ding, "text") })),
    anzahl: maengel.filter((m) => jaNein(m, "zutrifft")).length,
    fassungen: gemischt(zeilen(d, "fassungen"), `${schluessel}:f`).map((g) => ({
      id: g.id,
      text: zeichen(g.ding, "text"),
    })),
  };
}

// ——— Vollständigkeit ———

/** Was einem Spiel fehlt, um gespielt werden zu können. */
export function spielFehlt(art: Spielart, d: Daten): string[] {
  const fehlt: string[] = [];
  if (art === "reihenfolge") {
    if (zeilen(d, "schritte").filter((s) => zeichen(s, "text")).length < 3) fehlt.push("mindestens drei Schritte");
  }
  if (art === "zuordnung") {
    const faecher = zeilen(d, "faecher").filter((f) => zeichen(f, "name"));
    if (faecher.length < 2) fehlt.push("mindestens zwei Fächer mit Namen");
    if (alleKarten(d).filter((k) => k.text).length < 3) fehlt.push("mindestens drei Karten");
  }
  if (art === "fehlersuche") {
    const z = zeilen(d, "zeilen").filter((x) => zeichen(x, "text"));
    if (z.length < 3) fehlt.push("mindestens drei Abschnitte");
    if (!z.some((x) => jaNein(x, "fehler"))) fehlt.push("mindestens ein Abschnitt mit Problem");
    if (!z.some((x) => !jaNein(x, "fehler"))) fehlt.push("mindestens ein Abschnitt ohne Problem");
  }
  if (art === "entscheidung") {
    const runden = zeilen(d, "runden");
    if (runden.length === 0) fehlt.push("mindestens eine Runde");
    if (runden.some((r) => !zeichen(r, "lage"))) fehlt.push("eine Lage je Runde");
    if (runden.some((r) => zeilen(r, "optionen").filter((o) => zeichen(o, "text")).length < 2)) {
      fehlt.push("mindestens zwei Möglichkeiten je Runde");
    }
  }
  if (art === "prompt_reparatur") {
    if (!zeichen(d, "prompt")) fehlt.push("der schwache Prompt");
    const m = zeilen(d, "maengel").filter((x) => zeichen(x, "text"));
    if (!m.some((x) => jaNein(x, "zutrifft"))) fehlt.push("mindestens eine zutreffende Schwäche");
    if (!m.some((x) => !jaNein(x, "zutrifft"))) fehlt.push("mindestens eine nicht zutreffende Schwäche");
    if (zeilen(d, "fassungen").filter((x) => zeichen(x, "text")).length < 2) fehlt.push("mindestens zwei Fassungen");
  }
  return fehlt;
}

// ——— Auswerten ———

export type Verlaufsschritt = { lage: string; gewaehlt: string; folge: string; kennzahlen: number[] };

export type Spielurteil = {
  punkte: number;
  rueckmeldung: Rueckmeldung;
  /** Je Baustein, wie er lag — unter der Kennung, die der Browser kennt. */
  marken: Record<string, "richtig" | "falsch">;
  /** Bei Entscheidungen: was Runde für Runde geschah. */
  verlauf?: Verlaufsschritt[];
  /** Die Antwort in der Form, in der sie abgelegt wird: bezogen auf die Einrichtung, nicht auf die Mischung. */
  antwort: Record<string, unknown>;
};

const klemme = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const kurz = (text: string) => (text.length > 70 ? `${text.slice(0, 67)}…` : text);

function texte(wert: unknown): string[] {
  return Array.isArray(wert) ? wert.filter((x): x is string => typeof x === "string") : [];
}

/** Die längste Teilfolge, die in der richtigen Abfolge steht — als Stellen in `folge`. */
export function laengsteAbfolge(folge: readonly number[]): number[] {
  const n = folge.length;
  const laenge = new Array<number>(n).fill(1);
  const davor = new Array<number>(n).fill(-1);
  let ende = n > 0 ? 0 : -1;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < i; j++) {
      if (folge[j] < folge[i] && laenge[j] + 1 > laenge[i]) {
        laenge[i] = laenge[j] + 1;
        davor[i] = j;
      }
    }
    if (laenge[i] > laenge[ende]) ende = i;
  }
  const stellen: number[] = [];
  for (let i = ende; i >= 0; i = davor[i]) stellen.unshift(i);
  return stellen;
}

function werteReihenfolge(d: Daten, antwort: Record<string, unknown>, schluessel: string): Spielurteil | { fehler: string } {
  const schritte = zeilen(d, "schritte");
  const n = schritte.length;
  const mischung = mische(n, schluessel);
  const ids = texte(antwort.folge);
  const plaetze = ids.map((id) => Number(id));
  if (plaetze.length !== n || new Set(plaetze).size !== n || plaetze.some((p) => !Number.isInteger(p) || p < 0 || p >= n)) {
    return { fehler: "Bitte ordnen Sie alle Schritte." };
  }
  // Wo jeder Schritt hingehört, in der Reihenfolge, in der er gelegt wurde.
  const gelegt = plaetze.map((p) => mischung[p]);
  const stimmig = new Set(laengsteAbfolge(gelegt));
  const punkte = klemme(n < 2 ? 100 : ((stimmig.size - 1) / (n - 1)) * 100);

  const marken: Spielurteil["marken"] = {};
  const luecken: string[] = [];
  gelegt.forEach((ursprung, stelle) => {
    const richtig = stimmig.has(stelle);
    marken[ids[stelle]] = richtig ? "richtig" : "falsch";
    if (!richtig && luecken.length < 2) {
      luecken.push(`„${kurz(zeichen(schritte[ursprung], "text"))}“ steht zu ${stelle < ursprung ? "früh" : "spät"}.`);
    }
  });
  const alles = stimmig.size === n;
  return {
    punkte,
    marken,
    antwort: { folge: gelegt },
    rueckmeldung: {
      punkte,
      staerken: [alles ? "Die Reihenfolge stimmt." : `${stimmig.size} von ${n} Schritten stehen in der richtigen Abfolge.`],
      luecken,
      naechsterSchritt: alles ? "" : "Fragen Sie sich bei jedem Schritt: Was muss vorliegen, bevor er beginnen kann?",
    },
  };
}

function werteZuordnung(d: Daten, antwort: Record<string, unknown>, schluessel: string): Spielurteil | { fehler: string } {
  const faecher = zeilen(d, "faecher");
  const karten = alleKarten(d);
  const mischung = mische(karten.length, schluessel);
  const zuordnung = (antwort.zuordnung && typeof antwort.zuordnung === "object" ? antwort.zuordnung : {}) as Record<string, unknown>;

  const marken: Spielurteil["marken"] = {};
  const abgelegt: number[] = new Array<number>(karten.length).fill(-1);
  const luecken: string[] = [];
  let richtige = 0;
  for (let platz = 0; platz < karten.length; platz++) {
    const fach = Number(zuordnung[String(platz)]);
    if (!Number.isInteger(fach) || fach < 0 || fach >= faecher.length || zuordnung[String(platz)] === "") {
      return { fehler: "Bitte ordnen Sie alle Karten zu." };
    }
    const karte = karten[mischung[platz]];
    abgelegt[mischung[platz]] = fach;
    const richtig = karte.fach === fach;
    marken[String(platz)] = richtig ? "richtig" : "falsch";
    if (richtig) richtige++;
    else if (luecken.length < 3) luecken.push(`„${kurz(karte.text)}“ gehört nicht zu „${zeichen(faecher[fach], "name")}“.`);
  }
  const punkte = klemme((richtige / karten.length) * 100);
  return {
    punkte,
    marken,
    antwort: { zuordnung: abgelegt },
    rueckmeldung: {
      punkte,
      staerken: [richtige === karten.length ? "Alles liegt im richtigen Fach." : `${richtige} von ${karten.length} Karten liegen richtig.`],
      luecken,
      naechsterSchritt:
        richtige === karten.length ? "" : "Lesen Sie die Beschreibung der Fächer noch einmal: Wer entscheidet, wer führt aus, wer prüft?",
    },
  };
}

/** Treffer minus Fehlalarme, gemessen an dem, was zu finden war. */
export function trefferquote(treffer: number, fehlalarme: number, zuFinden: number): number {
  if (zuFinden <= 0) return 0;
  return klemme(((treffer - fehlalarme) / zuFinden) * 100);
}

function werteFehlersuche(d: Daten, antwort: Record<string, unknown>): Spielurteil | { fehler: string } {
  const z = zeilen(d, "zeilen");
  const markiert = new Set(texte(antwort.markiert).map(Number).filter((i) => Number.isInteger(i) && i >= 0 && i < z.length));
  if (markiert.size === 0) return { fehler: "Markieren Sie mindestens eine Stelle." };

  const zuFinden = z.filter((x) => jaNein(x, "fehler")).length;
  const marken: Spielurteil["marken"] = {};
  const staerken: string[] = [];
  const luecken: string[] = [];
  let treffer = 0;
  let fehlalarme = 0;
  for (const i of [...markiert].sort((a, b) => a - b)) {
    const stimmt = jaNein(z[i], "fehler");
    marken[String(i)] = stimmt ? "richtig" : "falsch";
    const warum = zeichen(z[i], "warum");
    if (stimmt) {
      treffer++;
      if (staerken.length < 4) staerken.push(warum ? `Gefunden: ${warum}` : `Gefunden: „${kurz(zeichen(z[i], "text"))}“`);
    } else {
      fehlalarme++;
      if (luecken.length < 3) {
        luecken.push(`„${kurz(zeichen(z[i], "text"))}“ ist in Ordnung.${warum ? ` ${warum}` : ""}`);
      }
    }
  }
  const uebersehen = zuFinden - treffer;
  if (uebersehen > 0) luecken.push(uebersehen === 1 ? "Eine Stelle haben Sie übersehen." : `${uebersehen} Stellen haben Sie übersehen.`);
  const punkte = trefferquote(treffer, fehlalarme, zuFinden);
  return {
    punkte,
    marken,
    antwort: { markiert: [...markiert].sort((a, b) => a - b) },
    rueckmeldung: {
      punkte,
      staerken,
      luecken,
      naechsterSchritt:
        uebersehen > 0
          ? "Lesen Sie die übrigen Abschnitte noch einmal — mit der Frage, was dabei das Haus verlässt oder ungeprüft bleibt."
          : fehlalarme > 0
            ? "Nicht alles, was ungewohnt aussieht, ist ein Problem. Fragen Sie sich, was konkret schiefgehen könnte."
            : "",
    },
  };
}

type Option = { text: string; folge: string; punkte: number; wirkung: number[] };

function optionenDer(runde: ReturnType<typeof zeilen>[number]): Option[] {
  return zeilen(runde, "optionen").map((o) => ({
    text: zeichen(o, "text"),
    folge: zeichen(o, "folge"),
    punkte: klemme(zahl(o, "punkte")),
    wirkung: [zahl(o, "w1"), zahl(o, "w2"), zahl(o, "w3")],
  }));
}

/**
 * Den Weg durch die Runden nachgehen.
 *
 * `wahl` sind die Kennungen, wie der Browser sie kennt. Der Weg darf kürzer
 * sein als das Spiel — dann endet der Verlauf dort, wo die Wahl endet.
 */
export function geheWeg(d: Daten, wahl: readonly string[], schluessel: string): { verlauf: Verlaufsschritt[]; gewaehlt: number[]; punkte: number[] } | null {
  const runden = zeilen(d, "runden");
  const stand = kennzahlen(d).map((k) => k.start);
  const verlauf: Verlaufsschritt[] = [];
  const gewaehlt: number[] = [];
  const punkte: number[] = [];
  for (let i = 0; i < wahl.length; i++) {
    if (i >= runden.length) return null;
    const optionen = optionenDer(runden[i]);
    const platz = Number(wahl[i]);
    const mischung = mische(optionen.length, `${schluessel}:${i}`);
    if (!Number.isInteger(platz) || platz < 0 || platz >= optionen.length) return null;
    const o = optionen[mischung[platz]];
    stand.forEach((_, k) => (stand[k] += o.wirkung[k] ?? 0));
    verlauf.push({ lage: zeichen(runden[i], "lage"), gewaehlt: o.text, folge: o.folge, kennzahlen: [...stand] });
    gewaehlt.push(mischung[platz]);
    punkte.push(o.punkte);
  }
  return { verlauf, gewaehlt, punkte };
}

function werteEntscheidung(d: Daten, antwort: Record<string, unknown>, schluessel: string): Spielurteil | { fehler: string } {
  const runden = zeilen(d, "runden");
  const wahl = texte(antwort.wahl);
  if (wahl.length !== runden.length) return { fehler: "Bitte entscheiden Sie jede Runde." };
  const weg = geheWeg(d, wahl, schluessel);
  if (!weg) return { fehler: "Bitte entscheiden Sie jede Runde." };

  const punkte = klemme(weg.punkte.reduce((s, p) => s + p, 0) / runden.length);
  const marken: Spielurteil["marken"] = {};
  const staerken: string[] = [];
  const luecken: string[] = [];
  weg.punkte.forEach((p, i) => {
    const beste = Math.max(...optionenDer(runden[i]).map((o) => o.punkte));
    marken[`${i}:${wahl[i]}`] = p >= beste ? "richtig" : "falsch";
    if (p >= beste && staerken.length < 4) staerken.push(`Runde ${i + 1}: die tragfähigste Möglichkeit gewählt.`);
    else if (p < 50 && luecken.length < 4) luecken.push(`Runde ${i + 1}: Diese Entscheidung kostet mehr, als sie bringt.`);
  });
  return {
    punkte,
    marken,
    verlauf: weg.verlauf,
    antwort: { wahl: weg.gewaehlt },
    rueckmeldung: {
      punkte,
      staerken,
      luecken,
      naechsterSchritt: luecken.length > 0 ? "Lesen Sie die Folgen noch einmal — und spielen Sie die Runde mit der anderen Möglichkeit durch." : "",
    },
  };
}

function werteReparatur(d: Daten, antwort: Record<string, unknown>, schluessel: string): Spielurteil | { fehler: string } {
  const maengel = zeilen(d, "maengel");
  const fassungen = zeilen(d, "fassungen");
  const mMischung = mische(maengel.length, `${schluessel}:m`);
  const fMischung = mische(fassungen.length, `${schluessel}:f`);

  const angekreuzt = [...new Set(texte(antwort.maengel).map(Number))].filter((p) => Number.isInteger(p) && p >= 0 && p < maengel.length);
  const fassungPlatz = typeof antwort.fassung === "string" && antwort.fassung !== "" ? Number(antwort.fassung) : NaN;
  if (angekreuzt.length === 0) return { fehler: "Kreuzen Sie an, was dem Prompt fehlt." };
  if (!Number.isInteger(fassungPlatz) || fassungPlatz < 0 || fassungPlatz >= fassungen.length) {
    return { fehler: "Wählen Sie die Fassung, die Sie für die beste halten." };
  }

  const zuFinden = maengel.filter((m) => jaNein(m, "zutrifft")).length;
  const marken: Spielurteil["marken"] = {};
  const staerken: string[] = [];
  const luecken: string[] = [];
  let treffer = 0;
  let fehlalarme = 0;
  for (const platz of angekreuzt) {
    const m = maengel[mMischung[platz]];
    const stimmt = jaNein(m, "zutrifft");
    marken[`m${platz}`] = stimmt ? "richtig" : "falsch";
    const warum = zeichen(m, "warum");
    if (stimmt) {
      treffer++;
      if (staerken.length < 3) staerken.push(warum ? `Richtig erkannt: ${warum}` : `Richtig erkannt: ${zeichen(m, "text")}`);
    } else {
      fehlalarme++;
      if (luecken.length < 2) luecken.push(`„${kurz(zeichen(m, "text"))}“ trifft hier nicht zu.${warum ? ` ${warum}` : ""}`);
    }
  }
  const uebersehen = zuFinden - treffer;
  if (uebersehen > 0) luecken.push(uebersehen === 1 ? "Eine Schwäche haben Sie übersehen." : `${uebersehen} Schwächen haben Sie übersehen.`);

  const gewaehlt = fassungen[fMischung[fassungPlatz]];
  const fassungPunkte = klemme(zahl(gewaehlt, "punkte"));
  const beste = Math.max(...fassungen.map((f) => klemme(zahl(f, "punkte"))));
  marken[`f${fassungPlatz}`] = fassungPunkte >= beste ? "richtig" : "falsch";
  const fWarum = zeichen(gewaehlt, "warum");
  if (fassungPunkte >= beste) staerken.push(fWarum ? `Die beste Fassung gewählt: ${fWarum}` : "Die beste Fassung gewählt.");
  else luecken.push(fWarum ? `Zur gewählten Fassung: ${fWarum}` : "Es gibt eine Fassung, die mehr der Schwächen behebt.");

  // Erkennen und Beheben zählen gleich viel: Wer nur die richtige Fassung
  // rät, ohne zu sehen, was am alten Prompt nicht stimmt, hat die Hälfte.
  const punkte = klemme(trefferquote(treffer, fehlalarme, zuFinden) / 2 + fassungPunkte / 2);
  return {
    punkte,
    marken,
    antwort: { maengel: angekreuzt.map((p) => mMischung[p]).sort((a, b) => a - b), fassung: fMischung[fassungPlatz] },
    rueckmeldung: {
      punkte,
      staerken,
      luecken,
      naechsterSchritt:
        punkte >= 100 ? "" : "Halten Sie die Fassungen gegen das Ziel: Welche sagt, für wen, in welcher Form und mit welchen Grenzen?",
    },
  };
}

/**
 * Eine Antwort auswerten.
 *
 * `schluessel` ist derselbe, mit dem die Karte gemischt wurde — sonst ließe
 * sich nicht zurückrechnen, welche Karte hinter welcher Kennung lag.
 */
export function werteAus(art: Spielart, konfig: unknown, antwort: unknown, schluessel: string): Spielurteil | { fehler: string } {
  const d = leseSpiel(art, konfig);
  if (spielFehlt(art, d).length > 0) return { fehler: "Dieses Spiel ist nicht vollständig eingerichtet." };
  const a = (antwort && typeof antwort === "object" ? antwort : {}) as Record<string, unknown>;
  if (art === "reihenfolge") return werteReihenfolge(d, a, schluessel);
  if (art === "zuordnung") return werteZuordnung(d, a, schluessel);
  if (art === "fehlersuche") return werteFehlersuche(d, a);
  if (art === "entscheidung") return werteEntscheidung(d, a, schluessel);
  return werteReparatur(d, a, schluessel);
}

// ——— Musterlösung ———

export type Loesungspunkt = { titel: string; text: string };

/** Die Lösung eines Spiels, zum Nachlesen. */
export function loesungFuer(art: Spielart, konfig: unknown): Loesungspunkt[] {
  const d = leseSpiel(art, konfig);
  if (art === "reihenfolge") {
    return zeilen(d, "schritte").map((s, i) => ({ titel: `${i + 1}. ${zeichen(s, "text")}`, text: zeichen(s, "warum") }));
  }
  if (art === "zuordnung") {
    return zeilen(d, "faecher").map((f) => ({
      titel: zeichen(f, "name"),
      text: zeilen(f, "karten")
        .map((k) => `${zeichen(k, "text")}${zeichen(k, "warum") ? ` — ${zeichen(k, "warum")}` : ""}`)
        .join("\n"),
    }));
  }
  if (art === "fehlersuche") {
    return zeilen(d, "zeilen")
      .filter((z) => jaNein(z, "fehler"))
      .map((z) => ({ titel: kurz(zeichen(z, "text")), text: zeichen(z, "warum") }));
  }
  if (art === "entscheidung") {
    return zeilen(d, "runden").map((r, i) => {
      const beste = optionenDer(r).reduce((a, b) => (b.punkte > a.punkte ? b : a));
      return { titel: `Runde ${i + 1}: ${kurz(beste.text)}`, text: beste.folge };
    });
  }
  const beste = zeilen(d, "fassungen").reduce((a, b) => (zahl(b, "punkte") > zahl(a, "punkte") ? b : a));
  return [
    ...zeilen(d, "maengel")
      .filter((m) => jaNein(m, "zutrifft"))
      .map((m) => ({ titel: zeichen(m, "text"), text: zeichen(m, "warum") })),
    { titel: "Die beste Fassung", text: `${zeichen(beste, "text")}${zeichen(beste, "warum") ? `\n\n${zeichen(beste, "warum")}` : ""}` },
  ];
}

/** Nach wie vielen misslungenen Anläufen die Lösung auch ohne Bestehen gezeigt wird. */
export const LOESUNG_NACH_FEHLVERSUCHEN = 3;

/**
 * Wird die Musterlösung gezeigt?
 *
 * Erst nach dem Bestehen — vorher wäre sie die Abkürzung. Wer es dreimal
 * ernsthaft versucht hat, bekommt sie trotzdem: An einer Übung festzuhängen
 * lehrt nichts mehr. In der Prüfung nie.
 */
export function zeigtLoesung({
  schalterAn,
  bestanden,
  fehlversuche,
  inPruefung,
}: {
  schalterAn: boolean;
  bestanden: boolean;
  fehlversuche: number;
  inPruefung: boolean;
}): boolean {
  if (!schalterAn || inPruefung) return false;
  return bestanden || fehlversuche >= LOESUNG_NACH_FEHLVERSUCHEN;
}
