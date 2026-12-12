#!/usr/bin/env node
/**
 * Laufzeitkosten-Test für programmierte Lektionen.
 *
 * Öffnet jede genannte Lektion als Lernende im Browser, bedient ihre Bühne
 * und schreibt mit, was dabei das Netz berührt. KI-Dienste sind gesperrt;
 * jeder Versuch, einen zu erreichen, ist ein Verstoß. Danach wird die
 * Verbindung gekappt und die Bühne noch einmal bedient: Was im Browser
 * rechnet, muss ohne Netz weiterlaufen.
 *
 *   OKUN_TEST_EMAIL=… OKUN_TEST_PASSWORT=… \
 *   node scripts/akademie/laufzeitkosten-test.mjs \
 *     --basis http://localhost:3000 --lektionen <ID>,<ID>,… --aus ./bericht
 *
 * Mit --gegenprobe schickt der Test in der ersten Lektion selbst einen
 * verbotenen Aufruf los und besteht nur, wenn er ihn bemerkt und sperrt —
 * der Beweis, dass ein grünes Ergebnis etwas bedeutet.
 *
 * Endet mit Code 1, sobald ein Verstoß gefunden wurde. Der Test sieht, was
 * der Browser tut. Was der Server tut, sieht er nicht — dafür gibt es den
 * Test „Null KI im Betrieb" in tests/lernen.ts, der die Importe prüft.
 *
 * Das Konto braucht Zugang zu den Lektionen und darf keinen zweiten Faktor
 * haben. Die Zugangsdaten stehen nur in der Umgebung dieses einen Aufrufs.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import puppeteer from "puppeteer";

const a = process.argv.slice(2);
const wert = (name, ersatz) => {
  const i = a.indexOf(`--${name}`);
  return i >= 0 && a[i + 1] && !a[i + 1].startsWith("--") ? a[i + 1] : ersatz;
};
const basis = String(wert("basis", "http://localhost:3000")).replace(/\/$/, "");
const lektionen = String(wert("lektionen", "")).split(",").map((x) => x.trim()).filter(Boolean);
const aus = path.resolve(wert("aus", "./laufzeitkosten"));
const gegenprobe = a.includes("--gegenprobe");
const email = process.env.OKUN_TEST_EMAIL;
const passwort = process.env.OKUN_TEST_PASSWORT;

if (lektionen.length === 0) {
  console.error("\nEs fehlt --lektionen <ID>,<ID>,… (die IDs der Lektionen, nicht die Kennungen).\n");
  process.exit(2);
}
if (!email || !passwort) {
  console.error("\nEs fehlen OKUN_TEST_EMAIL und OKUN_TEST_PASSWORT in der Umgebung dieses Aufrufs.\n");
  process.exit(2);
}

/** Dienste, die Text, Sprache, Bilder oder Einbettungen erzeugen. Kein Aufruf dorthin ist erlaubt. */
const KI_DIENSTE = [
  /(^|\.)anthropic\.com$/,
  /(^|\.)claude\.ai$/,
  /(^|\.)openai\.com$/,
  /(^|\.)openai\.azure\.com$/,
  /(^|\.)cognitiveservices\.azure\.com$/,
  /(^|\.)generativelanguage\.googleapis\.com$/,
  /(^|\.)aiplatform\.googleapis\.com$/,
  /(^|\.)texttospeech\.googleapis\.com$/,
  /(^|\.)translation\.googleapis\.com$/,
  /^bedrock(-runtime)?\..*\.amazonaws\.com$/,
  /^polly\..*\.amazonaws\.com$/,
  /(^|\.)mistral\.ai$/,
  /(^|\.)cohere\.(ai|com)$/,
  /(^|\.)groq\.com$/,
  /(^|\.)together\.(ai|xyz)$/,
  /(^|\.)fireworks\.ai$/,
  /(^|\.)perplexity\.ai$/,
  /(^|\.)deepseek\.com$/,
  /(^|\.)x\.ai$/,
  /(^|\.)openrouter\.ai$/,
  /(^|\.)replicate\.com$/,
  /(^|\.)huggingface\.co$/,
  /(^|\.)elevenlabs\.io$/,
  /(^|\.)stability\.ai$/,
  /(^|\.)deepl\.com$/,
  /(^|\.)assemblyai\.com$/,
  /(^|\.)deepgram\.com$/,
  /(^|\.)voyageai\.com$/,
  /(^|\.)pinecone\.io$/,
];

/** Formen, an denen man einen Schlüssel erkennt — in Adressen, Köpfen, Körpern und ausgelieferten Skripten. */
const SCHLUESSEL = [
  ["Anthropic", /sk-ant-[A-Za-z0-9_-]{20,}/],
  ["OpenAI", /\bsk-(proj-|svcacct-)?[A-Za-z0-9_-]{32,}\b/],
  ["Google", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["Replicate", /\br8_[A-Za-z0-9]{30,}\b/],
  ["Hugging Face", /\bhf_[A-Za-z0-9]{30,}\b/],
  ["Groq", /\bgsk_[A-Za-z0-9]{40,}\b/],
  ["xAI", /\bxai-[A-Za-z0-9]{40,}\b/],
  ["ElevenLabs", /\bsk_[a-f0-9]{40,}\b/],
];
const SCHLUESSELKOEPFE = ["x-api-key", "anthropic-version", "openai-organization", "xi-api-key", "api-key"];

const eigenerHost = new URL(basis).host;
const istKi = (host) => KI_DIENSTE.some((r) => r.test(host));
const schluesselIn = (text) => SCHLUESSEL.filter(([, r]) => r.test(text)).map(([name]) => name);

/**
 * Die Cookies der eigenen Anmeldung (Auth.js). Ihr Wert ist verschlüsselter
 * Zufall, den der eigene Server ausstellt und den nur er zurückbekommt — er
 * kann jede Schlüsselform zufällig treffen und ist kein Schlüssel im Browser.
 * Nur diese Cookies, und nur an den eigenen Host, bleiben bei der Suche außen vor.
 */
const SITZUNGSCOOKIE = /^(__Secure-|__Host-)?(authjs|next-auth)\.[a-z.-]+(\.\d+)?$/i;
const ohneSitzung = (cookie) =>
  cookie
    .split(/;\s*/)
    .filter((teil) => !SITZUNGSCOOKIE.test(teil.split("=")[0].trim()))
    .join("; ");

/** Wo in einer Anfrage ein Schlüssel steht: in der Adresse, in einem Kopf (mit Namen) oder im Körper. */
function schluesselInAnfrage(url, koepfe, koerper, eigen) {
  const funde = [];
  for (const name of schluesselIn(url)) funde.push([name, "in der Adresse"]);
  for (const [kopf, wert] of Object.entries(koepfe)) {
    const text = kopf.toLowerCase() === "cookie" && eigen ? ohneSitzung(String(wert)) : String(wert);
    for (const name of schluesselIn(text)) funde.push([name, `im Kopf „${kopf}“`]);
  }
  for (const name of schluesselIn(koerper ?? "")) funde.push([name, "im Körper"]);
  return funde;
}

// Selbstprüfung bei jedem Lauf: Die Suche findet einen Schlüssel an jeder Stelle — und nur das eigene Sitzungs-Cookie bleibt außen vor.
{
  const probe = "r8_" + "Gegenprobe0".repeat(4).slice(0, 36);
  const faelle = [
    [schluesselInAnfrage(`http://x/?k=${probe}`, {}, "", true).length === 1, "Adresse"],
    [schluesselInAnfrage("http://x/", { authorization: `Bearer ${probe}` }, "", true).length === 1, "Kopf"],
    [schluesselInAnfrage("http://x/", {}, `{"key":"${probe}"}`, true).length === 1, "Körper"],
    [schluesselInAnfrage("http://x/", { cookie: `merkzettel=${probe}; authjs.session-token=abc` }, "", true).length === 1, "fremdes Cookie"],
    [schluesselInAnfrage("http://x/", { cookie: `authjs.session-token=eyJ-${probe}-x; __Secure-authjs.session-token.1=-${probe}; authjs.csrf-token=-${probe}` }, "", true).length === 0, "eigenes Sitzungs-Cookie"],
    [schluesselInAnfrage("http://x/", { cookie: `authjs.session-token=-${probe}` }, "", false).length === 1, "Sitzungs-Cookie an fremden Host"],
  ];
  const kaputt = faelle.filter(([gut]) => !gut).map(([, name]) => name);
  if (kaputt.length) {
    console.error(`Selbstprüfung der Schlüsselsuche fehlgeschlagen: ${kaputt.join(", ")}`);
    process.exit(2);
  }
}

function einordnen(url, methode, koepfe) {
  const u = new URL(url);
  if (u.host !== eigenerHost) return "fremder Host";
  if (koepfe["next-action"]) return "Serveraktion (Speichern, Fortschritt)";
  if (u.pathname.startsWith("/_next/static/")) return "ausgelieferter Code und Schrift";
  if (u.pathname.startsWith("/_next/image")) return "Bild";
  if (u.pathname.startsWith("/api/auth")) return "Anmeldung";
  if (u.pathname.startsWith("/api/akademie")) return `Academy-Schnittstelle ${u.pathname.split("/").slice(0, 4).join("/")}`;
  if (u.pathname.startsWith("/api/")) return `Schnittstelle ${u.pathname.split("/").slice(0, 3).join("/")}`;
  if (u.searchParams.has("_rsc") || koepfe.rsc) return "Seitenwechsel (Vorabladen)";
  if (methode === "GET") return "Seite oder Datei";
  return `${methode} ${u.pathname}`;
}

const browser = await puppeteer.launch({
  headless: true,
  executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
  args: ["--no-sandbox"],
  defaultViewport: { width: 1440, height: 1000 },
});

// ——— Anmelden und Gerät anmelden ———
const anmeldung = await browser.newPage();
await anmeldung.goto(`${basis}/login`, { waitUntil: "networkidle0" });
await anmeldung.type('input[type="email"]', email);
await anmeldung.type('input[type="password"]', passwort);
await Promise.all([anmeldung.waitForNavigation({ waitUntil: "networkidle0", timeout: 30_000 }).catch(() => null), anmeldung.click('button[type="submit"]')]);
await anmeldung.goto(`${basis}/akademie`, { waitUntil: "networkidle0" });
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

/** Einen sichtbaren, nicht gesperrten Knopf anhand seiner Beschriftung klicken. Sagt, ob es ihn gab. */
function klickeKnopf(seite, muster, innerhalb = "body") {
  return seite
    .evaluate(
      (quelle, schalter, wurzel) => {
        const r = new RegExp(quelle, schalter);
        const knopf = [...document.querySelectorAll(`${wurzel} button, ${wurzel} [role="tab"]`)].find((b) => {
          if (b.disabled || b.offsetParent === null) return false;
          return r.test((b.getAttribute("aria-label") ?? "").trim()) || r.test((b.textContent ?? "").replace(/\s+/g, " ").trim());
        });
        if (!knopf) return false;
        knopf.scrollIntoView({ block: "center" });
        knopf.click();
        return true;
      },
      muster.source,
      muster.flags,
      innerhalb
    )
    .catch(() => false);
}

if (await klickeKnopf(anmeldung, /^Gerät anmelden$/)) await warte(2500);
await anmeldung.close();

/** Klickt, was es an bekannten Bedienelementen gibt — jede Vorlage hat ihre eigenen. */
async function bediene(seite) {
  const getan = [];
  const klicke = async (name, muster, pause = 500, innerhalb) => {
    if (!(await klickeKnopf(seite, muster, innerhalb))) return false;
    getan.push(name);
    await warte(pause);
    return true;
  };
  // Werkbank
  if (await klicke("Ablauf ausführen", /^Ausführen$/, 3200)) {
    await klicke("Alle Testfälle prüfen", /^(Alle prüfen|Neu prüfen)$/, 600);
    await klicke("Auflösung ansehen", /^Mit der Auflösung vergleichen$/, 500);
    await klicke("Auflösung ausführen", /^Ausführen$/, 3200);
    await klicke("Zurück zum eigenen Ablauf", /^Zurück zu meinem Ablauf$/, 300);
    await klicke("Listenansicht", /^Liste$/, 300);
    await klicke("Nächste Stufe", /^Weiter: /, 500);
  }
  // Studio
  const studio = '[role="tablist"][aria-label="Schritte im Studio"]';
  if (await klicke("Reiter „Vergleichen“", /Vergleichen/, 500, studio)) {
    await klicke("Anderen Fall wählen", /^Fall 2/, 400);
    await klicke("Hinweise der Redaktion", /Hinweisen der Redaktion|Hinweise ausblenden/, 300);
    await klicke("Reiter „Dein Prompt“", /Dein Prompt/, 500, studio);
    await klicke("Praxisfall als Vorlage laden", /^Praxisfall als Vorlage$/, 400);
    await klicke("Fassung sichern", /^Fassung sichern$/, 400);
    await klicke("Reiter „Anatomie“", /Anatomie/, 400, studio);
  }
  // Prüfstand
  const pruefstand = '[role="tablist"][aria-label="Schritte im Prüfstand"]';
  if (await klicke("Reiter „Drei Tests“", /Drei Tests/, 500, pruefstand)) {
    await klicke("Urteil fällen", /^besteht$/, 300);
    await klicke("Zweites Urteil fällen", /^besteht nicht$/, 300);
    await klicke("Verdeckt bewerten", /^Verdeckt bewerten$/, 300);
    await klicke("Auflösung ansehen", /^Mit der Auflösung vergleichen$/, 400);
    await klicke("Reiter „Eigene Fälle“", /Eigene Fälle/, 500, pruefstand);
    await klicke("Beispiel einsetzen", /^Ein Beispiel einsetzen$/, 300);
    await klicke("In die Testliste", /^In die Testliste$/, 300);
  }
  // Explorer
  const explorer = '[role="tablist"][aria-label="Stationen im Explorer"]';
  if (await klicke("Station „Kontext“", /Kontext/, 500, explorer)) {
    await klicke("Station „Verteilung“", /Verteilung/, 500, explorer);
    await klicke("Auflösung ansehen", /^Mit der Auflösung vergleichen$/, 300);
    await klicke("Station „Ziehen“", /Ziehen/, 500, explorer);
    await klicke("Neu würfeln", /^Neu würfeln$/, 300);
    await klicke("Noch einmal würfeln", /^Neu würfeln$/, 300);
    await klicke("Station „Tokens“", /Tokens/, 400, explorer);
  }
  // Vorlagenbibliothek
  const bibliothek = '[role="tablist"][aria-label="Schritte der Vorlagenbibliothek"]';
  if (await klicke("Reiter „Die Karte“", /Die Karte/, 500, bibliothek)) {
    await klicke("Abnahmetest einsetzen", /^Abnahmetest$/, 300);
    await klicke("Reiter „Eine Änderung“", /Eine Änderung/, 500, bibliothek);
    await klicke("Auflösung ansehen", /^Mit der Auflösung vergleichen$/, 300);
    await klicke("Reiter „Deine Bibliothek“", /Deine Bibliothek/, 500, bibliothek);
    await klicke("Musterkarte kopieren", /^Musterkarte kopieren$/, 400);
    await klicke("Neue Karte", /^Neue Karte$/, 400);
  }
  // Rechner
  const szenarien = '[role="group"][aria-label="Szenario laden"]';
  if (await klicke("Szenario laden", /./, 400, szenarien)) {
    await klicke("Zurücksetzen", /^Zurücksetzen$/, 300);
    await klicke("Szenario erneut laden", /./, 300, szenarien);
    const getippt = await seite
      .evaluate(() => {
        const feld = document.querySelector('section[aria-label="Eingaben"] input[role="spinbutton"]');
        if (!feld) return false;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(feld, "40");
        feld.dispatchEvent(new Event("input", { bubbles: true }));
        return true;
      })
      .catch(() => false);
    if (getippt) getan.push("Wert eintippen");
    await warte(300);
    // Bewertungsmatrix: eine Note ändern, ein Gewicht verschieben, einen eigenen Eintrag anlegen.
    const benotet = await seite
      .evaluate(() => {
        const note = document.querySelector('section[aria-label="Bewertungen"] input[type="radio"]:not(:checked)');
        if (!note) return false;
        note.click();
        return true;
      })
      .catch(() => false);
    if (benotet) getan.push("Note ändern");
    const gewichtet = await seite
      .evaluate(() => {
        const regler = document.querySelector('section[aria-label="Gewichtung"] input[type="range"]');
        if (!regler) return false;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(regler, "3");
        regler.dispatchEvent(new Event("input", { bubbles: true }));
        regler.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      })
      .catch(() => false);
    if (gewichtet) getan.push("Gewicht verschieben");
    if (benotet || gewichtet) await warte(300);
    await klicke("Eigenen Eintrag anlegen", /^Eigenen Eintrag bewerten$/, 300);
    // Arbeitsmappe: einen Eintrag anlegen und etwas hineinschreiben.
    if (await klicke("Eintrag hinzufügen", / hinzufügen$/, 300, "[data-bereich]")) {
      const geschrieben = await seite
        .evaluate(() => {
          const felder = document.querySelectorAll('[data-bereich] [data-zeile] :is(input[type="text"]:not([inputmode]), textarea)');
          const feld = felder[felder.length - 1];
          if (!feld) return false;
          const art = feld instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
          Object.getOwnPropertyDescriptor(art.prototype, "value")?.set?.call(feld, "Probe");
          feld.dispatchEvent(new Event("input", { bubbles: true }));
          return true;
        })
        .catch(() => false);
      if (geschrieben) getan.push("In die Mappe schreiben");
      await warte(300);
    }
    // Die Druckfassung entsteht im Browser — auch sie darf nichts laden.
    await klicke("Druckfassung erzeugen", /^Druckfassung$/, 300, 'section[aria-label="Prüfung"]');
    await klicke("Auflösung ansehen", /^Mit der Auflösung vergleichen$/, 300);
    await klicke("Nächster Schritt", /^Weiter: /, 400);
  }
  // Szenario: zwei Entscheidungen treffen, eine zurücknehmen, das Protokoll erzeugen.
  const entscheide = () =>
    seite
      .evaluate(() => {
        const knopf = document.querySelector('section[aria-label="Weg"] [data-offen] [data-moeglichkeit]');
        if (!knopf) return false;
        knopf.click();
        return true;
      })
      .catch(() => false);
  if (await entscheide()) {
    getan.push("Im Szenario entscheiden");
    await warte(300);
    if (await entscheide()) getan.push("Im Szenario weiter entscheiden");
    await warte(300);
    await klicke("Einen Schritt zurücknehmen", /^Einen Schritt zurück$/, 300, 'section[aria-label="Weg"]');
    await klicke("Protokoll erzeugen", /\S/, 300, 'section[aria-label="Protokoll"]');
  }
  // Datenlabor: eine Spalte streichen, eine Frage umstellen, den Bericht erzeugen.
  const hake = (bereich) =>
    seite
      .evaluate((b) => {
        const kasten = document.querySelector(`[aria-label^="Datenlabor"] section[aria-label="${b}"] input[type="checkbox"]`);
        if (!kasten) return false;
        kasten.click();
        return true;
      }, bereich)
      .catch(() => false);
  if (await hake("Spalten")) {
    getan.push("Im Datenlabor eine Spalte streichen");
    await warte(300);
    if (await hake("Fragen")) getan.push("Im Datenlabor eine Frage umstellen");
    await warte(300);
    await klicke("Bericht erzeugen", /\S/, 300, '[aria-label^="Datenlabor"] section[aria-label="Prüfung"]');
  } else if (await hake("Kriterien")) {
    // Vorauswahl: ein Kriterium umschalten, den Bericht erzeugen.
    getan.push("Im Datenlabor ein Kriterium umschalten");
    await warte(300);
    await klicke("Bericht erzeugen", /\S/, 300, '[aria-label^="Datenlabor"] section[aria-label="Prüfung"]');
  }
  // Testlabor: ins Feld der Beispielanwendung schreiben, eine andere Fassung wählen, die Tests ausführen, das Protokoll erzeugen.
  const imTestlabor = await seite
    .evaluate(() => {
      const feld = document.querySelector('[aria-label^="Testlabor"] #tl-eingabe');
      if (!feld) return false;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(feld, "  Bonn  ");
      feld.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    })
    .catch(() => false);
  if (imTestlabor) {
    getan.push("Im Testlabor in das Feld der Anwendung schreiben");
    await warte(300);
    const gewaehlt = await seite
      .evaluate(() => {
        const wahl = document.querySelector('[aria-label^="Testlabor"] section[aria-label="Fassung"] input[type="radio"]:not(:checked)');
        if (!wahl) return false;
        wahl.click();
        return true;
      })
      .catch(() => false);
    if (gewaehlt) getan.push("Im Testlabor eine andere Fassung wählen");
    await warte(300);
    await klicke("Tests ausführen", /^Tests ausführen/, 300, '[aria-label^="Testlabor"] section[aria-label="Testfälle"]');
    await klicke("Protokoll erzeugen", /\S/, 300, '[aria-label^="Testlabor"] section[aria-label="Prüfung"]');
  }
  // Datenbank-Labor: warten, bis SQLite vom eigenen Server geladen ist; eine vorbereitete Änderung ausführen, eine Abfrage stellen, das Protokoll erzeugen.
  if (await seite.evaluate(() => Boolean(document.querySelector('[aria-label^="Datenbank-Labor"]'))).catch(() => false)) {
    await seite.waitForSelector('[aria-label^="Datenbank-Labor"][data-sqlite="da"]', { timeout: 15000 }).catch(() => null);
    await klicke("Im Datenbank-Labor eine vorbereitete Änderung ausführen", / ausführen$/, 400, '[aria-label^="Datenbank-Labor"] section[aria-label="Änderungen"]');
    await klicke("Im Datenbank-Labor eine vorbereitete Abfrage ins Feld laden", /\S/, 200, '[aria-label^="Datenbank-Labor"] [role="group"][aria-label="Vorbereitete Abfrage ins Feld laden"]');
    await klicke("Im Datenbank-Labor die Abfrage ausführen", /^Abfrage ausführen$/, 400, '[aria-label^="Datenbank-Labor"] section[aria-label="Abfrage"]');
    await klicke("Protokoll erzeugen", /\S/, 300, '[aria-label^="Datenbank-Labor"] section[aria-label="Prüfung"]');
  }
  // Modellvergleich: eine Antwort beurteilen, aufdecken, ein Gewicht verschieben, das Protokoll erzeugen.
  if (await seite.evaluate(() => Boolean(document.querySelector('[aria-label^="Modellvergleich"]'))).catch(() => false)) {
    await klicke("Im Modellvergleich eine Antwort beurteilen", /: besteht$/, 300, '[aria-label^="Modellvergleich"] [data-antwort]');
    if (await seite.evaluate(() => Boolean(document.querySelector('[aria-label^="Modellvergleich"] button[data-verdeckt="1"]'))).catch(() => false)) await klicke("Im Modellvergleich aufdecken", /^Aufdecken$/, 300, '[aria-label^="Modellvergleich"]');
    const gewichtet = await seite
      .evaluate(() => {
        const regler = document.querySelector('[aria-label^="Modellvergleich"] section[aria-label="Gewichte"] input[type="range"]');
        if (!regler) return false;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(regler, regler.value === "7" ? "4" : "7");
        regler.dispatchEvent(new Event("input", { bubbles: true }));
        regler.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      })
      .catch(() => false);
    if (gewichtet) getan.push("Im Modellvergleich ein Gewicht verschieben");
    await warte(300);
    await klicke("Protokoll erzeugen", /\S/, 300, '[aria-label^="Modellvergleich"] section[aria-label="Rangfolge"]');
  }
  // Bühne
  if (await klicke("Animation abspielen", /^(Animation abspielen|Abspielen|Von vorn)$/, 2500)) {
    await klicke("Anhalten", /^Anhalten$/, 200);
    await klicke("Kapitel anspringen", /Generation 2|Auflösung|Zusammenfassung/, 400, 'nav[aria-label="Kapitel"]');
  }
  return getan;
}

const ergebnisse = [];
let verstoesse = 0;

for (const id of lektionen) {
  const seite = await browser.newPage();
  const anfragen = [];
  const funde = [];
  let offline = false;
  const ohneNetz = [];

  await seite.setRequestInterception(true);
  seite.on("request", (anfrage) => {
    const url = anfrage.url();
    if (url.startsWith("data:") || url.startsWith("blob:")) return void anfrage.continue();
    const u = new URL(url);
    const koepfe = anfrage.headers();
    const eintrag = { methode: anfrage.method(), host: u.host, pfad: u.pathname, art: einordnen(url, anfrage.method(), koepfe), offline };
    anfragen.push(eintrag);
    if (offline) ohneNetz.push(eintrag);

    for (const [name, wo] of schluesselInAnfrage(url, koepfe, anfrage.postData(), u.host === eigenerHost)) funde.push(`Schlüssel (${name}) ${wo} einer Anfrage an ${u.host}${u.pathname}`);
    for (const k of SCHLUESSELKOEPFE) if (koepfe[k]) funde.push(`Kopfzeile „${k}“ in einer Anfrage an ${u.host}${u.pathname}`);
    if (u.host !== eigenerHost && koepfe.authorization) funde.push(`Zugangskopf an fremden Host ${u.host}`);
    if (istKi(u.host)) {
      funde.push(`Aufruf eines KI-Dienstes: ${anfrage.method()} ${u.host}${u.pathname}`);
      return void anfrage.abort("blockedbyclient");
    }
    void anfrage.continue();
  });
  // Was ausgeliefert wird, darf keinen Schlüssel enthalten — auch nicht versteckt in einem Skript.
  let geprueft = 0;
  seite.on("response", async (antwort) => {
    const typ = antwort.headers()["content-type"] ?? "";
    if (!/javascript|json|html|text\/x-component/.test(typ)) return;
    const text = await antwort.text().catch(() => "");
    geprueft++;
    for (const name of schluesselIn(text)) funde.push(`Schlüssel (${name}) in der Antwort von ${new URL(antwort.url()).pathname}`);
  });
  const fehler = [];
  seite.on("pageerror", (e) => fehler.push(e.message));

  const antwort = await seite.goto(`${basis}/akademie/lektion/${encodeURIComponent(id)}`, { waitUntil: "networkidle0" });
  const titel = await seite.$eval("h1", (h) => h.textContent?.trim() ?? "").catch(() => "");
  const abschnitte = await seite.$$('nav[aria-label="Abschnitte der Lektion"] button');
  const istProgrammiert = abschnitte.length > 0;

  let getan = [];
  let offlineGetan = [];
  let offlineLaeuft = null;
  if (istProgrammiert) {
    // Jeden Abschnitt einmal öffnen; die Bühne ist der, in dem es etwas zu bedienen gibt.
    for (let i = 0; i < abschnitte.length; i++) {
      const knoepfe = await seite.$$('nav[aria-label="Abschnitte der Lektion"] button');
      await knoepfe[i].click();
      await warte(900);
      const hier = await bediene(seite);
      if (hier.length > 0) {
        getan = hier;
        await warte(1800); // das verzögerte Speichern abwarten
        // ——— Ohne Netz ———
        offline = true;
        await seite.setOfflineMode(true);
        const vorher = await seite.evaluate(() => document.body.innerText.length);
        offlineGetan = await bediene(seite);
        const nachher = await seite.evaluate(() => document.body.innerText.length);
        offlineLaeuft = offlineGetan.length > 0 && fehler.length === 0 && nachher > 0 && vorher > 0;
        await warte(1600);
        await seite.setOfflineMode(false);
        offline = false;
        break;
      }
    }
  }
  if (gegenprobe && ergebnisse.length === 0) {
    // Ein Aufruf, wie ihn ein versteckter Rückgriff auf ein Modell machen würde — mit einem erfundenen Schlüssel.
    const durch = await seite.evaluate(async () => {
      try {
        // Ohne Vorabfrage des Browsers, damit der Schlüssel wirklich auf dem Weg wäre.
        await fetch("https://generativelanguage.googleapis.com/v1/models?key=AIza" + "GEGENPROBE".repeat(4).slice(0, 35), { mode: "no-cors" });
        return true;
      } catch {
        return false;
      }
    });
    if (durch) funde.push("GEGENPROBE NICHT GESPERRT: Der verbotene Aufruf ist durchgegangen.");
  }
  await warte(600);

  const zaehle = (liste) => {
    const je = new Map();
    for (const e of liste) je.set(e.art, (je.get(e.art) ?? 0) + 1);
    return Object.fromEntries([...je.entries()].sort((x, y) => y[1] - x[1]));
  };
  const fremde = [...new Set(anfragen.filter((e) => e.host !== eigenerHost).map((e) => e.host))];
  if (!istProgrammiert) funde.push("Die Seite zeigt keine programmierte Lektion (kein Zugang, nicht veröffentlicht oder Schalter aus).");
  if (istProgrammiert && getan.length === 0) funde.push("Auf der Bühne ließ sich nichts bedienen — der Test hat die Lektion nicht ausgeführt.");
  if (istProgrammiert && offlineLaeuft === false) funde.push("Ohne Netz ließ sich die Bühne nicht bedienen.");
  for (const f of fehler) funde.push(`Fehler auf der Seite: ${f.slice(0, 160)}`);

  const eindeutig = [...new Set(funde)];
  verstoesse += eindeutig.length;
  ergebnisse.push({
    id,
    titel,
    status: antwort?.status() ?? null,
    programmiert: istProgrammiert,
    bedient: getan,
    ohneNetzBedient: offlineGetan,
    ohneNetzVersucht: zaehle(ohneNetz),
    anfragen: anfragen.length,
    nachArt: zaehle(anfragen.filter((e) => !e.offline)),
    fremdeHosts: fremde,
    antwortenAufSchluesselGeprueft: geprueft,
    verstoesse: eindeutig,
  });
  console.log(`${eindeutig.length === 0 ? "✓" : "✗"} ${titel || id} — ${anfragen.length} Anfragen, ${fremde.length} fremde Hosts, ${getan.length} Bedienschritte, ohne Netz ${offlineGetan.length}${eindeutig.length ? `\n    ${eindeutig.join("\n    ")}` : ""}`);
  await seite.close();
}
await browser.close();

// ——— Bericht ———
await mkdir(aus, { recursive: true });
const stand = new Date().toISOString();
if (!gegenprobe) await writeFile(path.join(aus, "laufzeitkosten.json"), JSON.stringify({ stand, basis, gesperrteDienste: KI_DIENSTE.length, ergebnisse }, null, 2));
const zeilen = [
  "# Laufzeitkosten-Test",
  "",
  `Stand: ${stand} · Server: ${basis} · ${ergebnisse.length} Lektion(en) · ${KI_DIENSTE.length} gesperrte KI-Dienste`,
  "",
  verstoesse === 0 ? "**Ergebnis: kein Verstoß.** Kein Aufruf eines KI-Dienstes, kein Schlüssel im Browser, die Bühnen laufen ohne Netz." : `**Ergebnis: ${verstoesse} Verstoß/Verstöße.**`,
  "",
  "| Lektion | Anfragen | fremde Hosts | bedient | ohne Netz bedient | Verstöße |",
  "|---|---|---|---|---|---|",
  ...ergebnisse.map((e) => `| ${e.titel || e.id} | ${e.anfragen} | ${e.fremdeHosts.length ? e.fremdeHosts.join(", ") : "keine"} | ${e.bedient.length} | ${e.ohneNetzBedient.length} | ${e.verstoesse.length ? e.verstoesse.join("; ") : "keine"} |`),
  "",
  "## Gewöhnliche Anfragen der Academy",
  "",
  "Was eine Lektion beim Laden und Bedienen an den eigenen Server schickt — nichts davon erreicht einen KI-Dienst.",
  "",
  ...ergebnisse.flatMap((e) => [`### ${e.titel || e.id}`, "", ...Object.entries(e.nachArt).map(([art, n]) => `- ${n} × ${art}`), ...(Object.keys(e.ohneNetzVersucht).length ? ["", "Ohne Netz versucht (und gescheitert, ohne die Bühne zu stören):", ...Object.entries(e.ohneNetzVersucht).map(([art, n]) => `- ${n} × ${art}`)] : []), ""]),
];
if (!gegenprobe) await writeFile(path.join(aus, "laufzeitkosten.md"), zeilen.join("\n"));
if (gegenprobe) {
  const erste = ergebnisse[0]?.verstoesse ?? [];
  const bemerkt = erste.some((v) => v.startsWith("Aufruf eines KI-Dienstes")) && erste.some((v) => v.includes("Schlüssel (Google)")) && !erste.some((v) => v.startsWith("GEGENPROBE NICHT GESPERRT"));
  console.log(`\nGegenprobe: Der eingeschleuste Aufruf wurde ${bemerkt ? "bemerkt und gesperrt — der Test schlägt an, wenn er soll." : "NICHT zuverlässig bemerkt."}`);
  process.exit(bemerkt ? 0 : 1);
}
console.log(`\n${verstoesse === 0 ? "Kein Verstoß." : `${verstoesse} Verstoß/Verstöße.`} Bericht: ${path.join(aus, "laufzeitkosten.md")}`);
process.exit(verstoesse === 0 ? 0 : 1);
