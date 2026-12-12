/**
 * Ein Sprachmodell zum Anfassen — die Rechnung.
 *
 * Kein neuronales Netz und keine Verbindung nach draußen: Dieses Modell
 * zählt. Es zählt in einem kleinen Übungstext, welche Tokens aufeinander
 * folgen und welche im selben Satz vorkommen, und macht daraus eine
 * Verteilung über das nächste Token. Das ist grob vereinfacht — aber es
 * zeigt die vier Dinge, um die es geht: Text wird zu Tokens, nur ein
 * Ausschnitt ist sichtbar, heraus kommt eine Verteilung, und aus der
 * Verteilung wird gezogen.
 *
 * Alles ist deterministisch: dieselbe Eingabe, derselbe Seed, dasselbe
 * Ergebnis.
 */
export const LLM_ENGINE = 1;

// ——— Tokenisierung ———

export type Token = {
  text: string;
  /** Ein ganzes Wort, ein Wortteil oder ein Satzzeichen. */
  art: "wort" | "teil" | "zeichen";
  /** Hängt ohne Leerzeichen am vorigen Token. */
  fortsetzung: boolean;
  /** Hat das Modell dieses Token im Übungstext gezählt? Für Wortteile gilt das nie. */
  bekannt: boolean;
  /** Laufende Nummer im Vokabular — bei Zeichen, die es dort nicht gibt, -1. */
  nummer: number;
};

const WORT = /[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu;
const klein = (t: string) => t.toLocaleLowerCase("de-DE");

export type Vokabular = {
  /** Kleingeschrieben → Nummer. */
  nummern: Map<string, number>;
  /** Ganze Wörter aus dem Übungstext, kleingeschrieben. */
  woerter: Set<string>;
  /** Stücke, in die ein unbekanntes Wort zerlegt wird: Wortteile und längere Wörter des Übungstexts, längste zuerst. */
  teile: string[];
  groesse: number;
};

const EINZELN = "abcdefghijklmnopqrstuvwxyzäöüß0123456789".split("");

/** In Wörter und Satzzeichen trennen — der erste, grobe Schritt jeder Tokenisierung. */
export function trenne(text: string): string[] {
  return text.match(WORT) ?? [];
}

export function baueVokabular(korpus: string[], teile: string[]): Vokabular {
  const woerter = new Set<string>();
  for (const satz of korpus) for (const w of trenne(satz)) woerter.add(klein(w));
  const eigene = [...new Set(teile.map(klein))].filter((t) => t.length >= 2);
  // Auch ein ganzes Wort des Übungstexts kann Teil eines längeren sein („Buchungs-bestätigung“).
  const stuecke = [...new Set([...eigene, ...[...woerter].filter((w) => w.length >= 4 && /^\p{L}+$/u.test(w))])].sort((a, b) => b.length - a.length || a.localeCompare(b, "de"));
  // Jedes einzelne Zeichen steht im Vokabular: So lässt sich jedes Wort darstellen, notfalls Buchstabe für Buchstabe.
  const alle = [...new Set([...woerter, ...eigene, ...EINZELN])].sort((a, b) => a.localeCompare(b, "de"));
  return { nummern: new Map(alle.map((t, i) => [t, i + 1])), woerter, teile: stuecke, groesse: alle.length };
}

/**
 * Text in Tokens zerlegen.
 *
 * Ein Wort, das im Übungstext vorkommt, ist ein Token. Ein unbekanntes Wort
 * wird in bekannte Teile zerlegt, von links, jeweils das längste passende
 * Stück; was übrig bleibt, wird einzelnes Zeichen. So bekommt auch ein nie
 * gesehenes Wort eine Darstellung — das ist der Sinn von Wortteilen. Echte
 * Modelle lernen ihre Teile aus riesigen Textmengen; diese Liste ist kurz
 * und von Hand.
 */
export function tokenisiere(text: string, vokabular: Vokabular): Token[] {
  const tokens: Token[] = [];
  let ende = -1;
  for (const m of text.matchAll(WORT)) {
    const roh = m[0];
    const klebt = m.index === ende;
    ende = (m.index ?? 0) + roh.length;
    const k = klein(roh);
    if (!/[\p{L}\p{N}]/u.test(roh)) {
      tokens.push({ text: roh, art: "zeichen", fortsetzung: klebt, bekannt: vokabular.woerter.has(k), nummer: vokabular.nummern.get(k) ?? -1 });
      continue;
    }
    if (vokabular.woerter.has(k)) {
      tokens.push({ text: roh, art: "wort", fortsetzung: klebt, bekannt: true, nummer: vokabular.nummern.get(k) ?? -1 });
      continue;
    }
    let i = 0;
    let erstes = true;
    while (i < roh.length) {
      const rest = klein(roh.slice(i));
      const stueck = vokabular.teile.find((t) => rest.startsWith(t));
      const laenge = stueck ? stueck.length : 1;
      const teil = roh.slice(i, i + laenge);
      tokens.push({ text: teil, art: "teil", fortsetzung: erstes ? klebt : true, bekannt: false, nummer: vokabular.nummern.get(klein(teil)) ?? -1 });
      i += laenge;
      erstes = false;
    }
  }
  return tokens;
}

// ——— Modell ———

export type Modell = {
  vokabular: Vokabular;
  /** Schreibweise, in der ein Token im Übungstext am häufigsten steht. */
  schreibung: Map<string, string>;
  eins: Map<string, number>;
  zwei: Map<string, Map<string, number>>;
  drei: Map<string, Map<string, number>>;
  /** Je Token: in wie vielen Sätzen es steht — und mit welchen anderen gemeinsam. */
  saetze: Map<string, number>;
  gemeinsam: Map<string, Map<string, number>>;
  /** Wörter, die fast überall stehen — sie sagen nichts über das Thema. */
  fuellwoerter: Set<string>;
  satzzahl: number;
  tokenzahl: number;
};

const zaehle = (karte: Map<string, number>, schluessel: string, n = 1) => karte.set(schluessel, (karte.get(schluessel) ?? 0) + n);
const unter = (karte: Map<string, Map<string, number>>, schluessel: string) => {
  let innen = karte.get(schluessel);
  if (!innen) karte.set(schluessel, (innen = new Map()));
  return innen;
};

/** Ohne eigene Liste: Ab diesem Anteil der Sätze gilt ein Wort als Füllwort. */
const FUELLGRENZE = 0.2;

/**
 * Das Modell aus dem Übungstext zählen.
 *
 * `fuellwoerter` sind Wörter ohne Thema (der, und, für …): Sie stehen überall und sagen deshalb
 * nichts darüber, worum es geht. Fehlt die Liste, gilt als Füllwort, was in jedem fünften Satz steht.
 */
export function baueModell(korpus: string[], teile: string[] = [], fuellliste?: string[]): Modell {
  const vokabular = baueVokabular(korpus, teile);
  const formen = new Map<string, Map<string, number>>();
  const eins = new Map<string, number>();
  const zwei = new Map<string, Map<string, number>>();
  const drei = new Map<string, Map<string, number>>();
  const saetze = new Map<string, number>();
  const gemeinsam = new Map<string, Map<string, number>>();
  let tokenzahl = 0;
  for (const satz of korpus) {
    const roh = trenne(satz);
    const t = roh.map(klein);
    roh.forEach((r, i) => zaehle(unter(formen, t[i]), r));
    tokenzahl += t.length;
    for (let i = 0; i < t.length; i++) {
      zaehle(eins, t[i]);
      if (i >= 1) zaehle(unter(zwei, t[i - 1]), t[i]);
      if (i >= 2) zaehle(unter(drei, `${t[i - 2]} ${t[i - 1]}`), t[i]);
    }
    const einmal = [...new Set(t)].filter((x) => /[\p{L}\p{N}]/u.test(x));
    for (const a of einmal) {
      zaehle(saetze, a);
      for (const b of einmal) if (a !== b) zaehle(unter(gemeinsam, a), b);
    }
  }
  const schreibung = new Map<string, string>();
  for (const [k, f] of formen) schreibung.set(k, [...f.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "de"))[0][0]);
  const fuellwoerter = fuellliste && fuellliste.length > 0 ? new Set(fuellliste.map(klein)) : new Set([...saetze.entries()].filter(([, n]) => n / korpus.length >= FUELLGRENZE).map(([k]) => k));
  return { vokabular, schreibung, eins, zwei, drei, saetze, gemeinsam, fuellwoerter, satzzahl: korpus.length, tokenzahl };
}

export type Kandidat = { token: string; p: number };

export type Verteilung = {
  /** Alle Tokens des Vokabulars mit Wahrscheinlichkeit über null, absteigend. Die Summe ist 1. */
  kandidaten: Kandidat[];
  /** Die Tokens, die das Modell gesehen hat — höchstens so viele, wie das Fenster fasst. */
  sichtbar: string[];
  /** Worauf sich die Folge stützt: die letzten zwei, das letzte oder kein Token. */
  stuetze: "drei" | "zwei" | "eins";
  /** Themenwörter im Fenster, die das Ergebnis verschoben haben. */
  themen: string[];
  /** Nichts im Fenster kommt im Übungstext vor. */
  unbekannt: boolean;
};

/** Wie stark ein gemeinsames Vorkommen die Folge verschiebt. */
const THEMENGEWICHT = 6;

/**
 * Die Verteilung über das nächste Token.
 *
 * Zwei Zählungen, miteinander verrechnet: Was folgte im Übungstext auf die
 * letzten ein, zwei Tokens — und welche Wörter standen dort im selben Satz
 * wie die Themenwörter im Fenster. Was außerhalb des Fensters liegt, zählt
 * nicht: Das Modell hat es nie gesehen.
 */
export function verteilung(modell: Modell, kontext: string[], fenster: number): Verteilung {
  const sichtbar = kontext.slice(-Math.max(1, Math.floor(fenster))).map(klein);
  const letztes = sichtbar.at(-1);
  const vorletztes = sichtbar.at(-2);
  const d = letztes !== undefined && vorletztes !== undefined ? modell.drei.get(`${vorletztes} ${letztes}`) : undefined;
  const z = letztes !== undefined ? modell.zwei.get(letztes) : undefined;
  const summe = (k: Map<string, number> | undefined) => (k ? [...k.values()].reduce((a, b) => a + b, 0) : 0);
  const sd = summe(d);
  const sz = summe(z);
  // Je mehr Vorgeschichte passt, desto mehr zählt sie — der Rest sichert ab, dass nichts unmöglich wird.
  const gd = sd > 0 ? 0.7 : 0;
  const gz = sz > 0 ? (sd > 0 ? 0.25 : 0.9) : 0;
  const ge = 1 - gd - gz;
  const themen = [...new Set(sichtbar)].filter((t) => modell.gemeinsam.has(t) && !modell.fuellwoerter.has(t) && t !== letztes);
  const roh: Kandidat[] = [];
  let gesamt = 0;
  for (const [token, n] of modell.eins) {
    let p = ge * (n / modell.tokenzahl);
    if (d && sd > 0) p += gd * ((d.get(token) ?? 0) / sd);
    if (z && sz > 0) p += gz * ((z.get(token) ?? 0) / sz);
    let schub = 0;
    for (const t of themen) schub += (modell.gemeinsam.get(t)?.get(token) ?? 0) / (modell.saetze.get(t) ?? 1);
    p *= 1 + THEMENGEWICHT * schub;
    if (p > 0) {
      roh.push({ token, p });
      gesamt += p;
    }
  }
  const kandidaten = roh
    .map((k) => ({ token: modell.schreibung.get(k.token) ?? k.token, p: k.p / gesamt }))
    .sort((a, b) => b.p - a.p || a.token.localeCompare(b.token, "de"));
  const wirksam = themen.filter((t) => kandidaten.slice(0, 8).some((k) => (modell.gemeinsam.get(t)?.get(klein(k.token)) ?? 0) > 0));
  return {
    kandidaten,
    sichtbar,
    stuetze: sd > 0 ? "drei" : sz > 0 ? "zwei" : "eins",
    themen: wirksam.map((t) => modell.schreibung.get(t) ?? t),
    unbekannt: !sichtbar.some((t) => modell.eins.has(t)),
  };
}

/** Warum ein Kandidat dort steht, wo er steht — in Zahlen aus dem Übungstext. */
export function begruendung(modell: Modell, kontext: string[], fenster: number, token: string): string[] {
  const sichtbar = kontext.slice(-Math.max(1, Math.floor(fenster))).map(klein);
  const t = klein(token);
  const letztes = sichtbar.at(-1);
  const vorletztes = sichtbar.at(-2);
  const zeilen: string[] = [];
  const mal = (n: number) => (n === 1 ? "einmal" : `${n}-mal`);
  const form = (x: string) => modell.schreibung.get(x) ?? x;
  if (letztes !== undefined && vorletztes !== undefined) {
    const n = modell.drei.get(`${vorletztes} ${letztes}`)?.get(t) ?? 0;
    if (n > 0) zeilen.push(`folgt im Übungstext ${mal(n)} auf „${form(vorletztes)} ${form(letztes)}“`);
  }
  if (letztes !== undefined && zeilen.length === 0) {
    const n = modell.zwei.get(letztes)?.get(t) ?? 0;
    if (n > 0) zeilen.push(`folgt im Übungstext ${mal(n)} auf „${form(letztes)}“`);
  }
  if (zeilen.length === 0) zeilen.push(`kommt im Übungstext ${mal(modell.eins.get(t) ?? 0)} vor — auf diese Stelle folgt es dort nie`);
  for (const thema of [...new Set(sichtbar)]) {
    if (thema === letztes || modell.fuellwoerter.has(thema)) continue;
    const n = modell.gemeinsam.get(thema)?.get(t) ?? 0;
    if (n > 0) zeilen.push(`steht ${mal(n)} im selben Satz wie „${form(thema)}“`);
  }
  return zeilen;
}

// ——— Temperatur und Ziehen ———

/**
 * Die Verteilung mit einer Temperatur umformen.
 *
 * Jede Wahrscheinlichkeit wird mit 1/T potenziert und das Ergebnis wieder
 * auf 1 gebracht. Unter 1 gewinnt das Wahrscheinlichste noch deutlicher,
 * über 1 rücken die Kandidaten zusammen. Bei 0 bleibt nur das Maximum.
 */
export function mitTemperatur(kandidaten: Kandidat[], temperatur: number): Kandidat[] {
  if (kandidaten.length === 0) return [];
  if (!(temperatur > 0)) {
    const max = kandidaten.reduce((a, b) => (b.p > a.p ? b : a));
    return kandidaten.map((k) => ({ token: k.token, p: k === max ? 1 : 0 }));
  }
  const hoch = kandidaten.map((k) => Math.pow(k.p, 1 / temperatur));
  const summe = hoch.reduce((a, b) => a + b, 0);
  return kandidaten.map((k, i) => ({ token: k.token, p: hoch[i] / summe }));
}

/** Ein fester Zufall: derselbe Seed liefert dieselbe Folge von Zahlen zwischen 0 und 1. */
export function zufall(seed: number): () => number {
  let a = (Math.floor(seed) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mit einer Zufallszahl u aus der Verteilung ziehen: das Token, in dessen Abschnitt u fällt. */
export function ziehe(kandidaten: Kandidat[], u: number): Kandidat {
  let bisher = 0;
  for (const k of kandidaten) {
    bisher += k.p;
    if (u < bisher) return k;
  }
  // Rundungsrest: das letzte Token mit Wahrscheinlichkeit über null.
  return [...kandidaten].reverse().find((k) => k.p > 0) ?? kandidaten[kandidaten.length - 1];
}

export type Zug = { token: string; p: number; u: number; rang: number };

export const LAENGE_MAX = 24;

/**
 * Weiterschreiben: Token für Token ziehen, jedes neue Token wird Kontext.
 *
 * Endet an einem Satzende oder nach `laenge` Tokens. Derselbe Seed mit
 * denselben Einstellungen ergibt denselben Text.
 */
export function erzeuge(modell: Modell, kontext: string[], optionen: { fenster: number; temperatur: number; seed: number; laenge: number }): Zug[] {
  const wuerfel = zufall(optionen.seed);
  const bisher = [...kontext];
  const zuege: Zug[] = [];
  const laenge = Math.max(1, Math.min(LAENGE_MAX, Math.floor(optionen.laenge)));
  for (let i = 0; i < laenge; i++) {
    const v = verteilung(modell, bisher, optionen.fenster);
    const geformt = mitTemperatur(v.kandidaten, optionen.temperatur);
    const u = wuerfel();
    const gezogen = ziehe(geformt, u);
    zuege.push({ token: gezogen.token, p: gezogen.p, u, rang: v.kandidaten.findIndex((k) => k.token === gezogen.token) + 1 });
    bisher.push(gezogen.token);
    if (/^[.!?]$/.test(gezogen.token)) break;
  }
  return zuege;
}

/** Tokens wieder zu Text fügen — Satzzeichen ohne Leerzeichen davor. */
export function alsSatz(tokens: string[]): string {
  return tokens.reduce((s, t) => (s === "" ? t : /^[.,;:!?)]$/.test(t) ? s + t : `${s} ${t}`), "");
}
