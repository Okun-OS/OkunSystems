/**
 * Tests für das Sprecherstudio — die Klang-Rechnung, die Zeilen des
 * Sprechertexts und der MP3-Encoder.
 *
 * Eigene Datei, weil der Encoder (WebAssembly) erst nach einem asynchronen
 * Start bereitsteht. `npm run test:lernen` führt sie mit aus.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { createEncoder } from "wasm-media-encoders";

import {
  DECKEL_DB,
  PEGELSCHRITT,
  STUFEN,
  ZIEL_LUFS,
  alsDb,
  alsWav,
  ausDb,
  ausWav,
  begrenze,
  entrausche,
  fft,
  filtere,
  gleicheAn,
  glocke,
  grundrauschen,
  hochpass,
  hoehen,
  klareStimme,
  komprimiere,
  lautheit,
  pegelverlauf,
  rauschprofil,
  setzeEin,
  spitze,
  sprachschwelle,
  wirkung,
  zeilenbefund,
} from "../src/lib/akademie/lernen/klang";
import { untertitel } from "../src/lib/akademie/lernen/motion";
import { leseLektion, type Lektionsinhalt } from "../src/lib/akademie/lernen/schema";
import { ENG_AB, LAENGE_TOLERANZ, MP3_KBIT, VERTONUNGSNAME, VERTONUNGSSTAENDE, alsSprechskript, istMp3, istWav, leseAngaben, sprechtempo, sprechzeilen, textstand, vertonung, zeilenbilanz } from "../src/lib/akademie/lernen/sprecher";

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
const RATE = 48000;

// ——— Testsignale: berechnet, nicht aufgenommen ———

let saat = 4711;
const zufall = () => ((saat = (saat * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
const ton = (hz: number, amplitude: number, sekunden: number, rate = RATE): Float32Array => {
  const x = new Float32Array(Math.round(sekunden * rate));
  for (let i = 0; i < x.length; i++) x[i] = amplitude * Math.sin((2 * Math.PI * hz * i) / rate);
  return x;
};
const rauschen = (rmsDb: number, sekunden: number): Float32Array => {
  const x = new Float32Array(Math.round(sekunden * RATE));
  const a = ausDb(rmsDb) * Math.sqrt(3);
  for (let i = 0; i < x.length; i++) x[i] = zufall() * a;
  return x;
};
const rms = (x: Float32Array, von = 0, bis = x.length): number => {
  let s = 0;
  for (let i = von; i < bis; i++) s += x[i] * x[i];
  return 10 * Math.log10(Math.max(s / Math.max(1, bis - von), 1e-20));
};
/**
 * „Sprache“: Stücke aus mehreren Obertönen mit wechselnder Lautstärke, dazwischen Pausen.
 * `stellen` nennt, wann gesprochen wird (Sekunden von–bis).
 */
function sprache(sekunden: number, stellen: [number, number][], amplitude = 0.25): Float32Array {
  const x = new Float32Array(Math.round(sekunden * RATE));
  for (const [von, bis] of stellen) {
    for (let i = Math.round(von * RATE); i < Math.min(x.length, Math.round(bis * RATE)); i++) {
      const t = i / RATE;
      const huelle = 0.55 + 0.45 * Math.sin(2 * Math.PI * 3.1 * t);
      x[i] = amplitude * huelle * (0.5 * Math.sin(2 * Math.PI * 180 * t) + 0.3 * Math.sin(2 * Math.PI * 360 * t) + 0.25 * Math.sin(2 * Math.PI * 1250 * t) + 0.15 * Math.sin(2 * Math.PI * 2900 * t));
    }
  }
  return x;
}
const plus = (a: Float32Array, b: Float32Array): Float32Array => a.map((v, i) => v + (b[i] ?? 0));

function animation(kennung: string): Extract<Lektionsinhalt, { template: "motion" }> {
  const gelesen = leseLektion(JSON.parse(readFileSync(path.join(WURZEL, "content", "akademie", "lektionen", `${kennung}.json`), "utf8")));
  if (!gelesen.ok || gelesen.lektion.template !== "motion") throw new Error(`${kennung} ist keine gültige Animation`);
  return gelesen.lektion;
}

void (async () => {
  console.log("\nSprecherstudio — Klang, Zeilen, Encoder\n");

  test("Filter: Der Hochpass nimmt Rumpeln weg und lässt Sprache durch; Glocke und Höhen heben, was sie sollen", () => {
    const hp = hochpass(RATE, 75);
    assert.ok(wirkung(hp, RATE, 30) < -12, `30 Hz: ${wirkung(hp, RATE, 30)}`);
    assert.ok(Math.abs(wirkung(hp, RATE, 1000)) < 0.1);
    assert.ok(Math.abs(wirkung(glocke(RATE, 3800, 0.9, 2.5), RATE, 3800) - 2.5) < 0.05);
    assert.ok(Math.abs(wirkung(glocke(RATE, 3800, 0.9, 2.5), RATE, 200)) < 0.2);
    assert.ok(Math.abs(wirkung(hoehen(RATE, 10000, 2), RATE, 20000) - 2) < 0.2);
    assert.ok(Math.abs(wirkung(hoehen(RATE, 10000, 2), RATE, 500)) < 0.1);
    // Gemessen statt gerechnet: Ein Ton von 30 Hz kommt um dasselbe leiser heraus.
    const tief = ton(30, 0.5, 2);
    const danach = filtere(tief, hp);
    assert.ok(Math.abs(rms(danach, RATE, 2 * RATE) - rms(tief, RATE, 2 * RATE) - wirkung(hp, RATE, 30)) < 0.3);
  });

  test("Lautheit nach BS.1770: Ein Ton von 1 kHz mit Amplitude 0,1 hat −23,0 LUFS; doppelte Amplitude sind 6 dB mehr; Stille hat keine", () => {
    assert.ok(Math.abs(lautheit(ton(1000, 0.1, 5), RATE) - -23.0) < 0.15, `${lautheit(ton(1000, 0.1, 5), RATE)}`);
    assert.ok(Math.abs(lautheit(ton(1000, 0.2, 5), RATE) - lautheit(ton(1000, 0.1, 5), RATE) - 6.02) < 0.05);
    assert.equal(lautheit(new Float32Array(RATE * 3), RATE), -Infinity);
    assert.equal(lautheit(ton(1000, 0.1, 0.2), RATE), -Infinity, "kürzer als ein Messblock");
    // Pausen zählen nicht mit: Dieselbe Sprache mit langer Stille dahinter ist gleich laut.
    const kurz = sprache(4, [[0, 4]]);
    const mitPause = sprache(12, [[0, 4]]);
    assert.ok(Math.abs(lautheit(kurz, RATE) - lautheit(mitPause, RATE)) < 0.3);
    // Auch bei 44,1 kHz dasselbe Ergebnis — die Filter rechnen sich für jede Rate neu.
    assert.ok(Math.abs(lautheit(ton(1000, 0.1, 5, 44100), 44100) - -23.0) < 0.15);
  });

  test("Begrenzer: Kein Abtastwert liegt über dem Deckel; was darunter bleibt, ist unverändert", () => {
    const laut = plus(ton(220, 0.5, 2), ton(3000, 0.6, 2));
    const y = begrenze(laut, RATE, -2);
    assert.ok(alsDb(spitze(y)) <= -2 + 0.001, `${alsDb(spitze(y))}`);
    assert.ok(spitze(laut) > 1, "das Testsignal übersteuert wirklich");
    const leise = ton(440, 0.3, 1);
    assert.deepEqual(Array.from(begrenze(leise, RATE, -2).slice(0, 2000)), Array.from(leise.slice(0, 2000)));
    // Eine einzelne Spitze: Davor und danach bleibt der Ton, wie er war.
    const mitSpitze = ton(440, 0.3, 1);
    mitSpitze[24000] = 1.5;
    const g = begrenze(mitSpitze, RATE, -2);
    assert.ok(Math.abs(g[24000]) <= ausDb(-2) + 1e-6);
    assert.ok(Math.abs(g[12000] - mitSpitze[12000]) < 1e-6 && Math.abs(g[36000] - mitSpitze[36000]) < 1e-6);
  });

  test("Angleichen: Leise wie laute Aufnahmen landen bei der Lautheit der Academy; Stille bleibt Stille", () => {
    for (const a of [0.01, 0.1, 0.6]) {
      const y = gleicheAn(sprache(6, [[0.5, 5.5]], a), RATE);
      assert.ok(Math.abs(lautheit(y, RATE) - ZIEL_LUFS) < 0.6, `Amplitude ${a}: ${lautheit(y, RATE)}`);
      assert.ok(alsDb(spitze(y)) <= DECKEL_DB + 0.001);
    }
    assert.equal(spitze(gleicheAn(new Float32Array(RATE * 2), RATE)), 0);
  });

  test("Kompressor: Laut und leise rücken zusammen; unter der Schwelle ändert sich nichts", () => {
    const k = { schwelleDb: -26, verhaeltnis: 3, knieDb: 8, anstiegMs: 8, abfallMs: 150 };
    const x = new Float32Array(RATE * 4);
    x.set(ton(300, ausDb(-34), 2), 0);
    x.set(ton(300, ausDb(-6), 2), RATE * 2);
    const y = komprimiere(x, RATE, k);
    const vorher = rms(x, RATE * 3, RATE * 4) - rms(x, RATE, RATE * 2);
    const nachher = rms(y, RATE * 3, RATE * 4) - rms(y, RATE, RATE * 2);
    assert.ok(Math.abs(vorher - 28) < 0.1 && nachher < 18 && nachher > 8, `Abstand ${vorher.toFixed(1)} → ${nachher.toFixed(1)} dB`);
    assert.ok(Math.abs(rms(y, RATE, RATE * 2) - rms(x, RATE, RATE * 2)) < 0.3, "der leise Teil bleibt");
  });

  test("Fourier-Transformation: hin und zurück ergibt das Signal; ein Ton landet in seinem Fach", () => {
    const n = 1024;
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    const original = new Float64Array(n);
    for (let i = 0; i < n; i++) original[i] = re[i] = Math.sin((2 * Math.PI * 64 * i) / n) + 0.3 * zufall();
    fft(re, im);
    const betrag = Array.from({ length: n / 2 }, (_, k) => Math.hypot(re[k], im[k]));
    assert.equal(betrag.indexOf(Math.max(...betrag)), 64);
    fft(re, im, true);
    for (let i = 0; i < n; i++) assert.ok(Math.abs(re[i] - original[i]) < 1e-9 && Math.abs(im[i]) < 1e-9);
  });

  test("Rauschminderung: Das Rauschen in den Pausen wird deutlich leiser, die Sprache bleibt; ohne Rauschen ändert sich nichts Hörbares", () => {
    const stellen: [number, number][] = [[1, 2.5], [4, 5.5], [7, 8.5]];
    const rein = sprache(10, stellen);
    const laut = plus(rein, rauschen(-50, 10));
    const profil = rauschprofil(laut, RATE);
    assert.ok(profil && profil.length === 1025);
    const pause = [Math.round(2.9 * RATE), Math.round(3.6 * RATE)] as const;
    const wort = [Math.round(4.2 * RATE), Math.round(5.2 * RATE)] as const;
    const abstand = (x: Float32Array) => {
      let s = 0;
      let r = 0;
      for (let i = 0; i < x.length; i++) {
        s += rein[i] * rein[i];
        r += (x[i] - rein[i]) * (x[i] - rein[i]);
      }
      return 10 * Math.log10(s / r);
    };
    const sanft = entrausche(laut, RATE, profil, { abzug: 1, bodenDb: -12 });
    const kraeftig = entrausche(laut, RATE, profil, { abzug: 2, bodenDb: -20 });
    assert.equal(sanft.length, laut.length);
    assert.ok(rms(laut, ...pause) - rms(sanft, ...pause) > 8, `sanft: ${(rms(laut, ...pause) - rms(sanft, ...pause)).toFixed(1)} dB`);
    assert.ok(rms(laut, ...pause) - rms(kraeftig, ...pause) > 14, `kräftig: ${(rms(laut, ...pause) - rms(kraeftig, ...pause)).toFixed(1)} dB`);
    assert.ok(Math.abs(rms(sanft, ...wort) - rms(rein, ...wort)) < 1 && Math.abs(rms(kraeftig, ...wort) - rms(rein, ...wort)) < 1.5, "die Sprache behält ihren Pegel");
    // Näher am reinen Signal als vorher — nicht nur leiser.
    assert.ok(abstand(sanft) > abstand(laut) + 3 && abstand(kraeftig) > abstand(laut) + 3, `Rauschabstand ${abstand(laut).toFixed(1)} → ${abstand(sanft).toFixed(1)} / ${abstand(kraeftig).toFixed(1)} dB`);
    // Der Fortschritt wird gemeldet und endet unter eins.
    const meldungen: number[] = [];
    entrausche(laut, RATE, profil, { abzug: 1, bodenDb: -12 }, (a) => meldungen.push(a));
    assert.ok(meldungen.length > 2 && meldungen.every((a, i) => a >= 0 && a < 1 && (i === 0 || a > meldungen[i - 1])));
  });

  test("Rauschprofil: Leere Stellen (eine Zeile, die noch fehlt) zählen nicht als Raum; eine ganz leere Spur hat kein Profil", () => {
    assert.equal(rauschprofil(new Float32Array(RATE * 3), RATE), null);
    assert.equal(rauschprofil(new Float32Array(100), RATE), null);
    // Vier Sekunden Aufnahme mit Raumrauschen, davor und danach digitale Stille.
    const x = new Float32Array(RATE * 12);
    x.set(plus(sprache(4, [[1, 3]]), rauschen(-55, 4)), RATE * 4);
    const profil = rauschprofil(x, RATE);
    assert.ok(profil);
    const mittel = 10 * Math.log10(profil.reduce((a, b) => a + b, 0) / profil.length);
    assert.ok(mittel > -40, `das Profil beschreibt den Raum, nicht die Stille (${mittel.toFixed(1)})`);
    assert.ok(grundrauschen(pegelverlauf(x, RATE)) > -62 && grundrauschen(pegelverlauf(x, RATE)) < -50, `${grundrauschen(pegelverlauf(x, RATE))}`);
    assert.equal(grundrauschen(pegelverlauf(new Float32Array(RATE), RATE)), -120);
  });

  test("Klare Stimme: Jede Stufe landet bei −18 LUFS unter dem Deckel; „Klar“ mindert das Rauschen, „aus“ nicht — und der Bericht sagt es", () => {
    const tisch = plus(plus(sprache(12, [[1, 3], [4.5, 6.5], [8, 10.5]], 0.08), rauschen(-56, 12)), ton(30, ausDb(-40), 12));
    const berichte = STUFEN.map((s) => {
      const { ton: y, bericht } = klareStimme(tisch, RATE, s);
      assert.equal(y.length, tisch.length);
      assert.ok(Math.abs(lautheit(y, RATE) - ZIEL_LUFS) < 0.7, `${s}: ${lautheit(y, RATE)}`);
      assert.ok(alsDb(spitze(y)) <= DECKEL_DB + 0.001, `${s}: Spitze ${alsDb(spitze(y))}`);
      assert.equal(bericht.stufe, s);
      assert.ok(Math.abs(bericht.nachherLufs - lautheit(y, RATE)) < 1e-6 && Math.abs(bericht.vorherLufs - lautheit(tisch, RATE)) < 1e-6);
      return bericht;
    });
    const [aus, sanft, kraeftig] = berichte;
    assert.equal(aus.entrauscht, false);
    assert.ok(Math.abs(aus.rauschenNachherDb - aus.rauschenVorherDb) < 1.5, "nur lauter, nicht sauberer");
    assert.ok(sanft.entrauscht && kraeftig.entrauscht);
    assert.ok(sanft.rauschenNachherDb < aus.rauschenNachherDb - 5, `sanft ${sanft.rauschenNachherDb.toFixed(1)} gegen ${aus.rauschenNachherDb.toFixed(1)}`);
    assert.ok(kraeftig.rauschenNachherDb < sanft.rauschenNachherDb - 2, `kräftig ${kraeftig.rauschenNachherDb.toFixed(1)} gegen sanft ${sanft.rauschenNachherDb.toFixed(1)}`);
    // Mit Raumton aus dem Vorlauf: dasselbe Ziel, ebenfalls entrauscht.
    const mitRaum = klareStimme(tisch, RATE, "sanft", plus(rauschen(-56, 2), ton(30, ausDb(-40), 2)));
    assert.ok(mitRaum.bericht.entrauscht && Math.abs(mitRaum.bericht.nachherLufs - ZIEL_LUFS) < 0.7);
    // Eine leere Spur bleibt leer — es wird kein Rauschen hochgezogen.
    const leer = klareStimme(new Float32Array(RATE * 3), RATE, "kraeftig");
    assert.equal(spitze(leer.ton), 0);
    assert.equal(leer.bericht.entrauscht, false);
    // Der Fortschritt endet bei eins.
    const meldungen: number[] = [];
    klareStimme(tisch, RATE, "sanft", null, (a) => meldungen.push(a));
    assert.equal(meldungen[meldungen.length - 1], 1);
  });

  test("Zeilenbefund: Einsatz, Ende und Luft stimmen; eine Zeile, die in die nächste läuft, ist als angeschnitten erkannt; Stille ist nicht gesprochen", () => {
    // Fenster 0–4 s: gesprochen von 0,5 bis 2,5. Fenster 4–8: von 4,2 bis über die Grenze bei 8 hinaus. Fenster 8,6–12: nichts.
    const x = plus(sprache(12, [[0.5, 2.5], [4.2, 8.6]]), rauschen(-60, 12));
    const verlauf = pegelverlauf(x, RATE);
    assert.equal(verlauf.length, Math.ceil(x.length / (PEGELSCHRITT * RATE)));
    const schwelle = sprachschwelle(grundrauschen(verlauf));
    assert.ok(schwelle >= -50 && schwelle < -40, `${schwelle}`);
    const eins = zeilenbefund(x, RATE, verlauf, schwelle, 0, 4);
    assert.ok(eins.gesprochen && !eins.ueberlauf);
    assert.ok(Math.abs((eins.einsatz ?? 9) - 0.5) < 0.08 && Math.abs((eins.ende ?? 9) - 2.5) < 0.08 && Math.abs((eins.reserve ?? 9) - 1.5) < 0.08, JSON.stringify(eins));
    assert.ok(eins.spitzeDb < -6 && eins.spitzeDb > -20);
    const zwei = zeilenbefund(x, RATE, verlauf, schwelle, 4, 8);
    assert.ok(zwei.gesprochen && zwei.ueberlauf && (zwei.reserve ?? 1) < 0.05, JSON.stringify(zwei));
    const drei = zeilenbefund(x, RATE, verlauf, schwelle, 8.7, 12);
    assert.deepEqual({ ...drei, spitzeDb: 0 }, { gesprochen: false, einsatz: null, ende: null, reserve: null, ueberlauf: false, spitzeDb: 0 });
    // Ein Knacken von 20 ms ist keine Sprache.
    const knack = rauschen(-60, 4);
    for (let i = RATE; i < RATE + RATE * 0.02; i++) knack[i] = 0.4;
    const v = pegelverlauf(knack, RATE);
    assert.equal(zeilenbefund(knack, RATE, v, sprachschwelle(grundrauschen(v)), 0, 4).gesprochen, false);
  });

  test("Einsetzen: Das Stück liegt an seiner Stelle, die Ränder sind geblendet, der Rest ist unberührt — und Zurücknehmen stellt alles wieder her", () => {
    const spur = ton(200, 0.2, 3);
    const original = spur.slice();
    const stueck = ton(900, 0.4, 1);
    const ab = RATE;
    const vorher = setzeEin(spur, stueck, ab, RATE);
    assert.equal(vorher.length, stueck.length);
    assert.deepEqual(Array.from(spur.slice(0, ab)), Array.from(original.slice(0, ab)));
    assert.deepEqual(Array.from(spur.slice(ab + stueck.length)), Array.from(original.slice(ab + stueck.length)));
    assert.ok(Math.abs(spur[ab + RATE / 2] - stueck[RATE / 2]) < 1e-7, "in der Mitte steht das Stück");
    assert.ok(Math.abs(spur[ab] - original[ab]) < 0.01, "am Rand noch fast die alte Spur");
    spur.set(vorher, ab);
    assert.deepEqual(Array.from(spur), Array.from(original));
    // Über das Ende hinaus: Der Überhang fällt weg.
    const kurz = new Float32Array(RATE);
    assert.equal(setzeEin(kurz, ton(500, 0.3, 2), RATE / 2, RATE).length, RATE / 2);
    assert.equal(setzeEin(kurz, ton(500, 0.3, 1), RATE * 2, RATE).length, 0);
  });

  test("WAV: schreiben und lesen ergibt dieselbe Spur (auf 16 Bit genau); anderes wird nicht gelesen", () => {
    const x = plus(ton(440, 0.5, 0.5), rauschen(-40, 0.5));
    const datei = alsWav(x, RATE);
    assert.ok(istWav(datei) && !istMp3(datei));
    assert.equal(datei.length, 44 + x.length * 2);
    const gelesen = ausWav(datei);
    assert.ok(gelesen && gelesen.rate === RATE && gelesen.ton.length === x.length);
    for (let i = 0; i < x.length; i += 97) assert.ok(Math.abs(gelesen.ton[i] - x[i]) < 1 / 32000);
    assert.equal(ausWav(new Uint8Array(20)), null);
    assert.equal(ausWav(new TextEncoder().encode("RIFF____WAVEkein richtiger Inhalt, nur Text, der so anfängt …")), null);
    // Übersteuerte Werte werden begrenzt, nicht umgebrochen.
    const hart = ausWav(alsWav(new Float32Array([2, -2, 0.5]), RATE));
    assert.ok(hart && Math.abs(hart.ton[0] - 1) < 1e-3 && Math.abs(hart.ton[1] + 1) < 1e-3);
  });

  test("Sprechzeilen: Jede Zeile hat ihr Fenster bis zur nächsten — lückenlos über die ganze Animation, im Einklang mit den Untertiteln", () => {
    const dateien = readdirSync(path.join(WURZEL, "content", "akademie", "lektionen")).filter((d) => d.endsWith(".json"));
    let animationen = 0;
    for (const d of dateien) {
      const gelesen = leseLektion(JSON.parse(readFileSync(path.join(WURZEL, "content", "akademie", "lektionen", d), "utf8")));
      if (!gelesen.ok || gelesen.lektion.template !== "motion") continue;
      animationen++;
      const { zeilen, gesamt } = sprechzeilen(gelesen.lektion.content.szenen);
      const k = gelesen.lektion.id;
      assert.ok(zeilen.length >= 5, `${k}: ${zeilen.length} Zeilen`);
      zeilen.forEach((z, i) => {
        assert.equal(z.nr, i + 1);
        assert.ok(z.bis > z.von, `${k}, Zeile ${z.nr}: leeres Fenster`);
        assert.equal(z.bis, zeilen[i + 1]?.von ?? gesamt, `${k}, Zeile ${z.nr}: Das Fenster reicht bis zur nächsten Zeile`);
        assert.ok(z.woerter > 0 && z.text.trim() === z.text.trim());
        // Jedes Fenster lässt sich sprechen: nie mehr als vier Wörter je Sekunde.
        assert.ok(sprechtempo(z) < 4, `${k}, Zeile ${z.nr}: ${sprechtempo(z).toFixed(1)} Wörter je Sekunde`);
      });
      // Dieselben Zeilen, dieselben Anfänge wie die Untertitel der Bühne.
      const u = untertitel(gelesen.lektion.content.szenen);
      assert.deepEqual(zeilen.map((z) => [Math.round(z.von * 1000), z.text]), u.map((x) => [Math.round(x.von * 1000), x.text]), `${k}: Zeilen und Untertitel`);
      assert.ok(zeilen[0].kapitel, `${k}: Die erste Zeile gehört zu einem Kapitel`);
    }
    assert.equal(animationen, 20);
    assert.ok(ENG_AB > 2 && ENG_AB < 4);
  });

  test("Textstand: Er ändert sich mit jedem gesprochenen Wort und jedem Beginn — und mit nichts sonst", () => {
    const l = animation("03.03");
    const szenen = l.content.szenen;
    const stand = textstand(szenen);
    assert.match(stand, /^[0-9a-f]{16}$/);
    assert.equal(textstand(JSON.parse(JSON.stringify(szenen))), stand);
    const mit = (aendere: (s: typeof szenen) => void) => {
      const kopie = JSON.parse(JSON.stringify(szenen)) as typeof szenen;
      aendere(kopie);
      return textstand(kopie);
    };
    const erste = szenen.findIndex((s) => (s.sprecher ?? []).length > 0);
    assert.notEqual(mit((s) => (s[erste].sprecher![0].text += " Genau.")), stand, "ein Wort mehr");
    assert.notEqual(mit((s) => (s[erste].sprecher![0].at += 0.2)), stand, "ein anderer Beginn");
    assert.notEqual(mit((s) => (s[s.length - 1].dauer += 1)), stand, "eine andere Länge");
    // Was nicht gesprochen wird, zählt nicht: ein Kapitelname etwa.
    assert.equal(mit((s) => (s[erste].kapitel = "Anders benannt")), stand);
    // Zwei verschiedene Animationen haben verschiedene Kennungen.
    assert.notEqual(textstand(animation("01.04").content.szenen), stand);
  });

  test("Angaben zu einer Aufnahme: Gelesen wird nur, was hingehört; die Bilanz zählt gesprochene, fehlende und angeschnittene Zeilen", () => {
    const gut = { engine: 1, stufe: "sanft", rate: 48000, lufs: -18.04321, spitzeDb: -2, rauschenVorherDb: -30, rauschenNachherDb: -39, entrauscht: true, fremd: "weg", zeilen: [{ nr: 1, gesprochen: true, ueberlauf: false, reserve: 1.23456 }, { nr: 2, gesprochen: true, ueberlauf: true, reserve: 0 }, { nr: 3, gesprochen: false, ueberlauf: false, reserve: null }] };
    const a = leseAngaben(gut);
    assert.ok(a);
    assert.equal(a.lufs, -18.04);
    assert.equal(a.zeilen[0].reserve, 1.23);
    assert.ok(!("fremd" in a));
    assert.deepEqual(zeilenbilanz(a, 5), { gesprochen: 2, fehlen: 3, ueberlauf: 1 });
    assert.deepEqual(zeilenbilanz(null, 5), { gesprochen: 0, fehlen: 5, ueberlauf: 0 });
    for (const schlecht of [null, "text", {}, { ...gut, stufe: "laut" }, { ...gut, zeilen: "viele" }, { ...gut, zeilen: [{ nr: "eins" }] }, { ...gut, zeilen: Array.from({ length: 401 }, (_, i) => ({ nr: i })) }]) assert.equal(leseAngaben(schlecht), null);
    assert.equal(leseAngaben({ ...gut, lufs: "laut" })?.lufs, null);
  });

  const encoderDatei = new Uint8Array(readFileSync(path.join(WURZEL, "public", "akademie", "klang", "mp3.wasm")));

  test("Der Encoder im öffentlichen Ordner ist Byte für Byte der des installierten Pakets; Herkunft und Lizenz liegen daneben", () => {
    const paket = readFileSync(path.join(WURZEL, "node_modules", "wasm-media-encoders", "wasm", "mp3.wasm"));
    assert.ok(Buffer.from(encoderDatei).equals(paket));
    const herkunft = JSON.parse(readFileSync(path.join(WURZEL, "public", "akademie", "klang", "herkunft.json"), "utf8")) as { paket: string; version: string; lizenz: string };
    const version = (JSON.parse(readFileSync(path.join(WURZEL, "node_modules", "wasm-media-encoders", "package.json"), "utf8")) as { version: string }).version;
    assert.equal(herkunft.paket, "wasm-media-encoders");
    assert.equal(herkunft.version, version);
    assert.match(herkunft.lizenz, /LGPL/);
    assert.equal((JSON.parse(readFileSync(path.join(WURZEL, "package.json"), "utf8")) as { dependencies: Record<string, string> }).dependencies["wasm-media-encoders"], version, "die Fassung ist festgeschrieben");
    assert.ok(readFileSync(path.join(WURZEL, "public", "akademie", "klang", "LICENSE"), "utf8").includes("MIT License"));
    assert.ok(readFileSync(path.join(WURZEL, "public", "akademie", "klang", "aufnahme.js"), "utf8").includes('registerProcessor("okun-aufnahme"'));
  });

  test("Offene Aufgaben: Erledigt ist eine Vertonung erst, wenn alle Zeilen gesprochen sind und die Aufnahme eingeschaltet ist", () => {
    const a = (aktiv: boolean, passt: boolean, gesprochen: number, ueberlauf = 0) => ({ aktiv, passt, gesprochen, ueberlauf });
    assert.deepEqual(vertonung(34, []), { stand: "offen", gesprochen: 0, fehlen: 34, ueberlauf: 0, eingeschaltet: false });
    assert.deepEqual(vertonung(34, [a(false, true, 2)]), { stand: "angefangen", gesprochen: 2, fehlen: 32, ueberlauf: 0, eingeschaltet: false });
    assert.deepEqual(vertonung(34, [a(false, true, 34, 1)]), { stand: "aufgenommen", gesprochen: 34, fehlen: 0, ueberlauf: 1, eingeschaltet: false });
    assert.deepEqual(vertonung(34, [a(true, true, 34)]), { stand: "erledigt", gesprochen: 34, fehlen: 0, ueberlauf: 0, eingeschaltet: true });
    // Eingeschaltet, aber unvollständig: nicht erledigt — und maßgeblich ist die eingeschaltete, nicht die vollständigere daneben.
    assert.deepEqual(vertonung(34, [a(true, true, 30), a(false, true, 34)]), { stand: "angefangen", gesprochen: 30, fehlen: 4, ueberlauf: 0, eingeschaltet: true });
    // Ohne eingeschaltete zählt die mit den meisten Zeilen.
    assert.equal(vertonung(34, [a(false, true, 5), a(false, true, 20)]).gesprochen, 20);
    // Eine Aufnahme, die nicht mehr zum Text passt, zählt nicht — auch nicht, wenn sie eingeschaltet ist.
    assert.deepEqual(vertonung(34, [a(true, false, 34)]), { stand: "veraltet", gesprochen: 0, fehlen: 34, ueberlauf: 0, eingeschaltet: false });
    assert.equal(vertonung(34, [a(true, false, 34), a(false, true, 34)]).stand, "aufgenommen");
    // Eine gespeicherte Aufnahme ohne eine gesprochene Zeile ist kein Anfang; eingeschaltet wäre sie einer, der auffallen muss.
    assert.equal(vertonung(34, [a(false, true, 0)]).stand, "offen");
    assert.equal(vertonung(34, [a(true, true, 0)]).stand, "angefangen");
    // Mehr gemeldete Zeilen als vorhanden ändern nichts an der Zählung.
    assert.deepEqual(vertonung(10, [a(true, true, 99)]), { stand: "erledigt", gesprochen: 10, fehlen: 0, ueberlauf: 0, eingeschaltet: true });
    assert.equal(vertonung(0, [a(true, true, 0)]).stand, "angefangen", "ohne Zeilen ist nichts erledigt");
    for (const s of VERTONUNGSSTAENDE) assert.ok(VERTONUNGSNAME[s].length > 3);
  });

  test("Sprechskript: jede Zeile mit ihrer Nummer aus dem Studio und ihrem Beginn, nach Kapiteln — für alle 20 Animationen", () => {
    const l = animation("03.03");
    const skript = alsSprechskript({ kennung: l.id, titel: l.title }, l.content.szenen);
    const { zeilen, gesamt } = sprechzeilen(l.content.szenen);
    const kopf = skript.split("\n");
    assert.equal(kopf[0], `03.03 · ${l.title}`);
    assert.equal(kopf[1], `${zeilen.length} Zeilen · ${zeilen.reduce((n, z) => n + z.woerter, 0)} Wörter · ${Math.floor(gesamt / 60)}:${String(Math.floor(gesamt % 60)).padStart(2, "0")} Minuten`);
    const gezaehlt = skript.match(/^ *\d+  \[\d+:\d\d\]  .+$/gm) ?? [];
    assert.equal(gezaehlt.length, zeilen.length);
    zeilen.forEach((z, i) => assert.ok(gezaehlt[i].endsWith(`  ${z.text}`) && gezaehlt[i].trimStart().startsWith(`${z.nr}  [`), `Zeile ${z.nr}`));
    const kapitel = [...new Set(zeilen.map((z) => z.kapitel))];
    assert.deepEqual(skript.match(/^— .+ —$/gm), kapitel.map((k) => `— ${k} —`));
    assert.ok(skript.endsWith("\n") && !skript.includes("undefined") && !skript.includes("null"));
    let summe = 0;
    for (const d of readdirSync(path.join(WURZEL, "content", "akademie", "lektionen"))) {
      const g = leseLektion(JSON.parse(readFileSync(path.join(WURZEL, "content", "akademie", "lektionen", d), "utf8")));
      if (!g.ok || g.lektion.template !== "motion") continue;
      const text = alsSprechskript({ kennung: g.lektion.id, titel: g.lektion.title }, g.lektion.content.szenen);
      summe += (text.match(/^ *\d+  \[\d+:\d\d\]  /gm) ?? []).length;
    }
    assert.equal(summe, 701, "701 Zeilen in 20 Animationen");
  });

  test("Das Studio spricht nur mit dem eigenen Server: zwei Adressen, kein fremder Host, kein KI-Modul — und es liegt nicht dort, wo Lektionen ihren Code haben", () => {
    const ordner = path.join(WURZEL, "src", "components", "akademie", "sprecherstudio");
    const dateien = readdirSync(ordner).filter((d) => /\.(ts|tsx)$/.test(d));
    assert.deepEqual(dateien.sort(), ["Sprecherstudio.tsx", "klang.worker.ts"]);
    const erlaubt = [/^\.\//, /^@\/lib\/akademie\/lernen\/(klang|motion|schema|sprecher)$/, /^@\/components\/akademie\/lernen\/buehne\/Buehne$/, /^react$/, /^next\/navigation$/, /^lucide-react$/, /^wasm-media-encoders$/];
    let abrufe = 0;
    for (const d of dateien) {
      const text = readFileSync(path.join(ordner, d), "utf8");
      for (const m of text.matchAll(/(?:from\s+|import\(\s*)["']([^"']+)["']/g)) assert.ok(erlaubt.some((r) => r.test(m[1])), `${d} lädt „${m[1]}“`);
      assert.ok(!/https?:\/\/|api\.anthropic|api\.openai|googleapis|XMLHttpRequest|WebSocket\(|EventSource\(|sendBeacon\(|process\.env\./.test(text), `${d} nennt eine fremde Adresse oder einen Schlüssel`);
      for (const m of text.matchAll(/fetch\(([^)]{0,60})/g)) {
        abrufe++;
        assert.ok(m[1].startsWith('"/api/akademie/admin/sprecher"') || m[1].startsWith("`/api/akademie/admin/sprecher?aufnahme="), `${d}: fetch(${m[1]}`);
      }
    }
    assert.equal(abrufe, 2, "Speichern und Arbeitskopie laden");
    // Der Encoder und der Aufnahmeknoten kommen vom eigenen Server.
    const studio = readFileSync(path.join(ordner, "Sprecherstudio.tsx"), "utf8");
    assert.ok(studio.includes('new URL("/akademie/klang/mp3.wasm", window.location.origin)') && studio.includes('addModule("/akademie/klang/aufnahme.js")'));
    // Das Mikrofon wird unbearbeitet geöffnet — die Automatik des Browsers bleibt aus.
    assert.ok(studio.includes("echoCancellation: false, noiseSuppression: false, autoGainControl: false"));
  });

  // Der Encoder startet asynchron; die Prüfung selbst ist wieder gewöhnlich.
  const encoder = await createEncoder("audio/mpeg", encoderDatei);
  const spur = klareStimme(plus(sprache(20, [[1, 6], [8, 13], [15, 19]], 0.1), rauschen(-58, 20)), RATE, "sanft").ton;
  encoder.configure({ sampleRate: RATE, channels: 1, bitrate: MP3_KBIT, outputSampleRate: 48000 });
  const teile: Buffer[] = [];
  for (let ab = 0; ab < spur.length; ab += RATE) teile.push(Buffer.from(encoder.encode([spur.subarray(ab, ab + RATE)])));
  teile.push(Buffer.from(encoder.finalize()));
  const mp3 = Buffer.concat(teile);

  test("MP3: Die Tonspur beginnt wie eine MP3, hat festen Durchsatz — aus der Größe folgt die Länge, auf einen Rahmen genau", () => {
    assert.ok(istMp3(mp3) && !istWav(mp3));
    const sekunden = (mp3.length * 8) / (MP3_KBIT * 1000);
    assert.ok(Math.abs(sekunden - 20) < 0.1, `${sekunden.toFixed(3)} s für 20 s Ton`);
    assert.ok(Math.abs(sekunden - 20) < LAENGE_TOLERANZ);
    // Der Kopf des ersten Rahmens: MPEG 1, Layer III, 96 kbit/s, 48 kHz, mono.
    let i = 0;
    while (i < mp3.length - 4 && !(mp3[i] === 0xff && (mp3[i + 1] & 0xe0) === 0xe0)) i++;
    assert.equal((mp3[i + 1] >> 3) & 0x03, 3, "MPEG 1");
    assert.equal((mp3[i + 1] >> 1) & 0x03, 1, "Layer III");
    assert.equal(mp3[i + 2] >> 4, 7, "96 kbit/s");
    assert.equal((mp3[i + 2] >> 2) & 0x03, 1, "48 kHz");
    assert.equal(mp3[i + 3] >> 6, 3, "mono");
    assert.ok(!istMp3(new Uint8Array([0x52, 0x49, 0x46, 0x46])) && !istMp3(new Uint8Array(2)));
  });

  console.log(`\n${passed} Tests bestanden.\n`);
})().catch((fehler) => {
  console.error(fehler);
  process.exit(1);
});
