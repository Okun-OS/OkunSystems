/**
 * Der Rechner der interaktiven Lektionen — die Rechnung.
 *
 * Eine Lektion beschreibt Eingaben und Kennzahlen; jede Kennzahl hat eine
 * Formel. Formeln sind Text aus der Lektionsdatei und werden hier gelesen
 * und ausgewertet — mit einem eigenen kleinen Leser für die vier
 * Grundrechenarten, Klammern, Vergleiche und eine Handvoll Funktionen.
 * Nichts davon führt Code aus: Es gibt kein `eval` und keinen Weg, aus
 * einer Formel etwas anderes zu machen als eine Zahl.
 *
 * Was sich nicht rechnen lässt — eine Division durch null, ein fehlender
 * Wert —, ergibt keine Zahl, sondern „nicht berechenbar“. Das zieht sich
 * durch: Eine Kennzahl, die auf einer nicht berechenbaren aufbaut, ist es
 * auch nicht. Angezeigt wird dann ein Satz, keine Null und kein Unendlich.
 */
export const RECHNER_ENGINE = 1;

export type Eingabe = {
  key: string;
  label: string;
  /** Steht hinter der Zahl: €, %, Min., Std. … */
  einheit: string;
  min: number;
  max: number;
  schritt: number;
  /** Der Wert im Ausgangszustand. */
  wert: number;
  hilfe?: string;
  /** Wofür jeder Wert steht — von `min` bis `max`, je Schritt eine Beschriftung („nicht belegt“, „wiederholbar“ …). */
  stufen?: string[];
};

export type Kennzahl = {
  key: string;
  label: string;
  einheit: string;
  formel: string;
  nachkomma: number;
  erklaerung: string;
  /** Was dasteht, wenn sich die Kennzahl nicht berechnen lässt. */
  ohneWert?: string;
  betont?: boolean;
};

export type Werte = Record<string, number>;
export type Ergebnisse = Record<string, number | null>;

// ——— Formeln lesen ———

type Baum =
  | { art: "zahl"; wert: number }
  | { art: "name"; name: string }
  | { art: "leer" }
  | { art: "minus"; x: Baum }
  | { art: "op"; op: "+" | "-" | "*" | "/"; l: Baum; r: Baum }
  | { art: "vgl"; op: ">" | "<" | ">=" | "<=" | "==" | "!="; l: Baum; r: Baum }
  | { art: "ruf"; name: Funktion; args: Baum[] };

const FUNKTIONEN = { min: 2, max: 2, wenn: 3, runde: 1, auf: 1, ab: 1 } as const;
type Funktion = keyof typeof FUNKTIONEN;

export type Formel = { baum: Baum; namen: string[] };

const ZEICHEN = /\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|(>=|<=|==|!=|[-+*/()<>,]))/y;

/**
 * Eine Formel lesen.
 *
 * Erlaubt: Zahlen mit Punkt, Namen von Eingaben und früheren Kennzahlen,
 * + − × ÷ als `+ - * /`, Klammern, Vergleiche, `min(a, b)`, `max(a, b)`,
 * `runde(x)`, `auf(x)`, `ab(x)`, `wenn(bedingung, dann, sonst)` und das
 * Wort `leer` für „nicht berechenbar“. Alles andere ist ein Fehler.
 */
export function leseFormel(text: string): { ok: true; formel: Formel } | { ok: false; fehler: string } {
  const marken: { art: "zahl" | "name" | "zeichen"; text: string }[] = [];
  ZEICHEN.lastIndex = 0;
  let stelle = 0;
  while (stelle < text.length) {
    if (/^\s*$/.test(text.slice(stelle))) break;
    ZEICHEN.lastIndex = stelle;
    const m = ZEICHEN.exec(text);
    if (!m) return { ok: false, fehler: `Unerwartetes Zeichen an Stelle ${stelle + 1}: „${text.slice(stelle, stelle + 8).trim()}“.` };
    marken.push(m[1] !== undefined ? { art: "zahl", text: m[1] } : m[2] !== undefined ? { art: "name", text: m[2] } : { art: "zeichen", text: m[3] });
    stelle = ZEICHEN.lastIndex;
  }
  if (marken.length === 0) return { ok: false, fehler: "Die Formel ist leer." };
  if (marken.length > 200) return { ok: false, fehler: "Die Formel ist zu lang." };

  let i = 0;
  const namen: string[] = [];
  const schau = () => marken[i];
  const ist = (z: string) => schau()?.art === "zeichen" && schau().text === z;
  class Lesefehler extends Error {}
  const verlange = (z: string) => {
    if (!ist(z)) throw new Lesefehler(`Hier fehlt „${z}“.`);
    i++;
  };

  // vergleich → summe [(> | < | >= | <= | == | !=) summe]
  const vergleich = (): Baum => {
    const l = summe();
    const m = schau();
    if (m?.art === "zeichen" && [">", "<", ">=", "<=", "==", "!="].includes(m.text)) {
      i++;
      return { art: "vgl", op: m.text as ">" | "<" | ">=" | "<=" | "==" | "!=", l, r: summe() };
    }
    return l;
  };
  const summe = (): Baum => {
    let l = produkt();
    while (ist("+") || ist("-")) {
      const op = marken[i++].text as "+" | "-";
      l = { art: "op", op, l, r: produkt() };
    }
    return l;
  };
  const produkt = (): Baum => {
    let l = vorzeichen();
    while (ist("*") || ist("/")) {
      const op = marken[i++].text as "*" | "/";
      l = { art: "op", op, l, r: vorzeichen() };
    }
    return l;
  };
  const vorzeichen = (): Baum => {
    if (ist("-")) {
      i++;
      return { art: "minus", x: vorzeichen() };
    }
    return kern();
  };
  const kern = (): Baum => {
    const m = schau();
    if (!m) throw new Lesefehler("Die Formel hört mittendrin auf.");
    if (m.art === "zahl") {
      i++;
      return { art: "zahl", wert: Number(m.text) };
    }
    if (m.art === "name") {
      i++;
      if (m.text === "leer") return { art: "leer" };
      if (ist("(")) {
        if (!(m.text in FUNKTIONEN)) throw new Lesefehler(`Die Funktion „${m.text}“ gibt es nicht. Es gibt: ${Object.keys(FUNKTIONEN).join(", ")}.`);
        i++;
        const args: Baum[] = [];
        if (!ist(")")) {
          args.push(vergleich());
          while (ist(",")) {
            i++;
            args.push(vergleich());
          }
        }
        verlange(")");
        const soll = FUNKTIONEN[m.text as Funktion];
        // „min“ und „max“ nehmen auch mehr als zwei — das Kleinste von fünf ist ein Ausdruck, kein Schachtelsatz.
        const reihe = m.text === "min" || m.text === "max";
        if (reihe ? args.length < soll : args.length !== soll)
          throw new Lesefehler(`„${m.text}“ braucht ${reihe ? "mindestens " : ""}${soll} ${soll === 1 ? "Angabe" : "Angaben"}, hier ${args.length === 1 ? "steht" : "stehen"} ${args.length}.`);
        return { art: "ruf", name: m.text as Funktion, args };
      }
      if (m.text in FUNKTIONEN) throw new Lesefehler(`Nach „${m.text}“ fehlt die Klammer.`);
      if (!namen.includes(m.text)) namen.push(m.text);
      return { art: "name", name: m.text };
    }
    if (m.text === "(") {
      i++;
      const innen = vergleich();
      verlange(")");
      return innen;
    }
    throw new Lesefehler(`„${m.text}“ steht an einer Stelle, an der eine Zahl oder ein Name erwartet wird.`);
  };

  try {
    const baum = vergleich();
    if (i < marken.length) return { ok: false, fehler: `Nach dem Ende der Formel steht noch „${marken[i].text}“.` };
    return { ok: true, formel: { baum, namen } };
  } catch (e) {
    if (e instanceof Lesefehler) return { ok: false, fehler: e.message };
    throw e;
  }
}

/** Eine gelesene Formel ausrechnen. `null` heißt: nicht berechenbar. */
export function werteAus(baum: Baum, werte: Record<string, number | null | undefined>): number | null {
  switch (baum.art) {
    case "zahl":
      return baum.wert;
    case "leer":
      return null;
    case "name": {
      const w = werte[baum.name];
      return typeof w === "number" && Number.isFinite(w) ? w : null;
    }
    case "minus": {
      const x = werteAus(baum.x, werte);
      return x === null ? null : -x;
    }
    case "op": {
      const l = werteAus(baum.l, werte);
      const r = werteAus(baum.r, werte);
      if (l === null || r === null) return null;
      if (baum.op === "+") return l + r;
      if (baum.op === "-") return l - r;
      if (baum.op === "*") return l * r;
      // Durch null lässt sich nicht teilen: kein Unendlich, keine Null, sondern „nicht berechenbar“.
      return r === 0 ? null : l / r;
    }
    case "vgl": {
      const l = werteAus(baum.l, werte);
      const r = werteAus(baum.r, werte);
      if (l === null || r === null) return null;
      const wahr = baum.op === ">" ? l > r : baum.op === "<" ? l < r : baum.op === ">=" ? l >= r : baum.op === "<=" ? l <= r : baum.op === "==" ? l === r : l !== r;
      return wahr ? 1 : 0;
    }
    case "ruf": {
      if (baum.name === "wenn") {
        // Nur der gewählte Zweig wird gerechnet — so darf der andere durch null teilen.
        const b = werteAus(baum.args[0], werte);
        if (b === null) return null;
        return werteAus(baum.args[b !== 0 ? 1 : 2], werte);
      }
      const a = baum.args.map((x) => werteAus(x, werte));
      if (a.some((x) => x === null)) return null;
      const z = a as number[];
      if (baum.name === "min") return Math.min(...z);
      if (baum.name === "max") return Math.max(...z);
      if (baum.name === "runde") return Math.round(z[0]);
      // Mit einem Hauch Spielraum: 1999,9999999999998 ist 2000 und wird nicht zu 1999 abgerundet.
      if (baum.name === "auf") return Math.ceil(z[0] - 1e-9);
      return Math.floor(z[0] + 1e-9);
    }
  }
}

/**
 * Prüfen, ob Eingaben und Kennzahlen zusammenpassen.
 *
 * Jede Formel muss lesbar sein und darf nur nennen, was es gibt: Eingaben
 * und Kennzahlen, die vor ihr stehen. So gibt es keinen Kreis.
 */
export function pruefeRechner(eingaben: Eingabe[], kennzahlen: Kennzahl[]): string[] {
  const fehler: string[] = [];
  const bekannt = new Set<string>();
  for (const e of eingaben) {
    if (bekannt.has(e.key) || e.key in FUNKTIONEN || e.key === "leer") fehler.push(`Der Name „${e.key}“ ist doppelt oder vergeben.`);
    bekannt.add(e.key);
    if (!(e.min < e.max)) fehler.push(`„${e.label}“: Das Minimum liegt nicht unter dem Maximum.`);
    if (!(e.schritt > 0)) fehler.push(`„${e.label}“: Die Schrittweite muss größer als null sein.`);
    if (e.wert < e.min || e.wert > e.max) fehler.push(`„${e.label}“: Der Ausgangswert liegt außerhalb des erlaubten Bereichs.`);
    if (e.stufen) {
      const soll = (e.max - e.min) / e.schritt + 1;
      if (Math.abs(soll - Math.round(soll)) > 1e-9 || e.stufen.length !== Math.round(soll)) fehler.push(`„${e.label}“: ${e.stufen.length} Stufen beschriftet, der Bereich hat ${Number.isInteger(soll) ? soll : "keine ganze Zahl von"} Werte${Number.isInteger(soll) ? "" : "n"}.`);
    }
  }
  for (const k of kennzahlen) {
    if (bekannt.has(k.key) || k.key in FUNKTIONEN || k.key === "leer") fehler.push(`Der Name „${k.key}“ ist doppelt oder vergeben.`);
    const gelesen = leseFormel(k.formel);
    if (!gelesen.ok) fehler.push(`„${k.label}“: ${gelesen.fehler}`);
    else for (const n of gelesen.formel.namen) if (!bekannt.has(n)) fehler.push(`„${k.label}“ nennt „${n}“ — das gibt es nicht oder es steht erst weiter unten.`);
    bekannt.add(k.key);
  }
  return fehler;
}

/** Alle Kennzahlen ausrechnen, in ihrer Reihenfolge. */
export function berechne(kennzahlen: Kennzahl[], werte: Werte): Ergebnisse {
  const alles: Record<string, number | null> = { ...werte };
  const aus: Ergebnisse = {};
  for (const k of kennzahlen) {
    const gelesen = leseFormel(k.formel);
    const w = gelesen.ok ? werteAus(gelesen.formel.baum, alles) : null;
    aus[k.key] = w !== null && Number.isFinite(w) ? w : null;
    alles[k.key] = aus[k.key];
  }
  return aus;
}

/**
 * Eine getippte Zahl lesen — mit Komma oder Punkt.
 *
 * „3,5“ und „3.5“ sind dreieinhalb, „1.900“ und „1.900,50“ sind
 * Tausender mit Punkt. Was keine Zahl ist, ist `null` und nicht null.
 */
export function leseZahl(text: string): number | null {
  const t = text.trim().replace(/\s/g, "").replace("−", "-");
  if (!/^-?[\d.,]+$/.test(t) || !/\d/.test(t)) return null;
  let s = t;
  if (t.includes(",")) {
    if (t.indexOf(",") !== t.lastIndexOf(",")) return null;
    s = t.replace(/\./g, "").replace(",", ".");
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) s = t.replace(/\./g, "");
  else if (t.indexOf(".") !== t.lastIndexOf(".")) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Eine Eingabe in ihren Bereich bringen: innerhalb von Minimum und Maximum, auf die Schrittweite gerundet. */
export function begrenze(e: Eingabe, roh: unknown): number {
  const n = typeof roh === "number" ? roh : typeof roh === "string" ? (leseZahl(roh) ?? NaN) : NaN;
  if (!Number.isFinite(n)) return e.wert;
  const gestuft = Math.round((n - e.min) / e.schritt) * e.schritt + e.min;
  const stellen = Math.max(0, (String(e.schritt).split(".")[1] ?? "").length);
  return Math.min(e.max, Math.max(e.min, Number(gestuft.toFixed(stellen))));
}

/** Die Beschriftung der Stufe, auf der eine Eingabe steht — `null`, wenn sie keine Stufen hat. */
export function stufeVon(e: Eingabe, wert: number): string | null {
  if (!e.stufen) return null;
  return e.stufen[Math.round((wert - e.min) / e.schritt)] ?? null;
}

export function startwerte(eingaben: Eingabe[]): Werte {
  return Object.fromEntries(eingaben.map((e) => [e.key, e.wert]));
}

/** Gespeicherte oder vorbereitete Werte lesen — nur bekannte Eingaben, jede in ihrem Bereich. */
export function leseWerte(eingaben: Eingabe[], roh: unknown): Werte {
  const o = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : {};
  return Object.fromEntries(eingaben.map((e) => [e.key, e.key in o ? begrenze(e, o[e.key]) : e.wert]));
}

// ——— Zeigen ———

/** Eine Zahl, wie man sie hierzulande schreibt: 1.900,00 € · 3,0 Monate · 62,5 %. */
export function alsZahl(wert: number | null, einheit: string, nachkomma: number): string {
  if (wert === null || !Number.isFinite(wert)) return "—";
  // Aus einer gerundeten −0 wird keine „−0“.
  const gerundet = Number(wert.toFixed(nachkomma)) === 0 ? 0 : wert;
  const zahl = new Intl.NumberFormat("de-DE", { minimumFractionDigits: nachkomma, maximumFractionDigits: nachkomma }).format(gerundet).replace("-", "−");
  return einheit ? `${zahl} ${einheit}` : zahl;
}

const knapp = (n: number) => new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 }).format(n).replace("-", "−");

/**
 * Der Rechenweg einer Formel mit den Zahlen von jetzt.
 *
 * Aus `faelle * (vorher - nachher) / 60` wird „100 × (8 − 3) ÷ 60“. So
 * steht neben jedem Ergebnis, woraus es entstanden ist.
 */
export function rechenweg(formel: string, werte: Record<string, number | null | undefined>): string {
  const gelesen = leseFormel(formel);
  if (!gelesen.ok) return "";
  const rang = (b: Baum): number => (b.art === "vgl" ? 0 : b.art === "op" ? (b.op === "+" || b.op === "-" ? 1 : 2) : 3);
  const zeige = (b: Baum): string => {
    if (b.art === "zahl") return knapp(b.wert);
    if (b.art === "leer") return "nicht berechenbar";
    if (b.art === "name") {
      const w = werte[b.name];
      return typeof w === "number" && Number.isFinite(w) ? (w < 0 ? `(${knapp(w)})` : knapp(w)) : "?";
    }
    if (b.art === "minus") return `−${rang(b.x) < 3 ? `(${zeige(b.x)})` : zeige(b.x)}`;
    if (b.art === "ruf") {
      if (b.name === "wenn") {
        // Lässt sich die Bedingung entscheiden, steht nur der Zweig da, der gilt — mit dem Grund.
        const gilt = werteAus(b.args[0], werte);
        if (gilt === null) return `wenn ${zeige(b.args[0])}: ${zeige(b.args[1])}, sonst ${zeige(b.args[2])}`;
        const [gewaehlt, anderer] = gilt !== 0 ? [b.args[1], b.args[2]] : [b.args[2], b.args[1]];
        // Sichert die Bedingung nur ab, dass sich überhaupt rechnen lässt, steht die Rechnung für sich.
        if (anderer.art === "leer") return zeige(gewaehlt);
        return `${zeige(gewaehlt)} (weil ${zeige(b.args[0])}${gilt !== 0 ? "" : " nicht gilt"})`;
      }
      const viele = b.args.length > 2;
      const name = { min: viele ? "das Kleinste von" : "das Kleinere von", max: viele ? "das Größte von" : "das Größere von", runde: "gerundet", auf: "aufgerundet", ab: "abgerundet" }[b.name];
      return `${name} (${b.args.map(zeige).join("; ")})`;
    }
    const zeichen = b.art === "vgl" ? { ">": ">", "<": "<", ">=": "≥", "<=": "≤", "==": "=", "!=": "≠" }[b.op] : { "+": "+", "-": "−", "*": "×", "/": "÷" }[b.op];
    const l = rang(b.l) < rang(b) ? `(${zeige(b.l)})` : zeige(b.l);
    // Rechts braucht auch Gleichrangiges Klammern: 10 − (3 − 2) ist nicht 10 − 3 − 2.
    const r = rang(b.r) <= rang(b) && b.art === "op" ? `(${zeige(b.r)})` : rang(b.r) < rang(b) ? `(${zeige(b.r)})` : zeige(b.r);
    return `${l} ${zeichen} ${r}`;
  };
  return zeige(gelesen.formel.baum);
}

const einzeilig = (t: string) => t.replace(/\|/g, "/").replace(/\s+/g, " ").trim();

/** Die Rechnung als Markdown — Eingaben, Ergebnisse mit Rechenweg, Annahmen. */
export function alsBericht(titel: string, eingaben: Eingabe[], kennzahlen: Kennzahl[], werte: Werte, annahmen: string[], datum: string): string {
  const erg = berechne(kennzahlen, werte);
  const alles: Record<string, number | null> = { ...werte, ...erg };
  const z = [`# ${einzeilig(titel)}`, "", `Stand: ${datum}`, "", "## Eingaben", "", "| Größe | Wert |", "| --- | --- |"];
  for (const e of eingaben) {
    const w = werte[e.key] ?? e.wert;
    const stufe = stufeVon(e, w);
    z.push(`| ${einzeilig(e.label)} | ${alsZahl(w, e.einheit, Math.max(0, (String(e.schritt).split(".")[1] ?? "").length))}${stufe ? ` — ${einzeilig(stufe)}` : ""} |`);
  }
  z.push("", "## Ergebnisse", "", "| Kennzahl | Wert | Rechenweg |", "| --- | --- | --- |");
  for (const k of kennzahlen) {
    const w = erg[k.key];
    const weg = rechenweg(k.formel, alles);
    z.push(`| ${einzeilig(k.label)} | ${w === null ? einzeilig(k.ohneWert ?? "nicht berechenbar") : alsZahl(w, k.einheit, k.nachkomma)} | ${w === null && weg.startsWith("nicht berechenbar") ? "—" : einzeilig(weg)} |`);
  }
  z.push("", "## Annahmen", "", ...annahmen.map((a) => `- ${einzeilig(a)}`), "", "_Eine Rechnung mit Annahmen, keine Prognose. Die Werte stammen aus einer Übung der OKUN Academy._", "");
  return z.join("\n");
}
