/**
 * Tests des Radar zur Selbstanalyse.
 * Ausführen mit: npx tsx tests/radar-selbst.ts
 *
 * Geprüft wird, was die Fassung ohne Berater verspricht: derselbe Katalog und
 * dieselbe Rechnung wie im Gespräch, ein Weg, der sich aus den Antworten
 * ergibt, ein Bericht ohne erfundene Zahlen und ohne Verkaufston — und dass
 * ein gut aufgestellter Betrieb das auch gesagt bekommt.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { DIMENSIONEN, FRAGEN, KATALOG_VERSION, POTENZIALFELDER, SPOTLIGHT_PROZESSE, STUFEN } from "../src/lib/radar/catalog";
import { bewerteRadar } from "../src/lib/radar/engine";
import {
  DIMENSION_LESART,
  EMPFEHLUNGEN,
  MAX_ABLAEUFE,
  SELBST_PROFIL,
  abhakbar,
  ablaufAussage,
  eingabeFuer,
  erstelleBericht,
  feldBeleg,
  interneEinordnung,
  kannAbschliessen,
  leererStand,
  leseStand,
  offenerSchritt,
  pruefeProfil,
  schritte,
  selbstAnsicht,
  setzeAntwort,
  vergleiche,
  waehleAblaeufe,
  type SelbstBericht,
  type SelbstStand,
} from "../src/lib/radar/selbst";

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (e) {
    console.error(`FEHLT  ${name}`);
    console.error(`       ${e instanceof Error ? e.message : String(e)}`);
    process.exitCode = 1;
  }
}

const TAG = new Date("2026-12-12T10:00:00.000Z");

/** Ein Stand aus Kurzschreibweise. Jede Antwort geht durch `setzeAntwort` — wie im Betrieb. */
function baue(
  antworten: Record<string, string[]>,
  ablaeufe: Array<{ key: string; antworten: Record<string, string[]> }> = [],
  profil: Record<string, unknown> = { firma: "Testbetrieb Muster (erfunden)", groesse: "g_10_24" }
): SelbstStand {
  let stand = leererStand();
  const p = pruefeProfil(profil);
  assert.ok(p.ok, "Profil der Testperson ist gültig");
  if (p.ok) stand.profil = p.profil;
  for (const [key, optionen] of Object.entries(antworten)) {
    const r = setzeAntwort(stand, key, optionen);
    assert.ok(r.ok, `${key}: ${r.ok ? "" : r.grund}`);
    if (r.ok) stand = r.stand;
  }
  if (ablaeufe.length > 0) {
    const w = waehleAblaeufe(stand, ablaeufe.map((a) => a.key));
    assert.ok(w.ok);
    if (w.ok) stand = w.stand;
    for (const a of ablaeufe) {
      for (const [key, optionen] of Object.entries(a.antworten)) {
        const r = setzeAntwort(stand, `${a.key}:${key}`, optionen);
        assert.ok(r.ok, `${a.key}:${key}: ${r.ok ? "" : r.grund}`);
        if (r.ok) stand = r.stand;
      }
    }
  }
  return stand;
}

// Drei erfundene Betriebe. Keine echten Daten.
const GUT = () =>
  baue(
    { P1: ["P1-A"], P2: ["P2-A"], P3: ["P3-A"], P5: ["P5-A"], P6: ["P6-A"], P7: ["P7-A"], P8: ["P8-A"], P9: ["P9-X"], P10: ["P10-A"], P11: ["P11-A"], P12: ["P12-A"] },
    [{ key: "sp_auftrag", antworten: { S1: ["S1-A"], S2: ["S2-A"], S3: ["S3-X"], S4: ["S4-C"], S5: ["S5-C"] } }]
  );

const DEUTLICH = () =>
  baue(
    { P1: ["P1-C"], P2: ["P2-D"], P3: ["P3-C"], P4: ["P4-C"], P5: ["P5-C"], P6: ["P6-C"], P7: ["P7-C"], P9: ["P9-ANGEBOT", "P9-RECHNUNG", "P9-SUCHEN"], P10: ["P10-C"], P11: ["P11-B"], P12: ["P12-C"] },
    [
      { key: "sp_angebot", antworten: { S1: ["S1-C"], S2: ["S2-C"], S3: ["S3-DOPPELT", "S3-FEHLER"], S4: ["S4-A"], S5: ["S5-A"] } },
      { key: "sp_dokumente", antworten: { S1: ["S1-A"], S2: ["S2-A"], S3: ["S3-X"], S4: ["S4-D"], S5: ["S5-C"] } },
    ],
    { firma: "Testbetrieb Zettelwirtschaft (erfunden)", branche: "Haustechnik", groesse: "g_25_49", bereiche: ["b_vertrieb"], herausforderung: "Angebote dauern zu lange.", ziel: "Weniger Abtippen." }
  );

const LUECKENHAFT = () =>
  baue(
    { P1: ["P1-X"], P2: ["P2-X"], P3: ["P3-X"], P5: ["P5-X"], P6: [], P7: ["P7-X"], P9: [], P10: ["P10-X"], P11: ["P11-X"], P12: ["P12-X"] },
    [{ key: "sp_verwaltung", antworten: { S1: [], S2: [], S3: [], S4: [], S5: [] } }]
  );

// ─── Katalog und Texte ───────────────────────────────────────────────────────

test("jedes Potenzialfeld hat eine Empfehlung mit Schritten, Erkennungszeichen und Hilfe-Hinweis", () => {
  for (const key of Object.keys(POTENZIALFELDER)) {
    const e = EMPFEHLUNGEN[key as keyof typeof EMPFEHLUNGEN];
    assert.ok(e, `Empfehlung für ${key} fehlt`);
    assert.ok(e.schritte.length >= 3 && e.schritte.length <= 5, `${key}: drei bis fünf Schritte`);
    assert.ok(e.worum.length > 30 && e.woran.length > 20 && e.hilfe.length > 20, `${key}: Texte vollständig`);
  }
  assert.equal(Object.keys(EMPFEHLUNGEN).length, Object.keys(POTENZIALFELDER).length);
});

test("jede Dimension hat für jede Lage eine Lesart", () => {
  for (const key of Object.keys(DIMENSIONEN)) {
    const l = DIMENSION_LESART[key as keyof typeof DIMENSION_LESART];
    for (const lage of ["ausbau", "solide", "stark"] as const) {
      assert.ok(l?.[lage]?.length > 20, `${key}/${lage}`);
    }
  }
});

test("Empfehlungen und Lesarten versprechen nichts: keine Prozente, keine Beträge, keine Zusagen", () => {
  const texte = [
    ...Object.values(EMPFEHLUNGEN).flatMap((e) => [e.worum, e.woran, e.hilfe, ...e.schritte]),
    ...Object.values(DIMENSION_LESART).flatMap((l) => Object.values(l)),
  ];
  for (const t of texte) {
    assert.ok(!/%|€|\bEuro\b/i.test(t), `Zahl mit Einheit in: ${t}`);
    assert.ok(!/\bspar|garant|verdoppel|halbier|amortis|rendite/i.test(t), `Versprechen in: ${t}`);
    assert.ok(!/\b(du|dein|dir|dich)\b/i.test(t), `Anrede „Du“ in: ${t}`);
  }
});

test("das Profil fragt den Betrieb selbst — mit den Auswahlschlüsseln des Katalogs", () => {
  const keys = SELBST_PROFIL.map((f) => f.key);
  assert.deepEqual(keys, ["firma", "branche", "groesse", "modell", "bereiche", "herausforderung", "ziel"]);
  for (const f of SELBST_PROFIL) {
    assert.ok(!/\b(ihm|er sich|der Betrieb sich)\b/.test(f.label), `${f.key} spricht über den Betrieb statt mit ihm`);
    if (f.art === "auswahl" || f.art === "mehrfach") assert.ok(f.optionen.length >= 5, `${f.key} hat Auswahl`);
  }
  // Die Vorschläge für die Abläufe hängen an genau diesen Schlüsseln.
  const bereiche = SELBST_PROFIL.find((f) => f.key === "bereiche");
  assert.ok(bereiche && bereiche.art === "mehrfach");
  const erlaubt = new Set(bereiche.optionen.map((o) => o.key));
  for (const p of SPOTLIGHT_PROZESSE) for (const b of p.bereiche) assert.ok(erlaubt.has(b), `${p.key} verweist auf ${b}`);
});

// ─── Profil ──────────────────────────────────────────────────────────────────

test("das Profil verlangt Namen und Größe, sonst nichts", () => {
  const leer = pruefeProfil({});
  assert.ok(!leer.ok);
  if (!leer.ok) assert.deepEqual(Object.keys(leer.fehler).sort(), ["firma", "groesse"]);
  const knapp = pruefeProfil({ firma: "  Testbetrieb  ", groesse: "g_2_9" });
  assert.ok(knapp.ok);
  if (knapp.ok) assert.equal(knapp.profil.firma, "Testbetrieb");
});

test("das Profil weist Unbekanntes und Überlanges zurück", () => {
  const a = pruefeProfil({ firma: "T", groesse: "riesig" });
  assert.ok(!a.ok && a.fehler.groesse);
  const b = pruefeProfil({ firma: "T", groesse: "g_2_9", bereiche: ["b_vertrieb", "b_gibtsnicht"] });
  assert.ok(!b.ok && b.fehler.bereiche);
  const c = pruefeProfil({ firma: "x".repeat(121), groesse: "g_2_9" });
  assert.ok(!c.ok && c.fehler.firma);
  const d = pruefeProfil({ firma: "T", groesse: "g_2_9", herausforderung: "y".repeat(601) });
  assert.ok(!d.ok && d.fehler.herausforderung);
});

// ─── Weg durch die Analyse ───────────────────────────────────────────────────

test("der Weg beginnt beim Profil und endet beim Abschluss", () => {
  const s = schritte(leererStand());
  assert.equal(s[0].id, "profil");
  assert.equal(s[s.length - 1].id, "abschluss");
  assert.equal(offenerSchritt(leererStand()), "profil");
  assert.ok(!kannAbschliessen(leererStand()));
});

test("Folgefragen erscheinen erst mit ihrer Voraussetzung — und verschwinden mit ihr, samt Antwort", () => {
  let stand = baue({ P1: ["P1-A"], P2: ["P2-A"], P3: ["P3-A"] });
  assert.ok(!schritte(stand).some((s) => s.id === "P4"), "P4 ohne mehrere Programme nicht gestellt");

  stand = baue({ P1: ["P1-A"], P2: ["P2-A"], P3: ["P3-C"], P4: ["P4-C"] });
  assert.ok(schritte(stand).some((s) => s.id === "P4"));
  assert.deepEqual(stand.antworten.P4, ["P4-C"]);

  const zurueck = setzeAntwort(stand, "P3", ["P3-A"]);
  assert.ok(zurueck.ok);
  if (zurueck.ok) {
    assert.ok(!schritte(zurueck.stand).some((s) => s.id === "P4"));
    assert.equal(zurueck.stand.antworten.P4, undefined, "die Antwort auf die entfallene Frage ist weg");
  }
});

test("eine Frage, die nicht ansteht, nimmt keine Antwort an", () => {
  const stand = baue({ P1: ["P1-A"], P3: ["P3-A"] });
  const p4 = setzeAntwort(stand, "P4", ["P4-A"]);
  assert.ok(!p4.ok, "P4 ist ohne P3-B/C nicht aktiv");
  const s1 = setzeAntwort(stand, "sp_angebot:S1", ["S1-A"]);
  assert.ok(!s1.ok, "ohne gewählten Ablauf keine Ablauf-Frage");
  assert.ok(!setzeAntwort(stand, "gibtsnicht", ["x"]).ok);
});

test("Antworten werden geprüft: bekannt, zur Frage gehörig, bei Einfachauswahl nur eine", () => {
  const stand = baue({});
  assert.ok(!setzeAntwort(stand, "P1", ["P2-A"]).ok, "fremde Option");
  assert.ok(!setzeAntwort(stand, "P1", ["P1-A", "P1-B"]).ok, "zwei Antworten auf eine Einfachauswahl");
  assert.ok(setzeAntwort(stand, "P9", ["P9-ANGEBOT", "P9-SUCHEN"]).ok, "Mehrfachauswahl");
});

test("„nichts davon“ und „weiß ich nicht“ stehen allein", () => {
  const r = setzeAntwort(baue({}), "P9", ["P9-ANGEBOT", "P9-X"]);
  assert.ok(r.ok);
  if (r.ok) assert.deepEqual(r.stand.antworten.P9, ["P9-X"]);
});

test("überspringen gilt als gesehen, aber nicht als Antwort", () => {
  const stand = baue({ P1: [] });
  const p1 = schritte(stand).find((s) => s.id === "P1");
  assert.ok(p1 && p1.art === "frage" && p1.erledigt && p1.uebersprungen);
  assert.equal(offenerSchritt(stand), "P2");
  const e = bewerteRadar(eingabeFuer(stand));
  assert.ok(e.offeneFragen.some((o) => o.frageKey === "P1"), "die Kernfrage bleibt offen");
});

test(`Abläufe: einer bis ${MAX_ABLAEUFE}, bekannt, ohne Doppelung — und schon Gesagtes bleibt`, () => {
  const stand = baue({});
  assert.ok(!waehleAblaeufe(stand, []).ok);
  assert.ok(!waehleAblaeufe(stand, ["sp_angebot", "sp_angebot"]).ok);
  assert.ok(!waehleAblaeufe(stand, ["sp_gibtsnicht"]).ok);
  assert.ok(!waehleAblaeufe(stand, SPOTLIGHT_PROZESSE.slice(0, MAX_ABLAEUFE + 1).map((p) => p.key)).ok);

  const mit = DEUTLICH();
  const getauscht = waehleAblaeufe(mit, ["sp_dokumente", "sp_angebot", "sp_rechnung"]);
  assert.ok(getauscht.ok);
  if (getauscht.ok) {
    assert.deepEqual(getauscht.stand.ablaeufe.map((a) => a.key), ["sp_dokumente", "sp_angebot", "sp_rechnung"]);
    assert.deepEqual(getauscht.stand.ablaeufe[1].antworten.S1, ["S1-C"], "Antworten wandern mit dem Ablauf");
    assert.deepEqual(getauscht.stand.ablaeufe[2].antworten, {}, "ein neuer Ablauf beginnt leer");
  }
});

test("jeder Ablauf bekommt seine eigenen Fragen, mit dem Namen des Ablaufs daneben", () => {
  const s = schritte(DEUTLICH()).filter((x) => x.art === "frage" && x.ablauf);
  const jeAblauf = FRAGEN.filter((f) => f.phase === "spotlight").length;
  assert.equal(s.length, 2 * jeAblauf);
  const erste = s[0];
  assert.ok(erste.art === "frage" && erste.frage.thema.includes("Angebotserstellung") && erste.frage.thema.includes("Ablauf 1 von 2"));
  assert.equal(erste.id, "sp_angebot:S1");
});

test("die Zählung läuft über alle Fragen durch — und stimmt mit dem Fortschritt überein", () => {
  const fragen = schritte(DEUTLICH()).filter((x) => x.art === "frage");
  fragen.forEach((s, i) => {
    if (s.art !== "frage") return;
    assert.equal(s.frage.nummer, i + 1);
    assert.equal(s.frage.gesamt, fragen.length);
  });
  // Vor der Wahl eines Ablaufs zählen dessen Fragen schon mit.
  const frueh = baue({ P1: ["P1-A"] });
  const erste = schritte(frueh).find((x) => x.art === "frage");
  assert.ok(erste && erste.art === "frage");
  assert.equal(erste.frage.gesamt, selbstAnsicht(frueh).fortschritt.gesamt);
});

test("abschließen geht erst, wenn alles gesehen ist — und dann auch mit Übersprungenem", () => {
  const halb = baue({ P1: ["P1-A"], P2: ["P2-A"] });
  assert.ok(!kannAbschliessen(halb));
  const ohneAblauf = baue({ P1: ["P1-A"], P2: ["P2-A"], P3: ["P3-A"], P5: ["P5-A"], P6: ["P6-A"], P7: ["P7-C"], P9: ["P9-X"], P10: ["P10-A"], P11: ["P11-A"], P12: ["P12-A"] });
  assert.equal(offenerSchritt(ohneAblauf), "ablaufwahl");
  assert.ok(kannAbschliessen(GUT()));
  assert.ok(kannAbschliessen(LUECKENHAFT()), "auch eine lückenhafte Analyse lässt sich abschließen");
});

test("die Ansicht verrät nichts über die Bewertung", () => {
  const ansicht = JSON.stringify(selbstAnsicht(DEUTLICH()));
  for (const wort of ["signale", "beleg", "absicht", "vorlesen", '"felder"', '"fit"', "Passung"]) {
    assert.ok(!ansicht.includes(wort), `„${wort}“ steht in der Ansicht`);
  }
});

test("der Stand der Ansicht zählt die noch ausstehenden Ablauf-Fragen mit", () => {
  const vorWahl = selbstAnsicht(baue({ P1: ["P1-A"] }));
  const nachWahl = selbstAnsicht(baue({ P1: ["P1-A"] }, [{ key: "sp_auftrag", antworten: {} }]));
  assert.equal(vorWahl.fortschritt.gesamt, nachWahl.fortschritt.gesamt, "die Wahl des Ablaufs lässt den Balken nicht zurückspringen");
  assert.equal(vorWahl.fortschritt.beantwortet, 1);
});

test("Vorschläge für die Abläufe folgen den Bereichen im Profil", () => {
  const a = selbstAnsicht(baue({}, [], { firma: "T (erfunden)", groesse: "g_2_9", bereiche: ["b_planung"] }));
  assert.equal(a.ablaufAuswahl[0].key, "sp_planung");
  assert.ok(a.ablaufAuswahl[0].empfohlen);
  assert.equal(a.ablaufAuswahl.length, SPOTLIGHT_PROZESSE.length, "wählbar bleibt alles");
});

test("gespeicherte Daten werden beim Lesen bereinigt", () => {
  const stand = leseStand({
    profil: { firma: "T", groesse: "g_2_9", bereiche: ["b_vertrieb", "quatsch"], fremd: "x" },
    antworten: { P1: ["P1-A", "P9-X"], S1: ["S1-A"], ZZ: ["a"], P2: "kein Array" },
    ablaeufe: [{ key: "sp_angebot", antworten: { S1: ["S1-B"], P1: ["P1-A"] } }, { key: "unbekannt" }, { key: "sp_angebot" }, null],
  });
  assert.deepEqual(stand.profil.bereiche, ["b_vertrieb"]);
  assert.equal((stand.profil as Record<string, unknown>).fremd, undefined);
  assert.deepEqual(stand.antworten, { P1: ["P1-A"] }, "nur Fragen des Potenzialchecks, nur ihre Optionen");
  assert.equal(stand.ablaeufe.length, 1);
  assert.deepEqual(stand.ablaeufe[0].antworten, { S1: ["S1-B"] });
});

// ─── Bericht ─────────────────────────────────────────────────────────────────

test("ein gut aufgestellter Betrieb bekommt das gesagt — ohne Empfehlung zum Gespräch", () => {
  const b = erstelleBericht(GUT(), TAG);
  assert.equal(b.gesamtbild.art, "gut");
  assert.ok(/kein dringender Handlungsbedarf/.test(b.gesamtbild.titel));
  assert.equal(b.gespraechPasst, false, "wer keinen Bedarf hat, bekommt keinen Termin angeboten");
  assert.equal(b.felder.length, 0);
  assert.ok(b.staerken.length >= 4, "was gut läuft, wird benannt");
  assert.equal(b.hinweise.length, 0);
});

test("ein Betrieb mit viel Handarbeit bekommt Felder mit seinen eigenen Angaben und Schritten", () => {
  const b = erstelleBericht(DEUTLICH(), TAG);
  assert.equal(b.gesamtbild.art, "deutlich");
  assert.ok(b.felder.length >= 2 && b.felder.length <= 3);
  for (const f of b.felder) {
    assert.ok(f.belege.length >= 2, `${f.label}: ohne Beleg kein Feld`);
    assert.equal(f.empfehlung, EMPFEHLUNGEN[f.key]);
  }
  assert.ok(b.gespraechPasst);
  assert.equal(b.herausforderung, "Angebote dauern zu lange.");
  assert.equal(b.eckdaten, "Haustechnik · 25 bis 49 Mitarbeitende");
  assert.ok(b.hinweise.length >= 4);
});

test("zu wenige Angaben ergeben kein Urteil und keine Zahl", () => {
  const b = erstelleBericht(LUECKENHAFT(), TAG);
  assert.equal(b.gesamtbild.art, "offen");
  assert.equal(b.zahlenBelastbar, false);
  for (const a of b.achsen) assert.equal(a.wert, null, `${a.label} ohne Zahl`);
  assert.ok(b.offen.length >= 8);
  assert.ok(!/\d+ von 100/.test(b.gesamtbild.text), "kein Zahlenwert im Text");
  assert.equal(b.gespraechPasst, false);
  assert.equal(b.ablaeufe[0].reibung, null, "ein übersprungener Ablauf wird nicht eingeordnet");
});

test("der Bericht rechnet wie das Gespräch: dieselben Achsenwerte, dieselben Felder", () => {
  for (const stand of [GUT(), DEUTLICH(), LUECKENHAFT()]) {
    const e = bewerteRadar(eingabeFuer(stand));
    const b = erstelleBericht(stand, TAG);
    for (const achse of ["reife", "potenzial"] as const) {
      const soll = e.achsen.find((a) => a.achse === achse)!;
      const ist = b.achsen.find((a) => a.key === achse)!;
      assert.equal(ist.wert, e.zahlenBelastbar ? soll.wert : null);
      assert.equal(ist.band, soll.band);
    }
    assert.deepEqual(b.felder.map((f) => f.key), e.felder.map((f) => f.key));
    assert.equal(b.aussagekraft, e.aussagekraft);
    assert.equal(b.katalogVersion, KATALOG_VERSION);
  }
});

test("der Bericht ist kein Verkaufsgespräch: keine Passung, keine Stufe, kein Berater", () => {
  for (const stand of [GUT(), DEUTLICH(), LUECKENHAFT()]) {
    const text = JSON.stringify(erstelleBericht(stand, TAG));
    assert.ok(!/Passung|Berater|Angebot machen|Glückwunsch|Viertelstunde|im Gespräch/.test(text), "Vertriebston im Bericht");
    for (const stufe of ["A", "B", "C"] as const) {
      assert.ok(!text.includes(STUFEN[stufe].titel));
      assert.ok(!text.includes(STUFEN[stufe].naechsterSchritt));
    }
    assert.ok(!/"stufe"|"fit"/.test(text));
  }
});

test("unter einem Handlungsfeld heißt der Ablauf beim Namen", () => {
  const b = erstelleBericht(DEUTLICH(), TAG);
  const belege = b.felder.flatMap((f) => f.belege);
  assert.ok(belege.some((x) => x.includes("Ablauf „Angebotserstellung“")), belege.join(" | "));
  for (const stand of [GUT(), DEUTLICH(), LUECKENHAFT()]) {
    assert.ok(!/betrachteten? Ablauf/.test(JSON.stringify(erstelleBericht(stand, TAG))), "„der betrachtete Ablauf“ steht im Bericht");
  }
  // Auch ein Widerspruch, der den Ablauf betrifft, nennt ihn beim Namen.
  const widerspruch = baue(
    { P1: ["P1-A"], P2: ["P2-A"], P3: ["P3-A"], P5: ["P5-A"], P6: ["P6-A"], P7: ["P7-C"], P9: ["P9-X"], P10: ["P10-A"], P11: ["P11-A"], P12: ["P12-B"] },
    [{ key: "sp_rechnung", antworten: { S1: ["S1-B"], S2: ["S2-B"], S3: ["S3-FEHLER"], S4: ["S4-B"], S5: ["S5-C"] } }]
  );
  const pruefen = erstelleBericht(widerspruch, TAG).pruefen;
  assert.ok(pruefen.some((x) => x.startsWith("Der Ablauf „Rechnungsverarbeitung“ gilt als unproblematisch")), pruefen.join(" | "));
  for (const f of FRAGEN.filter((x) => x.phase === "spotlight")) {
    for (const o of f.optionen) assert.ok(!/betrachtet|Der Betrieb/.test(feldBeleg(o.beleg, "Angebotserstellung")), o.key);
  }
});

test("die Oberfläche der Selbstanalyse holt Katalog und Bewertung nicht in den Browser", () => {
  const wurzel = join(__dirname, "..", "src", "components", "radar", "selbst");
  for (const datei of ["Selbstanalyse.tsx", "Selbstbericht.tsx"]) {
    const text = readFileSync(join(wurzel, datei), "utf8");
    const werte = [...text.matchAll(/^import\s+(?!type\b)[^;]*?from\s+"(@\/lib\/radar\/[^"]+)"/gm)].map((m) => m[1]);
    assert.deepEqual(werte, [], `${datei} bindet ${werte.join(", ")} als Wert ein — nur Typen sind erlaubt`);
  }
  const b = erstelleBericht(DEUTLICH(), TAG);
  assert.ok(b.dimensionen.every((d) => d.wert === null || typeof d.lageText === "string"), "die Lage steht ausgeschrieben im Bericht");
});

test("kein Radar-Baustein im Browser bindet Katalog, Bewertung oder Ansichten als Wert ein", () => {
  // Was ein Baustein mit „use client“ als Wert einbindet, landet im Browser —
  // mit dem Katalog also auch die Gewichte und die Absicht hinter jeder Frage.
  const ordner = join(__dirname, "..", "src", "components", "radar");
  const dateien = [
    ...readdirSync(ordner).filter((d) => /\.tsx?$/.test(d)).map((d) => join(ordner, d)),
    ...readdirSync(join(ordner, "selbst")).map((d) => join(ordner, "selbst", d)),
  ];
  assert.ok(dateien.length >= 10);
  for (const datei of dateien) {
    const text = readFileSync(datei, "utf8");
    const werte = [...text.matchAll(/^import\s+(?!type\b)[^;]*?from\s+"@\/lib\/radar\/(catalog|engine|live|views|selbst|service|deutung|selbst-dienst)"/gm)].map((m) => m[1]);
    assert.deepEqual(werte, [], `${datei.split("/src/")[1]} bindet ${werte.join(", ")} als Wert ein`);
  }
});

test("gleiche Angaben, gleicher Bericht", () => {
  assert.deepEqual(erstelleBericht(DEUTLICH(), TAG), erstelleBericht(DEUTLICH(), TAG));
});

test("nur der Hauptablauf geht in die Gesamtzahlen ein", () => {
  const beide = DEUTLICH();
  const nurHaupt: SelbstStand = { ...beide, ablaeufe: [beide.ablaeufe[0]] };
  const a = erstelleBericht(beide, TAG);
  const b = erstelleBericht(nurHaupt, TAG);
  assert.deepEqual(a.achsen, b.achsen);
  assert.equal(a.ablaeufe.length, 2);
  assert.ok(a.ablaeufe[0].haupt && !a.ablaeufe[1].haupt);
});

test("jeder Ablauf wird für sich eingeordnet — mit Schritten nur dort, wo es hakt", () => {
  const b = erstelleBericht(DEUTLICH(), TAG);
  const [angebot, dokumente] = b.ablaeufe;
  assert.equal(angebot.reibung, "hoch");
  assert.ok(angebot.feld && angebot.feld.key === "kundenprozess" && angebot.feld.schritte.length >= 3);
  assert.ok(angebot.aussagen.some((s) => s.startsWith("Dieser Ablauf")), "der Ablauf heißt im Bericht nicht „der betrachtete“");
  assert.ok(!angebot.aussagen.some((s) => /betrachtete/.test(s)));
  assert.equal(dokumente.reibung, "gering");
  assert.equal(dokumente.feld, null, "ein glatter Ablauf bekommt keine Aufgabenliste");
});

test("kein Beleg zu einem Ablauf spricht im Bericht noch den Berater an", () => {
  for (const f of FRAGEN.filter((x) => x.phase === "spotlight")) {
    for (const o of f.optionen) {
      const s = ablaufAussage(o.beleg);
      assert.ok(!/betrachtet|Der Betrieb/.test(s), `${o.key}: ${s}`);
      assert.ok(/[Dd]iese[rmn] Ablauf/.test(s), `${o.key} nennt den Ablauf: ${s}`);
    }
  }
});

test("alle Angaben stehen im Bericht, Übersprungenes als übersprungen", () => {
  const b = erstelleBericht(LUECKENHAFT(), TAG);
  assert.equal(b.angaben.length, 2);
  assert.equal(b.angaben[1].gruppe, "Ablauf: Wiederkehrende Verwaltungsaufgaben");
  const p6 = b.angaben[0].zeilen.find((z) => z.frage.startsWith("Wenn jemand zwei Wochen ausfällt"));
  assert.deepEqual(p6?.antwort, ["übersprungen"]);
  const p1 = b.angaben[0].zeilen[0];
  assert.deepEqual(p1.antwort, ["Das kann ich so nicht sagen"]);
});

test("widersprüchliche Angaben stehen zum Nachprüfen im Bericht", () => {
  const stand = baue(
    { P1: ["P1-A"], P2: ["P2-A"], P3: ["P3-C"], P4: ["P4-C"], P5: ["P5-A"], P6: ["P6-A"], P7: ["P7-C"], P9: ["P9-X"], P10: ["P10-A"], P11: ["P11-A"], P12: ["P12-B"] },
    [{ key: "sp_auftrag", antworten: { S1: ["S1-B"], S2: ["S2-B"], S3: ["S3-X"], S4: ["S4-B"], S5: ["S5-B"] } }]
  );
  const b = erstelleBericht(stand, TAG);
  assert.ok(b.pruefen.length >= 2, "einmal erfasst + nur von Hand übertragen; digital + nichts automatisch");
});

test("abhakbar sind genau die Schritte der Felder im Bericht", () => {
  const b = erstelleBericht(DEUTLICH(), TAG);
  const ids = abhakbar(b);
  assert.equal(ids.length, b.felder.reduce((n, f) => n + f.empfehlung.schritte.length, 0));
  assert.ok(ids.every((id) => /^[a-z]+:\d+$/.test(id)));
  assert.deepEqual(abhakbar(erstelleBericht(GUT(), TAG)), []);
});

// ─── Vergleich ───────────────────────────────────────────────────────────────

test("der Vergleich kennt die Richtung: mehr Reife ist besser, mehr Potenzial nicht", () => {
  const alt = erstelleBericht(DEUTLICH(), new Date("2026-09-01T10:00:00.000Z"));
  const neu = erstelleBericht(GUT(), TAG);
  const v = vergleiche(alt, neu);
  assert.ok(v.vergleichbar);
  if (!v.vergleichbar) return;
  assert.equal(v.vom, "2026-09-01T10:00:00.000Z");
  assert.equal(v.achsen.find((a) => a.label === "Digitaler Reifegrad")?.richtung, "besser");
  assert.equal(v.achsen.find((a) => a.label === "Optimierungspotenzial")?.richtung, "besser", "weniger Offenes ist besser");
  assert.ok(v.dimensionen.every((d) => d.richtung === "besser" || d.richtung === "gleich"));
  assert.ok(v.felderWeg.length >= 2 && v.felderNeu.length === 0);

  const rueck = vergleiche(neu, alt);
  assert.ok(rueck.vergleichbar && rueck.achsen.every((a) => a.richtung === "schlechter"));
});

test("ohne belastbare Zahlen vergleicht der Bericht Einordnungen, keine Zahlen", () => {
  const v = vergleiche(erstelleBericht(LUECKENHAFT(), TAG), erstelleBericht(LUECKENHAFT(), TAG));
  assert.ok(v.vergleichbar);
  if (v.vergleichbar) assert.ok(v.achsen.every((a) => a.alt === null && a.neu === null && a.richtung === "gleich"));
});

test("Analysen aus verschiedenen Fragenkatalogen werden nicht verglichen", () => {
  const neu = erstelleBericht(GUT(), TAG);
  const alt: SelbstBericht = { ...erstelleBericht(DEUTLICH(), TAG), katalogVersion: "radar-0" };
  const v = vergleiche(alt, neu);
  assert.equal(v.vergleichbar, false);
  if (!v.vergleichbar) assert.ok(/Fragenkatalog/.test(v.grund));
});

// ─── Verwaltung und Grenzen ──────────────────────────────────────────────────

test("die interne Einordnung entspricht der Stufe aus dem Gespräch", () => {
  for (const stand of [GUT(), DEUTLICH(), LUECKENHAFT()]) {
    const e = bewerteRadar(eingabeFuer(stand));
    assert.equal(interneEinordnung(stand).stufe, e.stufe);
  }
  assert.equal(interneEinordnung(GUT()).stufe, "C");
});

test("die Selbstanalyse ruft keine KI und kein Netz", () => {
  const wurzel = join(__dirname, "..", "src");
  const dateien = [
    "lib/radar/selbst.ts",
    "lib/radar/selbst-dienst.ts",
    "components/radar/selbst/Selbstanalyse.tsx",
    "components/radar/selbst/Selbstbericht.tsx",
    "app/(radar)/radar/aktionen.ts",
  ];
  for (const datei of dateien) {
    const text = readFileSync(join(wurzel, datei), "utf8");
    assert.ok(!/anthropic|openai|ANTHROPIC_API_KEY/i.test(text), `${datei} nennt einen KI-Dienst`);
    assert.ok(!/from\s+["'][^"']*\/deutung["']/.test(text), `${datei} bindet die Freitext-Deutung ein`);
    assert.ok(!/\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource/.test(text), `${datei} öffnet eine Verbindung`);
  }
});

console.log(`\n${passed} Tests bestanden.\n`);
