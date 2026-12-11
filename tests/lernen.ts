/**
 * Tests der Learning Engine: Workflow, Prompt Studio, Bühne, Inhaltsschema —
 * und die Lektionsdateien selbst.
 * Ausführen mit: npx tsx tests/lernen.ts
 *
 * Alles hier ist reine Funktion: kein Browser, keine Datenbank, kein Netz.
 * Die Lektionsdateien werden mitgeprüft, weil sie Programm sind — eine
 * Auflösung, die ihr eigenes Ziel verfehlt, ist ein Fehler wie jeder andere.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import {
  SCHRITTLIMIT,
  WORKFLOW_SCHEMA,
  alsDauer,
  alsExport,
  alsProzesskarte,
  doppelteAktionen,
  ergebnisVon,
  fuehreAlleAus,
  fuehreAus,
  gleicheAb,
  kanteErlaubt,
  leseImport,
  mitKante,
  ohneKnoten,
  pruefeWorkflow,
  trifftZeitziel,
  werteBedingungAus,
  zeitVon,
  type Knoten,
  type Szenario,
  type Testfall,
  type Workflow,
} from "../src/lib/akademie/lernen/workflow";
import {
  FASSUNGEN_MAX,
  alsJson,
  alsMarkdown,
  leererStand,
  mitFassung,
  pruefePrompt,
  setzeZusammen,
  standAus,
  unterschied,
  variablenIn,
  woerter,
  type Baustein,
  type Fassung,
} from "../src/lib/akademie/lernen/prompt";
import {
  alsTranskripttext,
  alsVtt,
  ein,
  getippt,
  kapitelliste,
  kurve,
  sprechwoerter,
  szeneBei,
  untertitel,
  untertitelBei,
  zeitmarke,
  zeitplan,
  zuSchnell,
} from "../src/lib/akademie/lernen/motion";
import { VORLAGEN, leseLektion, type Lektionsinhalt } from "../src/lib/akademie/lernen/schema";
import { fehlendePruefungen, lesePruefstand, standImKatalog } from "../src/lib/akademie/lernen/pruefung";
import { ENGINEVERSION } from "../src/lib/akademie/lernen/versionen";
import { FREIGABEN, abgeschalteteAus, istAktiv, istFreigabe } from "../src/lib/akademie/freigaben";
import { bytebereich } from "../src/lib/akademie/medien";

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

const ORDNER = path.join(process.cwd(), "content", "akademie");
const datei = (kennung: string): unknown => JSON.parse(readFileSync(path.join(ORDNER, "lektionen", `${kennung}.json`), "utf8"));
function lektion<T extends Lektionsinhalt["template"]>(kennung: string, vorlage: T): Extract<Lektionsinhalt, { template: T }> {
  const gelesen = leseLektion(datei(kennung));
  if (!gelesen.ok) throw new Error(`${kennung} ist ungültig: ${gelesen.fehler.map((f) => `${f.pfad}: ${f.text}`).join(" | ")}`);
  assert.equal(gelesen.lektion.template, vorlage);
  return gelesen.lektion as Extract<Lektionsinhalt, { template: T }>;
}

// ════════════════════════════════════════════════════════════════════
console.log("\nWorkflow Engine");

const SZENARIO: Szenario = {
  felder: [
    { key: "anfrage", label: "Anfrage", art: "text" },
    { key: "kontakt", label: "Kontakt", art: "text" },
    { key: "plaetze", label: "Plätze", art: "zahl" },
    { key: "ort", label: "Ort", art: "text" },
    { key: "kategorie", label: "Kategorie", art: "text" },
  ],
  aktionen: [
    { key: "angebot", label: "Angebot erstellen", pflicht: ["anfrage", "plaetze", "ort"], ergebnis: "Angebot für {{plaetze}} Plätze in {{ort}}" },
    { key: "rueckfrage", label: "Rückfrage entwerfen", pflicht: ["anfrage"], ergebnis: "Rückfrage zu {{anfrage}}" },
    { key: "gruppe", label: "Gruppenangebot", pflicht: ["anfrage", "plaetze"], ergebnis: "Gruppe {{plaetze}}" },
  ],
};

const k = (id: string, art: Knoten["art"], rest: Partial<Knoten> = {}): Knoten => ({ id, art, titel: rest.titel ?? id, x: 0, y: 0, ...rest });
const kante = (von: string, ausgang: string, nach: string) => ({ id: `${von}-${ausgang}-${nach}`, von, ausgang, nach });
const fall = (id: string, daten: Testfall["daten"], rest: Partial<Testfall> = {}): Testfall => ({ id, titel: id, daten, ...rest });

/** Auslöser → „Ort ausgefüllt?" → ja: „mehr als zehn Plätze?" → ja: Gruppe / nein: Angebot · nein: Rückfrage */
const VERZWEIGT: Workflow = {
  schema: WORKFLOW_SCHEMA,
  knoten: [
    k("t", "trigger"),
    k("ort", "bedingung", { feld: "ort", operator: "vorhanden" }),
    k("gross", "bedingung", { feld: "plaetze", operator: "groesser", wert: "10" }),
    k("a-gruppe", "aktion", { aktion: "gruppe" }),
    k("a-angebot", "aktion", { aktion: "angebot" }),
    k("a-rueck", "aktion", { aktion: "rueckfrage" }),
  ],
  kanten: [kante("t", "weiter", "ort"), kante("ort", "ja", "gross"), kante("ort", "nein", "a-rueck"), kante("gross", "ja", "a-gruppe"), kante("gross", "nein", "a-angebot")],
};

test("Verzweigung: jeder Testfall landet in seinem Zweig", () => {
  assert.deepEqual(pruefeWorkflow(VERZWEIGT, SZENARIO), []);
  const laeufe = fuehreAlleAus(
    VERZWEIGT,
    [
      fall("ohne-ort", { anfrage: "A17", plaetze: 12, ort: null }),
      fall("klein", { anfrage: "A18", plaetze: 8, ort: "Berlin" }),
      fall("gross", { anfrage: "A22", plaetze: 14, ort: "München" }),
      fall("grenze", { anfrage: "A19", plaetze: 10, ort: "Hamburg" }),
    ],
    SZENARIO
  );
  assert.deepEqual(laeufe.map(ergebnisVon), ["rueckfrage", "angebot", "gruppe", "angebot"]);
  // Genau zehn ist nicht „mehr als zehn" — und das Protokoll sagt, warum.
  const grenze = laeufe[3].schritte.find((s) => s.knotenId === "gross");
  assert.equal(grenze?.ausgangsport, "nein");
  assert.match(grenze?.begruendung ?? "", /10 > 10 ist falsch/);
  // Jeder Schritt trägt Eingang und Ausgang, der Lauf seinen Weg.
  assert.deepEqual(laeufe[1].schritte.map((s) => s.knotenId), ["t", "ort", "gross", "a-angebot"]);
  assert.ok(laeufe[1].schritte.every((s) => typeof s.eingang === "object" && typeof s.ausgang === "object" && s.dauerMs >= 0));
  assert.match(laeufe[1].aktionen[0].ergebnis, /8 Plätze in Berlin/);
});

test("Bedingung: Ein leeres Feld ist nicht prüfbar — das Ergebnis ist nein, mit Begründung", () => {
  const leer = werteBedingungAus({ plaetze: null }, "plaetze", "groesser", "10", SZENARIO);
  assert.equal(leer.erfuellt, false);
  assert.match(leer.begruendung, /Plätze ist leer/);
  const keineZahl = werteBedingungAus({ plaetze: "viele" }, "plaetze", "groesser", "10", SZENARIO);
  assert.equal(keineZahl.erfuellt, false);
  assert.match(keineZahl.begruendung, /keine Zahl/);
  assert.equal(werteBedingungAus({ plaetze: "12" }, "plaetze", "groesser_gleich", "12", SZENARIO).erfuellt, true);
  assert.equal(werteBedingungAus({ plaetze: "12,5" }, "plaetze", "kleiner", "13", SZENARIO).erfuellt, true);
  assert.equal(werteBedingungAus({ ort: "  " }, "ort", "fehlt", "", SZENARIO).erfuellt, true);
  assert.equal(werteBedingungAus({ ort: "Berlin" }, "ort", "gleich", "berlin", SZENARIO).erfuellt, true);
  assert.equal(werteBedingungAus({ ort: "Berlin-Mitte" }, "ort", "enthaelt", "mitte", SZENARIO).erfuellt, true);
  assert.equal(werteBedingungAus({ ort: "Berlin" }, "ort", "ungleich", "Köln", SZENARIO).erfuellt, true);
});

test("Fehlende Pflichtfelder: Die Aktion schlägt fehl, statt etwas Halbes auszulösen", () => {
  const direkt: Workflow = { schema: WORKFLOW_SCHEMA, knoten: [k("t", "trigger"), k("a", "aktion", { aktion: "angebot" })], kanten: [kante("t", "weiter", "a")] };
  const lauf = fuehreAus(direkt, fall("A17", { anfrage: "A17", plaetze: 12, ort: null }), SZENARIO);
  assert.equal(lauf.ende, "fehler");
  assert.equal(lauf.aktionen.length, 0);
  assert.equal(ergebnisVon(lauf), "fehler");
  assert.match(lauf.schritte.at(-1)?.meldung ?? "", /Ort/);
  assert.match(lauf.endeText, /Niemand fängt den Fehler ab/);

  // Mit einem Fehlerpfad bricht der Lauf nicht ab, sondern jemand erfährt davon.
  const mitNetz: Workflow = { ...direkt, knoten: [...direkt.knoten, k("f", "fehler")], kanten: [...direkt.kanten, kante("a", "fehler", "f")] };
  const gefangen = fuehreAus(mitNetz, fall("A17", { anfrage: "A17", plaetze: 12, ort: null }), SZENARIO);
  assert.equal(gefangen.ende, "abgefangen");
  assert.equal(gefangen.aktionen.length, 0);
});

test("Ungültige Kanten: Der Editor weist sie ab und nennt den Grund", () => {
  const grund = (von: string, ausgang: string, nach: string) => {
    const e = kanteErlaubt(VERZWEIGT, von, ausgang, nach);
    return e.ok ? null : e.grund;
  };
  assert.match(grund("ort", "ja", "ort") ?? "", /sich selbst/);
  assert.match(grund("a-angebot", "weiter", "t") ?? "", /Auslöser steht am Anfang/);
  assert.match(grund("ort", "vielleicht", "a-rueck") ?? "", /keinen Ausgang/);
  assert.match(grund("a-gruppe", "weiter", "ort") ?? "", /Kreis/);
  assert.match(grund("ort", "ja", "gibt-es-nicht") ?? "", /existiert nicht/);
  assert.equal(grund("a-rueck", "weiter", "a-angebot"), null);
});

test("Prüfung: Kreis, doppelter Ausgang, tote Verbindung, fehlender Auslöser, unverbundene Schritte", () => {
  const texte = (w: Workflow) => pruefeWorkflow(w, SZENARIO).map((b) => `${b.art}: ${b.text}`);
  const kreis: Workflow = { ...VERZWEIGT, kanten: [...VERZWEIGT.kanten, kante("a-angebot", "weiter", "ort")] };
  assert.ok(texte(kreis).some((t) => /^fehler: Der Ablauf läuft im Kreis/.test(t)));
  const doppelt: Workflow = { ...VERZWEIGT, kanten: [...VERZWEIGT.kanten, kante("ort", "ja", "a-rueck")] };
  assert.ok(texte(doppelt).some((t) => /führt an zwei Stellen/.test(t)));
  const tot: Workflow = { ...VERZWEIGT, kanten: [...VERZWEIGT.kanten, kante("a-gruppe", "weiter", "weg")] };
  assert.ok(texte(tot).some((t) => /den es nicht gibt/.test(t)));
  assert.ok(texte({ ...VERZWEIGT, knoten: VERZWEIGT.knoten.filter((x) => x.art !== "trigger"), kanten: [] }).some((t) => /fehlt ein Auslöser/.test(t)));
  assert.ok(texte({ ...VERZWEIGT, knoten: [...VERZWEIGT.knoten, k("t", "trigger")] }).some((t) => /gibt es zweimal/.test(t)));
  assert.ok(texte({ ...VERZWEIGT, knoten: [...VERZWEIGT.knoten, k("lose", "aktion", { aktion: "rueckfrage" })] }).some((t) => /^hinweis: .*wird nie erreicht/.test(t)));
  assert.ok(texte({ ...VERZWEIGT, knoten: [...VERZWEIGT.knoten.filter((x) => x.id !== "gross"), k("gross", "bedingung", {})] }).some((t) => /prüft noch nichts/.test(t)));
  assert.ok(texte({ ...VERZWEIGT, knoten: [...VERZWEIGT.knoten.filter((x) => x.id !== "a-rueck"), k("a-rueck", "aktion", { aktion: "gibt-es-nicht" })] }).some((t) => /die es hier nicht gibt/.test(t)));
});

test("Schleifenlimit: Ein Kreis, der die Prüfung umgeht, endet nach festen Schritten", () => {
  const kreis: Workflow = {
    schema: WORKFLOW_SCHEMA,
    knoten: [k("t", "trigger"), k("a", "transform", { zuordnungen: [] }), k("b", "transform", { zuordnungen: [] })],
    kanten: [kante("t", "weiter", "a"), kante("a", "weiter", "b"), kante("b", "weiter", "a")],
  };
  const lauf = fuehreAus(kreis, fall("x", { anfrage: "x" }), SZENARIO);
  assert.equal(lauf.ende, "schrittlimit");
  assert.ok(lauf.schritte.length <= SCHRITTLIMIT);
  assert.equal(ergebnisVon(lauf), "fehler");
});

test("Wiederholung ohne doppelte Aktion: Nach zwei Fehlversuchen gelingt es — genau einmal", () => {
  const mit = (wiederholungen: number): Workflow => ({
    schema: WORKFLOW_SCHEMA,
    knoten: [k("t", "trigger"), k("a", "aktion", { aktion: "angebot", wiederholungen, einmalJe: "anfrage" })],
    kanten: [kante("t", "weiter", "a")],
  });
  const stoerfall = fall("A21", { anfrage: "A21", plaetze: 6, ort: "Bremen" }, { stoerung: { aktion: "angebot", fehlversuche: 2 } });

  const ohne = fuehreAus(mit(0), stoerfall, SZENARIO);
  assert.equal(ohne.ende, "fehler");
  assert.equal(ohne.aktionen.length, 0);
  assert.match(ohne.schritte.at(-1)?.meldung ?? "", /Zeitüberschreitung/);

  const zuWenig = fuehreAus(mit(1), stoerfall, SZENARIO);
  assert.equal(zuWenig.ende, "fehler");

  const genug = fuehreAus(mit(2), stoerfall, SZENARIO);
  assert.equal(genug.ende, "fertig");
  assert.equal(genug.aktionen.length, 1, "trotz dreier Versuche nur eine ausgeführte Aktion");
  assert.equal(genug.schritte.at(-1)?.versuche, 3);
});

test("Dublette: Dieselbe Anfrage löst kein zweites Mal aus", () => {
  const einmal: Workflow = {
    schema: WORKFLOW_SCHEMA,
    knoten: [k("t", "trigger"), k("a", "aktion", { aktion: "rueckfrage", einmalJe: "anfrage" })],
    kanten: [kante("t", "weiter", "a")],
  };
  const [erster, zweiter, anderer] = fuehreAlleAus(einmal, [fall("A17", { anfrage: "A17" }), fall("A17b", { anfrage: "A17" }), fall("A18", { anfrage: "A18" })], SZENARIO);
  assert.equal(ergebnisVon(erster), "rueckfrage");
  assert.equal(ergebnisVon(zweiter), "schon_erledigt");
  assert.equal(zweiter.aktionen.length, 0);
  assert.equal(zweiter.ende, "fertig");
  assert.equal(ergebnisVon(anderer), "rueckfrage");
  // Ohne den Schutz würde zweimal ausgelöst — das ist der Unterschied, den die Lektion zeigt.
  const ohneSchutz: Workflow = { ...einmal, knoten: [k("t", "trigger"), k("a", "aktion", { aktion: "rueckfrage" })] };
  assert.deepEqual(fuehreAlleAus(ohneSchutz, [fall("A17", { anfrage: "A17" }), fall("A17b", { anfrage: "A17" })], SZENARIO).map((l) => l.aktionen.length), [1, 1]);
  // Ein einzelner Lauf ohne Vorgeschichte kennt die Dublette nicht.
  assert.equal(ergebnisVon(fuehreAus(einmal, fall("A17b", { anfrage: "A17" }), SZENARIO)), "rueckfrage");
});

test("Ausgeführt, aber unbestätigt: Blindes Wiederholen legt doppelt an — erst nachsehen nicht", () => {
  const ablauf = (rest: Partial<Knoten>): Workflow => ({
    schema: WORKFLOW_SCHEMA,
    knoten: [k("t", "trigger"), k("a", "aktion", { aktion: "rueckfrage", ...rest }), k("x", "fehler")],
    kanten: [kante("t", "weiter", "a"), kante("a", "fehler", "x")],
  });
  const a17 = fall("A17", { anfrage: "A17" }, { stoerung: { aktion: "rueckfrage", fehlversuche: 1, wirkt: true } });

  // Ohne Wiederholung: Der Entwurf ist angelegt, der Ablauf meldet trotzdem einen Fehler.
  const ohne = fuehreAus(ablauf({}), a17, SZENARIO);
  assert.equal(ohne.ende, "abgefangen");
  assert.equal(ohne.aktionen.length, 1);
  assert.equal(ohne.aktionen[0].unbestaetigt, true);
  assert.match(ohne.schritte.find((s) => s.knotenId === "a")?.begruendung ?? "", /ohne dass der Ablauf es weiß/);

  // Blind wiederholt: zwei Entwürfe zur selben Anfrage.
  const blind = fuehreAus(ablauf({ wiederholungen: 2 }), a17, SZENARIO);
  assert.equal(blind.aktionen.length, 2);
  assert.equal(doppelteAktionen(blind), 1);
  assert.equal(ergebnisVon(blind), "doppelt");
  assert.equal(blind.schritte.find((s) => s.knotenId === "a")?.verlauf?.length, 2);

  // Erst nachsehen, dann wiederholen: ein Entwurf, verknüpft statt neu angelegt.
  const sicher = fuehreAus(ablauf({ wiederholungen: 2, einmalJe: "anfrage" }), a17, SZENARIO);
  assert.equal(sicher.aktionen.length, 1);
  assert.equal(ergebnisVon(sicher), "rueckfrage");
  assert.equal(sicher.ende, "fertig");
  assert.match(sicher.schritte.find((s) => s.knotenId === "a")?.verlauf?.[1] ?? "", /Verknüpft statt neu angelegt/);
  assert.equal(sicher.schritte.find((s) => s.knotenId === "a")?.versuche, 2);

  // Antwortet das System gar nicht, gibt es nichts zu verknüpfen: Nach dem Limit geht der Fall in die Prüfung.
  const tot = fall("A23", { anfrage: "A23" }, { stoerung: { aktion: "rueckfrage", fehlversuche: 5 } });
  const amLimit = fuehreAus(ablauf({ wiederholungen: 2, einmalJe: "anfrage" }), tot, SZENARIO);
  assert.equal(amLimit.ende, "abgefangen");
  assert.equal(amLimit.aktionen.length, 0);
  assert.equal(amLimit.schritte.find((s) => s.knotenId === "a")?.versuche, 3);
  assert.equal(ergebnisVon(amLimit), "abgefangen");

  // Und alles zusammen bleibt reproduzierbar.
  assert.deepEqual(fuehreAus(ablauf({ wiederholungen: 2 }), a17, SZENARIO), blind);
});

test("Prozesskarte: Durchlaufzeit ist Warten plus Arbeiten — und meist vor allem Warten", () => {
  const ist: Workflow = {
    schema: WORKFLOW_SCHEMA,
    knoten: [k("t", "trigger", { minutenWarten: 120 }), k("lesen", "aktion", { aktion: "rueckfrage", minutenAktiv: 3 }), k("tippen", "aktion", { aktion: "rueckfrage", minutenAktiv: 2 })],
    kanten: [kante("t", "weiter", "lesen"), kante("lesen", "weiter", "tippen")],
  };
  const lauf = fuehreAus(ist, fall("A17", { anfrage: "A17" }), SZENARIO);
  assert.deepEqual(zeitVon(lauf), { aktiv: 5, warten: 120, gesamt: 125 });
  assert.deepEqual(lauf.schritte[0].minuten, { aktiv: 0, warten: 120 });
  assert.equal(trifftZeitziel(lauf, { gesamtBis: 30 }), false);
  assert.equal(trifftZeitziel(lauf, { gesamtAb: 125, gesamtBis: 125, aktivAb: 5, aktivBis: 5 }), true);
  // Wer nur das Übertragen streicht, spart zwei Minuten; wer das Warten angeht, zwei Stunden.
  const ohneTippen = fuehreAus({ ...ist, knoten: ist.knoten.filter((x) => x.id !== "tippen"), kanten: [ist.kanten[0]] }, fall("A17", { anfrage: "A17" }), SZENARIO);
  assert.equal(zeitVon(ohneTippen).gesamt, 123);
  const direkt = fuehreAus({ ...ist, knoten: ist.knoten.map((x) => (x.id === "t" ? { ...x, minutenWarten: 5 } : x)) }, fall("A17", { anfrage: "A17" }), SZENARIO);
  assert.equal(zeitVon(direkt).gesamt, 10);
  assert.equal(trifftZeitziel(direkt, { gesamtBis: 30 }), true);
  // Ein Schritt, der nie erreicht wird, zählt nicht mit; ein Ablauf ohne Zeiten hat keine.
  assert.deepEqual(zeitVon(fuehreAus(VERZWEIGT, fall("x", { anfrage: "x", plaetze: 3, ort: "Kiel" }), SZENARIO)), { aktiv: 0, warten: 0, gesamt: 0 });
  assert.equal(alsDauer(5), "5 Min.");
  assert.equal(alsDauer(120), "2 Std.");
  assert.equal(alsDauer(125), "2 Std. 5 Min.");
  // Zeiten überstehen Export und Import.
  const zurueck = leseImport(alsExport(ist, "Ist"));
  assert.ok("workflow" in zurueck && zurueck.workflow.knoten[0].minutenWarten === 120 && zurueck.workflow.knoten[1].minutenAktiv === 3);
});

test("KI-Schritt: liefert Vorbereitetes — und arbeitet erst, wenn sein Zwischenergebnis da ist", () => {
  const sz: Szenario = {
    felder: [
      { key: "nachricht", label: "Nachricht", art: "text" },
      { key: "personen", label: "Personen", art: "zahl" },
      { key: "offen", label: "Offene Punkte", art: "text" },
      { key: "entwurf", label: "Entwurf", art: "text" },
      { key: "entwurfsart", label: "Art des Entwurfs", art: "text" },
    ],
    aktionen: [{ key: "ablegen", label: "Ablegen", pflicht: ["entwurf"], ergebnis: "Abgelegt: {{entwurf}}" }],
    schritte: [
      { key: "extrahieren", label: "Fakten extrahieren", braucht: ["nachricht"], liefert: ["personen"] },
      { key: "markieren", label: "Unsicherheiten markieren", braucht: ["personen"], liefert: ["offen"] },
      { key: "fragen", label: "Rückfrage formulieren", braucht: ["offen"], liefert: ["entwurf", "entwurfsart"] },
    ],
  };
  const t: Testfall = {
    id: "A24",
    titel: "A24",
    daten: { nachricht: "Wie viele wir sind, steht noch nicht fest." },
    vorbereitet: { schritte: { extrahieren: { personen: null }, markieren: { offen: "Personenzahl: nicht genannt" }, fragen: { entwurf: "Mit wie vielen Personen?", entwurfsart: "Rückfrage" } } },
  };
  const plan = (reihe: string[]): Workflow => ({
    schema: WORKFLOW_SCHEMA,
    knoten: [k("t", "trigger"), ...reihe.map((key) => k(key, "ki", { schritt: key })), k("a", "aktion", { aktion: "ablegen" })],
    kanten: [kante("t", "weiter", reihe[0]), ...reihe.slice(1).map((key, i) => kante(reihe[i], "weiter", key)), kante(reihe.at(-1) as string, "weiter", "a")],
  });

  const richtig = fuehreAus(plan(["extrahieren", "markieren", "fragen"]), t, sz);
  assert.equal(richtig.ende, "fertig");
  // Leer geliefert ist auch geliefert: Die Extraktion fand keine Zahl, der nächste Schritt darf trotzdem arbeiten.
  assert.equal(richtig.schritte[1].ausgang.personen, null);
  assert.equal(richtig.schritte[2].ausgang.offen, "Personenzahl: nicht genannt");
  assert.match(richtig.schritte[1].begruendung ?? "", /rechnet kein Modell/);
  assert.equal(richtig.aktionen[0].ergebnis, "Abgelegt: Mit wie vielen Personen?");
  assert.deepEqual(
    gleicheAb([richtig], [{ testfall: "A24", ergebnis: "ablegen", daten: { feld: "entwurfsart", wert: "rückfrage" } }]).map((x) => x.trifft),
    [true]
  );
  assert.deepEqual(
    gleicheAb([richtig], [{ testfall: "A24", ergebnis: "ablegen", daten: { feld: "entwurfsart", wert: "Bestätigung" } }]).map((x) => x.trifft),
    [false]
  );

  // Falsche Reihenfolge: Markieren vor Extrahieren.
  const falsch = fuehreAus(plan(["markieren", "extrahieren", "fragen"]), t, sz);
  assert.equal(falsch.ende, "fehler");
  assert.match(falsch.schritte[1].meldung, /kann noch nicht arbeiten: „Personen“ hat noch kein Schritt geliefert/);
  assert.equal(falsch.aktionen.length, 0);

  // Ohne gewählten oder mit unbekanntem Teilschritt ist der Plan nicht lauffähig.
  const leer = plan(["extrahieren"]);
  leer.knoten[1] = { ...leer.knoten[1], schritt: undefined };
  assert.ok(pruefeWorkflow(leer, sz).some((b) => b.art === "fehler" && /weiß noch nicht/.test(b.text)));
  leer.knoten[1] = { ...leer.knoten[1], schritt: "gibtsnicht" };
  assert.ok(pruefeWorkflow(leer, sz).some((b) => b.art === "fehler" && /den es hier nicht gibt/.test(b.text)));
  // Der Teilschritt übersteht Export und Import.
  const zurueck = leseImport(alsExport(plan(["extrahieren", "markieren", "fragen"]), "Plan"));
  assert.ok("workflow" in zurueck && zurueck.workflow.knoten[1].schritt === "extrahieren");
});

test("Prozesskarte: Schritte, Summen, Vergleich und ein Plan zum Ausfüllen", () => {
  const w: Workflow = {
    schema: WORKFLOW_SCHEMA,
    knoten: [k("t", "trigger"), k("lesen", "aktion", { titel: "Anfrage | lesen", aktion: "rueckfrage", minutenWarten: 15, minutenAktiv: 3 }), k("tippen", "aktion", { aktion: "rueckfrage", minutenAktiv: 2 })],
    kanten: [kante("t", "weiter", "lesen"), kante("lesen", "weiter", "tippen")],
  };
  const karte = alsProzesskarte(fuehreAus(w, fall("A17", { anfrage: "A17" }), SZENARIO), "10.02 · Soll", { titel: "Ist-Prozess", gesamt: 125, aktiv: 5 });
  assert.match(karte, /^# Prozesskarte: 10\.02 · Soll/);
  // Ein senkrechter Strich im Titel darf die Tabelle nicht zerlegen.
  assert.match(karte, /\| 2 \| Anfrage \/ lesen \| Aktion \| 15 Min\. \| 3 Min\. \|/);
  assert.match(karte, /- Durchlaufzeit: 20 Min\./);
  assert.match(karte, /- Anteil der Wartezeit: 75 %/);
  assert.match(karte, /- Veränderung der Durchlaufzeit: −1 Std\. 45 Min\./);
  assert.match(karte, /- Veränderung der Bearbeitung: unverändert/);
  assert.match(karte, /## Verbesserungsplan/);
  assert.match(karte, /keine Messung/);
});

test("Einordnen nimmt vorbereitete Daten; Freigabe hält an oder folgt der Entscheidung", () => {
  const w: Workflow = {
    schema: WORKFLOW_SCHEMA,
    knoten: [k("t", "trigger"), k("e", "klassifikation", { zielfeld: "kategorie" }), k("f", "freigabe", { wer: "Vertrieb" }), k("a", "aktion", { aktion: "rueckfrage" }), k("n", "aktion", { aktion: "gruppe" })],
    kanten: [kante("t", "weiter", "e"), kante("e", "weiter", "f"), kante("f", "freigegeben", "a"), kante("f", "abgelehnt", "n")],
  };
  const offen = fuehreAus(w, fall("R1", { anfrage: "R1", plaetze: 3 }, { vorbereitet: { kategorie: "Rechnung", sicherheit: 0.97 } }), SZENARIO);
  assert.equal(offen.ende, "wartet");
  assert.equal(offen.aktionen.length, 0, "ohne Entscheidung wird nichts ausgelöst");
  const eingeordnet = offen.schritte.find((s) => s.knotenId === "e");
  assert.equal(eingeordnet?.ausgang.kategorie, "Rechnung");
  assert.match(eingeordnet?.begruendung ?? "", /rechnet kein Modell/);

  const ja = fuehreAus(w, fall("R1", { anfrage: "R1", plaetze: 3 }, { freigabe: "freigegeben" }), SZENARIO);
  assert.equal(ergebnisVon(ja), "rueckfrage");
  assert.equal(ja.schritte.find((s) => s.knotenId === "e")?.ausgang.kategorie, "unbekannt", "ohne vorbereitete Einordnung wird nichts erfunden");
  const nein = fuehreAus(w, fall("R1", { anfrage: "R1", plaetze: 3 }), SZENARIO, { entscheidungen: { f: "abgelehnt" } });
  assert.equal(ergebnisVon(nein), "gruppe");
});

test("Daten zuordnen: Feld zu Feld und fester Text mit Platzhaltern", () => {
  const w: Workflow = {
    schema: WORKFLOW_SCHEMA,
    knoten: [
      k("t", "trigger"),
      k("z", "transform", { zuordnungen: [{ ziel: "plaetze", quelle: "teilnehmer" }, { ziel: "ort", quelle: "stadt" }, { ziel: "kontakt", quelle: "Team {{anfrage}}", fest: true }] }),
      k("a", "aktion", { aktion: "angebot" }),
    ],
    kanten: [kante("t", "weiter", "z"), kante("z", "weiter", "a")],
  };
  const lauf = fuehreAus(w, fall("A18", { anfrage: "A18", teilnehmer: 8, stadt: "Berlin" }), SZENARIO);
  assert.equal(ergebnisVon(lauf), "angebot");
  const z = lauf.schritte.find((s) => s.knotenId === "z");
  assert.equal(z?.ausgang.plaetze, 8);
  assert.equal(z?.ausgang.kontakt, "Team A18");
  assert.equal(z?.eingang.plaetze, undefined, "der Eingang zeigt die Daten vor dem Schritt");
  // Fehlt die Quelle, bleibt das Ziel leer — und das Protokoll nennt es.
  const leer = fuehreAus(w, fall("A17", { anfrage: "A17", teilnehmer: 12 }), SZENARIO);
  assert.match(leer.schritte.find((s) => s.knotenId === "z")?.begruendung ?? "", /Leer geblieben: Ort/);
  assert.equal(leer.ende, "fehler");
});

test("Derselbe Ablauf, dieselben Daten: dasselbe Ergebnis — immer", () => {
  const f = fall("A22", { anfrage: "A22", plaetze: 14, ort: "München" });
  assert.deepEqual(fuehreAus(VERZWEIGT, f, SZENARIO), fuehreAus(VERZWEIGT, f, SZENARIO));
  assert.deepEqual(fuehreAus(VERZWEIGT, f, SZENARIO), fuehreAus(structuredClone(VERZWEIGT), structuredClone(f), SZENARIO));
});

test("Export und Import: Hin und zurück bleibt der Ablauf derselbe; Fremdes wird abgewiesen", () => {
  const text = alsExport(VERZWEIGT, "Mein Ablauf");
  const roh = JSON.parse(text);
  assert.equal(roh.schema, WORKFLOW_SCHEMA);
  assert.equal(roh.art, "okun-workflow");
  const zurueck = leseImport(text);
  assert.ok("workflow" in zurueck);
  if ("workflow" in zurueck) {
    assert.deepEqual(zurueck.workflow.knoten, VERZWEIGT.knoten);
    assert.deepEqual(zurueck.workflow.kanten, VERZWEIGT.kanten);
  }

  const fehler = (t: string) => {
    const e = leseImport(t);
    return "fehler" in e ? e.fehler : null;
  };
  assert.match(fehler("{kein json") ?? "", /keine gültige JSON-Datei/);
  assert.match(fehler('"nur text"') ?? "", /keinen Ablauf/);
  assert.match(fehler(JSON.stringify({ ...roh, art: "etwas-anderes" })) ?? "", /nicht aus diesem Editor/);
  assert.match(fehler(JSON.stringify({ ...roh, schema: 99 })) ?? "", /Schema 99/);
  assert.match(fehler(JSON.stringify({ ...roh, knoten: "nein" })) ?? "", /fehlen/);
  assert.match(fehler(JSON.stringify({ ...roh, knoten: [{ id: "x", titel: "x", art: "skript" }] })) ?? "", /unbekannter Art/);
  assert.match(fehler(JSON.stringify({ ...roh, knoten: Array.from({ length: 41 }, (_, i) => ({ id: `k${i}`, titel: "x", art: "aktion" })) })) ?? "", /größer/);

  // Was nicht zum Format gehört, kommt nicht mit; Koordinaten bleiben auf der Fläche.
  const schmutzig = leseImport(JSON.stringify({ ...roh, knoten: [{ id: "t", titel: "T", art: "trigger", x: 99999, y: -50, onclick: "alert(1)", html: "<script>" }], kanten: [] }));
  assert.ok("workflow" in schmutzig);
  if ("workflow" in schmutzig) {
    assert.deepEqual(Object.keys(schmutzig.workflow.knoten[0]).sort(), ["art", "id", "titel", "x", "y"]);
    assert.equal(schmutzig.workflow.knoten[0].x, 2000);
    assert.equal(schmutzig.workflow.knoten[0].y, 0);
  }
  // Ein importierter Ablauf mit toter Verbindung wird eingelesen, aber von der Prüfung benannt.
  const tot = leseImport(JSON.stringify({ ...roh, kanten: [{ von: "t", ausgang: "weiter", nach: "weg" }] }));
  assert.ok("workflow" in tot && pruefeWorkflow(tot.workflow, SZENARIO).some((b) => /den es nicht gibt/.test(b.text)));
});

test("Bearbeiten: Ein neuer Anschluss ersetzt den alten; mit dem Schritt gehen seine Verbindungen", () => {
  const neu = mitKante(VERZWEIGT, "ort", "nein", "a-angebot");
  assert.equal(neu.kanten.filter((x) => x.von === "ort" && x.ausgang === "nein").length, 1);
  assert.equal(neu.kanten.find((x) => x.von === "ort" && x.ausgang === "nein")?.nach, "a-angebot");
  assert.equal(VERZWEIGT.kanten.find((x) => x.von === "ort" && x.ausgang === "nein")?.nach, "a-rueck", "das Original bleibt unberührt");
  const ohne = ohneKnoten(VERZWEIGT, "gross");
  assert.ok(!ohne.kanten.some((x) => x.von === "gross" || x.nach === "gross"));
  assert.equal(ohne.knoten.length, VERZWEIGT.knoten.length - 1);
});

// ════════════════════════════════════════════════════════════════════
console.log("\nPrompt Studio");

const BAUSTEINE: Baustein[] = [
  { key: "aufgabe", label: "Aufgabe", leitfrage: "Was soll entstehen?", erklaerung: "" },
  { key: "kontext", label: "Kontext", leitfrage: "Was muss das Modell wissen?", erklaerung: "" },
  { key: "grenzen", label: "Grenzen", leitfrage: "Was darf nicht passieren?", erklaerung: "", regeln: [{ art: "ausschluss", hinweis: "In den Grenzen steht kein Ausschluss." }] },
  { key: "format", label: "Format", leitfrage: "Wie soll es aussehen?", erklaerung: "", regeln: [{ art: "zahl", hinweis: "Im Format steht keine Zahl." }] },
];

test("Variablen: Platzhalter werden gefüllt, offene bleiben sichtbar", () => {
  const stand = standAus(BAUSTEINE, { aufgabe: "Antworte auf die Anfrage von {{name}}.", format: "Höchstens {{woerter}} Wörter." });
  assert.deepEqual(variablenIn(BAUSTEINE, stand), ["name", "woerter"]);
  const halb = setzeZusammen(BAUSTEINE, stand, { woerter: "50" });
  assert.match(halb.text, /Höchstens 50 Wörter\./);
  assert.deepEqual(halb.luecken, ["name"]);
  assert.ok(!halb.text.includes("{{woerter}}"));
  const ganz = setzeZusammen(BAUSTEINE, stand, { woerter: "50", name: "Frau Albers" });
  assert.equal(ganz.text, "Antworte auf die Anfrage von Frau Albers.\nHöchstens 50 Wörter.");
  assert.deepEqual(ganz.luecken, []);
  // Ein leerer Wert füllt nichts.
  assert.deepEqual(setzeZusammen(BAUSTEINE, stand, { woerter: "50", name: "  " }).luecken, ["name"]);
});

test("Leere Bausteine: Jeder fehlende wird mit seiner Leitfrage genannt", () => {
  const hinweise = pruefePrompt(BAUSTEINE, leererStand(BAUSTEINE));
  assert.equal(hinweise.length, 4);
  assert.ok(hinweise.every((h) => h.art === "fehlt"));
  assert.match(hinweise[0].text, /Aufgabe fehlt\. Was soll entstehen\?/);
  assert.equal(setzeZusammen(BAUSTEINE, leererStand(BAUSTEINE)).text, "");
  // Ausgeschaltet zählt wie leer — auch wenn Text darin steht.
  const aus = { ...leererStand(BAUSTEINE), aufgabe: { an: false, text: "Schreibe etwas." } };
  assert.equal(setzeZusammen(BAUSTEINE, aus).text, "");
  assert.ok(pruefePrompt(BAUSTEINE, aus).some((h) => h.key === "aufgabe" && h.art === "fehlt"));
});

test("Regeln: grob, benannt — und gewertet wird der Text, wie er hinausgeht", () => {
  const stand = standAus(BAUSTEINE, { aufgabe: "Antworte.", kontext: "Ein Teamevent.", grenzen: "Sei freundlich.", format: "Höchstens {{woerter}} Wörter." });
  const ohneWert = pruefePrompt(BAUSTEINE, stand).map((h) => h.text);
  assert.ok(ohneWert.includes("In den Grenzen steht kein Ausschluss."));
  assert.ok(ohneWert.includes("Im Format steht keine Zahl."));
  assert.ok(ohneWert.includes("Der Platzhalter {{woerter}} ist noch leer."));
  // Die Zahl darf aus dem Platzhalter kommen.
  const mitWert = pruefePrompt(BAUSTEINE, stand, { woerter: "50" }).map((h) => h.text);
  assert.ok(!mitWert.includes("Im Format steht keine Zahl."));
  const fertig = standAus(BAUSTEINE, { aufgabe: "Antworte.", kontext: "Ein Teamevent.", grenzen: "Nenne keinen Preis.", format: "Höchstens fünfzig Wörter." });
  assert.deepEqual(pruefePrompt(BAUSTEINE, fertig), []);
});

test("Versionswechsel: Was neu, geändert, entfernt oder gleich ist", () => {
  const a = standAus(BAUSTEINE, { aufgabe: "Antworte auf die Anfrage.", grenzen: "Nenne keinen Preis." });
  const b = standAus(BAUSTEINE, { aufgabe: "Schreibe eine kurze Mail.", kontext: "Zwölf Personen im Mai.", format: "50 Wörter." });
  assert.deepEqual(unterschied(BAUSTEINE, a, b), { aufgabe: "geaendert", kontext: "neu", grenzen: "entfernt", format: "neu" });
  assert.deepEqual(Object.values(unterschied(BAUSTEINE, a, a)), ["gleich", "gleich", "gleich", "gleich"]);
});

test("Fassungen: Die älteste fällt heraus, wenn es zu viele werden", () => {
  let fassungen: Fassung[] = [];
  for (let i = 1; i <= FASSUNGEN_MAX + 3; i++) fassungen = mitFassung(fassungen, { id: `f${i}`, name: `Fassung ${i}`, stand: leererStand(BAUSTEINE), variablen: {}, am: "2026-12-11T10:00:00.000Z" });
  assert.equal(fassungen.length, FASSUNGEN_MAX);
  assert.equal(fassungen[0].id, "f4");
  assert.equal(fassungen.at(-1)?.id, `f${FASSUNGEN_MAX + 3}`);
});

test("Export: Markdown und JSON tragen den Prompt, die Bausteine und den Vermerk „nicht getestet“", () => {
  const stand = standAus(BAUSTEINE, { aufgabe: "Antworte auf {{name}}.", format: "50 Wörter." });
  const md = alsMarkdown("Mein Prompt", BAUSTEINE, stand, {});
  assert.match(md, /^# Mein Prompt/);
  assert.match(md, /\*\*Kontext:\*\* — nicht gesetzt/);
  assert.match(md, /Offene Platzhalter: \{\{name\}\}/);
  assert.match(md, /Nicht gegen ein Modell getestet/);
  const json = JSON.parse(alsJson("Mein Prompt", BAUSTEINE, stand, { name: "Frau Albers" }));
  assert.equal(json.art, "okun-prompt");
  assert.equal(typeof json.schema, "number");
  assert.equal(json.prompt, "Antworte auf Frau Albers.\n50 Wörter.");
  assert.equal(json.bausteine.length, 4);
  assert.equal(json.bausteine[1].an, false);
});

test("Wörter zählen", () => {
  assert.equal(woerter(""), 0);
  assert.equal(woerter("   "), 0);
  assert.equal(woerter("Guten Tag,\n\nvielen   Dank."), 4);
});

// ════════════════════════════════════════════════════════════════════
console.log("\nBühne");

const SZENEN = [
  { id: "a", dauer: 10, kapitel: "Einstieg", sprecher: [{ at: 0.5, text: "Erster Satz." }, { at: 5, text: "Zweiter Satz, etwas länger." }] },
  { id: "b", dauer: 20, sprecher: [{ at: 1, text: "Dritter Satz." }] },
  { id: "c", dauer: 5, kapitel: "Schluss" },
];

test("Zeitplan: Szenen schließen lückenlos aneinander an", () => {
  const plan = zeitplan(SZENEN);
  assert.equal(plan.gesamt, 35);
  assert.deepEqual(plan.eintraege.map((e) => [e.start, e.ende]), [[0, 10], [10, 30], [30, 35]]);
  assert.deepEqual(szeneBei(plan.eintraege, 0), { index: 0, lokal: 0 });
  assert.deepEqual(szeneBei(plan.eintraege, 10), { index: 1, lokal: 0 });
  assert.deepEqual(szeneBei(plan.eintraege, 29.5), { index: 1, lokal: 19.5 });
  assert.equal(szeneBei(plan.eintraege, 999).index, 2, "hinter dem Ende bleibt die letzte Szene stehen");
  assert.equal(szeneBei(plan.eintraege, -3).index, 0);
});

test("Jedes Bild ist eine reine Funktion der Zeit", () => {
  assert.equal(ein(0, 1), 0);
  assert.equal(ein(1.45, 1, 0.45), 1);
  assert.equal(ein(99, 1), 1);
  assert.equal(ein(5, 5, 0), 1);
  // Eine federnde Kurve darf überschwingen, aber nie unter null fallen — daraus werden Radien.
  for (let t = 0; t <= 1; t += 0.01) assert.ok(ein(t, 0, 1, kurve.federnd) >= 0, `negativ bei ${t}`);
  assert.equal(getippt("Hallo Welt", 0, 1), "");
  assert.equal(getippt("Hallo Welt", 1.5, 1, 10), "Hallo");
  assert.equal(getippt("Hallo Welt", 60, 1, 10), "Hallo Welt");
  // Zweimal gefragt, zweimal dieselbe Antwort.
  assert.equal(ein(1.2, 1, 0.45, kurve.einAus), ein(1.2, 1, 0.45, kurve.einAus));
});

test("Untertitel: Zeiten laufen durch, keine Zeile überlappt die nächste, VTT ist wohlgeformt", () => {
  const zeilen = untertitel(SZENEN);
  assert.equal(zeilen.length, 3);
  assert.deepEqual(zeilen.map((z) => z.von), [0.5, 5, 11]);
  for (let i = 1; i < zeilen.length; i++) assert.ok(zeilen[i - 1].bis <= zeilen[i].von, "Zeilen überlappen");
  assert.ok(zeilen.every((z) => z.bis > z.von));
  assert.equal(untertitelBei(zeilen, 5.2), "Zweiter Satz, etwas länger.");
  assert.equal(untertitelBei(zeilen, 0.1), null);
  const vtt = alsVtt(zeilen);
  assert.ok(vtt.startsWith("WEBVTT\n"));
  assert.match(vtt, /00:00:00\.500 --> 00:00:0\d\.\d{3}\nErster Satz\./);
  assert.equal((vtt.match(/-->/g) ?? []).length, 3);
  assert.equal(zeitmarke(0), "0:00");
  assert.equal(zeitmarke(271), "4:31");
});

test("Zu schnell gesprochen fällt auf", () => {
  const hastig = [{ id: "x", dauer: 3, sprecher: [{ at: 0, text: "Das sind sehr viele Wörter für eine Zeile, die nur drei Sekunden lang zu lesen ist, wirklich." }] }];
  assert.equal(zuSchnell(untertitel(hastig)).length, 1);
  assert.equal(zuSchnell(untertitel(SZENEN)).length, 0);
});

test("Kapitel, Transkript und Wortzahl kommen aus derselben Quelle wie die Untertitel", () => {
  assert.deepEqual(kapitelliste(SZENEN), [{ zeit: 0, titel: "Einstieg" }, { zeit: 30, titel: "Schluss" }]);
  const text = alsTranskripttext(SZENEN);
  assert.match(text, /\[0:00\] Einstieg/);
  assert.match(text, /Erster Satz\. Zweiter Satz, etwas länger\./);
  assert.equal(sprechwoerter(SZENEN), 8);
});

// ════════════════════════════════════════════════════════════════════
console.log("\nInhaltsschema");

test("Die drei Referenzdateien sind gültig", () => {
  for (const [kennung, vorlage, typ] of [["01.04", "motion", "animated_video"], ["03.02", "prompt-studio", "interactive"], ["10.04", "workflow-lab", "interactive"]] as const) {
    const l = lektion(kennung, vorlage);
    assert.equal(l.id, kennung);
    assert.equal(l.type, typ);
    assert.equal(l.runtimeAi, false);
    assert.equal(l.moduleId, kennung.slice(0, 2));
    assert.equal(l.locale, "de-DE");
    assert.equal(l.sections.filter((s) => s.type === "stage").length, 1);
    assert.ok(l.learningObjectives.length >= 2);
    assert.ok(l.alternative.length >= 400, "die Textfassung für den abgeschalteten Fall fehlt");
    assert.ok(l.featureFlags.every(istFreigabe));
    assert.equal(l.completionPolicy, "self_mark");
    assert.ok(typeof ENGINEVERSION[l.template] === "number");
  }
});

test("runtimeAi: true wird abgewiesen — eine Lektion ruft im Betrieb kein Modell auf", () => {
  const roh = structuredClone(datei("03.02")) as Record<string, unknown>;
  roh.runtimeAi = true;
  const e = leseLektion(roh);
  assert.equal(e.ok, false);
  if (!e.ok) assert.ok(e.fehler.some((f) => f.pfad === "runtimeAi" && /kein KI-Modell/.test(f.text)));
  delete roh.runtimeAi;
  assert.equal(leseLektion(roh).ok, false, "auch ohne die Angabe gilt die Datei nicht");
});

test("Unbekannte Vorlagen und kaputte Dateien werden sicher abgewiesen, nicht geraten", () => {
  const roh = structuredClone(datei("10.04")) as Record<string, unknown>;
  const fremd = leseLektion({ ...roh, template: "live-chat" });
  assert.equal(fremd.ok, false);
  if (!fremd.ok) assert.ok(fremd.fehler.some((f) => f.pfad === "template" && VORLAGEN.every((v) => f.text.includes(v))));
  for (const unsinn of [null, undefined, 42, "text", [], {}]) assert.equal(leseLektion(unsinn).ok, false);
  assert.equal(leseLektion({ ...roh, moduleId: "03" }).ok, false, "Modul und Kennung müssen zusammenpassen");
  assert.equal(leseLektion({ ...roh, alternative: "zu kurz" }).ok, false, "ohne vollständige Textfassung gilt die Lektion nicht");
  assert.equal(leseLektion({ ...roh, sections: (roh.sections as { type: string }[]).filter((s) => s.type !== "stage") }).ok, false);
});

test("Querverweise: Was die Datei nennt, muss es in ihr geben", () => {
  const lab = structuredClone(datei("10.04")) as { content: { stufen: { erwartet: { testfall: string; ergebnis: string }[]; testfaelle: string[] }[]; aktionen: { pflicht: string[] }[] } };
  lab.content.stufen[0].erwartet[0].testfall = "Z99";
  assert.equal(leseLektion(lab).ok, false);
  const lab2 = structuredClone(datei("10.04")) as typeof lab;
  lab2.content.stufen[0].erwartet[0].ergebnis = "zaubern";
  assert.equal(leseLektion(lab2).ok, false);
  const lab3 = structuredClone(datei("10.04")) as typeof lab;
  lab3.content.aktionen[0].pflicht = ["gibt_es_nicht"];
  assert.equal(leseLektion(lab3).ok, false);

  const studio = structuredClone(datei("03.02")) as { content: { vergleiche: { fassungen: { texte: Record<string, string>; hinweise: Record<string, string> }[] }[] } };
  studio.content.vergleiche[0].fassungen[0].texte.stimmung = "fröhlich";
  assert.equal(leseLektion(studio).ok, false);
  const studio2 = structuredClone(datei("03.02")) as typeof studio;
  studio2.content.vergleiche[0].fassungen[0].hinweise.schoenheit = "hübsch";
  assert.equal(leseLektion(studio2).ok, false);

  const film = structuredClone(datei("01.04")) as { content: { szenen: Record<string, unknown>[] } };
  film.content.szenen[1].id = film.content.szenen[0].id;
  assert.equal(leseLektion(film).ok, false, "doppelte Szenenkennung");
});

test("Herkunft: Eine Modellausgabe gilt nur mit Modell, Datum und Prompt im Wortlaut", () => {
  type Mit = { content: { vergleiche: { fassungen: { herkunft: Record<string, unknown> }[] }[] } };
  const mit = (herkunft: Record<string, unknown>) => {
    const roh = structuredClone(datei("03.02")) as Mit;
    roh.content.vergleiche[0].fassungen[0].herkunft = herkunft;
    return leseLektion(roh).ok;
  };
  assert.equal(mit({ art: "modell", modell: "Beispielmodell 1", datum: "2026-12-01", prompt: "Antworte auf die Anfrage." }), true);
  assert.equal(mit({ art: "modell", modell: "Beispielmodell 1", datum: "2026-12-01" }), false, "ohne Prompt");
  assert.equal(mit({ art: "modell", datum: "2026-12-01", prompt: "Antworte auf die Anfrage." }), false, "ohne Modell");
  assert.equal(mit({ art: "modell", modell: "Beispielmodell 1", datum: "Dezember", prompt: "Antworte auf die Anfrage." }), false, "ohne lesbares Datum");
  assert.equal(mit({ art: "synthetisch", datum: "2026-12-11" }), false, "ein erfundenes Beispiel muss sagen, dass es eines ist");
  assert.equal(mit({ art: "geraten" }), false);
});

test("Ton: Die Sprecheraufnahme muss als Audio unter den Assets stehen", () => {
  type Film = { assets: { id: string; kind: string; path: string }[]; content: { ton?: string } };
  const mit = (aendere: (f: Film) => void) => {
    const roh = structuredClone(datei("01.04")) as Film;
    aendere(roh);
    return leseLektion(roh).ok;
  };
  assert.equal(mit((f) => { f.assets = [{ id: "sprecher", kind: "audio", path: "01.04/sprecher.mp3" }]; f.content.ton = "sprecher"; }), true);
  assert.equal(mit((f) => { f.assets = []; delete f.content.ton; }), true, "ohne Ton ist die Lektion gültig — sie läuft dann stumm");
  assert.equal(mit((f) => { f.assets = []; f.content.ton = "sprecher"; }), false, "Ton genannt, aber kein Asset");
  assert.equal(mit((f) => { f.assets = [{ id: "sprecher", kind: "image", path: "01.04/bild.png" }]; f.content.ton = "sprecher"; }), false, "das Asset ist kein Audio");
  assert.equal(mit((f) => { f.assets = [{ id: "sprecher", kind: "audio", path: "../../geheim.mp3" }]; f.content.ton = "sprecher"; }), false, "der Weg verlässt den Ordner");
  assert.equal(mit((f) => { f.assets = [{ id: "sprecher", kind: "audio", path: "/etc/passwd" }]; f.content.ton = "sprecher"; }), false, "absolute Wege gibt es nicht");
});

test("Bereichsanfragen: genau die gemeinten Bytes, nichts hinter dem Ende", () => {
  assert.deepEqual(bytebereich("bytes=0-", 1000), { von: 0, bis: 999 });
  assert.deepEqual(bytebereich("bytes=200-299", 1000), { von: 200, bis: 299 });
  assert.deepEqual(bytebereich("bytes=900-5000", 1000), { von: 900, bis: 999 });
  assert.deepEqual(bytebereich("bytes=-100", 1000), { von: 900, bis: 999 });
  assert.deepEqual(bytebereich("bytes=-5000", 1000), { von: 0, bis: 999 });
  for (const unsinn of [null, "", "bytes=", "bytes=-", "bytes=1000-", "bytes=5-2", "bytes=0-1,5-9", "items=0-5", "bytes=a-b", "bytes=-0"]) {
    assert.equal(bytebereich(unsinn, 1000), null, String(unsinn));
  }
  assert.equal(bytebereich("bytes=0-", 0), null);
});

test("Eine Verteilung, die nicht 1 ergibt, ist keine", () => {
  const film = structuredClone(datei("01.04")) as { content: { szenen: { art: string; verteilung?: { anteil: number }[] }[] } };
  const szene = film.content.szenen.find((s) => s.art === "demo_klassifikator");
  assert.ok(szene?.verteilung);
  szene.verteilung[0].anteil += 0.05;
  const e = leseLektion(film);
  assert.equal(e.ok, false);
  if (!e.ok) assert.ok(e.fehler.some((f) => /nicht 1/.test(f.text)));
});

// ════════════════════════════════════════════════════════════════════
console.log("\nReferenzlektion 10.04 — Automation Sandbox");

const lab = lektion("10.04", "workflow-lab").content;
const labSzenario: Szenario = { felder: lab.felder, aktionen: lab.aktionen };
const faelleVon = (ids: string[]) => ids.map((id) => lab.testfaelle.find((t) => t.id === id) as Testfall);

test("Jede Stufe beginnt mit einer echten Aufgabe: Der Startzustand verfehlt das Ziel", () => {
  for (const stufe of lab.stufen) {
    assert.ok(stufe.erwartet.length > 0, `${stufe.id} nennt kein Ziel`);
    const ab = gleicheAb(fuehreAlleAus(stufe.start, faelleVon(stufe.testfaelle), labSzenario), stufe.erwartet);
    assert.ok(ab.some((a) => !a.trifft), `${stufe.id} wäre schon im Startzustand gelöst`);
  }
});

test("Jede Auflösung ist lauffähig und trifft, was die Stufe verlangt", () => {
  for (const stufe of lab.stufen) {
    const w = stufe.aufloesung.workflow;
    assert.deepEqual(pruefeWorkflow(w, labSzenario).filter((b) => b.art === "fehler"), [], `${stufe.id}: Auflösung hat Fehler`);
    const ab = gleicheAb(fuehreAlleAus(w, faelleVon(stufe.testfaelle), labSzenario), stufe.erwartet);
    assert.deepEqual(ab.filter((a) => !a.trifft), [], `${stufe.id}: Auflösung verfehlt ihr Ziel`);
    assert.ok(stufe.aufloesung.text.length > 80);
  }
});

test("Die freie Werkbank deckt ab, was die Abnahme verlangt: drei Mailarten, fehlendes Feld, Dublette, Zeitüberschreitung", () => {
  const frei = lab.stufen.at(-1)!;
  const faelle = faelleVon(frei.testfaelle);
  assert.deepEqual(new Set(faelle.map((t) => t.vorbereitet?.kategorie)), new Set(["Anfrage", "Rechnung", "Support"]));
  assert.ok(faelle.some((t) => t.stoerung && t.stoerung.fehlversuche > 0), "kein Testfall mit Zeitüberschreitung");
  assert.ok(faelle.some((t) => Object.values(t.daten).some((v) => v === null || v === "")), "kein Testfall mit fehlendem Feld");
  const anfragen = faelle.map((t) => t.daten.anfrage);
  assert.ok(new Set(anfragen).size < anfragen.length, "keine Dublette unter den Testfällen");

  const laeufe = fuehreAlleAus(frei.aufloesung.workflow, faelle, labSzenario);
  const ergebnis = Object.fromEntries(laeufe.map((l) => [l.testfallId, ergebnisVon(l)]));
  assert.deepEqual(ergebnis, {
    A17: "rueckfrage",
    A18: "standardangebot",
    A22: "gruppenangebot",
    A19: "standardangebot",
    A20: "rueckfrage",
    A17b: "schon_erledigt",
    A21: "standardangebot",
    R1: "buchhaltung",
    S1: "support",
  });
  // Die Zeitüberschreitung wird durch Wiederholen überstanden — mit genau einer Aktion.
  const a21 = laeufe.find((l) => l.testfallId === "A21")!;
  assert.equal(a21.aktionen.length, 1);
  assert.ok((a21.schritte.find((s) => (s.versuche ?? 1) > 1)?.versuche ?? 0) >= 2);
  // Kein Lauf braucht auch nur annähernd das Schrittlimit.
  assert.ok(laeufe.every((l) => l.schritte.length < 15));
});

test("Die Lernwelt enthält keine echten Adressen", () => {
  const text = JSON.stringify(lab);
  const adressen = text.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) ?? [];
  assert.ok(adressen.length > 0);
  assert.ok(adressen.every((a) => /\.example$/.test(a)), `nicht reserviert: ${adressen.filter((a) => !/\.example$/.test(a)).join(", ")}`);
});

// ════════════════════════════════════════════════════════════════════
console.log("\nReferenzlektion 03.02 — Prompt Architecture Studio");

const studio = lektion("03.02", "prompt-studio").content;

test("Sechs Bausteine, vier Kriterien, drei Fälle mit je mindestens zwei Fassungen", () => {
  assert.deepEqual(studio.bausteine.map((b) => b.key), ["aufgabe", "adressat", "kontext", "grenzen", "format", "pruefkriterium"]);
  assert.deepEqual(studio.kriterien.map((x) => x.key), ["faktentreue", "format", "vollstaendigkeit", "anforderungen"]);
  assert.ok(studio.vergleiche.length >= 3);
  for (const v of studio.vergleiche) {
    assert.ok(v.fassungen.length >= 2, `${v.id} hat nur eine Fassung`);
    assert.ok(v.fassungen.some((f) => Object.keys(f.texte).length === 6), `${v.id} zeigt nie alle sechs Bausteine`);
    assert.ok(new Set(v.fassungen.map((f) => f.ausgabe)).size === v.fassungen.length, `${v.id}: zwei Fassungen mit derselben Ausgabe`);
  }
});

test("Jede vorbereitete Ausgabe trägt ihre Herkunft — und keine gibt sich als Modellantwort aus", () => {
  for (const v of studio.vergleiche) {
    for (const f of v.fassungen) {
      assert.ok(f.herkunft, `${v.id}/${f.id} ohne Herkunft`);
      assert.match(f.herkunft.datum, /^\d{4}-\d{2}-\d{2}$/);
      if (f.herkunft.art === "synthetisch") assert.ok(f.herkunft.hinweis.length > 10);
      else assert.ok(f.herkunft.modell.length > 1 && f.herkunft.prompt.length >= 10, "eine Modellausgabe braucht Modell und Prompt");
      // Zu jedem Kriterium steht ein Hinweis der Redaktion bereit.
      assert.deepEqual(Object.keys(f.hinweise).sort(), studio.kriterien.map((x) => x.key).sort());
    }
  }
});

test("Die vollständige Fassung hält ein, was ihr eigener Auftrag verlangt", () => {
  const gruppe = studio.vergleiche.find((v) => v.id === "gruppenanfrage")!;
  const voll = gruppe.fassungen.find((f) => Object.keys(f.texte).length === 6)!;
  assert.match(voll.texte.format, /50 Wörter/);
  assert.ok(woerter(voll.ausgabe) <= 50, `${woerter(voll.ausgabe)} Wörter`);
  assert.ok(!/€|Euro|\bEUR\b/.test(voll.ausgabe), "die Grenze „kein Preis“ ist verletzt");
  assert.match(voll.ausgabe, /Ort/);
  // Die dünne Fassung zeigt das Gegenteil: Sie erfindet, was niemand gesagt hat.
  const duenn = gruppe.fassungen.find((f) => Object.keys(f.texte).length === 1)!;
  assert.ok(/€/.test(duenn.ausgabe) && woerter(duenn.ausgabe) > 50);
});

test("Der Praxisfall: Jede offene Frage wird von einem Baustein geklärt, die Vorlage hat keine Lücken", () => {
  const keys = new Set(studio.bausteine.map((b) => b.key));
  assert.ok(studio.fall.offeneFragen.length >= 5);
  assert.ok(studio.fall.offeneFragen.every((f) => keys.has(f.geklaertDurch)));
  assert.deepEqual(new Set(studio.fall.offeneFragen.map((f) => f.geklaertDurch)).size >= 4, true);
  const stand = standAus(studio.bausteine, studio.fall.texte);
  const werte = Object.fromEntries(studio.fall.variablen.map((v) => [v.name, v.wert]));
  assert.deepEqual(variablenIn(studio.bausteine, stand).sort(), studio.fall.variablen.map((v) => v.name).sort());
  assert.deepEqual(setzeZusammen(studio.bausteine, stand, werte).luecken, []);
  assert.deepEqual(pruefePrompt(studio.bausteine, stand, werte), [], "der Musterprompt besteht die eigenen Regeln nicht");
});

// ════════════════════════════════════════════════════════════════════
console.log("\nReferenzlektion 01.04 — AI Through Time");

const film = lektion("01.04", "motion");

test("Sprechertext und Bild passen zusammen: keine Zeile zu schnell, keine über ihre Szene hinaus", () => {
  const { szenen } = film.content;
  const plan = zeitplan(szenen);
  assert.ok(plan.gesamt >= 180 && plan.gesamt <= 480, `${plan.gesamt} s`);
  assert.ok(Math.abs(plan.gesamt / 60 - film.minutes) <= 2, "die angegebene Dauer passt nicht zur Animation");
  const zeilen = untertitel(szenen);
  assert.deepEqual(zuSchnell(zeilen), []);
  assert.ok(zeilen.every((z) => z.bis <= plan.gesamt));
  const tempo = sprechwoerter(szenen) / (plan.gesamt / 60);
  assert.ok(tempo >= 90 && tempo <= 150, `${Math.round(tempo)} Wörter je Minute`);
  assert.ok(kapitelliste(szenen).length >= 5);
});

test("Die Lektion hat Praxisfall, Denkpause, Zusammenfassung, Transferfrage und Quellen", () => {
  const arten = film.content.szenen.map((s) => s.art);
  for (const art of ["titel", "fallstudie", "zeitstrahl", "demo_regel", "demo_klassifikator", "demo_generator", "vergleich", "zusammenfassung"]) {
    assert.ok(arten.includes(art as (typeof arten)[number]), `Szene „${art}“ fehlt`);
  }
  assert.ok(film.content.szenen.some((s) => s.art === "frage" && s.haltepunkt), "keine Denkpause");
  assert.equal(arten.at(-1), "frage", "die Animation endet nicht mit der Transferfrage");
  assert.ok(film.sources.length >= 5);
  assert.ok(film.sources.every((q) => q.title.length > 5));
  // Demonstrationen sind als schematisch gekennzeichnet, nicht als Messung.
  const klass = film.content.szenen.find((s) => s.art === "demo_klassifikator");
  assert.ok(klass && klass.art === "demo_klassifikator" && klass.hinweis.length > 10);
});

test("Der Zeitstrahl: Ereignisse liegen in der Zeit, Epochen schließen aneinander an", () => {
  const strahlen = film.content.szenen.filter((s) => s.art === "zeitstrahl");
  assert.ok(strahlen.length >= 3);
  for (const s of strahlen) {
    if (s.art !== "zeitstrahl") continue;
    assert.ok(s.ereignisse.every((e) => e.jahr >= s.von && e.jahr <= s.bis));
    for (let i = 1; i < s.epochen.length; i++) assert.equal(s.epochen[i].von, s.epochen[i - 1].bis, "Lücke zwischen zwei Epochen");
  }
});

// ════════════════════════════════════════════════════════════════════
console.log("\nKatalog, Freigabe, Schalter");

const katalog = JSON.parse(readFileSync(path.join(ORDNER, "katalog.json"), "utf8")) as {
  lektionen: { id: string; moduleId: string; titel: string; format: "A" | "I"; vorlage: string; vorlageGebaut: boolean; kernkonzept: string; abnahme: string }[];
};

test("Der Katalog nennt 55 Lektionen: 20 Animationen, 35 Lernumgebungen, jede Kennung einmal", () => {
  const l = katalog.lektionen;
  assert.equal(l.length, 55);
  assert.equal(l.filter((x) => x.format === "A").length, 20);
  assert.equal(l.filter((x) => x.format === "I").length, 35);
  assert.equal(new Set(l.map((x) => x.id)).size, 55);
  assert.ok(l.every((x) => /^\d{2}\.\d{2}$/.test(x.id) && x.moduleId === x.id.slice(0, 2) && x.titel && x.kernkonzept && x.abnahme));
  assert.ok(l.filter((x) => x.format === "A").every((x) => x.vorlage === "motion"));
  // „Gebaut" heißt: Die Vorlage gibt es im Schema.
  assert.ok(l.every((x) => x.vorlageGebaut === (VORLAGEN as readonly string[]).includes(x.vorlage)));
  assert.ok(!l.some((x) => x.id === "01.03"), "01.03 bleibt ein aufgenommenes Video");
});

test("Jede Lektionsdatei steht im Katalog — mit derselben Vorlage und demselben Titel", () => {
  const dateien = readdirSync(path.join(ORDNER, "lektionen")).filter((n) => n.endsWith(".json"));
  assert.ok(dateien.length >= 3);
  for (const name of dateien) {
    const kennung = name.replace(/\.json$/, "");
    const gelesen = leseLektion(datei(kennung));
    assert.ok(gelesen.ok, `${name} ist ungültig`);
    if (!gelesen.ok) continue;
    const eintrag = katalog.lektionen.find((x) => x.id === kennung);
    assert.ok(eintrag, `${kennung} fehlt im Katalog`);
    assert.equal(gelesen.lektion.id, kennung, "Dateiname und Kennung weichen ab");
    assert.equal(eintrag.vorlage, gelesen.lektion.template);
    assert.equal(eintrag.titel, gelesen.lektion.title);
    assert.equal(eintrag.format, gelesen.lektion.type === "animated_video" ? "A" : "I");
  }
});

test("Jede Werkbank-Lektion: Die Auflösung erfüllt den Auftrag, der Ausgangsablauf noch nicht", () => {
  const dateien = readdirSync(path.join(ORDNER, "lektionen")).filter((n) => n.endsWith(".json"));
  let stufen = 0;
  for (const name of dateien) {
    const gelesen = leseLektion(datei(name.replace(/\.json$/, "")));
    if (!gelesen.ok || gelesen.lektion.template !== "workflow-lab") continue;
    const c = gelesen.lektion.content;
    for (const s of c.stufen) {
      const wo = `${name} · ${s.id}`;
      const faelle = s.testfaelle.map((id) => c.testfaelle.find((t) => t.id === id) as Testfall);
      const erfuellt = (w: Workflow) => {
        const laeufe = fuehreAlleAus(w, faelle, c);
        return gleicheAb(laeufe, s.erwartet).every((a) => a.trifft) && (!s.zeitziel || laeufe.every((l) => trifftZeitziel(l, s.zeitziel as NonNullable<typeof s.zeitziel>)));
      };
      assert.deepEqual(pruefeWorkflow(s.start, c).filter((b) => b.art === "fehler"), [], `${wo}: Der Ausgangsablauf läuft nicht`);
      assert.deepEqual(pruefeWorkflow(s.aufloesung.workflow, c).filter((b) => b.art === "fehler"), [], `${wo}: Die Auflösung läuft nicht`);
      assert.ok(erfuellt(s.aufloesung.workflow), `${wo}: Die Auflösung erfüllt den Auftrag nicht`);
      if (s.erwartet.length > 0 || s.zeitziel) assert.ok(!erfuellt(s.start), `${wo}: Der Auftrag ist schon am Anfang erfüllt`);
      stufen++;
    }
  }
  assert.ok(stufen >= 16);
});

test("Fertig zählt nur, was veröffentlicht ist", () => {
  const gebaut = { vorlageGebaut: true };
  assert.equal(standImKatalog({ vorlageGebaut: false }, false, null), "offen");
  assert.equal(standImKatalog(gebaut, false, null), "vorlage");
  assert.equal(standImKatalog(gebaut, true, null), "datei");
  assert.equal(standImKatalog(gebaut, true, { veroeffentlicht: null, entwurf: true }), "entwurf");
  assert.equal(standImKatalog(gebaut, true, { veroeffentlicht: null, entwurf: false }), "entwurf", "zurückgenommen ist nicht veröffentlicht");
  assert.equal(standImKatalog(gebaut, true, { veroeffentlicht: 2, entwurf: true }), "veroeffentlicht");
});

test("Freigabe: Drei Prüfungen, jede mit Namen und Datum — sonst zählt sie nicht", () => {
  assert.deepEqual(fehlendePruefungen({}), ["redaktion", "technik", "recht"]);
  const stand = lesePruefstand({ redaktion: { am: "2026-12-11T10:00:00.000Z", von: "M. Beispiel" }, technik: { am: "2026-12-11" }, recht: true, sonstiges: { am: "x", von: "y" } });
  assert.deepEqual(Object.keys(stand), ["redaktion"]);
  assert.deepEqual(fehlendePruefungen(stand), ["technik", "recht"]);
  assert.deepEqual(lesePruefstand(null), {});
  assert.deepEqual(lesePruefstand("ja"), {});
});

test("Schalter: Programmierte Lektionen sind abschaltbar, die Selbstkontrolle steht bis zur Freigabe aus", () => {
  const schluessel = FREIGABEN.map((f) => f.schluessel);
  assert.ok(schluessel.includes("interaktive_lektionen"));
  assert.ok(schluessel.includes("lektion_selbstkontrolle"));
  const standard = abgeschalteteAus([]);
  assert.equal(istAktiv("interaktive_lektionen", standard), true);
  assert.equal(istAktiv("lektion_selbstkontrolle", standard), false, "Bewertung nur nach Freigabe");
  // Die Selbstkontrolle sitzt auf den Lektionen auf: ohne sie läuft auch sie nicht.
  const ohneLektionen = abgeschalteteAus([{ schluessel: "interaktive_lektionen", aktiv: false }, { schluessel: "lektion_selbstkontrolle", aktiv: true }]);
  assert.equal(istAktiv("lektion_selbstkontrolle", ohneLektionen), false);
  assert.equal(istAktiv("lektion_selbstkontrolle", abgeschalteteAus([{ schluessel: "lektion_selbstkontrolle", aktiv: true }])), true);
});

test("Null KI im Betrieb: Keine Engine und keine Komponente der Lektionen lädt das KI-Modul oder nennt einen Anbieter", () => {
  const wurzel = process.cwd();
  const ordner = ["src/lib/akademie/lernen", "src/components/akademie/lernen"];
  const dateien: string[] = [];
  const sammle = (d: string) => {
    for (const e of readdirSync(path.join(wurzel, d), { withFileTypes: true })) {
      if (e.isDirectory()) sammle(path.join(d, e.name));
      else if (/\.(ts|tsx)$/.test(e.name)) dateien.push(path.join(d, e.name));
    }
  };
  ordner.forEach(sammle);
  assert.ok(dateien.length >= 20);
  // Erlaubt ist, was hier steht — und sonst nichts. Wer eine neue Abhängigkeit braucht, muss sie hier
  // eintragen und begründen können; ein KI-Modul, ein SDK oder ein Netzclient gehört nicht dazu.
  const erlaubt = [
    /^\.{1,2}\//, // Nachbardateien
    /^@\/lib\/akademie\/lernen\//,
    /^@\/lib\/akademie\/vorlage$/,
    /^@\/components\/akademie\/textinhalt$/,
    /^react$/,
    /^react-dom$/,
    /^next\/dynamic$/,
    /^lucide-react$/,
    /^zod$/,
    /^zod\/locales$/,
    /^node:(path|fs\/promises)$/,
  ];
  const nurImDienst = /^@\/lib\/db$/;
  const fremd = /api\.anthropic\.com|api\.openai\.com|generativelanguage\.googleapis\.com|\bfetch\(|XMLHttpRequest|WebSocket\(|EventSource\(|sendBeacon\(|process\.env\./;
  let importe = 0;
  for (const d of dateien) {
    const text = readFileSync(path.join(wurzel, d), "utf8");
    for (const m of text.matchAll(/(?:from\s+|import\(\s*)["']([^"']+)["']/g)) {
      importe++;
      const quelle = m[1];
      // Relative Wege dürfen den Bereich nicht verlassen — außer zu Schaltern und Platzhaltern der Academy.
      if (quelle.startsWith(".")) {
        const ziel = path.normalize(path.join(path.dirname(d), quelle)).replace(/\\/g, "/");
        assert.ok(ordner.some((o) => ziel.startsWith(o)) || ["src/lib/akademie/freigaben", "src/lib/akademie/vorlage"].includes(ziel), `${d} lädt ${quelle}`);
        continue;
      }
      const ok = erlaubt.some((r) => r.test(quelle)) || (nurImDienst.test(quelle) && d.endsWith("lernen/dienst.ts"));
      assert.ok(ok, `${d} lädt „${quelle}“ — das steht nicht auf der Liste`);
    }
    // Kein Netzaufruf, kein Schlüssel aus der Umgebung: Gespeichert wird über Aktionen des Rahmens.
    assert.ok(!fremd.test(text), `${d}: ${text.match(fremd)?.[0]}`);
  }
  assert.ok(importe > 60);
});

console.log(`\n${passed} Tests bestanden.\n`);
