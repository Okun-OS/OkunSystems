/**
 * Das Datenbank-Labor: eine kleine, erfundene SQLite-Datenbank im Browser —
 * Tabellen, eine Beziehung, vorbereitete Änderungen und freie SELECT-Abfragen.
 *
 * Die Datenbank ist echt (SQLite, als WebAssembly geladen vom eigenen Server),
 * aber sie lebt nur im Arbeitsspeicher des Browsers. Gespeichert wird nicht die
 * Datenbank, sondern die Lage: welcher Entwurf, welche vorbereiteten Änderungen
 * in welcher Reihenfolge, welche Abfrage. Daraus wird die Datenbank jedes Mal
 * neu aufgebaut — dieselbe Lage ergibt dieselbe Datenbank, im Browser wie im
 * Test.
 *
 * Freie Eingaben sind Abfragen in SQL. Sie werden von SQLite selbst ausgewertet,
 * nur lesend (die Verbindung steht dabei auf „nur lesen“), eine Anweisung auf
 * einmal, mit einer Obergrenze für Zeilen und Tabellennennungen. Ob eine
 * Abfrage eine Aufgabe löst, entscheidet der Vergleich ihres Ergebnisses mit dem
 * der Musterabfrage — nicht ihr Wortlaut.
 */

export const DATENBANK_ENGINE = 1;

/** Ein Wert, wie SQLite ihn zurückgibt. */
export type Wert = string | number | null | Uint8Array;

/** Was die Engine von einer SQLite-Verbindung braucht. sql.js erfüllt es im Browser wie im Test. */
export interface Anweisung {
  step(): boolean;
  get(): Wert[];
  getColumnNames(): string[];
  free(): unknown;
}
export interface Db {
  run(sql: string): unknown;
  exec(sql: string): { columns: string[]; values: Wert[][] }[];
  prepare(sql: string): Anweisung;
  getRowsModified(): number;
  close(): void;
}

export interface Spalte {
  name: string;
  typ: "text" | "zahl";
  /** Der Schlüssel der Tabelle — genau eine Spalte je Tabelle. */
  schluessel?: boolean;
  /** Darf leer sein. Ohne diese Angabe braucht jede Zeile einen Wert. */
  leer?: boolean;
  /** Die Beziehung: Der Wert muss als Schlüssel in einer anderen Tabelle vorkommen. */
  verweis?: { tabelle: string; spalte: string };
  erklaerung?: string;
}

export interface Tabelle {
  name: string;
  titel: string;
  beschreibung?: string;
  spalten: Spalte[];
  zeilen: (string | number | null)[][];
}

export interface Aenderung {
  id: string;
  titel: string;
  beschreibung: string;
  /** Eine bis drei Anweisungen; sie gelten zusammen oder gar nicht. */
  sql: string[];
  /** Diese Änderung soll an der Datenbank scheitern — etwa am Verweis. Dann zeigt sie, was die Beziehung verhindert. */
  scheitert?: boolean;
}

export interface Abfrage {
  id: string;
  titel: string;
  sql: string;
}

export interface Entwurf {
  id: string;
  titel: string;
  beschreibung: string;
  tabellen: Tabelle[];
  aenderungen: Aenderung[];
  abfragen: Abfrage[];
}

export interface Aufgabe {
  frage: string;
  /** Die Musterabfrage. Verglichen wird ihr Ergebnis, nicht ihr Text. */
  muster: string;
  /** Zählt die Reihenfolge der Zeilen? */
  reihenfolge?: boolean;
}

export interface Lage {
  entwurf: string;
  /** Die vorbereiteten Änderungen, die ausgeführt wurden — in dieser Reihenfolge. */
  angewandt: string[];
  /** Was im Abfragefeld steht. */
  abfrage: string;
  /** Die zuletzt ausgeführte Abfrage — oder keine. */
  gelaufen: string | null;
}

export interface Vorgabe extends Lage {
  id: string;
  titel: string;
  beschreibung: string;
}

export interface Labor {
  entwuerfe: Entwurf[];
  szenarien: Vorgabe[];
}

export const ABFRAGE_MAX = 800;
export const ZEILEN_MAX = 50;
export const NENNUNGEN_MAX = 6;

// ——— Schema und Aufbau ———

const TYP = { text: "TEXT", zahl: "INTEGER" } as const;

/** Ein Wert als SQL-Literal. */
export function alsLiteral(w: string | number | null): string {
  if (w === null) return "NULL";
  if (typeof w === "number") return String(w);
  return `'${w.replace(/'/g, "''")}'`;
}

/** Die Tabelle als CREATE TABLE — so, wie sie angelegt wird. */
export function alsSchema(t: Tabelle): string {
  const zeilen = t.spalten.map((s) => {
    const teile = [s.name, TYP[s.typ]];
    if (s.schluessel) teile.push("PRIMARY KEY");
    else if (!s.leer) teile.push("NOT NULL");
    if (s.verweis) teile.push(`REFERENCES ${s.verweis.tabelle}(${s.verweis.spalte})`);
    return `  ${teile.join(" ")}`;
  });
  return `CREATE TABLE ${t.name} (\n${zeilen.join(",\n")}\n);`;
}

/** Die Zeilen der Tabelle als INSERT-Anweisungen. */
export function alsEinfuegen(t: Tabelle): string[] {
  return t.zeilen.map((z) => `INSERT INTO ${t.name} (${t.spalten.map((s) => s.name).join(", ")}) VALUES (${z.map(alsLiteral).join(", ")});`);
}

/** Legt die Tabellen eines Entwurfs an und füllt sie. Verweise werden von der Datenbank geprüft. */
export function baue(db: Db, entwurf: Entwurf): void {
  db.run("PRAGMA foreign_keys = ON;");
  for (const t of entwurf.tabellen) db.run(alsSchema(t));
  for (const t of entwurf.tabellen) for (const sql of alsEinfuegen(t)) db.run(sql);
}

// ——— Fehlermeldungen ———

/** Was SQLite meldet, in einem deutschen Satz — mit der Meldung im Wortlaut dahinter. */
export function alsFehler(meldung: string): string {
  const m = meldung.trim();
  const mit = (satz: string) => `${satz} (SQLite: ${m})`;
  let t: RegExpExecArray | null;
  if ((t = /no such table: (\S+)/.exec(m))) return mit(`Die Tabelle „${t[1]}“ gibt es in diesem Entwurf nicht.`);
  if ((t = /no such column: (\S+)/.exec(m))) return mit(`Die Spalte „${t[1]}“ gibt es nicht — oder sie gehört zu einer Tabelle, die nach FROM nicht genannt ist.`);
  if ((t = /ambiguous column name: (\S+)/.exec(m))) return mit(`Die Spalte „${t[1]}“ gibt es in mehreren Tabellen. Schreib die Tabelle davor, etwa a.${t[1]}.`);
  if ((t = /near "([^"]*)": syntax error/.exec(m))) return mit(`SQLite versteht die Abfrage nicht. Der Fehler liegt bei „${t[1]}“ oder kurz davor.`);
  if (/incomplete input/.test(m)) return mit("Die Abfrage hört mittendrin auf.");
  if (/FOREIGN KEY constraint failed/.test(m)) return mit("Die Datenbank lehnt das ab: Der Verweis zeigt auf einen Eintrag, den es nicht gibt.");
  if ((t = /UNIQUE constraint failed: (\S+)/.exec(m))) return mit(`Die Datenbank lehnt das ab: Den Schlüssel in ${t[1]} gibt es schon.`);
  if ((t = /NOT NULL constraint failed: (\S+)/.exec(m))) return mit(`Die Datenbank lehnt das ab: ${t[1]} darf nicht leer sein.`);
  if (/readonly database/.test(m)) return mit("In diesem Feld wird nur gelesen. Änderungen gibt es als vorbereitete Schritte.");
  if (/no such function: (\S+)/.test(m)) return mit("Diese Funktion kennt SQLite nicht.");
  return `SQLite meldet: ${m}`;
}

// ——— Die Abfrage aus dem Feld ———

/** Der Text ohne Zeichenketten, benannte Bezeichner und Kommentare — für die Prüfung der Wörter. */
export function ohneLiterale(sql: string): string {
  return sql
    .replace(/'(?:[^']|'')*'/g, "''")
    .replace(/"(?:[^"]|"")*"/g, '""')
    .replace(/--[^\n]*/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ");
}

const VERBOTEN: [RegExp, string][] = [
  [/\b(insert|update|delete|drop|create|alter|truncate)\b/i, "Hier wird nur gelesen. Änderungen an den Daten gibt es als vorbereitete Schritte."],
  [/\breplace\s+into\b/i, "Hier wird nur gelesen. Änderungen an den Daten gibt es als vorbereitete Schritte."],
  [/\b(pragma|attach|detach|vacuum|reindex|analyze)\b/i, "Einstellungen und Verwaltung der Datenbank sind in diesem Feld gesperrt."],
  [/\brecursive\b/i, "Rekursive Abfragen sind in diesem Labor gesperrt — sie können endlos laufen."],
  [/\b(randomblob|zeroblob|load_extension)\s*\(/i, "Diese Funktion ist in diesem Labor gesperrt."],
];

/**
 * Prüft eine Abfrage, bevor sie SQLite erreicht: eine einzige Anweisung, die mit
 * SELECT (oder WITH) beginnt, ohne schreibende Wörter und mit höchstens sechs
 * Tabellennennungen. Gibt den Satz zurück, der dasteht, wenn sie nicht läuft —
 * oder nichts.
 */
export function pruefeAbfrage(sql: string, tabellen: string[]): string | null {
  const roh = sql.trim();
  if (roh === "") return "Das Feld ist leer.";
  if (roh.length > ABFRAGE_MAX) return `Die Abfrage ist länger als ${ABFRAGE_MAX} Zeichen.`;
  const text = ohneLiterale(roh).trim().replace(/;\s*$/, "");
  if (text.includes(";")) return "Nur eine Anweisung auf einmal — nach dem Strichpunkt steht noch etwas.";
  for (const [muster, satz] of VERBOTEN) if (muster.test(text)) return satz;
  if (!/^(select|with)\b/i.test(text)) return "Eine Abfrage beginnt mit SELECT.";
  const woerter = text.toLowerCase().match(/[a-z_][a-z0-9_]*/g) ?? [];
  const namen = new Set(tabellen.map((t) => t.toLowerCase()));
  if (woerter.filter((w) => namen.has(w)).length > NENNUNGEN_MAX) return `Höchstens ${NENNUNGEN_MAX} Tabellennennungen je Abfrage — sonst rechnet dein Browser unnötig lange.`;
  return null;
}

export type Ergebnis = { ok: true; spalten: string[]; zeilen: Wert[][]; mehr: boolean } | { ok: false; fehler: string };

/**
 * Stellt eine Abfrage — nur lesend. Die Verbindung steht solange auf „nur lesen“;
 * selbst eine Anweisung, die an der Prüfung der Wörter vorbeikäme, ändert nichts.
 * Gelesen werden höchstens 50 Zeilen.
 */
export function frage(db: Db, sql: string, tabellen: string[]): Ergebnis {
  const einwand = pruefeAbfrage(sql, tabellen);
  if (einwand) return { ok: false, fehler: einwand };
  db.run("PRAGMA query_only = ON;");
  let a: Anweisung | null = null;
  try {
    a = db.prepare(sql.trim());
    const spalten = a.getColumnNames();
    const zeilen: Wert[][] = [];
    let mehr = false;
    while (a.step()) {
      if (zeilen.length >= ZEILEN_MAX) {
        mehr = true;
        break;
      }
      zeilen.push(a.get());
    }
    return { ok: true, spalten, zeilen, mehr };
  } catch (e) {
    return { ok: false, fehler: alsFehler(e instanceof Error ? e.message : String(e)) };
  } finally {
    try {
      a?.free();
    } catch {
      // Eine Anweisung, die nicht mehr freizugeben ist, hält nichts mehr fest.
    }
    db.run("PRAGMA query_only = OFF;");
  }
}

// ——— Vorbereitete Änderungen ———

export interface Schritt {
  aenderung: Aenderung;
  ok: boolean;
  /** Wie viele Zeilen die Änderung berührt hat. */
  zeilen: number;
  fehler?: string;
}

/** Führt eine vorbereitete Änderung aus — alle ihre Anweisungen oder keine. */
export function wende(db: Db, aenderung: Aenderung): Schritt {
  db.run("BEGIN;");
  try {
    let zeilen = 0;
    for (const sql of aenderung.sql) {
      db.run(sql);
      zeilen += db.getRowsModified();
    }
    db.run("COMMIT;");
    return { aenderung, ok: true, zeilen };
  } catch (e) {
    try {
      db.run("ROLLBACK;");
    } catch {
      // Hat SQLite die Transaktion schon selbst beendet, ist nichts zurückzunehmen.
    }
    return { aenderung, ok: false, zeilen: 0, fehler: alsFehler(e instanceof Error ? e.message : String(e)) };
  }
}

// ——— Vergleich mit der Musterabfrage ———

const alsText = (w: Wert): string => (w === null ? "∅" : w instanceof Uint8Array ? `[${w.length} Bytes]` : String(w));
const schluessel = (z: Wert[]) => JSON.stringify(z.map((w) => (w instanceof Uint8Array ? Array.from(w) : w)));

export type Urteil = { gleich: true } | { gleich: false; grund: string };

/** Vergleicht zwei Ergebnisse: gleich viele Spalten, dieselben Zeilen — mit oder ohne Reihenfolge. Spaltennamen zählen nicht. */
export function vergleiche(ist: Ergebnis, soll: Ergebnis, reihenfolge: boolean): Urteil {
  if (!soll.ok) return { gleich: false, grund: "Die Musterabfrage läuft in diesem Stand nicht." };
  if (!ist.ok) return { gleich: false, grund: "Die Abfrage läuft noch nicht." };
  if (ist.spalten.length !== soll.spalten.length) return { gleich: false, grund: `Dein Ergebnis hat ${ist.spalten.length === 1 ? "eine Spalte" : `${ist.spalten.length} Spalten`}, gefragt ${soll.spalten.length === 1 ? "ist eine" : `sind ${soll.spalten.length}`}.` };
  if (ist.zeilen.length !== soll.zeilen.length) return { gleich: false, grund: `Dein Ergebnis hat ${ist.zeilen.length === 1 ? "eine Zeile" : `${ist.zeilen.length} Zeilen`}, gefragt ${soll.zeilen.length === 1 ? "ist eine" : `sind ${soll.zeilen.length}`}.` };
  const a = ist.zeilen.map(schluessel);
  const b = soll.zeilen.map(schluessel);
  if (reihenfolge) {
    const i = a.findIndex((z, n) => z !== b[n]);
    if (i < 0) return { gleich: true };
    const sortiert = [...a].sort().join("\n") === [...b].sort().join("\n");
    return { gleich: false, grund: sortiert ? "Es sind die richtigen Zeilen, aber in anderer Reihenfolge." : `Zeile ${i + 1} weicht ab.` };
  }
  return [...a].sort().join("\n") === [...b].sort().join("\n") ? { gleich: true } : { gleich: false, grund: "Die Zahl der Zeilen stimmt, aber nicht ihr Inhalt." };
}

// ——— Das Bild einer Lage ———

export interface Tabellenbild {
  tabelle: Tabelle;
  zeilen: Wert[][];
}

export interface Aufgabenbild {
  aufgabe: Aufgabe;
  soll: Ergebnis;
  /** `offen`: Noch keine Abfrage gelaufen. */
  urteil: "offen" | "richtig" | "anders";
  grund?: string;
}

export interface Bild {
  entwurf: Entwurf;
  lage: Lage;
  /** Die Tabellen, wie sie nach den Änderungen dastehen. */
  tabellen: Tabellenbild[];
  /** Die ausgeführten Änderungen mit ihrem Ausgang. */
  verlauf: Schritt[];
  /** Das Ergebnis der zuletzt ausgeführten Abfrage. */
  ergebnis: Ergebnis | null;
  aufgabe: Aufgabenbild | null;
}

/** Der Entwurf einer Lage — oder der erste. */
export const entwurfVon = (labor: Labor, id: string): Entwurf => labor.entwuerfe.find((e) => e.id === id) ?? labor.entwuerfe[0];

/**
 * Baut die Datenbank einer Lage auf, führt ihre Änderungen aus, liest die Tabellen,
 * stellt die zuletzt ausgeführte Abfrage und vergleicht sie mit der Aufgabe. Die
 * Verbindung wird am Ende geschlossen: Jede Lage ergibt ihr Bild aus dem Nichts.
 */
export function berechne(neu: () => Db, labor: Labor, lage: Lage, aufgabe?: Aufgabe | null): Bild {
  const entwurf = entwurfVon(labor, lage.entwurf);
  const namen = entwurf.tabellen.map((t) => t.name);
  const db = neu();
  try {
    baue(db, entwurf);
    const verlauf = lage.angewandt.flatMap((id) => {
      const a = entwurf.aenderungen.find((x) => x.id === id);
      return a ? [wende(db, a)] : [];
    });
    const tabellen = entwurf.tabellen.map((t) => ({ tabelle: t, zeilen: db.exec(`SELECT ${t.spalten.map((s) => s.name).join(", ")} FROM ${t.name};`)[0]?.values ?? [] }));
    const ergebnis = lage.gelaufen === null ? null : frage(db, lage.gelaufen, namen);
    let bild: Aufgabenbild | null = null;
    if (aufgabe) {
      const soll = frage(db, aufgabe.muster, namen);
      if (ergebnis === null) bild = { aufgabe, soll, urteil: "offen" };
      else {
        const u = vergleiche(ergebnis, soll, aufgabe.reihenfolge === true);
        bild = u.gleich ? { aufgabe, soll, urteil: "richtig" } : { aufgabe, soll, urteil: "anders", grund: u.grund };
      }
    }
    return { entwurf, lage, tabellen, verlauf, ergebnis, aufgabe: bild };
  } finally {
    db.close();
  }
}

// ——— Die Lage ———

/** Liest eine gespeicherte Lage — und fällt bei allem, was nicht passt, auf den ersten vorbereiteten Stand zurück. */
export function leseLage(labor: Labor, roh: unknown): Lage {
  const o = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : {};
  const entwurf = labor.entwuerfe.find((e) => e.id === o.entwurf);
  if (!entwurf) {
    const erste = labor.szenarien[0];
    return erste ? lageVon(erste) : { entwurf: labor.entwuerfe[0].id, angewandt: [], abfrage: "", gelaufen: null };
  }
  const ids = new Set(entwurf.aenderungen.map((a) => a.id));
  const angewandt: string[] = [];
  for (const id of Array.isArray(o.angewandt) ? o.angewandt : []) if (typeof id === "string" && ids.has(id) && !angewandt.includes(id)) angewandt.push(id);
  return {
    entwurf: entwurf.id,
    angewandt,
    abfrage: typeof o.abfrage === "string" ? o.abfrage.slice(0, ABFRAGE_MAX) : "",
    gelaufen: typeof o.gelaufen === "string" ? o.gelaufen.slice(0, ABFRAGE_MAX) : null,
  };
}

export const lageVon = (v: Lage): Lage => ({ entwurf: v.entwurf, angewandt: [...v.angewandt], abfrage: v.abfrage, gelaufen: v.gelaufen });
export const gleicheLage = (a: Lage, b: Lage): boolean => JSON.stringify(lageVon(a)) === JSON.stringify(lageVon(b));
export const erkenne = (labor: Labor, lage: Lage): Vorgabe | null => labor.szenarien.find((v) => gleicheLage(v, lage)) ?? null;

// ——— Das Protokoll ———

const zelleMd = (t: string) => t.replace(/\|/g, "/").replace(/\s*\n\s*/g, " ");

/** Ein Ergebnis als Markdown-Tabelle — oder der Satz, warum es keines gibt. */
export function alsTabelle(e: Ergebnis): string[] {
  if (!e.ok) return [e.fehler];
  if (e.zeilen.length === 0) return ["Keine Zeile."];
  const z = [`| ${e.spalten.map(zelleMd).join(" | ")} |`, `| ${e.spalten.map(() => "---").join(" | ")} |`, ...e.zeilen.map((r) => `| ${r.map((w) => zelleMd(alsText(w))).join(" | ")} |`)];
  if (e.mehr) z.push("", `Gezeigt sind die ersten ${ZEILEN_MAX} Zeilen.`);
  return z;
}

/** Ein Wert, wie er in einer Zelle steht. */
export const alsZelle = alsText;

/** Das Protokoll als Markdown: Entwurf und Schema, die Änderungen mit ihrem Ausgang, die Tabellen, die letzte Abfrage mit Ergebnis, die Aufgabe. */
export function alsProtokoll(a: { titel: string; bild: Bild; hinweise: string[]; datum: string }): string {
  const b = a.bild;
  const z: string[] = [`# ${a.titel}`, "", `Stand vom ${a.datum} · Entwurf: ${b.entwurf.titel}`, "", "## Schema", "", "```sql", ...b.entwurf.tabellen.flatMap((t, i) => (i === 0 ? [alsSchema(t)] : ["", alsSchema(t)])), "```", "", "## Ausgeführte Änderungen", ""];
  if (b.verlauf.length === 0) z.push("Keine.");
  b.verlauf.forEach((s, i) => {
    z.push(`${i + 1}. **${s.aenderung.titel}** — ${s.ok ? (s.zeilen === 1 ? "eine Zeile berührt" : `${s.zeilen} Zeilen berührt`) : `abgelehnt: ${s.fehler}`}`, "", "   ```sql", ...s.aenderung.sql.map((x) => `   ${x}`), "   ```");
  });
  z.push("", "## Die Tabellen danach");
  for (const t of b.tabellen) z.push("", `### ${t.tabelle.name}`, "", ...alsTabelle({ ok: true, spalten: t.tabelle.spalten.map((s) => s.name), zeilen: t.zeilen, mehr: false }));
  z.push("", "## Die letzte Abfrage", "");
  if (b.lage.gelaufen === null || b.ergebnis === null) z.push("Noch keine ausgeführt.");
  else z.push("```sql", b.lage.gelaufen.trim(), "```", "", ...alsTabelle(b.ergebnis));
  if (b.aufgabe) {
    z.push("", "## Aufgabe", "", b.aufgabe.aufgabe.frage, "");
    z.push(b.aufgabe.urteil === "richtig" ? "Das Ergebnis der Abfrage ist das gefragte." : b.aufgabe.urteil === "offen" ? "Noch keine Abfrage ausgeführt." : `Das Ergebnis ist noch nicht das gefragte. ${b.aufgabe.grund ?? ""}`.trim());
  }
  if (a.hinweise.length) z.push("", "## Hinweise", "", ...a.hinweise.map((h) => `- ${h}`));
  z.push("");
  return z.join("\n");
}

// ——— Prüfung der Lektionsdatei ———

const NAME = /^[a-z][a-z0-9_]{0,29}$/;
const SCHREIBT = /^\s*(insert\s+into|update|delete\s+from)\b/i;

/**
 * Prüft die Beschreibung eines Labors, soweit das ohne Datenbank geht: Namen,
 * Schlüssel, Verweise, Zeilen, die Form der Änderungen und Abfragen. Ob eine
 * Abfrage wirklich läuft, zeigt erst der Test im Repository, der die Datenbank
 * aufbaut.
 */
export function pruefeDatenbank(labor: Labor, aufgaben: { entwurf: string; aufgabe: Aufgabe }[] = []): string[] {
  const f: string[] = [];
  const doppelte = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) !== i);
  for (const d of doppelte(labor.entwuerfe.map((e) => e.id))) f.push(`Den Entwurf „${d}“ gibt es zweimal.`);
  for (const d of doppelte(labor.szenarien.map((v) => v.id))) f.push(`Den vorbereiteten Stand „${d}“ gibt es zweimal.`);
  for (const e of labor.entwuerfe) {
    const wo = `Entwurf „${e.titel}“`;
    const namen = e.tabellen.map((t) => t.name);
    for (const d of doppelte(namen)) f.push(`${wo}: Die Tabelle „${d}“ gibt es zweimal.`);
    for (const d of doppelte(e.aenderungen.map((a) => a.id))) f.push(`${wo}: Die Änderung „${d}“ gibt es zweimal.`);
    for (const d of doppelte(e.abfragen.map((a) => a.id))) f.push(`${wo}: Die Abfrage „${d}“ gibt es zweimal.`);
    e.tabellen.forEach((t, nr) => {
      if (!NAME.test(t.name)) f.push(`${wo}: „${t.name}“ ist kein Tabellenname (Kleinbuchstaben, Ziffern, Unterstrich).`);
      for (const s of t.spalten) if (!NAME.test(s.name)) f.push(`${wo}, ${t.name}: „${s.name}“ ist kein Spaltenname.`);
      for (const d of doppelte(t.spalten.map((s) => s.name))) f.push(`${wo}, ${t.name}: Die Spalte „${d}“ gibt es zweimal.`);
      if (t.spalten.filter((s) => s.schluessel).length !== 1) f.push(`${wo}, ${t.name}: Eine Tabelle hat genau eine Schlüsselspalte.`);
      for (const s of t.spalten.filter((x) => x.verweis)) {
        const ziel = e.tabellen.slice(0, nr).find((x) => x.name === s.verweis!.tabelle);
        if (!ziel) f.push(`${wo}, ${t.name}.${s.name}: Der Verweis zeigt auf „${s.verweis!.tabelle}“ — diese Tabelle muss vorher stehen.`);
        else if (!ziel.spalten.some((x) => x.name === s.verweis!.spalte && x.schluessel)) f.push(`${wo}, ${t.name}.${s.name}: Ein Verweis zeigt auf die Schlüsselspalte der anderen Tabelle.`);
      }
      t.zeilen.forEach((z, i) => {
        if (z.length !== t.spalten.length) return void f.push(`${wo}, ${t.name}: Zeile ${i + 1} hat ${z.length} Werte, die Tabelle hat ${t.spalten.length} Spalten.`);
        z.forEach((w, j) => {
          const s = t.spalten[j];
          if (w === null) {
            if (!s.leer || s.schluessel) f.push(`${wo}, ${t.name}: Zeile ${i + 1}, „${s.name}“ darf nicht leer sein.`);
          } else if ((s.typ === "zahl") !== (typeof w === "number")) f.push(`${wo}, ${t.name}: Zeile ${i + 1}, „${s.name}“ ist ${s.typ === "zahl" ? "keine Zahl" : "kein Text"}.`);
        });
      });
    });
    for (const a of e.aenderungen) for (const sql of a.sql) if (!SCHREIBT.test(sql) || ohneLiterale(sql).trim().replace(/;\s*$/, "").includes(";")) f.push(`${wo}, Änderung „${a.titel}“: Jede Anweisung ist ein einzelnes INSERT, UPDATE oder DELETE.`);
    for (const a of e.abfragen) {
      const einwand = pruefeAbfrage(a.sql, namen);
      if (einwand) f.push(`${wo}, Abfrage „${a.titel}“: ${einwand}`);
    }
  }
  for (const { entwurf, aufgabe } of aufgaben) {
    const e = labor.entwuerfe.find((x) => x.id === entwurf);
    if (!e) f.push(`Eine Aufgabe nennt den Entwurf „${entwurf}“ — den gibt es nicht.`);
    else {
      const einwand = pruefeAbfrage(aufgabe.muster, e.tabellen.map((t) => t.name));
      if (einwand) f.push(`Aufgabe „${aufgabe.frage}“: Die Musterabfrage läuft nicht durch die Prüfung — ${einwand}`);
    }
  }
  for (const v of labor.szenarien) {
    const e = labor.entwuerfe.find((x) => x.id === v.entwurf);
    if (!e) {
      f.push(`Stand „${v.titel}“: Den Entwurf „${v.entwurf}“ gibt es nicht.`);
      continue;
    }
    for (const id of v.angewandt) if (!e.aenderungen.some((a) => a.id === id)) f.push(`Stand „${v.titel}“: Die Änderung „${id}“ gibt es in diesem Entwurf nicht.`);
    if (doppelte(v.angewandt).length) f.push(`Stand „${v.titel}“: Eine Änderung steht zweimal da.`);
    if (v.abfrage.length > ABFRAGE_MAX || (v.gelaufen ?? "").length > ABFRAGE_MAX) f.push(`Stand „${v.titel}“: Eine Abfrage ist länger als ${ABFRAGE_MAX} Zeichen.`);
  }
  for (let i = 0; i < labor.szenarien.length; i++) for (let j = i + 1; j < labor.szenarien.length; j++) if (gleicheLage(labor.szenarien[i], labor.szenarien[j])) f.push(`Die Stände „${labor.szenarien[i].titel}“ und „${labor.szenarien[j].titel}“ sind derselbe.`);
  return f;
}
