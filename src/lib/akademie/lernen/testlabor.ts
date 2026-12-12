/**
 * Das Testlabor: eine kleine Funktion als Prüfling, in mehreren Fassungen —
 * und Testfälle, die man an ihr laufen lässt.
 *
 * Der Prüfling ist kein freier Code. Jede Fassung ist eine Folge dokumentierter
 * Operationen auf einer Zeichenfolge; die Codezeilen, die auf der Seite stehen,
 * werden aus diesen Operationen erzeugt. Was dasteht, ist, was läuft.
 *
 * Lernende schreiben Testfälle (eine Eingabe, eine Erwartung), lassen sie an
 * einer Fassung laufen und vergleichen vorher und nachher. Das Labor sagt, ob
 * die Fälle den Fehler finden, ob sie eine falsche Korrektur von der richtigen
 * unterscheiden und ob eine Erwartung der Anforderung widerspricht. Gerechnet
 * wird mit festen Regeln; nichts wird geschätzt oder erzeugt.
 *
 * Reine Funktionen ohne Zustand: dieselbe Lage ergibt dasselbe Ergebnis, im
 * Browser wie im Test.
 */

export const TESTLABOR_ENGINE = 1;

/** Eine Operation des Prüflings. Die letzte einer Fassung ist immer die Längenprüfung — sie gibt das Ergebnis zurück. */
export type Operation =
  /** Leerraum an Anfang und Ende entfernen. Danach wird mit dem bereinigten Wert weitergearbeitet. */
  | { op: "trim" }
  /** Ein Sonderfall: Ist der Wert genau dieser Text, lautet das Ergebnis sofort „nein“. */
  | { op: "ungleich"; wert: string }
  /** Die Prüfung: Ist die Länge größer als … oder mindestens …? */
  | { op: "laenge"; vergleich: "groesser" | "mindestens"; wert: number };

/** Welche Rolle eine Fassung spielt: der Fehler aus der Fallkarte, die Korrektur, die der Anforderung entspricht, oder eine Korrektur, die danebengeht. */
export type Rolle = "fehler" | "soll" | "falsch";

export interface Fassung {
  id: string;
  titel: string;
  beschreibung: string;
  rolle: Rolle;
  schritte: Operation[];
  /** Steht da, wenn die Testfälle diese Fassung nicht von der richtigen unterscheiden — was ihnen fehlt. */
  luecke?: string;
}

export interface Pruefling {
  /** Der Name der Funktion und ihres Parameters, wie sie im Code stehen. */
  funktion: string;
  parameter: string;
  /** Die beiden Ergebnisse in Worten — etwa „prüfbereit“ und „Ort fehlt“. */
  ja: string;
  nein: string;
  /** Die Anforderung in einem Satz. Die Fassung mit der Rolle „soll“ setzt sie um. */
  anforderung: string;
}

export interface Fall {
  eingabe: string;
  /** Was herauskommen soll. `null`: noch nicht entschieden. */
  erwartet: boolean | null;
}

export interface Lage {
  /** Die gewählte Fassung. */
  fassung: string;
  /** Was im Feld der Beispielanwendung steht. */
  eingabe: string;
  faelle: Fall[];
  /** An welchen Fassungen die Fälle gelaufen sind — in der Reihenfolge der Läufe. Jede Änderung an den Fällen leert die Liste. */
  gelaufen: string[];
}

export interface Vorgabe extends Lage {
  id: string;
  titel: string;
  beschreibung: string;
}

export interface Labor {
  pruefling: Pruefling;
  fassungen: Fassung[];
  szenarien: Vorgabe[];
  /** Wie viele Testfälle höchstens. */
  faelleMax?: number;
}

export const EINGABE_MAX = 40;
export const FAELLE_MAX = 8;

/** Wie viele Fälle dieses Labor fasst. */
export const obergrenze = (labor: Labor): number => Math.min(FAELLE_MAX, labor.faelleMax ?? FAELLE_MAX);

// ——— Sichtbarer Leerraum ———

/** Eine Eingabe so, dass man jedes Zeichen sieht: Leerzeichen als ␣, Tabulator als ⇥, Zeilenumbruch als ↵. */
export function sichtbar(text: string): string {
  return text.replace(/ /g, "␣").replace(/\t/g, "⇥").replace(/\r?\n/g, "↵");
}

/** Eine Eingabe in Anführungszeichen und mit ihrer Länge — „␣␣␣“ (3 Zeichen). */
export function alsEingabe(text: string): string {
  return `„${sichtbar(text)}“ (${text.length === 1 ? "1 Zeichen" : `${text.length} Zeichen`})`;
}

/** Eine Eingabe in Worten — für Listen und Meldungen. */
export function nenne(text: string): string {
  if (text === "") return "leere Zeichenfolge";
  if (/^ +$/.test(text)) return text.length === 1 ? "ein Leerzeichen" : `${ZAHLWORT[text.length] ?? text.length} Leerzeichen`;
  return `„${sichtbar(text)}“`;
}

const ZAHLWORT: Record<number, string> = { 2: "zwei", 3: "drei", 4: "vier", 5: "fünf", 6: "sechs", 7: "sieben", 8: "acht", 9: "neun", 10: "zehn" };

// ——— Der Prüfling ———

const VERGLEICH = { groesser: ">", mindestens: ">=" } as const;

/** Ein Text als Zeichenkette im Code — mit Anführungszeichen und maskiert. */
const literal = (t: string) => JSON.stringify(t);

/** Der Name, unter dem der Wert nach `trim` weitergeführt wird. */
export const BEREINIGT = "bereinigt";

/** Die Fassung als Code — erzeugt aus ihren Operationen, Zeile für Zeile. */
export function alsCode(p: Pruefling, f: Fassung): string[] {
  const zeilen = [`function ${p.funktion}(${p.parameter}) {`];
  let name = p.parameter;
  for (const s of f.schritte) {
    if (s.op === "trim") {
      zeilen.push(`  const ${BEREINIGT} = ${name}.trim();`);
      name = BEREINIGT;
    } else if (s.op === "ungleich") zeilen.push(`  if (${name} === ${literal(s.wert)}) return false;`);
    else zeilen.push(`  return ${name}.length ${VERGLEICH[s.vergleich]} ${s.wert};`);
  }
  zeilen.push("}");
  return zeilen;
}

export interface Spurzeile {
  /** Die Codezeile, die gerade läuft — ohne Einrückung. */
  code: string;
  /** Was sie mit dieser Eingabe tut, in Worten. */
  text: string;
}

export interface Lauf {
  ergebnis: boolean;
  spur: Spurzeile[];
}

/** Lässt eine Eingabe durch eine Fassung laufen — mit der Spur jeder Zeile. */
export function laufe(p: Pruefling, f: Fassung, eingabe: string): Lauf {
  const spur: Spurzeile[] = [{ code: `${p.funktion}(${literal(eingabe)})`, text: `Eingabe ${alsEingabe(eingabe)}.` }];
  let wert = eingabe;
  let name = p.parameter;
  for (const s of f.schritte) {
    if (s.op === "trim") {
      const vorher = wert.length;
      wert = wert.trim();
      spur.push({ code: `const ${BEREINIGT} = ${name}.trim();`, text: vorher === wert.length ? `Kein Leerraum am Rand: es bleibt ${alsEingabe(wert)}.` : `Leerraum am Rand entfernt: aus ${vorher} Zeichen ${wert.length === 0 ? "wird nichts" : wert.length === 1 ? "wird 1 Zeichen" : `werden ${wert.length}`} — ${alsEingabe(wert)}.` });
      name = BEREINIGT;
    } else if (s.op === "ungleich") {
      const gleich = wert === s.wert;
      spur.push({ code: `if (${name} === ${literal(s.wert)}) return false;`, text: gleich ? `Der Wert ist genau ${alsEingabe(s.wert)}: Ergebnis „${p.nein}“.` : `Der Wert ist nicht genau ${alsEingabe(s.wert)} — weiter.` });
      if (gleich) return { ergebnis: false, spur };
    } else {
      const ok = s.vergleich === "groesser" ? wert.length > s.wert : wert.length >= s.wert;
      spur.push({ code: `return ${name}.length ${VERGLEICH[s.vergleich]} ${s.wert};`, text: `Länge ${wert.length} ${VERGLEICH[s.vergleich]} ${s.wert}? ${ok ? "Ja" : "Nein"}: Ergebnis „${ok ? p.ja : p.nein}“.` });
      return { ergebnis: ok, spur };
    }
  }
  // Ohne abschließende Prüfung gibt es kein Ergebnis — das lehnt `pruefeTestlabor` ab; hier gilt dann „nein“.
  return { ergebnis: false, spur };
}

/** Das Ergebnis in Worten. */
export const alsErgebnis = (p: Pruefling, ergebnis: boolean): string => (ergebnis ? p.ja : p.nein);

// ——— Die Lage ———

/** Die Fassung, die der Anforderung entspricht. */
export const sollfassung = (labor: Labor): Fassung => labor.fassungen.find((f) => f.rolle === "soll") ?? labor.fassungen[0];

/** Liest eine gespeicherte Lage — und fällt bei allem, was nicht passt, auf den ersten vorbereiteten Stand zurück. */
export function leseLage(labor: Labor, roh: unknown): Lage {
  const o = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : {};
  const ids = new Set(labor.fassungen.map((f) => f.id));
  if (typeof o.fassung !== "string" || !ids.has(o.fassung) || !Array.isArray(o.faelle)) {
    const erste = labor.szenarien[0];
    return erste ? lageVon(erste) : { fassung: labor.fassungen[0].id, eingabe: "", faelle: [], gelaufen: [] };
  }
  const faelle: Fall[] = o.faelle
    .filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object")
    .slice(0, obergrenze(labor))
    .map((x) => ({ eingabe: typeof x.eingabe === "string" ? x.eingabe.slice(0, EINGABE_MAX) : "", erwartet: typeof x.erwartet === "boolean" ? x.erwartet : null }));
  const gelaufen: string[] = [];
  for (const g of Array.isArray(o.gelaufen) ? o.gelaufen : []) if (typeof g === "string" && ids.has(g) && !gelaufen.includes(g)) gelaufen.push(g);
  return { fassung: o.fassung, eingabe: typeof o.eingabe === "string" ? o.eingabe.slice(0, EINGABE_MAX) : "", faelle, gelaufen: faelle.length === 0 ? [] : gelaufen };
}

/** Die Lage eines vorbereiteten Stands. */
export const lageVon = (v: Lage): Lage => ({ fassung: v.fassung, eingabe: v.eingabe, faelle: v.faelle.map((f) => ({ eingabe: f.eingabe, erwartet: f.erwartet })), gelaufen: [...v.gelaufen] });

/** Sind zwei Lagen dieselbe? */
export const gleicheLage = (a: Lage, b: Lage): boolean => JSON.stringify(lageVon(a)) === JSON.stringify(lageVon(b));

/** Welcher vorbereitete Stand gerade geladen ist — oder keiner. */
export const erkenne = (labor: Labor, lage: Lage): Vorgabe | null => labor.szenarien.find((v) => gleicheLage(v, lage)) ?? null;

// ——— Läufe ———

export interface Fallergebnis {
  fall: number;
  ist: boolean;
  /** `null`: Für diesen Fall steht keine Erwartung da. */
  bestanden: boolean | null;
}

/** Lässt alle Fälle an einer Fassung laufen. */
export function fuehreAus(p: Pruefling, f: Fassung, faelle: Fall[]): Fallergebnis[] {
  return faelle.map((fall, i) => {
    const ist = laufe(p, f, fall.eingabe).ergebnis;
    return { fall: i, ist, bestanden: fall.erwartet === null ? null : ist === fall.erwartet };
  });
}

/** Die Tabelle „vorher und nachher“: je gelaufener Fassung ihre Ergebnisse, in der Reihenfolge der Läufe. */
export function matrix(labor: Labor, lage: Lage): { fassung: Fassung; ergebnisse: Fallergebnis[]; bestanden: number; offen: number }[] {
  return lage.gelaufen.flatMap((id) => {
    const f = labor.fassungen.find((x) => x.id === id);
    if (!f) return [];
    const ergebnisse = fuehreAus(labor.pruefling, f, lage.faelle);
    return [{ fassung: f, ergebnisse, bestanden: ergebnisse.filter((e) => e.bestanden === true).length, offen: ergebnisse.filter((e) => e.bestanden === null).length }];
  });
}

// ——— Die Bewertung der Testfälle ———

export interface Befund {
  id: string;
  stufe: "fehler" | "hinweis" | "gut";
  text: string;
}

export interface Fang {
  fassung: Fassung;
  /** Schlägt an dieser Fassung mindestens ein Fall fehl, dessen Erwartung zur Anforderung passt? */
  faengt: boolean;
  /** Welche Fälle es sind. */
  faelle: number[];
}

export type Stand = "leer" | "widerspruch" | "luecke" | "abgesichert";

export const STANDTEXT: Record<Stand, string> = {
  leer: "Noch kein Testfall mit Erwartung",
  widerspruch: "Eine Erwartung widerspricht der Anforderung",
  luecke: "Die Fälle haben eine Lücke",
  abgesichert: "Die Fälle sichern die Korrektur ab",
};

export interface Bewertung {
  /** Fälle ohne Erwartung. */
  offen: number[];
  /** Fälle, deren Erwartung der Anforderung widerspricht. */
  widerspruch: number[];
  /** Fälle mit derselben Eingabe wie ein früherer. */
  doppelt: number[];
  /** Je Fassung, die nicht der Anforderung entspricht: Finden die Fälle sie? */
  fang: Fang[];
  stand: Stand;
  befunde: Befund[];
}

/**
 * Bewertet die Testfälle — nicht den Code. Drei Fragen:
 * Passt jede Erwartung zur Anforderung? Schlägt am Fehler mindestens ein Fall
 * fehl (reproduziert)? Und schlägt an jeder falschen Korrektur mindestens einer
 * fehl (abgesichert)? Gezählt werden dafür nur Fälle, deren Erwartung stimmt.
 */
export function bewerte(labor: Labor, faelle: Fall[]): Bewertung {
  const p = labor.pruefling;
  const soll = sollfassung(labor);
  const offen = faelle.flatMap((f, i) => (f.erwartet === null ? [i] : []));
  const widerspruch = faelle.flatMap((f, i) => (f.erwartet !== null && laufe(p, soll, f.eingabe).ergebnis !== f.erwartet ? [i] : []));
  const doppelt = faelle.flatMap((f, i) => (faelle.findIndex((g) => g.eingabe === f.eingabe) < i ? [i] : []));
  const gueltig = faelle.flatMap((f, i) => (f.erwartet !== null && !widerspruch.includes(i) ? [i] : []));
  const fang: Fang[] = labor.fassungen
    .filter((f) => f.rolle !== "soll")
    .map((f) => {
      const treffer = gueltig.filter((i) => laufe(p, f, faelle[i].eingabe).ergebnis !== faelle[i].erwartet);
      return { fassung: f, faengt: treffer.length > 0, faelle: treffer };
    });
  const befunde: Befund[] = [];
  for (const i of widerspruch) {
    const f = faelle[i];
    befunde.push({ id: `widerspruch:${i}`, stufe: "fehler", text: `Fall ${i + 1} (${nenne(f.eingabe)}): Du erwartest „${alsErgebnis(p, f.erwartet!)}“ — nach der Anforderung ist es „${alsErgebnis(p, !f.erwartet!)}“. Ein Test mit falscher Erwartung schlägt an der richtigen Fassung fehl.` });
  }
  if (offen.length) befunde.push({ id: "offen", stufe: "hinweis", text: offen.length === 1 ? `Fall ${offen[0] + 1} hat noch keine Erwartung. Ohne sie prüft er nichts.` : `${offen.length} Fälle haben noch keine Erwartung. Ohne sie prüfen sie nichts.` });
  for (const i of doppelt) befunde.push({ id: `doppelt:${i}`, stufe: "hinweis", text: `Fall ${i + 1} hat dieselbe Eingabe wie ein früherer (${nenne(faelle[i].eingabe)}). Er prüft nichts Neues.` });
  for (const x of fang) {
    const f = x.fassung;
    if (x.faengt) {
      const welche = x.faelle.map((i) => nenne(faelle[i].eingabe));
      befunde.push({ id: `fang:${f.id}`, stufe: "gut", text: f.rolle === "fehler" ? `Der Fehler ist reproduziert: An „${f.titel}“ ${welche.length === 1 ? "schlägt der Fall" : "schlagen die Fälle"} ${reihe(welche)} fehl.` : `„${f.titel}“ fällt auf: ${welche.length === 1 ? "Der Fall" : "Die Fälle"} ${reihe(welche)} ${welche.length === 1 ? "schlägt" : "schlagen"} dort fehl.` });
    } else if (gueltig.length > 0) {
      befunde.push({ id: `fang:${f.id}`, stufe: "fehler", text: `${f.rolle === "fehler" ? `Alle Fälle bestehen an „${f.titel}“ — also auch mit dem Fehler. Sie finden ihn nicht.` : `Alle Fälle bestehen auch an „${f.titel}“. Sie unterscheiden diese Fassung nicht von der richtigen.`}${f.luecke ? ` ${f.luecke}` : ""}` });
    }
  }
  const stand: Stand = gueltig.length === 0 && widerspruch.length === 0 ? "leer" : widerspruch.length > 0 ? "widerspruch" : fang.every((x) => x.faengt) ? "abgesichert" : "luecke";
  return { offen, widerspruch, doppelt, fang, stand, befunde };
}

/** Eine Aufzählung in einem Satz: a, b und c. */
export function reihe(teile: string[]): string {
  if (teile.length <= 1) return teile.join("");
  return `${teile.slice(0, -1).join(", ")} und ${teile[teile.length - 1]}`;
}

// ——— Das Protokoll ———

const zelleMd = (t: string) => t.replace(/\|/g, "/").replace(/\s*\n\s*/g, " ");

/** Das Testprotokoll als Markdown: Anforderung, Fälle, die Läufe nebeneinander, die Bewertung und die gewählte Fassung als Code. */
export function alsProtokoll(a: { titel: string; labor: Labor; lage: Lage; hinweise: string[]; datum: string }): string {
  const { labor, lage } = a;
  const p = labor.pruefling;
  const laeufe = matrix(labor, lage);
  const b = bewerte(labor, lage.faelle);
  const gewaehlt = labor.fassungen.find((f) => f.id === lage.fassung) ?? labor.fassungen[0];
  const z: string[] = [`# ${a.titel}`, "", `Stand vom ${a.datum}`, "", "## Anforderung", "", p.anforderung, "", "## Testfälle", ""];
  if (lage.faelle.length === 0) z.push("Keine.");
  else {
    z.push(`| Nr. | Eingabe | Länge | Erwartet |${laeufe.map((l) => ` ${zelleMd(l.fassung.titel)} |`).join("")}`, `| --- | --- | ---: | --- |${laeufe.map(() => " --- |").join("")}`);
    lage.faelle.forEach((f, i) => {
      const zellen = laeufe.map((l) => {
        const e = l.ergebnisse[i];
        return ` ${e.bestanden === null ? `${alsErgebnis(p, e.ist)} (keine Erwartung)` : e.bestanden ? "bestanden" : `fehlgeschlagen: ${alsErgebnis(p, e.ist)}`} |`;
      });
      z.push(`| ${i + 1} | ${zelleMd(`„${sichtbar(f.eingabe)}“`)} | ${f.eingabe.length} | ${f.erwartet === null ? "—" : alsErgebnis(p, f.erwartet)} |${zellen.join("")}`);
    });
    z.push("", "␣ steht für ein Leerzeichen.");
    if (laeufe.length === 0) z.push("", "Die Fälle sind in diesem Stand an keiner Fassung gelaufen.");
    else z.push("", ...laeufe.map((l) => `- ${l.fassung.titel}: ${l.bestanden} von ${lage.faelle.length} bestanden${l.offen ? `, ${l.offen} ohne Erwartung` : ""}.`));
  }
  z.push("", "## Was die Fälle leisten", "", `${STANDTEXT[b.stand]}.`, "");
  if (b.befunde.length === 0) z.push("Nichts zu melden.");
  for (const x of b.befunde) z.push(`- ${x.text}`);
  z.push("", `## Gewählte Fassung: ${gewaehlt.titel}`, "", gewaehlt.beschreibung, "", "```js", ...alsCode(p, gewaehlt), "```");
  if (a.hinweise.length) z.push("", "## Hinweise", "", ...a.hinweise.map((h) => `- ${h}`));
  z.push("");
  return z.join("\n");
}

// ——— Prüfung der Lektionsdatei ———

/** Prüft die Beschreibung eines Labors: Fassungen, Rollen, Operationen und vorbereitete Stände. */
export function pruefeTestlabor(labor: Labor): string[] {
  const f: string[] = [];
  const doppelte = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) !== i);
  for (const d of doppelte(labor.fassungen.map((x) => x.id))) f.push(`Die Fassung „${d}“ gibt es zweimal.`);
  for (const d of doppelte(labor.szenarien.map((x) => x.id))) f.push(`Den vorbereiteten Stand „${d}“ gibt es zweimal.`);
  if (!/^[a-z][A-Za-z0-9]*$/.test(labor.pruefling.funktion) || !/^[a-z][A-Za-z0-9]*$/.test(labor.pruefling.parameter)) f.push("Funktion und Parameter brauchen Namen, wie sie im Code stehen können.");
  if (labor.pruefling.parameter === BEREINIGT) f.push(`Der Parameter darf nicht „${BEREINIGT}“ heißen — so heißt der Wert nach trim.`);
  const soll = labor.fassungen.filter((x) => x.rolle === "soll");
  if (soll.length !== 1) f.push("Genau eine Fassung entspricht der Anforderung (Rolle „soll“).");
  if (!labor.fassungen.some((x) => x.rolle === "fehler")) f.push("Es fehlt die Fassung mit dem Fehler (Rolle „fehler“).");
  for (const x of labor.fassungen) {
    const letzte = x.schritte[x.schritte.length - 1];
    if (!letzte || letzte.op !== "laenge") f.push(`„${x.titel}“: Die letzte Operation ist die Längenprüfung — sie gibt das Ergebnis zurück.`);
    if (x.schritte.slice(0, -1).some((s) => s.op === "laenge")) f.push(`„${x.titel}“: Nach der Längenprüfung läuft nichts mehr.`);
    if (x.schritte.filter((s) => s.op === "trim").length > 1) f.push(`„${x.titel}“: trim steht höchstens einmal da.`);
  }
  // Jede Fassung, die nicht der Anforderung entspricht, muss sich an mindestens einer Eingabe zeigen lassen — sonst ist sie keine andere Fassung.
  if (soll.length === 1) {
    const proben = ["", " ", "   ", "\t", "a", "ab", "abc", "abcd", "abcde", "abcdefgh", " a ", "  ab  "];
    for (const x of labor.fassungen.filter((y) => y.rolle !== "soll")) {
      const eigene = x.schritte.flatMap((s) => (s.op === "ungleich" ? [s.wert] : []));
      if (![...proben, ...eigene].some((e) => laufe(labor.pruefling, x, e).ergebnis !== laufe(labor.pruefling, soll[0], e).ergebnis)) f.push(`„${x.titel}“ verhält sich wie die richtige Fassung — dann ist sie kein Fehler und keine falsche Korrektur.`);
    }
  }
  const ids = new Set(labor.fassungen.map((x) => x.id));
  for (const v of labor.szenarien) {
    if (!ids.has(v.fassung)) f.push(`Stand „${v.titel}“: Die Fassung „${v.fassung}“ gibt es nicht.`);
    for (const g of v.gelaufen) if (!ids.has(g)) f.push(`Stand „${v.titel}“: Gelaufen an „${g}“ — diese Fassung gibt es nicht.`);
    if (doppelte(v.gelaufen).length) f.push(`Stand „${v.titel}“: Eine Fassung steht zweimal unter „gelaufen“.`);
    if (v.faelle.length > obergrenze(labor)) f.push(`Stand „${v.titel}“: mehr Fälle, als das Labor fasst.`);
    if (v.faelle.length === 0 && v.gelaufen.length > 0) f.push(`Stand „${v.titel}“: Ohne Fälle kann nichts gelaufen sein.`);
    if (v.faelle.some((x) => x.eingabe.length > EINGABE_MAX) || v.eingabe.length > EINGABE_MAX) f.push(`Stand „${v.titel}“: Eine Eingabe ist länger als ${EINGABE_MAX} Zeichen.`);
  }
  for (let i = 0; i < labor.szenarien.length; i++) for (let j = i + 1; j < labor.szenarien.length; j++) if (gleicheLage(labor.szenarien[i], labor.szenarien[j])) f.push(`Die Stände „${labor.szenarien[i].titel}“ und „${labor.szenarien[j].titel}“ sind derselbe.`);
  return f;
}
