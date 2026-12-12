/**
 * Tests für das Datenbank-Labor — mit echtem SQLite.
 *
 * Eigene Datei, weil SQLite (sql.js) erst nach einem asynchronen Start bereitsteht;
 * die übrigen Tests der Learning Engine laufen ohne. `npm run test:lernen` führt
 * beide Dateien nacheinander aus.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { ABFRAGE_MAX, NENNUNGEN_MAX, ZEILEN_MAX, alsEinfuegen, alsLiteral, alsProtokoll, alsSchema, baue, berechne, entwurfVon, erkenne, frage, lageVon, leseLage, pruefeAbfrage, pruefeDatenbank, vergleiche, wende, type Aufgabe, type Db, type Entwurf, type Ergebnis, type Labor } from "../src/lib/akademie/lernen/datenbank";
import { leseLektion, type Lektionsinhalt } from "../src/lib/akademie/lernen/schema";

type Sqlite = { Database: new () => Db };
// sql.js bringt keine Typen mit; gebraucht wird nur der Start und die Klasse der Datenbank.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const initSqlJs = require("sql.js") as () => Promise<Sqlite>;

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (fehler) {
    console.error(`  ✗ ${name}`);
    throw fehler;
  }
}

const WURZEL = process.cwd();
const ORDNER = path.join(WURZEL, "content", "akademie", "lektionen");
type Datenbanklektion = Extract<Lektionsinhalt, { template: "datenbank" }>;

function lektion(kennung: string): Datenbanklektion {
  const gelesen = leseLektion(JSON.parse(readFileSync(path.join(ORDNER, `${kennung}.json`), "utf8")));
  if (!gelesen.ok) throw new Error(`${kennung} ist ungültig: ${gelesen.fehler.map((f) => `${f.pfad}: ${f.text}`).join(" | ")}`);
  assert.equal(gelesen.lektion.template, "datenbank");
  return gelesen.lektion as Datenbanklektion;
}

const PROBE: Entwurf = {
  id: "p",
  titel: "Probe",
  beschreibung: "Zwei Tabellen für die Tests der Engine.",
  tabellen: [
    { name: "kunden", titel: "Kunden", spalten: [{ name: "id", typ: "text", schluessel: true }, { name: "ort", typ: "text", leer: true }], zeilen: [["K1", "Bonn"], ["K2", null]] },
    { name: "auftraege", titel: "Aufträge", spalten: [{ name: "nr", typ: "zahl", schluessel: true }, { name: "kunde_id", typ: "text", verweis: { tabelle: "kunden", spalte: "id" } }, { name: "betrag", typ: "zahl" }], zeilen: [[1, "K1", 40], [2, "K1", 60]] },
  ],
  aenderungen: [
    { id: "neu", titel: "Auftrag für K2", beschreibung: "Ein dritter Auftrag.", sql: ["INSERT INTO auftraege (nr, kunde_id, betrag) VALUES (3, 'K2', 25);"] },
    { id: "halb", titel: "Erst richtig, dann falsch", beschreibung: "Die zweite Anweisung scheitert.", sql: ["UPDATE kunden SET ort = 'Köln' WHERE id = 'K2';", "INSERT INTO auftraege (nr, kunde_id, betrag) VALUES (4, 'K9', 10);"], scheitert: true },
  ],
  abfragen: [{ id: "alle", titel: "Alle", sql: "SELECT * FROM kunden;" }],
};
const PROBELABOR: Labor = { entwuerfe: [PROBE], szenarien: [{ id: "a", titel: "A", beschreibung: "Anfang.", entwurf: "p", angewandt: [], abfrage: "SELECT * FROM kunden;", gelaufen: null }] };

void (async () => {
  const sqlite = await initSqlJs();
  const neu = () => new sqlite.Database();
  const namen = PROBE.tabellen.map((t) => t.name);

  console.log("\nDatenbank-Labor — mit SQLite");

  test("Die Dateien unter public sind die des installierten Pakets — Byte für Byte, mit Lizenz", () => {
    const paket = path.join(WURZEL, "node_modules", "sql.js");
    const oeffentlich = path.join(WURZEL, "public", "akademie", "sqlite");
    for (const d of ["sql-wasm.js", "sql-wasm.wasm"]) assert.ok(readFileSync(path.join(oeffentlich, d)).equals(readFileSync(path.join(paket, "dist", d))), `${d} weicht vom Paket ab`);
    assert.ok(readFileSync(path.join(oeffentlich, "LICENSE")).equals(readFileSync(path.join(paket, "LICENSE"))));
    const stand = JSON.parse(readFileSync(path.join(oeffentlich, "herkunft.json"), "utf8")) as { paket: string; version: string; lizenz: string };
    const installiert = JSON.parse(readFileSync(path.join(paket, "package.json"), "utf8")) as { version: string; license: string };
    assert.deepEqual([stand.paket, stand.version, stand.lizenz], ["sql.js", installiert.version, installiert.license]);
    // Sonst liegt dort nichts: kein zweiter Motor, keine Daten.
    assert.deepEqual(readdirSync(oeffentlich).sort(), ["LICENSE", "herkunft.json", "sql-wasm.js", "sql-wasm.wasm"]);
  });

  test("Aufbau: Die Tabellen entstehen aus ihrem Schema; der Verweis wird von der Datenbank geprüft", () => {
    const db = neu();
    try {
      baue(db, PROBE);
      assert.deepEqual(db.exec("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")[0].values, [["auftraege"], ["kunden"]]);
      assert.deepEqual(db.exec("SELECT * FROM auftraege")[0].values, [[1, "K1", 40], [2, "K1", 60]]);
      assert.deepEqual(db.exec("SELECT ort FROM kunden WHERE id = 'K2'")[0].values, [[null]]);
      // Ein Auftrag für einen Kunden, den es nicht gibt, wird abgelehnt — und ein doppelter Schlüssel auch.
      assert.throws(() => db.run("INSERT INTO auftraege VALUES (9, 'K9', 1)"), /FOREIGN KEY constraint failed/);
      assert.throws(() => db.run("INSERT INTO kunden VALUES ('K1', 'Ulm')"), /UNIQUE constraint failed: kunden\.id/);
      assert.throws(() => db.run("INSERT INTO auftraege VALUES (9, 'K1', NULL)"), /NOT NULL constraint failed: auftraege\.betrag/);
    } finally {
      db.close();
    }
  });

  test("Abfragen: SQLite rechnet, gelesen wird nur — auch wenn eine Anweisung an der Wortprüfung vorbeikäme", () => {
    const db = neu();
    try {
      baue(db, PROBE);
      assert.deepEqual(frage(db, "SELECT k.id, sum(a.betrag) AS summe FROM kunden k JOIN auftraege a ON a.kunde_id = k.id GROUP BY k.id;", namen), { ok: true, spalten: ["id", "summe"], zeilen: [["K1", 100]], mehr: false });
      assert.deepEqual(frage(db, "SELECT id FROM kunden WHERE ort IS NULL", namen), { ok: true, spalten: ["id"], zeilen: [["K2"]], mehr: false });
      // Fehler von SQLite stehen als deutscher Satz da, mit der Meldung im Wortlaut.
      const spalte = frage(db, "SELECT nix FROM kunden", namen);
      assert.ok(!spalte.ok && spalte.fehler === "Die Spalte „nix“ gibt es nicht — oder sie gehört zu einer Tabelle, die nach FROM nicht genannt ist. (SQLite: no such column: nix)");
      const tabelle = frage(db, "SELECT * FROM gibtsnicht", namen);
      assert.ok(!tabelle.ok && /Die Tabelle „gibtsnicht“ gibt es in diesem Entwurf nicht\. \(SQLite: no such table: gibtsnicht\)/.test(tabelle.fehler));
      const syntax = frage(db, "SELECT * FORM kunden", namen);
      assert.ok(!syntax.ok && /^SQLite versteht die Abfrage nicht\. Der Fehler liegt bei „[^“]+“ oder kurz davor\. \(SQLite: near "[^"]+": syntax error\)$/.test(syntax.fehler), syntax.ok ? "" : syntax.fehler);
      const doppelt = frage(db, "SELECT id FROM kunden a JOIN kunden b ON 1", namen);
      assert.ok(!doppelt.ok && /Die Spalte „id“ gibt es in mehreren Tabellen/.test(doppelt.fehler));
      // Schreibende Wörter erreichen SQLite nicht.
      const schreibt = frage(db, "DELETE FROM auftraege", namen);
      assert.ok(!schreibt.ok && schreibt.fehler.startsWith("Hier wird nur gelesen."));
      // Und die Verbindung selbst steht beim Fragen auf „nur lesen“ — danach nicht mehr.
      db.run("PRAGMA query_only = ON;");
      assert.throws(() => db.run("DELETE FROM auftraege"), /readonly database/);
      db.run("PRAGMA query_only = OFF;");
      frage(db, "SELECT 1", namen);
      db.run("INSERT INTO auftraege VALUES (5, 'K2', 1)");
      assert.equal(db.exec("SELECT count(*) FROM auftraege")[0].values[0][0], 3);
      // Nach einem Fehler in der Abfrage ist die Verbindung wieder beschreibbar.
      frage(db, "SELECT nix FROM kunden", namen);
      db.run("DELETE FROM auftraege WHERE nr = 5");
      // Höchstens 50 Zeilen: Der Rest wird nicht gelesen, und das steht da.
      const viele = frage(db, "SELECT a.nr FROM auftraege a, auftraege b, auftraege c, auftraege d, auftraege e, auftraege f", namen);
      assert.ok(viele.ok && viele.zeilen.length === ZEILEN_MAX && viele.mehr);
    } finally {
      db.close();
    }
  });

  test("Änderungen: alle Anweisungen oder keine — scheitert die zweite, ist auch die erste zurückgenommen", () => {
    const db = neu();
    try {
      baue(db, PROBE);
      const gut = wende(db, PROBE.aenderungen[0]);
      assert.deepEqual([gut.ok, gut.zeilen, gut.fehler], [true, 1, undefined]);
      const halb = wende(db, PROBE.aenderungen[1]);
      assert.deepEqual([halb.ok, halb.zeilen], [false, 0]);
      assert.equal(halb.fehler, "Die Datenbank lehnt das ab: Der Verweis zeigt auf einen Eintrag, den es nicht gibt. (SQLite: FOREIGN KEY constraint failed)");
      assert.deepEqual(db.exec("SELECT ort FROM kunden WHERE id = 'K2'")[0].values, [[null]]);
      assert.equal(db.exec("SELECT count(*) FROM auftraege")[0].values[0][0], 3);
      // Danach lässt sich weiterarbeiten: keine offene Transaktion.
      db.run("INSERT INTO auftraege VALUES (7, 'K1', 5)");
    } finally {
      db.close();
    }
  });

  test("Das Bild einer Lage entsteht jedes Mal aus dem Nichts — gleiche Lage, gleiches Bild; die Aufgabe misst am Ergebnis der Musterabfrage", () => {
    const aufgabe: Aufgabe = { frage: "Zeig je Kunde die Summe seiner Aufträge.", muster: "SELECT kunde_id, sum(betrag) FROM auftraege GROUP BY kunde_id;", reihenfolge: false };
    const lage = { entwurf: "p", angewandt: ["neu", "halb"], abfrage: "", gelaufen: "SELECT k.id, sum(a.betrag) AS summe FROM kunden k JOIN auftraege a ON a.kunde_id = k.id GROUP BY k.id ORDER BY k.id DESC" };
    const a = berechne(neu, PROBELABOR, lage, aufgabe);
    assert.deepEqual(a.verlauf.map((s) => [s.aenderung.id, s.ok, s.zeilen]), [["neu", true, 1], ["halb", false, 0]]);
    assert.deepEqual(a.tabellen.map((t) => [t.tabelle.name, t.zeilen.length]), [["kunden", 2], ["auftraege", 3]]);
    // Anderer Wortlaut, andere Spaltennamen, andere Reihenfolge — dasselbe Ergebnis: richtig.
    assert.deepEqual([a.aufgabe?.urteil, a.ergebnis], ["richtig", { ok: true, spalten: ["id", "summe"], zeilen: [["K2", 25], ["K1", 100]], mehr: false }]);
    assert.deepEqual(JSON.stringify(berechne(neu, PROBELABOR, lage, aufgabe)), JSON.stringify(a));
    // Zählt die Reihenfolge, ist dasselbe Ergebnis „anders“ — mit dem Grund.
    const geordnet = berechne(neu, PROBELABOR, lage, { ...aufgabe, muster: "SELECT kunde_id, sum(betrag) FROM auftraege GROUP BY kunde_id ORDER BY kunde_id;", reihenfolge: true }).aufgabe!;
    assert.deepEqual([geordnet.urteil, geordnet.grund], ["anders", "Es sind die richtigen Zeilen, aber in anderer Reihenfolge."]);
    // Ohne ausgeführte Abfrage ist die Aufgabe offen; ohne die Änderung hat das Ergebnis eine Zeile weniger.
    assert.equal(berechne(neu, PROBELABOR, { ...lage, gelaufen: null }, aufgabe).aufgabe?.urteil, "offen");
    assert.deepEqual(berechne(neu, PROBELABOR, { ...lage, angewandt: [] }, aufgabe).aufgabe?.soll, { ok: true, spalten: ["kunde_id", "sum(betrag)"], zeilen: [["K1", 100]], mehr: false });
    const spalten = berechne(neu, PROBELABOR, { ...lage, gelaufen: "SELECT * FROM auftraege" }, aufgabe).aufgabe!;
    assert.deepEqual([spalten.urteil, spalten.grund], ["anders", "Dein Ergebnis hat 3 Spalten, gefragt sind 2."]);
    // Das Protokoll nennt Schema, Änderungen mit Ausgang, Tabellen, Abfrage und Urteil.
    const protokoll = alsProtokoll({ titel: "Probe", bild: a, hinweise: ["Nur eine Übung."], datum: "2026-12-12" });
    assert.match(protokoll, /^# Probe\n\nStand vom 2026-12-12 · Entwurf: Probe\n\n## Schema\n\n```sql\nCREATE TABLE kunden \(\n  id TEXT PRIMARY KEY,\n  ort TEXT\n\);\n\nCREATE TABLE auftraege \(/);
    assert.match(protokoll, /1\. \*\*Auftrag für K2\*\* — eine Zeile berührt[\s\S]*2\. \*\*Erst richtig, dann falsch\*\* — abgelehnt: Die Datenbank lehnt das ab/);
    assert.match(protokoll, /### kunden\n\n\| id \| ort \|\n\| --- \| --- \|\n\| K1 \| Bonn \|\n\| K2 \| ∅ \|/);
    assert.match(protokoll, /## Die letzte Abfrage\n\n```sql\nSELECT k\.id[\s\S]*\| K2 \| 25 \|\n\| K1 \| 100 \|\n\n## Aufgabe\n\nZeig je Kunde die Summe seiner Aufträge\.\n\nDas Ergebnis der Abfrage ist das gefragte\.\n\n## Hinweise\n\n- Nur eine Übung\.\n$/);
  });

  test("Vor SQLite: eine Anweisung, die mit SELECT beginnt, ohne schreibende Wörter, mit höchstens sechs Tabellennennungen", () => {
    const ok = (sql: string) => assert.equal(pruefeAbfrage(sql, namen), null, sql);
    const nein = (sql: string, muster: RegExp) => assert.match(pruefeAbfrage(sql, namen) ?? "", muster, sql);
    ok("SELECT * FROM kunden;");
    ok("  select id from kunden where ort = 'Bonn; DROP TABLE x' -- Kommentar mit ; und delete");
    ok("WITH k AS (SELECT id FROM kunden) SELECT * FROM k");
    ok("SELECT replace(ort, 'B', 'b') AS \"update\" FROM kunden /* insert steht nur im Kommentar */");
    nein("", /Das Feld ist leer/);
    nein("x".repeat(ABFRAGE_MAX + 1), /länger als 800 Zeichen/);
    nein("SELECT 1; SELECT 2", /Nur eine Anweisung auf einmal/);
    nein("UPDATE kunden SET ort = 'x'", /Hier wird nur gelesen/);
    nein("SELECT * FROM kunden WHERE id IN (DELETE FROM kunden)", /Hier wird nur gelesen/);
    nein("REPLACE INTO kunden VALUES ('K1', 'x')", /Hier wird nur gelesen/);
    nein("PRAGMA foreign_keys = OFF", /gesperrt/);
    nein("ATTACH DATABASE 'x' AS y", /gesperrt/);
    nein("WITH RECURSIVE r(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM r) SELECT * FROM r", /Rekursive Abfragen sind in diesem Labor gesperrt/);
    nein("SELECT zeroblob(1000000000)", /Diese Funktion ist in diesem Labor gesperrt/);
    nein("EXPLAIN SELECT 1", /Eine Abfrage beginnt mit SELECT/);
    nein(`SELECT 1 FROM ${Array.from({ length: NENNUNGEN_MAX + 1 }, () => "kunden").join(", ")}`, /Höchstens 6 Tabellennennungen/);
    ok(`SELECT 1 FROM ${Array.from({ length: NENNUNGEN_MAX }, (_, i) => `kunden k${i}`).join(", ")}`);
    // Schema und Zeilen als Anweisungen; ein Apostroph im Wert wird verdoppelt.
    assert.equal(alsSchema(PROBE.tabellen[1]), "CREATE TABLE auftraege (\n  nr INTEGER PRIMARY KEY,\n  kunde_id TEXT NOT NULL REFERENCES kunden(id),\n  betrag INTEGER NOT NULL\n);");
    assert.deepEqual(alsEinfuegen(PROBE.tabellen[0]), ["INSERT INTO kunden (id, ort) VALUES ('K1', 'Bonn');", "INSERT INTO kunden (id, ort) VALUES ('K2', NULL);"]);
    assert.deepEqual([alsLiteral("O'Brien"), alsLiteral(7), alsLiteral(null)], ["'O''Brien'", "7", "NULL"]);
    // Der Vergleich zweier Ergebnisse: Spaltennamen zählen nicht, die Reihenfolge nur auf Wunsch.
    const e = (zeilen: (string | number | null)[][], spalten = ["a", "b"]): Ergebnis => ({ ok: true, spalten, zeilen, mehr: false });
    assert.deepEqual(vergleiche(e([[1, "x"], [2, null]], ["p", "q"]), e([[2, null], [1, "x"]]), false), { gleich: true });
    assert.deepEqual(vergleiche(e([[1, "x"], [2, null]]), e([[2, null], [1, "x"]]), true), { gleich: false, grund: "Es sind die richtigen Zeilen, aber in anderer Reihenfolge." });
    assert.deepEqual(vergleiche(e([[1, "x"], [2, "y"]]), e([[1, "x"], [2, "z"]]), true), { gleich: false, grund: "Zeile 2 weicht ab." });
    assert.deepEqual(vergleiche(e([[1, "x"]]), e([[1, "x"], [2, "z"]]), false), { gleich: false, grund: "Dein Ergebnis hat eine Zeile, gefragt sind 2." });
    assert.deepEqual(vergleiche(e([[1]], ["a"]), e([[1, "x"]]), false), { gleich: false, grund: "Dein Ergebnis hat eine Spalte, gefragt sind 2." });
    assert.deepEqual(vergleiche(e([[1, "1"]]), e([[1, 1]]), false), { gleich: false, grund: "Die Zahl der Zeilen stimmt, aber nicht ihr Inhalt." });
    assert.deepEqual(vergleiche({ ok: false, fehler: "x" }, e([]), false), { gleich: false, grund: "Die Abfrage läuft noch nicht." });
    // Die Lage: Unsinn fällt auf den ersten Stand zurück; unbekannte und doppelte Änderungen fallen weg.
    assert.deepEqual(leseLage(PROBELABOR, null), lageVon(PROBELABOR.szenarien[0]));
    assert.deepEqual(leseLage(PROBELABOR, { entwurf: "p", angewandt: ["neu", "weg", "neu", 7], abfrage: 5, gelaufen: "SELECT 1" }), { entwurf: "p", angewandt: ["neu"], abfrage: "", gelaufen: "SELECT 1" });
    assert.equal(erkenne(PROBELABOR, lageVon(PROBELABOR.szenarien[0]))?.id, "a");
    assert.equal(erkenne(PROBELABOR, { ...lageVon(PROBELABOR.szenarien[0]), angewandt: ["neu"] }), null);
  });

  test("Abgelehnt wird, was keine Datenbank ergibt — zwei Schlüssel, ein Verweis ins Leere, eine Zeile mit falschen Werten, eine Änderung, die keine ist", () => {
    const mit = (aendere: (e: Entwurf) => Entwurf, rest: Partial<Labor> = {}): string => pruefeDatenbank({ ...PROBELABOR, entwuerfe: [aendere(PROBE)], ...rest }).join(" ");
    const tabelle = (nr: number, aendere: (t: Entwurf["tabellen"][number]) => Entwurf["tabellen"][number]) => (e: Entwurf): Entwurf => ({ ...e, tabellen: e.tabellen.map((t, i) => (i === nr ? aendere(t) : t)) });
    assert.deepEqual(pruefeDatenbank(PROBELABOR), []);
    assert.match(mit(tabelle(0, (t) => ({ ...t, spalten: t.spalten.map((s) => ({ ...s, schluessel: true })) }))), /kunden: Eine Tabelle hat genau eine Schlüsselspalte/);
    assert.match(mit(tabelle(0, (t) => ({ ...t, name: "Kunden" }))), /„Kunden“ ist kein Tabellenname/);
    assert.match(mit(tabelle(1, (t) => ({ ...t, spalten: t.spalten.map((s) => (s.verweis ? { ...s, verweis: { tabelle: "weg", spalte: "id" } } : s)) }))), /Der Verweis zeigt auf „weg“ — diese Tabelle muss vorher stehen/);
    assert.match(mit(tabelle(1, (t) => ({ ...t, spalten: t.spalten.map((s) => (s.verweis ? { ...s, verweis: { tabelle: "kunden", spalte: "ort" } } : s)) }))), /Ein Verweis zeigt auf die Schlüsselspalte der anderen Tabelle/);
    assert.match(mit((e) => ({ ...e, tabellen: [e.tabellen[1], e.tabellen[0]] })), /diese Tabelle muss vorher stehen/);
    assert.match(mit(tabelle(1, (t) => ({ ...t, zeilen: [[1, "K1"]] }))), /Zeile 1 hat 2 Werte, die Tabelle hat 3 Spalten/);
    assert.match(mit(tabelle(1, (t) => ({ ...t, zeilen: [[1, "K1", "vierzig"]] }))), /Zeile 1, „betrag“ ist keine Zahl/);
    assert.match(mit(tabelle(1, (t) => ({ ...t, zeilen: [[1, null, 40]] }))), /Zeile 1, „kunde_id“ darf nicht leer sein/);
    assert.match(mit((e) => ({ ...e, aenderungen: [{ ...e.aenderungen[0], sql: ["SELECT 1;"] }] })), /Jede Anweisung ist ein einzelnes INSERT, UPDATE oder DELETE/);
    assert.match(mit((e) => ({ ...e, aenderungen: [{ ...e.aenderungen[0], sql: ["DELETE FROM kunden; DELETE FROM auftraege;"] }] })), /Jede Anweisung ist ein einzelnes INSERT, UPDATE oder DELETE/);
    assert.match(mit((e) => ({ ...e, abfragen: [{ id: "x", titel: "Schreibt", sql: "DELETE FROM kunden" }] })), /Abfrage „Schreibt“: Hier wird nur gelesen/);
    assert.match(pruefeDatenbank(PROBELABOR, [{ entwurf: "p", aufgabe: { frage: "Was auch immer hier steht", muster: "DROP TABLE kunden" } }]).join(" "), /Die Musterabfrage läuft nicht durch die Prüfung/);
    assert.match(pruefeDatenbank(PROBELABOR, [{ entwurf: "weg", aufgabe: { frage: "Was auch immer hier steht", muster: "SELECT 1" } }]).join(" "), /Eine Aufgabe nennt den Entwurf „weg“/);
    const stand = PROBELABOR.szenarien[0];
    assert.match(mit((e) => e, { szenarien: [{ ...stand, entwurf: "weg" }] }), /Stand „A“: Den Entwurf „weg“ gibt es nicht/);
    assert.match(mit((e) => e, { szenarien: [{ ...stand, angewandt: ["gibtsnicht"] }] }), /Die Änderung „gibtsnicht“ gibt es in diesem Entwurf nicht/);
    assert.match(mit((e) => e, { szenarien: [stand, { ...stand, id: "b", titel: "B" }] }), /Die Stände „A“ und „B“ sind derselbe/);
  });

  console.log("\nLektion 12.07 — Datenbank-Labor");

  test("Lektion 12.07: In einer Tabelle ist der alte Status weg; in zwei Tabellen hat A17 zwei Ereignisse, und der Stand kommt aus dem jüngsten gültigen", () => {
    const l = lektion("12.07");
    const m = l.content;
    const labor = m as Labor;
    const stand = (id: string) => labor.szenarien.find((v) => v.id === id)!;
    const schritt = (id: string) => m.schritte.find((s) => s.id === id)!;
    const bild = (id: string, aufgabe?: Aufgabe) => berechne(neu, labor, stand(id), aufgabe);
    const zeilen = (id: string) => {
      const e = bild(id).ergebnis;
      return e && e.ok ? e.zeilen : null;
    };
    // Die Fallkarte der Mappe steht im Einstieg; der Anfang ist der erste Entwurf mit beiden Anfragen aus dem Praxisfall.
    const einstieg = l.sections.find((s) => s.type === "intro");
    assert.ok(einstieg && "problem" in einstieg && einstieg.problem === "„A17 wird zweimal bearbeitet. Der alte Status soll nachvollziehbar bleiben.“");
    assert.deepEqual(zeilen("eine"), [["A17", "T1", 12, null, "neu"], ["A18", "T2", 8, "Berlin", "prüfbereit"]]);
    // Eine Tabelle: Nach zwei Bearbeitungen steht „prüfbereit“ da. „Ort fehlt“ kommt in der ganzen Datenbank nicht mehr vor.
    const weg = bild("ueberschrieben");
    assert.deepEqual([weg.verlauf.map((s) => [s.ok, s.zeilen]), zeilen("ueberschrieben")], [[[true, 1], [true, 1]], [["A17", "Bonn", "prüfbereit"]]]);
    assert.ok(!JSON.stringify(weg.tabellen).includes("Ort fehlt"));
    // Zwei Tabellen: Die Anfrage hat keinen Status mehr; am Anfang gibt es ein Ereignis, und keines für A17.
    const zwei = bild("zwei");
    assert.deepEqual(zwei.entwurf.tabellen.map((t) => [t.name, t.spalten.map((s) => s.name)]), [["anfragen", ["id", "team_id", "gaeste", "ort"]], ["ereignisse", ["nr", "anfrage_id", "zeitpunkt", "status", "gueltig"]]]);
    assert.deepEqual(zwei.tabellen[1].zeilen, [[1, "A18", "2026-05-04 10:30", "prüfbereit", 1]]);
    assert.match(alsSchema(zwei.entwurf.tabellen[1]), /anfrage_id TEXT NOT NULL REFERENCES anfragen\(id\)/);
    // Die Musterlösung, Satz eins und zwei: A17 hat zwei Ereignisse mit Zeitpunkt und neuem Status; der Verlauf bleibt erhalten.
    const verlauf = bild("verlauf", schritt("verlauf").aufgabe);
    assert.deepEqual(zeilen("verlauf"), [["2026-05-05 14:00", "Ort fehlt"], ["2026-05-06 11:20", "prüfbereit"]]);
    assert.deepEqual([verlauf.aufgabe?.urteil, verlauf.verlauf.map((s) => [s.aenderung.id, s.ok, s.zeilen])], ["richtig", [["z1", true, 1], ["z2", true, 2]]]);
    assert.deepEqual(verlauf.tabellen[0].zeilen[0], ["A17", "T1", 12, "Bonn"]);
    assert.equal(schritt("verlauf").aufgabe?.reihenfolge, true);
    // Verbinden über die ID: zu jedem der drei Ereignisse die Gästezahl seiner Anfrage.
    const verbunden = berechne(neu, labor, { ...stand("verlauf"), gelaufen: schritt("zwei").aufgabe!.muster }, schritt("zwei").aufgabe);
    assert.equal(verbunden.aufgabe?.urteil, "richtig");
    // Die Reihenfolge der Zeilen ist bei einer Verbindung ohne ORDER BY nicht zugesagt — verglichen wird sortiert.
    assert.deepEqual(verbunden.ergebnis && verbunden.ergebnis.ok ? [verbunden.ergebnis.spalten, [...verbunden.ergebnis.zeilen].sort((x, y) => String(x[2]).localeCompare(String(y[2])))] : null, [["id", "gaeste", "zeitpunkt", "status"], [["A18", 8, "2026-05-04 10:30", "prüfbereit"], ["A17", 12, "2026-05-05 14:00", "Ort fehlt"], ["A17", 12, "2026-05-06 11:20", "prüfbereit"]]]);
    // Satz drei: Der aktuelle Stand kommt aus dem jüngsten gültigen Ereignis. Die irrtümliche Ablehnung steht noch da und zählt nicht.
    const irrtum = bild("irrtum", schritt("stand").aufgabe);
    assert.deepEqual([zeilen("irrtum"), irrtum.aufgabe?.urteil], [[["A18", "prüfbereit"], ["A17", "prüfbereit"]], "richtig"]);
    assert.deepEqual(irrtum.tabellen[1].zeilen[3], [4, "A18", "2026-05-06 15:45", "abgelehnt", 0]);
    // Vor der Ungültigkeitserklärung hieße der Stand von A18 „abgelehnt“ — die Musterabfrage rechnet mit, was gilt.
    const vorher = berechne(neu, labor, { ...stand("irrtum"), angewandt: ["z1", "z2", "z3"] }, schritt("stand").aufgabe);
    assert.deepEqual(vorher.ergebnis, { ok: true, spalten: ["anfrage_id", "status"], zeilen: [["A17", "prüfbereit"], ["A18", "abgelehnt"]], mehr: false });
    // Wer nur das jüngste Ereignis nimmt, ohne auf „gültig“ zu achten, bekommt im Stand mit dem Irrtum das falsche Ergebnis — und die Prüfung merkt es.
    const ohneGueltig = "SELECT e.anfrage_id, e.status FROM ereignisse e WHERE e.zeitpunkt = (SELECT max(zeitpunkt) FROM ereignisse WHERE anfrage_id = e.anfrage_id);";
    assert.equal(berechne(neu, labor, { ...stand("irrtum"), gelaufen: ohneGueltig }, schritt("stand").aufgabe).aufgabe?.urteil, "anders");
    assert.equal(berechne(neu, labor, { ...stand("verlauf"), gelaufen: ohneGueltig }, schritt("stand").aufgabe).aufgabe?.urteil, "richtig");
    // Ein Ereignis für A99: Die Datenbank lehnt es ab, und es steht nichts Neues in der Tabelle.
    const verweis = bild("verweis");
    assert.deepEqual([verweis.verlauf[0].ok, verweis.tabellen[1].zeilen.length], [false, 1]);
    assert.match(verweis.verlauf[0].fehler ?? "", /Der Verweis zeigt auf einen Eintrag, den es nicht gibt/);
    // Die Tabellen der Textfassung sind die, die SQLite liefert.
    for (const z of verlauf.tabellen[1].zeilen) assert.ok(l.alternative.includes(`| ${z.join(" | ")} |`), z.join(" | "));
    for (const z of zeilen("verlauf")!) assert.ok(l.alternative.includes(`| ${z.join(" | ")} |`));
    assert.ok(l.alternative.includes("| A18 | prüfbereit |\n| A17 | prüfbereit |"));
    for (const t of labor.entwuerfe[1].tabellen) assert.ok(l.alternative.includes(alsSchema(t)), t.name);
    for (const s of m.schritte.slice(1)) assert.ok(l.alternative.includes(s.aufgabe!.muster), s.id);
    // Die Sätze der Mappe stehen in den Auflösungen; ihr Auftrag beginnt den zweiten Schritt.
    const alle = m.schritte.map((s) => s.aufloesung).join(" ");
    for (const s of ["Eine Anfrage A17 hat zwei Ereignisse mit Zeitpunkt und neuem Status.", "Der Verlauf bleibt erhalten.", "Der aktuelle Stand kommt aus dem jüngsten gültigen Ereignis."]) assert.ok(alle.includes(s), s);
    assert.ok(schritt("zwei").auftrag.startsWith("Lege Anfragen und Ereignisse als getrennte Beispieltabelle an und verbinde sie über die ID."));
    // Was das Labor nicht ist.
    assert.match(m.hinweis, /kein Zugriff auf eine echte Datenbank[\s\S]*keine Auswertung durch ein KI-Modell[\s\S]*nur gelesen/);
    assert.match(m.grenzen.join(" "), /nur im Arbeitsspeicher deines Browsers[\s\S]*nur gelesen[\s\S]*Vergleich ihres Ergebnisses[\s\S]*Postgres[\s\S]*erfunden/);
  });

  test("Jede Datenbank-Lektion: Jeder Stand baut sich auf; jede vorbereitete Abfrage und jede Musterabfrage läuft; Änderungen tun, was sie ankündigen", () => {
    const dateien = readdirSync(ORDNER).filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, ""));
    const labore = dateien.filter((k) => (JSON.parse(readFileSync(path.join(ORDNER, `${k}.json`), "utf8")) as { template?: string }).template === "datenbank");
    assert.ok(labore.length >= 1);
    for (const k of labore) {
      const l = lektion(k);
      const m = l.content;
      const labor = m as Labor;
      assert.deepEqual(pruefeDatenbank(labor, m.schritte.flatMap((s) => (s.aufgabe ? [{ entwurf: s.entwurf, aufgabe: s.aufgabe }] : []))), [], k);
      for (const e of labor.entwuerfe) {
        const namen = e.tabellen.map((t) => t.name);
        const staende = labor.szenarien.filter((v) => v.entwurf === e.id);
        assert.ok(staende.length >= 1, `${k}/${e.id}: kein vorbereiteter Stand`);
        // Am Anfang des Entwurfs laufen alle vorbereiteten Abfragen.
        const db = neu();
        try {
          baue(db, e);
          for (const a of e.abfragen) assert.ok(frage(db, a.sql, namen).ok, `${k}/${e.id}: Abfrage „${a.titel}“ läuft nicht`);
        } finally {
          db.close();
        }
        const bilder = staende.map((v) => berechne(neu, labor, lageVon(v)));
        for (const [i, b] of bilder.entries()) {
          const v = staende[i];
          // Was als gelaufen vorbereitet ist, läuft — und steht auch im Feld.
          if (v.gelaufen !== null) assert.ok(b.ergebnis?.ok, `${k}/${v.id}: Die vorbereitete Abfrage läuft nicht`);
          if (v.gelaufen !== null) assert.equal(v.abfrage, v.gelaufen, `${k}/${v.id}: Im Feld steht etwas anderes als gelaufen ist`);
          // Änderungen: Was scheitern soll, scheitert; alles andere gelingt und berührt mindestens eine Zeile.
          for (const s of b.verlauf) {
            assert.equal(s.ok, s.aenderung.scheitert !== true, `${k}/${v.id}: „${s.aenderung.titel}“ ${s.ok ? "gelingt, soll aber scheitern" : `scheitert: ${s.fehler}`}`);
            if (s.ok) assert.ok(s.zeilen >= 1, `${k}/${v.id}: „${s.aenderung.titel}“ berührt keine Zeile`);
          }
        }
        // Jede Änderung kommt in einem vorbereiteten Stand vor.
        for (const a of e.aenderungen) assert.ok(staende.some((v) => v.angewandt.includes(a.id)), `${k}/${e.id}: „${a.titel}“ kommt in keinem Stand vor`);
        // Jede Musterabfrage läuft in jedem Stand ihres Entwurfs — und liefert in mindestens einem Zeilen.
        for (const s of m.schritte.filter((x) => x.aufgabe && x.entwurf === e.id)) {
          const urteile = staende.map((v) => berechne(neu, labor, { ...lageVon(v), gelaufen: s.aufgabe!.muster }, s.aufgabe).aufgabe!);
          for (const [i, u] of urteile.entries()) assert.deepEqual([u.soll.ok, u.urteil], [true, "richtig"], `${k}/${staende[i].id}: Musterabfrage von „${s.titel}“`);
          assert.ok(urteile.some((u) => u.soll.ok && u.soll.zeilen.length > 0), `${k}: Die Musterabfrage von „${s.titel}“ liefert nirgends eine Zeile`);
          // Es gibt einen vorbereiteten Stand, in dem die Aufgabe noch nicht gelöst ist — sonst gäbe es nichts zu tun.
          assert.ok(staende.some((v) => berechne(neu, labor, lageVon(v), s.aufgabe).aufgabe?.urteil !== "richtig"), `${k}: „${s.titel}“ ist in jedem Stand schon gelöst`);
        }
      }
      for (const s of m.schritte) assert.ok(entwurfVon(labor, s.entwurf).id === s.entwurf, `${k}: Schritt „${s.titel}“ nennt einen unbekannten Entwurf`);
      assert.match(m.hinweis, /kein|nicht/i);
      for (const g of m.grenzen) assert.ok(l.alternative.includes(g), `${k}: Die Textfassung nennt die Grenze nicht: ${g}`);
      const karte = l.sections.find((s) => s.type === "intro");
      assert.ok(karte && "problem" in karte && l.alternative.includes(karte.problem), `${k}: Fallkarte in der Fassung ohne Interaktion`);
      assert.match(m.export.datei, /\.md$/);
    }
  });

  console.log(`\n${passed} Tests bestanden.\n`);
})().catch((fehler) => {
  console.error(fehler);
  process.exit(1);
});
