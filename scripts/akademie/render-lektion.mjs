#!/usr/bin/env node
/**
 * Eine animierte Lektion zu einem Video rendern.
 *
 * Die Bühne ist eine reine Funktion der Zeit. Dieses Skript öffnet die
 * Renderansicht der Verwaltung, stellt die Zeit Bild für Bild und gibt die
 * Bilder an ffmpeg. Es entsteht, was der Auftrag je Animation verlangt:
 * MP4, Untertitel (VTT), Sprechertext und Vorschaubild.
 *
 * Das läuft einmal je Fassung auf dem Rechner der Redaktion — nicht im
 * Betrieb. Es ruft kein KI-Modell auf.
 *
 *   OKUN_RENDER_EMAIL=… OKUN_RENDER_PASSWORT=… \
 *   node scripts/akademie/render-lektion.mjs \
 *     --basis http://localhost:3000 --lektion <Lektions-ID> --fassung 2 --aus ./render
 *
 * Hat die Lektion eine Sprecheraufnahme, liegt sie von selbst im Video.
 * Wahlweise: --ton aufnahme.wav (eine andere Aufnahme) · --ohne-ton ·
 * --untertitel (ins Bild einbrennen) · --von 10 --bis 40
 * (Ausschnitt in Sekunden) · --bild 5 (Sekunde des Vorschaubilds) ·
 * --arbeiter 4 (gleichzeitige Fenster) · --crf 17 (Güte, kleiner ist besser)
 *
 * Voraussetzungen: ffmpeg im Pfad; das Konto ist ein Verwaltungskonto ohne
 * zweiten Faktor. Die Zugangsdaten stehen nur in der Umgebung dieses einen
 * Aufrufs und werden nirgends gespeichert.
 */
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import puppeteer from "puppeteer";

function argumente() {
  const a = process.argv.slice(2);
  const wert = (name, ersatz) => {
    const i = a.indexOf(`--${name}`);
    return i >= 0 && a[i + 1] && !a[i + 1].startsWith("--") ? a[i + 1] : ersatz;
  };
  return {
    basis: String(wert("basis", "http://localhost:3000")).replace(/\/$/, ""),
    lektion: wert("lektion", ""),
    fassung: Number(wert("fassung", "")),
    aus: path.resolve(wert("aus", "./render")),
    untertitel: a.includes("--untertitel"),
    ton: wert("ton", null),
    ohneTon: a.includes("--ohne-ton"),
    von: Number(wert("von", "0")),
    bis: wert("bis", null) === null ? null : Number(wert("bis", "0")),
    bild: Number(wert("bild", "5")),
    arbeiter: Math.max(1, Math.min(8, Number(wert("arbeiter", "4")) || 4)),
    crf: Math.max(10, Math.min(30, Number(wert("crf", "17")) || 17)),
  };
}

function stopp(text) {
  console.error(`\n${text}\n`);
  process.exit(1);
}

const BREITE = 1920;
const HOEHE = 1080;

const opt = argumente();
const email = process.env.OKUN_RENDER_EMAIL;
const passwort = process.env.OKUN_RENDER_PASSWORT;
if (!opt.lektion || !Number.isInteger(opt.fassung) || opt.fassung < 1) stopp("Es fehlt --lektion <Lektions-ID> oder --fassung <Nummer>.");
if (!email || !passwort) stopp("Es fehlen OKUN_RENDER_EMAIL und OKUN_RENDER_PASSWORT in der Umgebung dieses Aufrufs.");
if (spawnSync("ffmpeg", ["-version"]).status !== 0) stopp("ffmpeg ist nicht im Pfad.");
if (opt.ton && !existsSync(opt.ton)) stopp(`Die Tondatei ${opt.ton} gibt es nicht.`);

const programm = `${opt.basis}/admin/akademie/lektion/${encodeURIComponent(opt.lektion)}/programm`;
const bildseite = `${programm}/bild/${opt.fassung}?untertitel=${opt.untertitel ? "1" : "0"}`;

// Jedes Fenster ist ein eigener Browser: Ein Browser fotografiert zuverlässig
// nur das Fenster, das gerade vorn ist.
const offene = [];
async function neuerBrowser() {
  const b = await puppeteer.launch({
    headless: true,
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    args: ["--no-sandbox", "--force-color-profile=srgb", "--hide-scrollbars", "--font-render-hinting=none"],
    defaultViewport: { width: BREITE, height: HOEHE, deviceScaleFactor: 1 },
  });
  offene.push(b);
  return b;
}
const browser = await neuerBrowser();

async function schliesse(code, text) {
  await Promise.all(offene.map((b) => b.close().catch(() => {})));
  if (text) console.error(`\n${text}\n`);
  process.exit(code);
}

// ——— Anmelden ———
const erste = await browser.newPage();
await erste.goto(`${opt.basis}/login`, { waitUntil: "networkidle0" });
await erste.type('input[type="email"]', email);
await erste.type('input[type="password"]', passwort);
await Promise.all([erste.waitForNavigation({ waitUntil: "networkidle0", timeout: 30_000 }).catch(() => null), erste.click('button[type="submit"]')]);

async function oeffne(seite) {
  await seite.goto(bildseite, { waitUntil: "networkidle0" });
  const da = await seite.waitForFunction(() => Boolean(window.__okunBuehne), { timeout: 20_000 }).catch(() => null);
  if (!da) return null;
  await seite.evaluate(() => document.fonts.ready.then(() => undefined));
  return seite.evaluate(() => ({ gesamt: window.__okunBuehne.gesamt, fps: window.__okunBuehne.fps }));
}

const eckdaten = await oeffne(erste);
if (!eckdaten) await schliesse(1, `Die Renderansicht ließ sich nicht öffnen: ${bildseite}\nStimmen Lektion, Fassung und Konto? Die Fassung muss eine Animation sein.`);

const { gesamt, fps } = eckdaten;
const von = Math.max(0, Math.min(gesamt, opt.von));
const bis = opt.bis === null ? gesamt : Math.max(von, Math.min(gesamt, opt.bis));
const erstes = Math.round(von * fps);
const letztes = Math.max(erstes + 1, Math.round(bis * fps));
const anzahl = letztes - erstes;

// Die Kennung steht in der Lektionsdatei — sie gibt den Dateien ihren Namen.
const lektionsdatei = await erste.evaluate(async (u) => {
  const r = await fetch(u);
  return r.ok ? r.text() : null;
}, `${programm}/datei/${opt.fassung}?art=json`);
if (!lektionsdatei) await schliesse(1, "Die Lektionsdatei ließ sich nicht lesen.");
const lektion = JSON.parse(lektionsdatei);
const stamm = `okun-${lektion.id}-f${opt.fassung}${opt.untertitel ? "-ut" : ""}${von > 0 || bis < gesamt ? `-${Math.round(von)}-${Math.round(bis)}` : ""}`;

await mkdir(opt.aus, { recursive: true });
const arbeit = path.join(opt.aus, `.${stamm}-teile`);
await rm(arbeit, { recursive: true, force: true });
await mkdir(arbeit, { recursive: true });

// Die Sprecheraufnahme der Lektion — über denselben geschützten Weg, auf dem Lernende sie hören.
if (!opt.ton && !opt.ohneTon && lektion.content?.ton) {
  const asset = lektion.assets?.find((x) => x.id === lektion.content.ton);
  const roh = await erste.evaluate(async (u) => {
    const r = await fetch(u);
    if (!r.ok) return null;
    const bytes = new Uint8Array(await r.arrayBuffer());
    let binaer = "";
    for (let i = 0; i < bytes.length; i += 0x8000) binaer += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(binaer);
  }, `${opt.basis}/api/akademie/lektionsasset/${encodeURIComponent(opt.lektion)}/${encodeURIComponent(lektion.content.ton)}?fassung=${opt.fassung}`);
  if (roh) {
    opt.ton = path.join(arbeit, `ton${path.extname(asset?.path ?? ".mp3")}`);
    await writeFile(opt.ton, Buffer.from(roh, "base64"));
  } else {
    console.warn("Die Sprecheraufnahme der Lektion ließ sich nicht laden — das Video entsteht ohne Ton.");
  }
}

console.log(`${lektion.id} „${lektion.title}“ · Fassung ${opt.fassung} · ${anzahl} Bilder (${(anzahl / fps).toFixed(1)} s bei ${fps} Bildern/s) · ${opt.arbeiter} Fenster`);

// ——— Rendern: jedes Fenster einen zusammenhängenden Abschnitt ———
const arbeiter = Math.min(opt.arbeiter, Math.max(1, Math.floor(anzahl / (fps * 2))) || 1);
const je = Math.ceil(anzahl / arbeiter);
let fertig = 0;
const beginn = Date.now();
const anzeige = setInterval(() => {
  const anteil = fertig / anzahl;
  const rest = anteil > 0.02 ? ((Date.now() - beginn) / anteil) * (1 - anteil) : null;
  process.stdout.write(`\r  ${String(Math.round(anteil * 100)).padStart(3)} %  ${fertig} / ${anzahl}${rest !== null ? `  · noch etwa ${Math.ceil(rest / 1000)} s ` : ""}   `);
}, 1000);

async function abschnitt(nr) {
  const a = erstes + nr * je;
  const b = Math.min(letztes, a + je);
  if (a >= b) return null;
  let seite = erste;
  if (nr !== 0) {
    // Die Anmeldung des ersten Fensters gilt für alle: gleiche Sitzung, kein zweites Anmelden.
    const weiterer = await neuerBrowser();
    await weiterer.setCookie(...sitzung);
    seite = await weiterer.newPage();
    if (!(await oeffne(seite))) throw new Error("Ein weiteres Fenster ließ sich nicht öffnen.");
  }
  const datei = path.join(arbeit, `teil-${String(nr).padStart(2, "0")}.mp4`);
  const ffmpeg = spawn(
    "ffmpeg",
    [
      "-loglevel", "error", "-y",
      "-f", "image2pipe", "-framerate", String(fps), "-c:v", "png", "-i", "-",
      "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
      "-c:v", "libx264", "-preset", "medium", "-crf", String(opt.crf), "-tune", "animation",
      "-g", String(fps * 2), "-keyint_min", String(fps * 2), "-sc_threshold", "0",
      "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
      "-r", String(fps), datei,
    ],
    { stdio: ["pipe", "inherit", "inherit"] }
  );
  const ende = new Promise((ok, nein) => {
    ffmpeg.on("error", nein);
    ffmpeg.on("close", (code) => (code === 0 ? ok() : nein(new Error(`ffmpeg endete mit ${code}`))));
  });
  for (let i = a; i < b; i++) {
    await seite.evaluate((t) => window.__okunBuehne.setze(t), i / fps);
    const bild = await seite.screenshot({ type: "png", clip: { x: 0, y: 0, width: BREITE, height: HOEHE }, optimizeForSpeed: true });
    if (!ffmpeg.stdin.write(bild)) await new Promise((weiter) => ffmpeg.stdin.once("drain", weiter));
    fertig++;
  }
  ffmpeg.stdin.end();
  await ende;
  return datei;
}

const sitzung = await browser.cookies();
let teile;
try {
  teile = (await Promise.all(Array.from({ length: arbeiter }, (_, nr) => abschnitt(nr)))).filter(Boolean);
} catch (fehler) {
  clearInterval(anzeige);
  await schliesse(1, `Das Rendern ist abgebrochen: ${fehler.message}`);
}
clearInterval(anzeige);
process.stdout.write(`\r  100 %  ${anzahl} / ${anzahl} · ${Math.round((Date.now() - beginn) / 1000)} s                    \n`);

// ——— Zusammensetzen ———
const mp4 = path.join(opt.aus, `${stamm}.mp4`);
const liste = path.join(arbeit, "liste.txt");
await writeFile(liste, teile.map((t) => `file '${t.replace(/'/g, "'\\''")}'`).join("\n"));
// Mit Ton: Das Bild bleibt, wie es ist; der Ton wird dazugelegt und endet mit dem Bild.
const zusammen = spawnSync(
  "ffmpeg",
  [
    "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", liste,
    ...(opt.ton ? ["-ss", String(von), "-i", opt.ton, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "128k", "-af", "apad", "-shortest"] : ["-c", "copy"]),
    "-movflags", "+faststart", mp4,
  ],
  { stdio: "inherit" }
);
if (zusammen.status !== 0) await schliesse(1, "Die Abschnitte ließen sich nicht zusammensetzen.");
let tonlaenge = null;
if (opt.ton) {
  const p = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", opt.ton], { encoding: "utf8" });
  tonlaenge = p.status === 0 ? Number(p.stdout.trim()) : null;
  const bildlaenge = gesamt;
  if (tonlaenge !== null && Math.abs(tonlaenge - bildlaenge) > 1.5) {
    console.warn(`\nAchtung: Die Aufnahme dauert ${tonlaenge.toFixed(1)} s, das Bild ${bildlaenge.toFixed(1)} s. Die Zeitmarken des Sprechertexts gelten für das Bild —\nweicht die Aufnahme ab, laufen Ton und Bild auseinander. Dann die Szenendauern in der Lektionsdatei an die Aufnahme anpassen und neu rendern.`);
  }
}

// ——— Vorschaubild, Untertitel, Sprechertext ———
const vorschaubild = path.join(opt.aus, `${stamm}-vorschaubild.png`);
await erste.evaluate((t) => window.__okunBuehne.setze(t), Math.max(0, Math.min(gesamt - 0.05, opt.bild)));
await erste.screenshot({ path: vorschaubild, type: "png", clip: { x: 0, y: 0, width: BREITE, height: HOEHE } });

const hole = (art) =>
  erste.evaluate(async (u) => {
    const r = await fetch(u);
    return r.ok ? r.text() : null;
  }, `${programm}/datei/${opt.fassung}?art=${art}`);
const [vtt, sprechertext] = await Promise.all([hole("vtt"), hole("transkript")]);
const dateien = [path.basename(mp4), path.basename(vorschaubild)];
if (vtt) {
  await writeFile(path.join(opt.aus, `${stamm}.vtt`), vtt);
  dateien.push(`${stamm}.vtt`);
}
if (sprechertext) {
  await writeFile(path.join(opt.aus, `${stamm}-sprechertext.txt`), sprechertext);
  dateien.push(`${stamm}-sprechertext.txt`);
}
await writeFile(path.join(opt.aus, `${stamm}.json`), lektionsdatei);
dateien.push(`${stamm}.json`);

// ——— Begleitzettel: woraus dieses Video entstanden ist ———
const video = await readFile(mp4);
const pruefung = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames,pix_fmt,sample_rate,channels,duration:format=duration,size", "-of", "json", mp4], { encoding: "utf8" });
const zettel = {
  kennung: lektion.id,
  titel: lektion.title,
  fassung: opt.fassung,
  dateiversion: lektion.version,
  gerendertAm: new Date().toISOString(),
  ausschnitt: { von, bis },
  bilder: anzahl,
  bilderJeSekunde: fps,
  untertitelImBild: opt.untertitel,
  ton: opt.ton ? { datei: path.basename(opt.ton), sekunden: tonlaenge } : "keiner",
  crf: opt.crf,
  renderdauerSekunden: Math.round((Date.now() - beginn) / 1000),
  sha256: createHash("sha256").update(video).digest("hex"),
  ffprobe: pruefung.status === 0 ? JSON.parse(pruefung.stdout) : null,
  dateien,
};
await writeFile(path.join(opt.aus, `${stamm}-render.json`), JSON.stringify(zettel, null, 2));
await rm(arbeit, { recursive: true, force: true });

console.log(`\nFertig in ${opt.aus}:`);
for (const d of [...dateien, `${stamm}-render.json`]) console.log(`  ${d}`);
console.log(`\n${(video.length / 1024 / 1024).toFixed(1)} MB · ${opt.ton ? "mit Ton" : "ohne Ton"}. Das Video lässt sich in der Learning Library als Video dieser Lektion hochladen;\ndie VTT-Datei gehört dort in das Feld „Untertitel und Transkript“.`);
await schliesse(0);
