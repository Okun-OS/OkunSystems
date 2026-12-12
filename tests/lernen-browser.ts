/**
 * Browser-Abnahme der programmierten Lektionen.
 *
 *   OKUN_TEST_EMAIL=… OKUN_TEST_PASSWORT=… \
 *   npx tsx tests/lernen-browser.ts --basis http://localhost:3000 --lektionen <ID>,<ID>,…
 *
 * Öffnet jede genannte Lektion als Lernende, liest ihre Kennung von der
 * Seite, lädt die zugehörige Datei aus `content/akademie/lektionen/` und
 * prüft, ob die Oberfläche tut, was die Engine für diese Datei ausrechnet:
 * Die Werkbank muss je Stufe dort landen, wo die Engine landet; der
 * Prüfstand muss dieselbe Bilanz zählen; der Explorer dieselbe Verteilung
 * zeigen. So gilt der Test für jede Lektionsdatei einer bekannten Vorlage,
 * auch für die, die es noch nicht gibt.
 *
 * Geprüft wird in dem Browser, den Puppeteer startet (Chromium). Das Konto
 * braucht Zugang zu den Lektionen und darf keinen zweiten Faktor haben. Der
 * Test bedient die Lektionen und verändert dabei den Lernstand dieses
 * Kontos — also ein Testkonto nehmen. Die Zugangsdaten stehen nur in der
 * Umgebung dieses einen Aufrufs.
 *
 * Endet mit Code 1, sobald ein Prüfpunkt nicht besteht.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import puppeteer, { type Page } from "puppeteer";

import { kapitelliste, untertitel } from "../src/lib/akademie/lernen/motion";
import { bilanz, redaktionsurteile, regressionen } from "../src/lib/akademie/lernen/prompttest";
import { alsDokument, alsDruckseite, alsKontrast, belegbild, bloecke, fundstellen, kennzahlenVon, kontrast, leseZustand, pruefe as pruefeStand, spannen, stelle, tafelbild, wortliste, type Bereich as Mappenbereich, type Groesse, type Regel as Mappenregel, type Wert as Mappenwert, type Zustand as Mappenzustand } from "../src/lib/akademie/lernen/mappe";
import { alsProtokoll as alsDatenbankprotokoll, alsSchema, alsZelle as alsDatenbankzelle, berechne as berechneDatenbank, entwurfVon, lageVon as lageVonDatenbank, type Aufgabe as Datenbankaufgabe, type Db, type Labor as Datenbanklabor, type Lage as Datenbanklage } from "../src/lib/akademie/lernen/datenbank";
import { AUSWAHLSTAND as LABORWAHLSTAND, STANDTEXT as LABORSTAND, alsAuswahlbericht as alsLaborwahlbericht, waehle as waehleLabor, alsBericht as alsLaborbericht, alsErgebnis as alsLaborergebnis, alsZahl as alsLaborzahl, alsZelle as alsLaborzelle, erkenne as erkenneLabor, lageVon as lageVonLabor, rechne as rechneLabor, reihe as reiheLabor, type Labor, type Lage } from "../src/lib/akademie/lernen/datenlabor";
import { alleWege, alsProtokoll, spiele, type Fall } from "../src/lib/akademie/lernen/szenario";
import { STANDTEXT as TESTSTAND, alsCode as alsTestcode, alsEingabe as alsTesteingabe, alsErgebnis as alsTestergebnis, alsProtokoll as alsTestprotokoll, bewerte as bewerteTestfaelle, lageVon as lageVonTest, laufe as laufeTest, matrix as testmatrix, type Labor as Testlaborbeschreibung, type Lage as Testlage } from "../src/lib/akademie/lernen/testlabor";
import { alsListe, leseGewichte, notenVon, rangfolge, satz, sensitivitaet, sichtbar, startgewichte, type Gewichte, type Kandidat, type Noten } from "../src/lib/akademie/lernen/matrix";
import { alsZahl, berechne, leseWerte, rechenweg, startwerte, stufeVon } from "../src/lib/akademie/lernen/rechner";
import { leseLektion, type Lektionsinhalt } from "../src/lib/akademie/lernen/schema";
import { alsSatz, baueModell, erzeuge, tokenisiere, verteilung } from "../src/lib/akademie/lernen/sprachmodell";
import { KRITERIEN as VERGLEICHSKRITERIEN, URTEILSNAME, alsProtokoll as alsVergleichsprotokoll, alsSekunden as alsVergleichssekunden, entscheide as entscheideVergleich, lageVon as lageVonVergleich, rangfolge as vergleichsrangfolge, redaktionsurteile as vergleichsurteile, reihenfolge as vergleichsreihe, zelle as vergleichszelle, type Labor as Vergleichslabor, type Lage as Vergleichslage } from "../src/lib/akademie/lernen/vergleich";
import { vorschau } from "../src/lib/akademie/lernen/vorlagenwerk";
import { alsDauer, ergebnisVon, fuehreAlleAus, fuehreAus, pruefeWorkflow, zeitVon, type Testfall } from "../src/lib/akademie/lernen/workflow";

const a = process.argv.slice(2);
const wert = (name: string, ersatz: string) => {
  const i = a.indexOf(`--${name}`);
  return i >= 0 && a[i + 1] && !a[i + 1].startsWith("--") ? a[i + 1] : ersatz;
};
const basis = wert("basis", "http://localhost:3000").replace(/\/$/, "");
const ids = wert("lektionen", "").split(",").map((x) => x.trim()).filter(Boolean);
const email = process.env.OKUN_TEST_EMAIL;
const passwort = process.env.OKUN_TEST_PASSWORT;
if (ids.length === 0) {
  console.error("\nEs fehlt --lektionen <ID>,<ID>,… (die IDs der Lektionen, nicht die Kennungen).\n");
  process.exit(2);
}
if (!email || !passwort) {
  console.error("\nEs fehlen OKUN_TEST_EMAIL und OKUN_TEST_PASSWORT in der Umgebung dieses Aufrufs.\n");
  process.exit(2);
}

let bestanden = 0;
const durchgefallen: string[] = [];
let lektionsname = "";
function pruefe(name: string, ok: boolean, detail = "") {
  if (ok) bestanden++;
  else durchgefallen.push(`${lektionsname} · ${name}`);
  console.log(`  ${ok ? "✓" : "✗"} ${name}${!ok && detail ? ` — ${detail}` : ""}`);
}

const warte = (ms: number) => new Promise((r) => setTimeout(r, ms));
const flach = (t: string | null | undefined) => (t ?? "").replace(/\s+/g, " ").trim();
const kurz = (t: string, n = 140) => (t.length > n ? `${t.slice(0, n)}…` : t);

/** Sichtbarer Text des ersten Treffers — leer, wenn es ihn nicht gibt. */
const text = (seite: Page, wo: string) => seite.evaluate((s) => (document.querySelector(s) as HTMLElement | null)?.innerText ?? "", wo).then(flach);
const anzahl = (seite: Page, wo: string) => seite.evaluate((s) => document.querySelectorAll(s).length, wo);
const keinQuerrollen = (seite: Page) => seite.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

/** Einen sichtbaren, nicht gesperrten Knopf oder Reiter anhand seiner Beschriftung klicken. Sagt, ob es ihn gab. */
async function klicke(seite: Page, muster: RegExp, innerhalb = "body", pause = 350): Promise<boolean> {
  const da = await seite.evaluate(
    (quelle, schalter, wurzel) => {
      const r = new RegExp(quelle, schalter);
      const knopf = [...document.querySelectorAll<HTMLButtonElement>(`${wurzel} button, ${wurzel} [role="tab"]`)].find((b) => {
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
  );
  if (da) await warte(pause);
  return da;
}

/** Einen Regler oder ein Zahlenfeld so setzen, dass React es bemerkt. */
async function setze(seite: Page, wo: string, neu: string | number) {
  await seite.evaluate(
    (s, v) => {
      const el = document.querySelector(s) as HTMLInputElement | null;
      if (!el) return;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(el, String(v));
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    },
    wo,
    neu
  );
  await warte(250);
}

async function haken(seite: Page, wo: string, an: boolean) {
  await seite.evaluate(
    (s, soll) => {
      const el = document.querySelector(s) as HTMLInputElement | null;
      if (el && el.checked !== soll) el.click();
    },
    wo,
    an
  );
  await warte(250);
}

const escapeRegex = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const enthaelt = (t: string) => new RegExp(escapeRegex(t));

function ladeDatei(kennung: string): Lektionsinhalt | null {
  const datei = path.join(process.cwd(), "content", "akademie", "lektionen", `${kennung}.json`);
  if (!existsSync(datei)) return null;
  const gelesen = leseLektion(JSON.parse(readFileSync(datei, "utf8")));
  return gelesen.ok ? gelesen.lektion : null;
}

// ——— Je Vorlage ———

const FESTE_ERGEBNISSE: Record<string, string> = {
  fehler: "Fehler",
  abgefangen: "Fehler abgefangen",
  wartet: "wartet auf Freigabe",
  nichts: "nichts ausgelöst",
  schon_erledigt: "schon erledigt",
  doppelt: "doppelt ausgeführt",
};

async function pruefeWerkbank(seite: Page, l: Extract<Lektionsinhalt, { template: "workflow-lab" }>) {
  const c = l.content;
  const band = 'nav[aria-label="Stufen der Werkbank"]';
  const tabelle = 'section[aria-label="Alle Testfälle"] table tbody tr';
  pruefe(`${c.stufen.length} Stufen`, (await anzahl(seite, `${band} button`)) === c.stufen.length);
  const name = (key: string) => FESTE_ERGEBNISSE[key] ?? c.aktionen.find((x) => x.key === key)?.label ?? key;
  for (const [i, s] of c.stufen.entries()) {
    await seite.evaluate((b, n) => (document.querySelectorAll<HTMLButtonElement>(`${b} button`)[n])?.click(), band, i);
    await warte(400);
    const faelle = s.testfaelle.map((id) => c.testfaelle.find((t) => t.id === id) as Testfall);
    // Eigener Ablauf im Ausgangszustand: Der Lauf endet, wie die Engine es für den ersten Testfall ausrechnet.
    await klicke(seite, /^Zurücksetzen$/);
    if (pruefeWorkflow(s.start, c).every((b) => b.art !== "fehler")) {
      const soll = fuehreAus(s.start, faelle[0], c).endeText;
      await klicke(seite, /^Ausführen$/, "body", 700);
      const protokoll = await text(seite, 'section[aria-label="Protokoll des Laufs"]');
      pruefe(`Stufe ${i + 1}: der Ausgangsablauf endet wie berechnet`, protokoll.includes(flach(soll)), `erwartet „${kurz(soll, 90)}“ · steht da „${kurz(protokoll.slice(-160), 160)}“`);
    }
    // Die Auflösung: Jeder Testfall landet in der Übersicht dort, wo die Engine ihn hinrechnet.
    await klicke(seite, /^Mit der Auflösung vergleichen$/);
    await klicke(seite, /^(Alle prüfen|Neu prüfen)$/, "body", 500);
    const zeilen = await seite.evaluate((s2) => [...document.querySelectorAll(s2)].map((tr) => [...tr.querySelectorAll("td")].map((td) => (td as HTMLElement).innerText.replace(/\s+/g, " ").trim())), tabelle);
    const laeufe = fuehreAlleAus(s.aufloesung.workflow, faelle, c);
    const falsch: string[] = [];
    laeufe.forEach((lauf, n) => {
      const z = zeilen[n] ?? [];
      if (!(z[1] ?? "").startsWith(name(ergebnisVon(lauf)))) falsch.push(`${faelle[n].id}: erwartet „${name(ergebnisVon(lauf))}“, steht da „${z[1] ?? "—"}“`);
      if (s.zeiten && !(z[2] ?? "").startsWith(alsDauer(zeitVon(lauf).gesamt))) falsch.push(`${faelle[n].id}: Zeit ${alsDauer(zeitVon(lauf).gesamt)} erwartet, steht da „${z[2] ?? "—"}“`);
    });
    pruefe(`Stufe ${i + 1}: die Auflösung trifft ${laeufe.length} ${laeufe.length === 1 ? "Testfall" : "Testfälle"} wie berechnet`, zeilen.length === laeufe.length && falsch.length === 0, falsch.join(" · ") || `${zeilen.length} Zeilen`);
    // Die Liste zeigt dieselben Schritte wie die Fläche.
    await klicke(seite, /^Liste$/);
    const inListe = await seite.evaluate(() => [...document.querySelectorAll("ol > li h4")].filter((h) => (h as HTMLElement).offsetParent !== null).length);
    pruefe(`Stufe ${i + 1}: die Listenansicht zeigt alle ${s.aufloesung.workflow.knoten.length} Schritte`, inListe === s.aufloesung.workflow.knoten.length, `${inListe} in der Liste`);
    await klicke(seite, /^Fläche$/);
    await klicke(seite, /^(Zurück zu meinem Ablauf|Auflösung ausblenden)$/);
  }
  return async () => {
    const aktiv = await text(seite, `${band} [aria-current="step"]`);
    return aktiv.includes(c.stufen[c.stufen.length - 1].titel) ? null : `aktive Stufe: „${aktiv}“`;
  };
}

async function pruefeStudio(seite: Page, l: Extract<Lektionsinhalt, { template: "prompt-studio" }>) {
  const c = l.content;
  const band = '[role="tablist"][aria-label="Schritte im Studio"]';
  pruefe("drei Schritte im Studio", (await anzahl(seite, `${band} [role="tab"]`)) === 3);
  await klicke(seite, /Anatomie/, band);
  pruefe(`Anatomie: ${c.bausteine.length} Bausteine stehen zur Wahl`, (await text(seite, 'section[aria-label="Bausteine"]')).length > 0 && c.bausteine.every((b) => b.label.length > 0));
  const bausteine = await text(seite, 'section[aria-label="Bausteine"]');
  pruefe("Anatomie: jeder Baustein der Datei ist beschriftet", c.bausteine.every((b) => bausteine.toLowerCase().includes(b.label.toLowerCase())), kurz(bausteine));
  await klicke(seite, /Vergleichen/, band);
  const seitentext = flach(await seite.evaluate(() => (document.querySelector("[data-lektion]") as HTMLElement).innerText));
  const erste = c.vergleiche[0].fassungen[0];
  pruefe("Vergleich: die vorbereitete Ausgabe der ersten Fassung steht da", seitentext.includes(flach(erste.ausgabe).slice(0, 60)), kurz(erste.ausgabe, 60));
  pruefe("Vergleich: jede Ausgabe trägt ihre Herkunft", /keine Antwort eines Modells|Vorbereitete Modellausgabe/.test(seitentext));
  await klicke(seite, /Dein Prompt/, band);
  return async () => ((await seite.evaluate((b) => document.querySelector(`${b} [aria-selected="true"]`)?.textContent ?? "", band)).includes("Dein Prompt") ? null : "der Reiter „Dein Prompt“ ist nicht mehr gewählt");
}

async function pruefeBuehne(seite: Page, l: Extract<Lektionsinhalt, { template: "motion" }>) {
  const c = l.content;
  pruefe("die Animation steht auf der Seite", (await anzahl(seite, '[aria-label^="Animation:"]')) === 1);
  const kapitel = kapitelliste(c.szenen);
  pruefe(`${kapitel.length} Kapitel`, (await anzahl(seite, 'nav[aria-label="Kapitel"] button')) === kapitel.length, `${await anzahl(seite, 'nav[aria-label="Kapitel"] button')} auf der Seite`);
  const zeilen = untertitel(c.szenen);
  const transkript = await text(seite, 'section[aria-label="Transkript"]');
  pruefe(`das Transkript enthält den Sprechertext (${zeilen.length} Zeilen)`, zeilen.length > 0 && [zeilen[0], zeilen[zeilen.length - 1]].every((z) => transkript.includes(flach(z.text))), kurz(transkript));
  if (c.ton) {
    const quelle = await seite.evaluate(() => document.querySelector("audio")?.getAttribute("src") ?? document.querySelector("audio source")?.getAttribute("src") ?? "");
    const antwort = quelle
      ? await seite.evaluate(async (u) => {
          // Dieselbe Herkunft, dieselbe Anmeldung: Der Test fragt die Aufnahme so ab, wie der Browser sie lädt.
          const r = await fetch(u, { headers: { Range: "bytes=0-1023" } });
          return { status: r.status, typ: r.headers.get("content-type") ?? "" };
        }, quelle)
      : { status: 0, typ: "" };
    pruefe("die Sprecheraufnahme wird angemeldet ausgeliefert, auch in Teilen", antwort.status === 206 && antwort.typ.startsWith("audio/"), `${antwort.status} ${antwort.typ} · ${quelle}`);
  }
  return null;
}

async function pruefePruefstand(seite: Page, l: Extract<Lektionsinhalt, { template: "prompt-test" }>) {
  const c = l.content;
  const band = '[role="tablist"][aria-label="Schritte im Prüfstand"]';
  pruefe(`${c.schritte.length + 1} Schritte im Prüfstand`, (await anzahl(seite, `${band} [role="tab"]`)) === c.schritte.length + 1);
  const urteile = redaktionsurteile(c.ausgaben);
  // Der Schritt mit den meisten Feldern trägt die Bilanz.
  const s = [...c.schritte].sort((x, y) => y.varianten.length * y.faelle.length - x.varianten.length * x.faelle.length)[0];
  await klicke(seite, enthaelt(s.titel), band);
  if ((await text(seite, "main")).includes("bleibt die Bilanz zu")) await klicke(seite, /^Verdeckt bewerten$/);
  await klicke(seite, /^Urteile dieser Runde löschen$/);
  for (const v of s.varianten) {
    const vname = c.varianten.find((x) => x.id === v)?.name ?? v;
    for (const [n, f] of s.faelle.entries()) {
      await seite.evaluate(
        (label, knopf) => {
          const gruppe = document.querySelector(`[aria-label="${label}"]`);
          const b = [...(gruppe?.querySelectorAll("button") ?? [])].find((x) => (x.textContent ?? "").trim() === knopf);
          if (b && b.getAttribute("aria-pressed") !== "true") b.click();
        },
        `Dein Urteil: ${vname}, Testfall ${n + 1}`,
        urteile[`${v}:${f}`] ? "besteht" : "besteht nicht"
      );
    }
  }
  await warte(400);
  const bil = await text(seite, 'section[aria-label="Bilanz"]');
  const soll = bilanz(s.varianten, s.faelle, urteile);
  const falsch = soll.filter((b) => !bil.includes(`${c.varianten.find((x) => x.id === b.variante)?.name} ${b.bestanden} von ${b.faelle} bestanden`)).map((b) => `${b.variante}: ${b.bestanden} von ${b.faelle}`);
  pruefe(`„${s.titel}“: die Bilanz zählt wie berechnet`, falsch.length === 0, `${falsch.join(", ")} · steht da „${kurz(bil, 200)}“`);
  const reg = regressionen(s.varianten, s.faelle, urteile).length;
  pruefe(`„${s.titel}“: ${reg} ${reg === 1 ? "Regression" : "Regressionen"} wie berechnet`, (bil.match(/Regression:/g) ?? []).length === reg);
  await klicke(seite, /^Mit der Auflösung vergleichen$/);
  pruefe("die Auflösung nennt das Urteil der Redaktion", /Redaktion: besteht/.test(await text(seite, "main")));
  await klicke(seite, /^Auflösung ausblenden$/);
  return async () => ((await seite.evaluate((b) => document.querySelector(`${b} [aria-selected="true"]`)?.textContent ?? "", band)).includes(s.titel) ? null : `der Schritt „${s.titel}“ ist nicht mehr gewählt`);
}

async function pruefeExplorer(seite: Page, l: Extract<Lektionsinhalt, { template: "llm-explorer" }>) {
  const c = l.content;
  const band = '[role="tablist"][aria-label="Stationen im Explorer"]';
  const modell = baueModell(c.korpus, c.teile, c.fuellwoerter);
  const kontext = (t: string) => tokenisiere(t, modell.vokabular).map((x) => x.text);
  pruefe("der Hinweis „Übungsmodell“ steht über der Bühne", (await text(seite, "main")).includes("Übungsmodell."));
  await klicke(seite, /Tokens/, band);
  await klicke(seite, /^Beispiel$/);
  const tokens = tokenisiere(c.beispiel.tokenprobe, modell.vokabular).length;
  pruefe(`Tokens: der Beispieltext zerfällt in ${tokens} Tokens`, (await anzahl(seite, 'section[aria-label="Tokenisierung"] ol li')) === tokens);
  await klicke(seite, /Kontext/, band);
  await klicke(seite, /^Satz aus dem Praxisfall$/);
  await setze(seite, "#ex-fenster", c.fenster.start);
  const vorn = () => text(seite, 'section[aria-label="Wahrscheinlichste Fortsetzungen"] ol li');
  await haken(seite, 'section[aria-label="Kontext einstellen"] input[type="checkbox"]', false);
  const ohne = verteilung(modell, kontext(c.beispiel.text), c.fenster.start).kandidaten[0].token;
  pruefe(`Kontext: ohne Zusatz liegt „${ohne}“ vorn`, (await vorn()).startsWith(ohne), await vorn());
  await haken(seite, 'section[aria-label="Kontext einstellen"] input[type="checkbox"]', true);
  const mit = verteilung(modell, kontext(`${c.beispiel.zusatz} ${c.beispiel.text}`), c.fenster.start).kandidaten[0].token;
  pruefe(`Kontext: mit Zusatz liegt „${mit}“ vorn`, (await vorn()).startsWith(mit), await vorn());
  await haken(seite, 'section[aria-label="Kontext einstellen"] input[type="checkbox"]', false);
  await klicke(seite, /Ziehen/, band);
  await setze(seite, "#ex-temperatur", 0);
  await setze(seite, "#ex-laenge", 10);
  const soll = alsSatz(erzeuge(modell, kontext(c.beispiel.text), { fenster: c.fenster.start, temperatur: 0, seed: 1, laenge: 10 }).map((z) => z.token));
  const ergebnis = await text(seite, 'section[aria-label="Ergebnis des Ziehens"]');
  pruefe("Ziehen: bei Temperatur 0 entsteht der berechnete Text", ergebnis.includes(`${flach(c.beispiel.text)} ${soll}`), `erwartet „${soll}“ · ${kurz(ergebnis, 200)}`);
  await klicke(seite, /^Neu würfeln$/);
  pruefe("Ziehen: bei Temperatur 0 ändert Würfeln nichts", (await text(seite, 'section[aria-label="Ergebnis des Ziehens"]')).includes(`${flach(c.beispiel.text)} ${soll}`));
  return async () => ((await seite.evaluate((b) => document.querySelector(`${b} [aria-selected="true"]`)?.textContent ?? "", band)).includes("Ziehen") ? null : "die Station „Ziehen“ ist nicht mehr gewählt");
}

async function pruefeVorlagen(seite: Page, l: Extract<Lektionsinhalt, { template: "vorlagen" }>) {
  const c = l.content;
  const band = '[role="tablist"][aria-label="Schritte der Vorlagenbibliothek"]';
  pruefe("vier Schritte", (await anzahl(seite, `${band} [role="tab"]`)) === 4);
  await klicke(seite, /Drei Fassungen/, band);
  pruefe(`${c.fassungen.length} Fassungen nebeneinander`, (await anzahl(seite, 'section[aria-label^="Fassung von"]')) === c.fassungen.length);
  await klicke(seite, /Die Karte/, band);
  await klicke(seite, /^Abnahmetest$/);
  const karte = await text(seite, `section[aria-label="Vorlagenkarte ${c.muster.kennung}"]`);
  const soll = flach(vorschau(c.muster.text, c.muster.abnahme.werte).text);
  pruefe("Die Karte: im Abnahmetest steht der berechnete Text", karte.includes(soll), kurz(soll, 100));
  await klicke(seite, /Eine Änderung/, band);
  pruefe("Eine Änderung: der Vergleich markiert Neues und Entferntes", (await anzahl(seite, 'section[aria-label="Vorschlag im Vergleich mit Version 1"] ins')) > 0 && (await anzahl(seite, 'section[aria-label="Vorschlag im Vergleich mit Version 1"] del')) > 0);
  await klicke(seite, /Deine Bibliothek/, band);
  const karten = () => anzahl(seite, 'nav[aria-label="Deine Karten"] li button');
  const vorher = await karten();
  if (await klicke(seite, /^Musterkarte kopieren$/)) {
    pruefe("Deine Bibliothek: eine kopierte Musterkarte kommt dazu und ist vollständig", (await karten()) === vorher + 1 && (await text(seite, "main")).includes("Die Karte ist vollständig"));
    await klicke(seite, /^Karte löschen$/);
    pruefe("Deine Bibliothek: die Karte lässt sich wieder löschen", (await karten()) === vorher);
  } else pruefe("Deine Bibliothek: Musterkarte kopieren", false, "der Knopf ist gesperrt — die Bibliothek des Testkontos ist voll");
  return async () => ((await seite.evaluate((b) => document.querySelector(`${b} [aria-selected="true"]`)?.textContent ?? "", band)).includes("Deine Bibliothek") ? null : "der Schritt „Deine Bibliothek“ ist nicht mehr gewählt");
}

async function pruefeRechnerlektion(seite: Page, l: Extract<Lektionsinhalt, { template: "rechner" }>) {
  const c = l.content;
  const band = '[role="tablist"][aria-label="Schritte im Rechner"]';
  const ergebnisse = () => text(seite, 'section[aria-label="Ergebnisse"]');
  const zeigt = (werte: Record<string, number>, erg: Record<string, number | null>, wo: string) =>
    c.kennzahlen.every((k) => {
      const w = erg[k.key];
      const weg = rechenweg(k.formel, { ...werte, ...erg });
      // Wo schon der Satz sagt, warum sich nichts rechnen lässt, steht kein Rechenweg.
      const ohneWeg = w === null && weg.startsWith("nicht berechenbar");
      return wo.includes(flach(w === null ? (k.ohneWert ?? "Nicht berechenbar mit diesen Eingaben.") : alsZahl(w, k.einheit, k.nachkomma))) && (ohneWeg || wo.includes(flach(`= ${weg}`)));
    });
  pruefe("der Hinweis der Lektion steht über dem Rechner", (await text(seite, "main")).includes(flach(c.hinweis)));
  if (c.schritte.length > 1) pruefe(`${c.schritte.length} Schritte`, (await anzahl(seite, `${band} [role="tab"]`)) === c.schritte.length);
  pruefe(`${c.eingaben.length} Eingaben, jede mit Feld und Regler`, (await anzahl(seite, 'section[aria-label="Eingaben"] input[role="spinbutton"]')) === c.eingaben.length && (await anzahl(seite, 'section[aria-label="Eingaben"] input[type="range"]')) === c.eingaben.length);

  // Jedes Szenario laden: Auf der Seite stehen die Werte und Rechenwege, die der Rechner der Datei ergibt.
  for (const sz of c.szenarien) {
    await klicke(seite, new RegExp(`^${escapeRegex(sz.titel)}$`), 'section[aria-label="Eingaben"]');
    const werte = leseWerte(c.eingaben, { ...startwerte(c.eingaben), ...sz.werte });
    const da = await ergebnisse();
    pruefe(`Szenario „${sz.titel}“: alle ${c.kennzahlen.length} Kennzahlen mit Rechenweg wie berechnet`, zeigt(werte, berechne(c.kennzahlen, werte), da), kurz(da, 260));
  }

  // Von Hand: das erste Szenario Feld für Feld eintippen — mit Komma, wo es eines braucht.
  await klicke(seite, /^Zurücksetzen$/, 'section[aria-label="Eingaben"]');
  const erstes = leseWerte(c.eingaben, { ...startwerte(c.eingaben), ...c.szenarien[0].werte });
  for (const e of c.eingaben) await setze(seite, `#re-${e.key}`, String(erstes[e.key]).replace(".", ","));
  pruefe("von Hand eingetragen ergibt dasselbe wie das geladene Szenario", zeigt(erstes, berechne(c.kennzahlen, erstes), await ergebnisse()));
  pruefe("der Rechner erkennt das Szenario an seinen Werten", (await seite.evaluate(() => document.querySelector('[aria-label="Szenario laden"] [aria-pressed="true"]')?.textContent ?? "")) === c.szenarien[0].titel);

  // Unsinn im Feld: Der Wert bleibt, ein Satz erklärt es. Zu groß: Der Rechner nimmt das Maximum und sagt es.
  const e0 = c.eingaben[0];
  await setze(seite, `#re-${e0.key}`, "viel");
  pruefe("ein Wort im Zahlenfeld ändert die Rechnung nicht und wird erklärt", zeigt(erstes, berechne(c.kennzahlen, erstes), await ergebnisse()) && (await text(seite, `#re-${e0.key}-hinweis`)).includes("keine Zahl"));
  await setze(seite, `#re-${e0.key}`, String(e0.max * 10));
  const amMaximum = { ...erstes, [e0.key]: e0.max };
  pruefe("ein zu großer Wert wird auf das Maximum begrenzt — und das steht da", zeigt(amMaximum, berechne(c.kennzahlen, amMaximum), await ergebnisse()) && (await text(seite, `#re-${e0.key}-hinweis`)).includes("Gerechnet wird mit"));

  if (c.vergleiche.length > 0) {
    const balken = await anzahl(seite, 'section[aria-label="Szenarien im Vergleich"] li');
    const bild = await text(seite, 'section[aria-label="Szenarien im Vergleich"]');
    pruefe(`${c.vergleiche.length === 1 ? "der Vergleich zeigt" : `${c.vergleiche.length} Vergleiche zeigen`} jedes Szenario und den eigenen Stand`, balken === c.vergleiche.length * (c.szenarien.length + 1) && bild.includes("Dein Stand") && c.vergleiche.every((v) => bild.includes(flach(v.titel))), `${balken} Balken`);
  }
  if (c.profil) {
    // Das Profil zeigt die Eingaben des Stands von eben: das erste Szenario, die erste Eingabe am Maximum.
    const profil = await text(seite, 'section[aria-label="Profil"]');
    const zeilen = await anzahl(seite, 'section[aria-label="Profil"] li');
    const stufen = c.profil.eingaben.every((key) => {
      const e = c.eingaben.find((x) => x.key === key);
      const stufe = e ? stufeVon(e, amMaximum[key]) : null;
      return !!e && profil.includes(flach(e.label)) && (stufe === null || profil.includes(flach(stufe)));
    });
    pruefe(`das Profil zeigt ${c.profil.eingaben.length} Eingaben mit der Stufe, auf der sie stehen`, zeilen === c.profil.eingaben.length && stufen, kurz(profil, 200));
  }
  const annahmen = await text(seite, 'section[aria-label="Annahmen"]');
  pruefe("die Annahmen stehen unter der Rechnung", c.annahmen.every((a) => annahmen.includes(flach(a))));

  // Letzter Schritt, zweites Szenario, Auflösung offen — das ist der Stand, der wiederkommen muss.
  const letzter = c.schritte[c.schritte.length - 1];
  if (c.schritte.length > 1) await klicke(seite, enthaelt(letzter.titel), band);
  const zweites = c.szenarien[1];
  await klicke(seite, new RegExp(`^${escapeRegex(zweites.titel)}$`), 'section[aria-label="Eingaben"]');
  await klicke(seite, /^Mit der Auflösung vergleichen$/);
  pruefe("die Auflösung des letzten Schritts lässt sich öffnen", (await text(seite, "main")).includes(flach(letzter.aufloesung).slice(0, 60)));
  const werte2 = leseWerte(c.eingaben, { ...startwerte(c.eingaben), ...zweites.werte });
  return async () => {
    if (c.schritte.length > 1 && !(await seite.evaluate((b) => document.querySelector(`${b} [aria-selected="true"]`)?.textContent ?? "", band)).includes(letzter.titel)) return `der Schritt „${letzter.titel}“ ist nicht mehr gewählt`;
    if (!zeigt(werte2, berechne(c.kennzahlen, werte2), await ergebnisse())) return `die Werte des Szenarios „${zweites.titel}“ stehen nicht mehr da`;
    return null;
  };
}

async function pruefeMatrixlektion(seite: Page, l: Extract<Lektionsinhalt, { template: "matrix" }>) {
  const c = l.content;
  const band = '[role="tablist"][aria-label="Schritte in der Bewertungsmatrix"]';
  const rang = 'section[aria-label="Rangfolge"]';
  type Eigener = { titel: string; werte: Record<string, number> };
  const anfang: Noten = Object.fromEntries(c.kandidaten.map((k) => [k.id, notenVon(c.kriterien, k.werte)]));
  const lage = (sz: (typeof c.szenarien)[number]) => ({
    gewichte: leseGewichte(c.kriterien, { ...startgewichte(c.kriterien), ...sz.gewichte }),
    noten: Object.fromEntries(c.kandidaten.map((k) => [k.id, notenVon(c.kriterien, { ...anfang[k.id], ...sz.werte[k.id] })])) as Noten,
  });
  /** Die Einträge, wie die Oberfläche sie führt: Noten von jetzt, Geändertes gekennzeichnet, dahinter die eigenen. */
  const eintraege = (noten: Noten, eigene: Eigener[] = []): Kandidat[] => [
    ...c.kandidaten.map((k) => ({ ...k, werte: noten[k.id], geaendert: c.kriterien.filter((kr) => noten[k.id][kr.key] !== k.werte[kr.key]).map((kr) => kr.key) })),
    ...eigene.map((e, i) => ({ id: `eigen-${i + 1}`, titel: e.titel.trim() || `Eigener Eintrag ${i + 1}`, werte: e.werte, eigen: true })),
  ];
  /** Steht auf der Seite die Rangfolge, die die Engine für diese Lage ausrechnet — Reihenfolge, Rang, Punkte, Begründung, Probe? */
  const zeigt = async (gewichte: Gewichte, kandidaten: Kandidat[]): Promise<string | null> => {
    const soll = rangfolge(c.kriterien, gewichte, kandidaten);
    const ist = await seite.evaluate((wo) => [...document.querySelectorAll(`${wo} [data-platz]`)].map((li) => ({ id: li.getAttribute("data-platz"), rang: li.getAttribute("data-rang"), text: (li as HTMLElement).innerText.replace(/\s+/g, " ").trim() })), rang);
    if (soll.some((p) => p.punkte === null)) return ist.length === 0 && (await text(seite, rang)).includes("Kein Kriterium hat Gewicht") ? null : "ohne Gewicht steht trotzdem eine Rangfolge da";
    if (ist.length !== soll.length) return `${ist.length} Plätze statt ${soll.length}`;
    for (const [i, p] of soll.entries()) {
      const da = ist[i];
      if (da.id !== p.id || da.rang !== String(p.rang)) return `Platz ${i + 1}: ${da.id} auf Rang ${da.rang} statt ${p.id} auf Rang ${p.rang}`;
      if (!da.text.includes(`${sichtbar(p.punkte!)} Punkte`)) return `${p.id}: ${sichtbar(p.punkte!)} Punkte stehen nicht da — ${kurz(da.text, 90)}`;
      if (!da.text.includes(flach(satz(c.kriterien, gewichte, kandidaten.find((k) => k.id === p.id)!)))) return `${p.id}: die Begründung weicht ab — ${kurz(da.text, 160)}`;
      if (p.geteilt !== da.text.includes("geteilter Rang")) return `${p.id}: „geteilter Rang“ steht ${p.geteilt ? "nicht " : ""}da`;
    }
    const probe = await seite.evaluate(() => [...document.querySelectorAll('section[aria-label="Sensitivität"] [data-probe]')].map((li) => `${li.getAttribute("data-probe")}:${li.getAttribute("data-kippt")}`).join(","));
    const erwartet = sensitivitaet(c.kriterien, gewichte, kandidaten).map((p) => `${p.key}:${p.kippt ? "ja" : "nein"}`).join(",");
    return probe === erwartet ? null : `Probe ${probe} statt ${erwartet}`;
  };
  const waehle = async (id: string, key: string, note: number) => {
    await seite.evaluate((name, wert) => (document.querySelector(`input[type="radio"][name="${name}"][value="${wert}"]`) as HTMLInputElement | null)?.click(), `mx-${id}-${key}`, note);
    await warte(150);
  };
  const geladen = () => seite.evaluate(() => document.querySelector('[aria-label="Szenario laden"] [aria-pressed="true"]')?.textContent ?? "");

  pruefe("der Hinweis der Lektion steht über der Matrix", (await text(seite, "main")).includes(flach(c.hinweis)));
  if (c.schritte.length > 1) pruefe(`${c.schritte.length} Schritte`, (await anzahl(seite, `${band} [role="tab"]`)) === c.schritte.length);
  pruefe(
    `${c.kriterien.length} Kriterien mit Regler, ${c.kandidaten.length} Einträge mit je ${c.kriterien.length} Noten`,
    (await anzahl(seite, 'section[aria-label="Gewichtung"] input[type="range"]')) === c.kriterien.length &&
      (await anzahl(seite, 'section[aria-label="Bewertungen"] [data-eintrag]')) === c.kandidaten.length &&
      (await anzahl(seite, 'section[aria-label="Bewertungen"] input[type="radio"]')) === c.kandidaten.length * c.kriterien.length * 5
  );
  const start = c.szenarien.find((sz) => Object.keys(sz.gewichte).length === 0 && Object.keys(sz.werte).length === 0);
  let befund = await zeigt(startgewichte(c.kriterien), eintraege(anfang));
  pruefe("am Anfang steht die Rangfolge der Datei — und das Anfangsszenario ist als geladen erkannt", befund === null && (!start || (await geladen()) === start.titel), befund ?? `geladen: ${await geladen()}`);
  // Jede Note zeigt ihren Beleg oder ist als Annahme gekennzeichnet.
  const karten = await text(seite, 'section[aria-label="Bewertungen"]');
  pruefe("jede Note steht mit ihrem Beleg da; Annahmen sind gekennzeichnet", c.kandidaten.every((k) => Object.values(k.belege).every((b) => karten.includes(flach(b)))) && (await seite.evaluate(() => [...document.querySelectorAll('section[aria-label="Bewertungen"] legend')].filter((x) => x.textContent?.includes("Annahme")).length)) === c.kandidaten.reduce((a, k) => a + k.annahmen.length, 0));

  // Jedes Szenario laden: Auf der Seite steht, was die Engine für diese Lage ausrechnet.
  for (const sz of c.szenarien) {
    await klicke(seite, new RegExp(`^${escapeRegex(sz.titel)}$`), 'section[aria-label="Gewichtung"]');
    const x = lage(sz);
    befund = await zeigt(x.gewichte, eintraege(x.noten));
    pruefe(`Szenario „${sz.titel}“: Rangfolge, Punkte, Begründung und Probe wie berechnet`, befund === null, befund ?? "");
  }

  // Von Hand: das zweite Szenario mit Reglern und Noten einstellen — die Matrix erkennt es an seinen Werten.
  await klicke(seite, /^Zurücksetzen$/, 'section[aria-label="Gewichtung"]');
  const zweites = c.szenarien[1];
  const ziel = lage(zweites);
  for (const k of c.kriterien) await setze(seite, `#mx-g-${k.key}`, ziel.gewichte[k.key]);
  for (const k of c.kandidaten) for (const kr of c.kriterien) if (ziel.noten[k.id][kr.key] !== anfang[k.id][kr.key]) await waehle(k.id, kr.key, ziel.noten[k.id][kr.key]);
  befund = await zeigt(ziel.gewichte, eintraege(ziel.noten));
  pruefe("von Hand eingestellt ergibt dasselbe wie das geladene Szenario — und wird als dieses erkannt", befund === null && (await geladen()) === zweites.titel, befund ?? `geladen: ${await geladen()}`);

  // Eine Note ändern: Die Rangfolge rechnet neu, die Karte sagt „geändert“ und nennt den Beleg der Vorlage nicht mehr.
  const k0 = c.kandidaten[0];
  const kr0 = c.kriterien[0];
  const neu = ziel.noten[k0.id][kr0.key] === k0.werte[kr0.key] ? (k0.werte[kr0.key] === 1 ? 2 : k0.werte[kr0.key] - 1) : ziel.noten[k0.id][kr0.key];
  const geaendert: Noten = { ...ziel.noten, [k0.id]: { ...ziel.noten[k0.id], [kr0.key]: neu } };
  await waehle(k0.id, kr0.key, neu);
  befund = await zeigt(ziel.gewichte, eintraege(geaendert));
  const karte = await text(seite, `[data-eintrag="${k0.id}"]`);
  pruefe("eine geänderte Note rechnet die Rangfolge neu und ist als „geändert“ gekennzeichnet", befund === null && karte.includes("geändert") && karte.includes("deine Einschätzung") && !(k0.belege[kr0.key] && karte.includes(flach(k0.belege[kr0.key]))), befund ?? kurz(karte, 200));

  // Alle Gewichte auf null: Dann steht ein Satz da, keine Rangfolge mit Nullen.
  for (const k of c.kriterien) await setze(seite, `#mx-g-${k.key}`, 0);
  befund = await zeigt(Object.fromEntries(c.kriterien.map((k) => [k.key, 0])), eintraege(geaendert));
  pruefe("ohne Gewicht gibt es keine Rangfolge — das steht als Satz da", befund === null && (await text(seite, 'section[aria-label="Sensitivität"]')).includes("Ohne Gewichtung"), befund ?? "");
  await klicke(seite, /^Zurücksetzen$/, 'section[aria-label="Gewichtung"]');

  // Eigene Einträge: so viele, wie die Datei erlaubt — danach gibt es den Knopf nicht mehr.
  const eigene: Eigener[] = [];
  if (c.eigene > 0) {
    for (let i = 0; i < c.eigene; i++) await klicke(seite, /^Eigenen Eintrag bewerten$/, 'section[aria-label="Bewertungen"]');
    for (let i = 0; i < c.eigene; i++) eigene.push({ titel: "", werte: notenVon(c.kriterien, {}) });
    await setze(seite, "#mx-t-eigen-1", "Angebote nachfassen");
    eigene[0].titel = "Angebote nachfassen";
    const hoch = c.kriterien.find((k) => k.richtung === "hoch") ?? c.kriterien[0];
    await waehle("eigen-1", hoch.key, 5);
    eigene[0].werte = { ...eigene[0].werte, [hoch.key]: 5 };
    befund = await zeigt(startgewichte(c.kriterien), eintraege(anfang, eigene));
    pruefe(
      `${c.eigene === 1 ? "ein eigener Eintrag wird" : `${c.eigene} eigene Einträge werden`} mitgereiht; mehr lässt die Lektion nicht zu`,
      befund === null && (await anzahl(seite, 'section[aria-label="Bewertungen"] [data-eintrag]')) === c.kandidaten.length + c.eigene && !(await klicke(seite, /^Eigenen Eintrag bewerten$/, 'section[aria-label="Bewertungen"]', 0)),
      befund ?? ""
    );
  }

  if (c.bild) {
    const punkte = await anzahl(seite, 'section[aria-label="Bild der Matrix"] svg g > circle:first-child');
    const name = await seite.evaluate(() => document.querySelector('section[aria-label="Bild der Matrix"] svg')?.getAttribute("aria-label") ?? "");
    pruefe("das Bild zeigt jeden Eintrag als Punkt und nennt ihn im Namen der Grafik", punkte === c.kandidaten.length + eigene.length && c.kandidaten.every((k) => name.includes(k.titel)), `${punkte} Punkte · ${kurz(name, 120)}`);
  }
  const grenzen = await text(seite, 'section[aria-label="Grenzen"]');
  pruefe("die Grenzen der Bewertung stehen unter der Matrix", c.grenzen.every((g) => grenzen.includes(flach(g))));

  // Die Liste zum Mitnehmen: Die Datei, die der Knopf erzeugt, ist die, die die Engine für diesen Stand schreibt.
  await seite.evaluate(() => {
    const w = window as unknown as { __liste?: Blob };
    const echt = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (b: Blob | MediaSource) => {
      if (b instanceof Blob) w.__liste = b;
      return echt(b);
    };
  });
  await klicke(seite, /^Liste$/, rang);
  const datei = await seite.evaluate(async () => (await (window as unknown as { __liste?: Blob }).__liste?.text()) ?? "");
  const tag = /Stand: (\d{4}-\d{2}-\d{2})/.exec(datei)?.[1] ?? "";
  const erwartet = alsListe(l.title, c.kriterien, startgewichte(c.kriterien), eintraege(anfang, eigene), c.grenzen, tag);
  pruefe("die heruntergeladene Liste ist die, die die Engine für diesen Stand schreibt", tag !== "" && datei === erwartet, datei === "" ? "keine Datei" : `${datei.length} Zeichen statt ${erwartet.length}`);

  // Letzter Schritt, zweites Szenario, Auflösung offen — das ist der Stand, der wiederkommen muss. Die eigenen Einträge bleiben.
  const letzter = c.schritte[c.schritte.length - 1];
  if (c.schritte.length > 1) await klicke(seite, enthaelt(letzter.titel), band);
  await klicke(seite, new RegExp(`^${escapeRegex(zweites.titel)}$`), 'section[aria-label="Gewichtung"]');
  await klicke(seite, /^Mit der Auflösung vergleichen$/);
  pruefe("die Auflösung des letzten Schritts lässt sich öffnen", (await text(seite, "main")).includes(flach(letzter.aufloesung).slice(0, 60)));
  return async () => {
    if (c.schritte.length > 1 && !(await seite.evaluate((b) => document.querySelector(`${b} [aria-selected="true"]`)?.textContent ?? "", band)).includes(letzter.titel)) return `der Schritt „${letzter.titel}“ ist nicht mehr gewählt`;
    const nachher = await zeigt(ziel.gewichte, eintraege(ziel.noten, eigene));
    if (nachher !== null) return `die Rangfolge des Szenarios „${zweites.titel}“ steht nicht mehr da: ${nachher}`;
    if (eigene.length > 0 && (await seite.evaluate(() => (document.querySelector("#mx-t-eigen-1") as HTMLInputElement | null)?.value ?? "")) !== eigene[0].titel) return "der eigene Eintrag hat seine Bezeichnung verloren";
    return null;
  };
}

/**
 * Szenario: Jeder Verlauf beginnt an seiner ersten Station; ein Weg, Wahl für
 * Wahl geklickt, zeigt Folge, Begründung, Größen, Vermerk und Ausgang so, wie
 * die Engine sie für diesen Weg berechnet. Zurück nimmt einen Schritt, das
 * Protokoll ist das der Engine, und nach dem Neuladen steht der Weg wieder da.
 */
async function pruefeSzenariolektion(seite: Page, l: Extract<Lektionsinhalt, { template: "szenario" }>) {
  const c = l.content;
  const fall = c as Fall;
  const band = '[role="tablist"][aria-label="Schritte im Szenario"]';
  const weg = 'section[aria-label="Weg"]';
  /** Steht auf der Seite, was die Engine für diesen Weg berechnet? */
  const zeigt = async (verlauf: string, wahlen: string[]): Promise<string | null> => {
    const soll = spiele(fall, verlauf, wahlen);
    // In der Seite keine benannten Hilfsfunktionen: Der Übersetzer des Tests hängt ihnen einen Namen an, den der Browser nicht kennt.
    const ist = await seite.evaluate((w) => {
      return {
        verlauf: document.querySelector('[aria-label="Verlauf wählen"] [aria-pressed="true"]')?.textContent?.trim() ?? "",
        gewaehlt: [...document.querySelectorAll(`${w} [data-station][data-wahl]`)].map((x) => `${x.getAttribute("data-station")}/${x.getAttribute("data-wahl")}`),
        offen: document.querySelector(`${w} [data-offen]`)?.getAttribute("data-station") ?? null,
        moeglichkeiten: [...document.querySelectorAll(`${w} [data-offen] [data-moeglichkeit]`)].map((x) => x.getAttribute("data-moeglichkeit")),
        text: (document.querySelector(w) as HTMLElement | null)?.innerText.replace(/\s+/g, " ") ?? "",
        werte: Object.fromEntries([...document.querySelectorAll("[data-groesse]")].map((x) => [x.getAttribute("data-groesse"), Number(x.getAttribute("data-wert"))])),
        meter: Object.fromEntries([...document.querySelectorAll('[data-groesse] [role="meter"]')].map((x) => [x.closest("[data-groesse]")?.getAttribute("data-groesse"), Number(x.getAttribute("aria-valuenow"))])),
        vermerk: Object.fromEntries([...document.querySelectorAll("[data-vermerk]")].map((x) => [x.getAttribute("data-vermerk"), (x.querySelector("dd") as HTMLElement).innerText.replace(/\s+/g, " ").trim()])),
        zuege: Object.fromEntries([...document.querySelectorAll("[data-zugart]")].map((x) => [x.getAttribute("data-zugart"), Number(x.getAttribute("data-zahl"))])),
        ausgang: document.querySelector(`${w} [data-ausgang]`)?.getAttribute("data-ausgang") ?? null,
      };
    }, weg);
    if (ist.verlauf !== soll.verlauf.titel) return `gewählt ist der Verlauf „${ist.verlauf}“ statt „${soll.verlauf.titel}“`;
    const gewaehlt = soll.weg.map((s) => `${s.station.id}/${s.wahl.id}`);
    if (JSON.stringify(ist.gewaehlt) !== JSON.stringify(gewaehlt)) return `Weg ${JSON.stringify(ist.gewaehlt)} statt ${JSON.stringify(gewaehlt)}`;
    if (ist.offen !== (soll.jetzt?.id ?? null)) return `offene Station „${ist.offen}“ statt „${soll.jetzt?.id ?? null}“`;
    if (soll.jetzt && JSON.stringify(ist.moeglichkeiten) !== JSON.stringify(soll.jetzt.moeglichkeiten.map((m) => m.id))) return `Möglichkeiten ${JSON.stringify(ist.moeglichkeiten)} an der Station „${soll.jetzt.id}“`;
    for (const s of soll.weg) for (const t of [s.station.lage, s.wahl.text, s.wahl.folge, s.wahl.begruendung]) if (!ist.text.includes(flach(t))) return `im Weg fehlt: ${kurz(t, 80)}`;
    if (soll.jetzt && !(ist.text.includes(flach(soll.jetzt.lage)) && ist.text.includes(flach(soll.jetzt.frage)))) return `die offene Station „${soll.jetzt.id}“ zeigt Lage oder Frage nicht`;
    for (const g of fall.groessen) if (ist.werte[g.key] !== soll.werte[g.key] || ist.meter[g.key] !== soll.werte[g.key]) return `${g.label}: ${ist.werte[g.key]} (Anzeige ${ist.meter[g.key]}) statt ${soll.werte[g.key]}`;
    for (const f of fall.vermerk) {
      const erwartet = soll.vermerk[f.key].length ? soll.vermerk[f.key].map(flach).join(" ") : "noch offen";
      if (flach(ist.vermerk[f.key] ?? "") !== erwartet) return `Vermerk „${f.label}“: ${kurz(ist.vermerk[f.key] ?? "fehlt", 80)} statt ${kurz(erwartet, 80)}`;
    }
    for (const z of fall.zugarten) if (ist.zuege[z.key] !== soll.zuege[z.key]) return `Zugart „${z.label}“: ${ist.zuege[z.key]} statt ${soll.zuege[z.key]}`;
    if (ist.ausgang !== (soll.ende ? (soll.ausgang?.id ?? "") : null)) return `Ausgang „${ist.ausgang}“ statt „${soll.ende ? soll.ausgang?.id : null}“`;
    if (soll.ausgang && !(ist.text.includes(flach(soll.ausgang.titel)) && ist.text.includes(flach(soll.ausgang.text)))) return "der Ausgang steht nicht im Weg";
    return null;
  };
  const waehle = async (id: string) => {
    await seite.evaluate((w, m) => (document.querySelector(`${w} [data-offen] [data-moeglichkeit="${m}"]`) as HTMLElement | null)?.click(), weg, id);
    await warte(150);
  };
  const lade = (titel: string) => klicke(seite, new RegExp(`^${escapeRegex(titel)}$`), '[aria-label="Verlauf wählen"]');

  pruefe("der Hinweis der Lektion steht über dem Szenario", (await text(seite, "main")).includes(flach(c.hinweis)));
  if (c.schritte.length > 1) pruefe(`${c.schritte.length} Schritte`, (await anzahl(seite, `${band} [role="tab"]`)) === c.schritte.length);
  let befund = await zeigt(c.verlaeufe[0].id, []);
  pruefe(`${c.verlaeufe.length} Verläufe; am Anfang steht die erste Station des ersten, mit ihren Möglichkeiten und den Anfangswerten`, befund === null && (await anzahl(seite, '[aria-label="Verlauf wählen"] button')) === c.verlaeufe.length, befund ?? "");
  // Vor der Entscheidung steht an keiner Möglichkeit, welche Art von Zug sie ist — sonst wäre die Antwort verraten.
  const verraten = await seite.evaluate((w, namen) => namen.filter((n) => [...document.querySelectorAll(`${w} [data-offen] [data-moeglichkeit]`)].some((x) => (x as HTMLElement).innerText.includes(n))), weg, fall.zugarten.map((z) => z.label).filter((n) => !fall.stationen.some((s) => s.moeglichkeiten.some((m) => m.text.includes(n)))));
  pruefe("vor der Entscheidung verrät keine Möglichkeit ihre Zugart", verraten.length === 0, verraten.join(", "));

  // Je Verlauf zwei Wege zu Ende: der erste und der letzte, den die Engine aufzählt — Schritt für Schritt wie berechnet.
  for (const v of c.verlaeufe) {
    const wege = alleWege(fall, v.id);
    for (const [name, w] of [["erster Weg", wege[0]], ["letzter Weg", wege[wege.length - 1]]] as const) {
      await lade(v.titel);
      let fehler: string | null = await zeigt(v.id, []);
      for (let i = 0; i < w.length && fehler === null; i++) {
        await waehle(w[i]);
        fehler = await zeigt(v.id, w.slice(0, i + 1));
      }
      const ende = spiele(fall, v.id, w);
      pruefe(`Verlauf „${v.titel}“, ${name} (${w.length === 1 ? "eine Entscheidung" : `${w.length} Entscheidungen`}): Folge, Begründung, Größen, Vermerk und Ausgang „${ende.ausgang?.titel ?? "—"}“ wie berechnet`, fehler === null, fehler ?? "");
    }
  }

  // Nach der Entscheidung stehen die anderen Möglichkeiten mit ihrer Begründung bereit.
  const erster = c.verlaeufe[0];
  const wege = alleWege(fall, erster.id);
  await lade(erster.titel);
  await waehle(wege[0][0]);
  const start = fall.stationen.find((s) => s.id === erster.start)!;
  const andere = start.moeglichkeiten.filter((m) => m.id !== wege[0][0]);
  await seite.evaluate((w) => (document.querySelector(`${w} [data-station][data-wahl] details summary`) as HTMLElement | null)?.click(), weg);
  await warte(150);
  const offenText = await text(seite, weg);
  pruefe("nach der Entscheidung lassen sich die anderen Möglichkeiten mit ihrer Begründung aufklappen", andere.every((m) => offenText.includes(flach(m.text)) && offenText.includes(flach(m.begruendung))));

  // Ein Schritt zurück nimmt die letzte Entscheidung; „Neu beginnen“ alle.
  if (wege[0].length > 1) await waehle(wege[0][1]);
  await klicke(seite, /^Einen Schritt zurück$/, weg);
  befund = await zeigt(erster.id, wege[0].slice(0, Math.max(0, Math.min(wege[0].length, 2) - 1)));
  pruefe("ein Schritt zurück nimmt die letzte Entscheidung — die Station ist wieder offen", befund === null, befund ?? "");
  await klicke(seite, /^Neu beginnen$/, 'section[aria-label="Ausgangslage"]');
  befund = await zeigt(erster.id, []);
  pruefe("„Neu beginnen“ setzt den Verlauf auf seine erste Station zurück", befund === null, befund ?? "");

  const grenzen = await text(seite, 'section[aria-label="Grenzen"]');
  pruefe("die Grenzen des Szenarios stehen daneben", c.grenzen.every((g) => grenzen.includes(flach(g))));

  // Das Protokoll zum Mitnehmen: die Datei, die die Engine für diesen Weg schreibt.
  const letzter = c.verlaeufe[c.verlaeufe.length - 1];
  const ganz = alleWege(fall, letzter.id)[0];
  await lade(letzter.titel);
  for (const id of ganz) await waehle(id);
  await seite.evaluate(() => {
    const w = window as unknown as { __dokument?: Blob };
    const echt = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (b: Blob | MediaSource) => {
      if (b instanceof Blob) w.__dokument = b;
      return echt(b);
    };
  });
  await klicke(seite, new RegExp(`^${escapeRegex(c.export.knopf)}$`), 'section[aria-label="Protokoll"]');
  const datei = await seite.evaluate(async () => (await (window as unknown as { __dokument?: Blob }).__dokument?.text()) ?? "");
  const tag = /Stand: (\d{4}-\d{2}-\d{2})/.exec(datei)?.[1] ?? "";
  const erwartet = alsProtokoll({ titel: l.title, fall, stand: spiele(fall, letzter.id, ganz), hinweise: c.grenzen, datum: tag });
  pruefe(`das heruntergeladene Protokoll (${c.export.datei}) ist das, das die Engine für diesen Weg schreibt`, tag !== "" && datei === erwartet, datei === "" ? "keine Datei" : `${datei.length} Zeichen statt ${erwartet.length}`);

  // Letzter Schritt, ein Weg mitten im Fall, Auflösung offen — das ist der Stand, der wiederkommen muss.
  const schluss = c.schritte[c.schritte.length - 1];
  if (c.schritte.length > 1) await klicke(seite, enthaelt(schluss.titel), band);
  const mitte = alleWege(fall, letzter.id).find((w) => w.length > 1) ?? ganz;
  const halb = mitte.slice(0, Math.max(1, mitte.length - 1));
  await lade(letzter.titel);
  for (const id of halb) await waehle(id);
  await klicke(seite, /^Mit der Auflösung vergleichen$/);
  pruefe("die Auflösung des letzten Schritts lässt sich öffnen", (await text(seite, "main")).includes(flach(schluss.aufloesung).slice(0, 60)));
  return async () => {
    const gewaehlt = await seite.evaluate((b) => document.querySelector(`${b} [aria-selected="true"]`)?.textContent ?? "", band);
    if (c.schritte.length > 1 && !gewaehlt.includes(schluss.titel)) return `der Schritt „${schluss.titel}“ ist nicht mehr gewählt, sondern „${gewaehlt}“`;
    const nachher = await zeigt(letzter.id, halb);
    return nachher === null ? null : `der Weg im Verlauf „${letzter.titel}“ steht nicht mehr da: ${nachher}`;
  };
}

/**
 * Datenlabor: Jeder vorbereitete Stand zeigt die Tabelle, die Auswertung und
 * die Prüfung so, wie die Engine sie für diese Lage berechnet. Von Hand — Haken
 * für Haken — ergibt sich dasselbe; der Bericht ist der der Engine, und nach
 * dem Neuladen steht die Lage wieder da.
 */
async function pruefeDatenlaborlektion(seite: Page, l: Extract<Lektionsinhalt, { template: "datenlabor" }>) {
  const c = l.content;
  const labor = c as Labor;
  const band = '[role="tablist"][aria-label="Schritte im Datenlabor"]';
  const geladen = () => seite.evaluate(() => document.querySelector("[data-geladen]")?.getAttribute("data-geladen") ?? "");
  /** Steht auf der Seite, was die Engine für diese Lage berechnet? */
  const zeigt = async (lage: Lage): Promise<string | null> => {
    const soll = rechneLabor(labor, lage);
    // In der Seite keine benannten Hilfsfunktionen: Der Übersetzer des Tests hängt ihnen einen Namen an, den der Browser nicht kennt.
    const ist = await seite.evaluate(() => {
      return {
        tabelle: document.querySelector('[aria-label="Tabelle wählen"] [aria-pressed="true"]')?.textContent?.trim() ?? null,
        spalten: [...document.querySelectorAll('section[aria-label="Spalten"] [data-spalte]')].map((x) => `${x.getAttribute("data-spalte")}:${x.getAttribute("data-bleibt")}:${(x.querySelector("input") as HTMLInputElement).checked ? 1 : 0}`),
        fragen: [...document.querySelectorAll('section[aria-label="Fragen"] [data-frage]')].map((x) => `${x.getAttribute("data-frage")}:${x.getAttribute("data-gefragt")}:${(x.querySelector("input") as HTMLInputElement).checked ? 1 : 0}`),
        kopf: [...document.querySelectorAll("table[data-ausgang] thead th")].map((x) => (x as HTMLElement).innerText.trim()),
        zeilen: [...document.querySelectorAll("table[data-ausgang] tbody tr")].map((r) => [...r.querySelectorAll("td")].map((x) => (x as HTMLElement).innerText.replace(/\s+/g, " ").trim())),
        bleiben: Number(document.querySelector("[data-bleiben]")?.getAttribute("data-bleiben")),
        heikel: Number(document.querySelector("[data-heikel]")?.getAttribute("data-heikel")),
        gestrichen: document.querySelector("[data-gestrichen]")?.getAttribute("data-gestrichen") ?? "",
        antworten: [...document.querySelectorAll("[data-antwort]")].map((x) => ({
          id: x.getAttribute("data-antwort"),
          moeglich: x.getAttribute("data-moeglich"),
          stimmt: x.getAttribute("data-stimmt"),
          gesamt: x.getAttribute("data-gesamt"),
          gruppen: [...x.querySelectorAll("[data-gruppe]")].map((g) => `${g.getAttribute("data-gruppe")}=${g.getAttribute("data-wert")}`),
          text: (x as HTMLElement).innerText.replace(/\s+/g, " "),
        })),
        stand: document.querySelector("[data-stand]")?.getAttribute("data-stand") ?? "",
        standtext: (document.querySelector("[data-stand]") as HTMLElement | null)?.innerText.replace(/\s+/g, " ") ?? "",
        befunde: [...document.querySelectorAll("[data-befund]")].map((x) => `${x.getAttribute("data-stufe")}|${(x as HTMLElement).innerText.replace(/\s+/g, " ").trim()}`),
        hinaus: (document.querySelector('section[aria-label="Was hinausgeht"]') as HTMLElement | null)?.innerText.replace(/\s+/g, " ") ?? "",
      };
    });
    const t = soll.tabelle;
    if (labor.tabellen.length > 1 && ist.tabelle !== t.titel) return `gewählt ist die Tabelle „${ist.tabelle}“ statt „${t.titel}“`;
    const spalten = t.spalten.map((s) => `${s.key}:${soll.lage.gestrichen.includes(s.key) ? "0:0" : "1:1"}`);
    if (JSON.stringify(ist.spalten) !== JSON.stringify(spalten)) return `Spalten ${JSON.stringify(ist.spalten)} statt ${JSON.stringify(spalten)}`;
    const fragen = t.auswertungen.map((a) => `${a.id}:${soll.lage.gefragt.includes(a.id) ? "1:1" : "0:0"}`);
    if (JSON.stringify(ist.fragen) !== JSON.stringify(fragen)) return `Fragen ${JSON.stringify(ist.fragen)} statt ${JSON.stringify(fragen)}`;
    if (JSON.stringify(ist.kopf) !== JSON.stringify(soll.ausgang.spalten.map((s) => s.label))) return `die Tabelle zeigt die Spalten ${JSON.stringify(ist.kopf)}`;
    const zeilen = soll.ausgang.zeilen.map((z) => z.map((x, i) => flach(alsLaborzelle(x, soll.ausgang.spalten[i]))));
    if (JSON.stringify(ist.zeilen) !== JSON.stringify(zeilen)) return `die Tabelle zeigt andere Zeilen: ${kurz(JSON.stringify(ist.zeilen), 120)}`;
    if (soll.bleibt.length === 0 && !ist.hinaus.includes("Es geht nichts hinaus")) return "ohne Spalten steht nicht da, dass nichts hinausgeht";
    if (ist.bleiben !== soll.zahlen.bleiben || ist.heikel !== soll.zahlen.heikelBleibt) return `${ist.bleiben} Spalten, ${ist.heikel} heikle statt ${soll.zahlen.bleiben} und ${soll.zahlen.heikelBleibt}`;
    if (ist.gestrichen !== soll.gestrichen.map((s) => s.key).join(",")) return `gestrichen: ${ist.gestrichen}`;
    const gestellt = soll.antworten.filter((x) => x.gefragt);
    if (ist.antworten.length !== gestellt.length) return `${ist.antworten.length} Auswertungen statt ${gestellt.length}`;
    for (const [i, x] of gestellt.entries()) {
      const a = ist.antworten[i];
      const name = x.auswertung.kurz;
      if (a.id !== x.auswertung.id || a.moeglich !== (x.moeglich ? "1" : "0") || a.stimmt !== (x.stimmt ? "1" : "0")) return `„${name}“: möglich ${a.moeglich}, stimmt ${a.stimmt}`;
      if (!x.rechnung) {
        if (!a.text.includes(`Nicht zu beantworten: Es ${x.fehlt.length === 1 ? "fehlt" : "fehlen"} ${reiheLabor(x.fehlt.map((s) => s.label))}.`)) return `„${name}“ nennt nicht, was fehlt`;
        continue;
      }
      if (Number(a.gesamt) !== x.rechnung.gesamt) return `„${name}“: zusammen ${a.gesamt} statt ${x.rechnung.gesamt}`;
      if (x.auswertung.gruppe.length > 0) {
        const gruppen = x.rechnung.zeilen.map((z) => `${z.gruppe.join(" · ")}=${z.wert}`);
        if (JSON.stringify(a.gruppen) !== JSON.stringify(gruppen)) return `„${name}“: ${JSON.stringify(a.gruppen)} statt ${JSON.stringify(gruppen)}`;
      }
      for (const zeile of alsLaborergebnis(x.rechnung, x.auswertung)) if (!a.text.includes(flach(zeile.replace(": ", " ")))) return `„${name}“ zeigt nicht: ${zeile}`;
      if (!x.stimmt && !(a.text.includes("Das stimmt so nicht.") && a.text.includes(alsLaborzahl(x.richtig.gesamt, x.auswertung.einheit)))) return `„${name}“ nennt das richtige Ergebnis nicht`;
      if (x.auswertung.hinweis && !a.text.includes(flach(x.auswertung.hinweis))) return `„${name}“ zeigt seinen Hinweis nicht`;
    }
    if (ist.stand !== soll.stand || !ist.standtext.includes(LABORSTAND[soll.stand].titel)) return `Stand „${ist.stand}“ statt „${soll.stand}“`;
    const befunde = [...soll.befunde.filter((b) => b.stufe === "fehler"), ...soll.befunde.filter((b) => b.stufe === "hinweis")].map((b) => `${b.stufe}|${flach(b.text)}`);
    if (JSON.stringify(ist.befunde) !== JSON.stringify(befunde)) return `Befunde ${kurz(JSON.stringify(ist.befunde), 160)} statt ${kurz(JSON.stringify(befunde), 160)}`;
    return null;
  };
  const lade = (titel: string) => klicke(seite, new RegExp(`^${escapeRegex(titel)}$`), '[role="group"][aria-label="Szenario laden"]');
  /** Setzt einen Haken um — mit einem echten Klick auf das Kästchen. */
  const schalte = async (bereich: "Spalten" | "Fragen", attribut: "data-spalte" | "data-frage", key: string) => {
    await seite.evaluate((b, a, k) => (document.querySelector(`section[aria-label="${b}"] [${a}="${k}"] input`) as HTMLElement | null)?.click(), bereich, attribut, key);
    await warte(120);
  };

  pruefe("der Hinweis der Lektion steht über dem Labor", (await text(seite, "main")).includes(flach(c.hinweis)));
  if (c.schritte.length > 1) pruefe(`${c.schritte.length} Schritte`, (await anzahl(seite, `${band} [role="tab"]`)) === c.schritte.length);
  const anfang = lageVonLabor(labor, labor.szenarien[0]);
  let befund = await zeigt(anfang);
  pruefe("am Anfang steht der erste vorbereitete Stand — und er ist als geladen erkannt", befund === null && (await geladen()) === labor.szenarien[0].id, befund ?? `geladen: ${await geladen()}`);

  // Jeden vorbereiteten Stand laden: Tabelle, Auswertung und Prüfung wie berechnet.
  for (const v of labor.szenarien) {
    await lade(v.titel);
    befund = await zeigt(lageVonLabor(labor, v));
    const e = rechneLabor(labor, lageVonLabor(labor, v));
    pruefe(`Stand „${v.titel}“ (${e.tabelle.titel}): ${e.zahlen.bleiben} von ${e.zahlen.spalten} Spalten, Auswertung und Prüfung „${LABORSTAND[e.stand].titel}“ wie berechnet`, befund === null && (await geladen()) === v.id, befund ?? `geladen: ${await geladen()}`);
  }

  // Von Hand: vom ersten Stand aus Haken für Haken zu einem sparsamen derselben Tabelle — das Labor erkennt ihn an seiner Lage.
  const ziel = labor.szenarien.find((v) => v.tabelle === labor.szenarien[0].tabelle && rechneLabor(labor, lageVonLabor(labor, v)).stand === "sparsam");
  if (ziel) {
    await lade(labor.szenarien[0].titel);
    const von = anfang;
    const nach = lageVonLabor(labor, ziel);
    for (const k of [...nach.gestrichen.filter((x) => !von.gestrichen.includes(x)), ...von.gestrichen.filter((x) => !nach.gestrichen.includes(x))]) await schalte("Spalten", "data-spalte", k);
    for (const k of [...nach.gefragt.filter((x) => !von.gefragt.includes(x)), ...von.gefragt.filter((x) => !nach.gefragt.includes(x))]) await schalte("Fragen", "data-frage", k);
    befund = await zeigt(nach);
    pruefe(`von Hand gestrichen ergibt dasselbe wie der geladene Stand „${ziel.titel}“ — und wird als dieser erkannt`, befund === null && (await geladen()) === ziel.id, befund ?? `geladen: ${await geladen()}`);
    // Eine Spalte zu viel: die erste, die eine gestellte Frage braucht. Die Prüfung sagt es, und kein vorbereiteter Stand ist mehr geladen — außer, es gibt genau diesen.
    const e = rechneLabor(labor, nach);
    const noetig = e.bleibt.find((s) => e.gebraucht[s.key].length > 0);
    if (noetig) {
      await schalte("Spalten", "data-spalte", noetig.key);
      const zuviel: Lage = { ...nach, gestrichen: [...nach.gestrichen, noetig.key] };
      befund = await zeigt(zuviel);
      pruefe(`„${noetig.label}“ auch gestrichen: Die Prüfung meldet „${LABORSTAND[rechneLabor(labor, zuviel).stand].titel}“`, befund === null && rechneLabor(labor, zuviel).stand === "unbeantwortet" && (await geladen()) === (erkenneLabor(labor, zuviel)?.id ?? ""), befund ?? "");
    }
    await klicke(seite, /^Zurücksetzen$/, 'section[aria-label="Ausgangslage"]');
    befund = await zeigt(anfang);
    pruefe("„Zurücksetzen“ stellt den ersten Stand wieder her", befund === null, befund ?? "");
  }

  // Eine weitere Frage stellen: Jetzt braucht sie Spalten — die Prüfung rechnet neu.
  const t0 = labor.tabellen.find((t) => t.id === anfang.tabelle)!;
  const weitere = t0.auswertungen.find((a) => !anfang.gefragt.includes(a.id));
  if (weitere) {
    await schalte("Fragen", "data-frage", weitere.id);
    const mit: Lage = { ...anfang, gefragt: [...anfang.gefragt, weitere.id] };
    befund = await zeigt(mit);
    pruefe(`die Frage „${weitere.kurz}“ dazu: Auswertung und Prüfung wie berechnet`, befund === null, befund ?? "");
    await schalte("Fragen", "data-frage", weitere.id);
  }

  // Die Lage jeder Tabelle bleibt beim Wechsel stehen.
  if (labor.tabellen.length > 1) {
    const erste = labor.tabellen[0];
    const zweite = labor.tabellen[1];
    await klicke(seite, new RegExp(`^${escapeRegex(erste.titel)}$`), '[aria-label="Tabelle wählen"]');
    await schalte("Spalten", "data-spalte", erste.spalten[0].key);
    const vorher = await seite.evaluate(() => [...document.querySelectorAll('section[aria-label="Spalten"] [data-spalte]')].map((x) => x.getAttribute("data-bleibt")).join(""));
    await klicke(seite, new RegExp(`^${escapeRegex(zweite.titel)}$`), '[aria-label="Tabelle wählen"]');
    const drueben = await anzahl(seite, 'section[aria-label="Spalten"] [data-spalte]');
    await klicke(seite, new RegExp(`^${escapeRegex(erste.titel)}$`), '[aria-label="Tabelle wählen"]');
    const nachher = await seite.evaluate(() => [...document.querySelectorAll('section[aria-label="Spalten"] [data-spalte]')].map((x) => x.getAttribute("data-bleibt")).join(""));
    pruefe("beim Wechsel der Tabelle bleibt die Lage jeder Tabelle stehen", vorher === nachher && drueben === zweite.spalten.length, `${vorher} → ${nachher}`);
    await schalte("Spalten", "data-spalte", erste.spalten[0].key);
  }

  const grenzen = await text(seite, 'section[aria-label="Grenzen"]');
  pruefe("die Grenzen des Labors stehen daneben", c.grenzen.every((g) => grenzen.includes(flach(g))));

  // Der Bericht zum Mitnehmen: die Datei, die die Engine für diese Lage schreibt — hier für einen Stand, der nicht aufgeht.
  const schief = labor.szenarien.find((v) => rechneLabor(labor, lageVonLabor(labor, v)).stand === "unbeantwortet") ?? labor.szenarien[labor.szenarien.length - 1];
  await lade(schief.titel);
  await seite.evaluate(() => {
    const w = window as unknown as { __dokument?: Blob };
    const echt = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (b: Blob | MediaSource) => {
      if (b instanceof Blob) w.__dokument = b;
      return echt(b);
    };
  });
  await klicke(seite, new RegExp(`^${escapeRegex(c.export.knopf)}$`), 'section[aria-label="Prüfung"]');
  const datei = await seite.evaluate(async () => (await (window as unknown as { __dokument?: Blob }).__dokument?.text()) ?? "");
  const tag = /Stand vom (\d{4}-\d{2}-\d{2})/.exec(datei)?.[1] ?? "";
  const erwartet = alsLaborbericht({ titel: l.title, ergebnis: rechneLabor(labor, lageVonLabor(labor, schief)), hinweise: c.grenzen, datum: tag });
  pruefe(`der heruntergeladene Bericht (${c.export.datei}) ist der, den die Engine für diese Lage schreibt`, tag !== "" && datei === erwartet, datei === "" ? "keine Datei" : `${datei.length} Zeichen statt ${erwartet.length}`);

  // Letzter Schritt, ein Stand, der nicht aufgeht, Auflösung offen — das ist der Stand, der wiederkommen muss.
  const schluss = c.schritte[c.schritte.length - 1];
  if (c.schritte.length > 1) await klicke(seite, enthaelt(schluss.titel), band);
  if (schluss.tabelle) pruefe("der Schritt wechselt zu seiner Tabelle", (await seite.evaluate(() => document.querySelector('[aria-label="Tabelle wählen"] [aria-pressed="true"]')?.textContent?.trim() ?? "")) === labor.tabellen.find((t) => t.id === schluss.tabelle)!.titel);
  await lade(schief.titel);
  await klicke(seite, /^Mit der Auflösung vergleichen$/);
  pruefe("die Auflösung des letzten Schritts lässt sich öffnen", (await text(seite, "main")).includes(flach(schluss.aufloesung).slice(0, 60)));
  return async () => {
    const gewaehlt = await seite.evaluate((b) => document.querySelector(`${b} [aria-selected="true"]`)?.textContent ?? "", band);
    if (c.schritte.length > 1 && !gewaehlt.includes(schluss.titel)) return `der Schritt „${schluss.titel}“ ist nicht mehr gewählt, sondern „${gewaehlt}“`;
    const nachher = await zeigt(lageVonLabor(labor, schief));
    if (nachher !== null) return `der Stand „${schief.titel}“ steht nicht mehr da: ${nachher}`;
    return (await geladen()) === schief.id ? null : `der Stand „${schief.titel}“ wird nicht mehr als geladen erkannt`;
  };
}

/**
 * Modellvergleich: Jeder vorbereitete Stand zeigt die Antworten in der Reihenfolge
 * der Engine — verdeckt ohne Namen und ohne Dauer, mit geschlossener Bilanz;
 * aufgedeckt mit Bilanz, Gewichten, Rangfolge und den Sätzen der Entscheidung.
 * Von Hand beurteilt, aufgedeckt und gewichtet ergibt sich dasselbe; das Protokoll
 * ist das der Engine, und nach dem Neuladen steht alles wieder da.
 */
async function pruefeVergleichslektion(seite: Page, l: Extract<Lektionsinhalt, { template: "vergleich" }>) {
  const c = l.content;
  const labor = c as Vergleichslabor;
  const band = '[role="tablist"][aria-label="Schritte im Modellvergleich"]';
  const geladen = () => seite.evaluate(() => document.querySelector("[data-geladen]")?.getAttribute("data-geladen") ?? "");
  /** Steht auf der Seite, was die Engine für diese Lage berechnet? */
  const zeigt = async (lage: Vergleichslage, begruendung?: string): Promise<string | null> => {
    const ist = await seite.evaluate(() => {
      return {
        verdeckt: document.querySelector("button[data-verdeckt]")?.getAttribute("data-verdeckt") ?? "",
        beurteilt: Number(document.querySelector("[data-beurteilt]")?.getAttribute("data-beurteilt")),
        faelle: [...document.querySelectorAll("section[data-fall]")].map((s) => ({
          id: s.getAttribute("data-fall"),
          antworten: [...s.querySelectorAll("[data-antwort]")].map((a) => `${a.getAttribute("data-antwort")}=${a.getAttribute("data-urteil")}`),
          koepfe: [...s.querySelectorAll("[data-antwort] legend")].map((x) => (x as HTMLElement).innerText.replace(/\s+/g, " ").trim()),
          texte: [...s.querySelectorAll("[data-antwort] > p")].map((x) => (x as HTMLElement).innerText.replace(/\s+/g, " ").trim()),
        })),
        zu: Boolean(document.querySelector('section[aria-label="Bilanz"][data-zu]')),
        bilanz: [...document.querySelectorAll("table[data-bilanz] tr[data-kandidat]")].map((r) => `${r.getAttribute("data-kandidat")}:${r.getAttribute("data-bestanden")}:${r.getAttribute("data-erfunden")}:${r.getAttribute("data-offen")}`),
        gewichte: [...document.querySelectorAll('section[aria-label="Gewichte"] [data-gewicht]')].map((g) => `${g.getAttribute("data-gewicht")}=${g.getAttribute("data-wert")}`),
        plaetze: [...document.querySelectorAll('section[aria-label="Rangfolge"] li[data-platz]')].map((p) => `${p.getAttribute("data-platz")}:${p.getAttribute("data-ausgeschlossen")}:${p.getAttribute("data-punkte")}`),
        stand: document.querySelector('section[aria-label="Rangfolge"] [data-stand]')?.getAttribute("data-stand") ?? "",
        saetze: [...document.querySelectorAll('section[aria-label="Rangfolge"] [data-satz]')].map((x) => (x as HTMLElement).innerText.replace(/\s+/g, " ").trim()),
        begruendung: (document.getElementById("vg-begruendung") as HTMLTextAreaElement | null)?.value ?? null,
      };
    });
    if (ist.verdeckt !== (lage.verdeckt ? "1" : "0")) return `verdeckt: ${ist.verdeckt}`;
    const gefaellt = labor.antworten.filter((a) => lage.urteile[vergleichszelle(a.kandidat, a.fall)] !== undefined).length;
    if (ist.beurteilt !== gefaellt) return `${ist.beurteilt} beurteilt statt ${gefaellt}`;
    // Je Fall: die Antworten in der Reihenfolge der Engine, mit dem eigenen Urteil. Verdeckt ohne Namen und ohne Dauer.
    for (const [i, f] of labor.faelle.entries()) {
      const reihe = vergleichsreihe(labor, f.id, lage.verdeckt);
      const soll = reihe.map((k) => `${vergleichszelle(k.id, f.id)}=${lage.urteile[vergleichszelle(k.id, f.id)] ?? ""}`);
      const fall = ist.faelle[i];
      if (!fall || fall.id !== f.id || JSON.stringify(fall.antworten) !== JSON.stringify(soll)) return `Fall „${f.titel}“: ${JSON.stringify(fall?.antworten)} statt ${JSON.stringify(soll)}`;
      for (const [n, k] of reihe.entries()) {
        const a = labor.antworten.find((x) => x.kandidat === k.id && x.fall === f.id)!;
        if (fall.texte[n] !== flach(a.text)) return `Fall „${f.titel}“: An Stelle ${n + 1} steht ein anderer Text`;
        if (lage.verdeckt ? fall.koepfe[n] !== `Antwort ${n + 1}` : !(fall.koepfe[n].includes(k.name) && fall.koepfe[n].includes(alsVergleichssekunden(a.sekunden)))) return `Fall „${f.titel}“: Die Antwort ${n + 1} heißt „${fall.koepfe[n]}“`;
      }
    }
    if (lage.verdeckt) {
      if (!ist.zu || ist.bilanz.length > 0 || ist.plaetze.length > 0 || ist.gewichte.length > 0) return "verdeckt stehen Bilanz, Gewichte oder Rangfolge da";
      return null;
    }
    const plaetze = vergleichsrangfolge(labor, lage);
    const bilanz = labor.kandidaten.map((k) => {
      const p = plaetze.find((x) => x.kandidat.id === k.id)!;
      return `${k.id}:${p.bilanz.bestanden}:${p.bilanz.erfunden}:${p.bilanz.offen}`;
    });
    if (JSON.stringify(ist.bilanz) !== JSON.stringify(bilanz)) return `Bilanz ${JSON.stringify(ist.bilanz)} statt ${JSON.stringify(bilanz)}`;
    const gewichte = VERGLEICHSKRITERIEN.map((k) => `${k}=${lage.gewichte[k]}`);
    if (JSON.stringify(ist.gewichte) !== JSON.stringify(gewichte)) return `Gewichte ${JSON.stringify(ist.gewichte)} statt ${JSON.stringify(gewichte)}`;
    const rang = plaetze.map((p) => `${p.kandidat.id}:${p.ausgeschlossen ? 1 : 0}:${p.punkte === null ? "" : Math.round(p.punkte)}`);
    if (JSON.stringify(ist.plaetze) !== JSON.stringify(rang)) return `Rangfolge ${JSON.stringify(ist.plaetze)} statt ${JSON.stringify(rang)}`;
    const e = entscheideVergleich(labor, lage);
    if (ist.stand !== e.stand) return `Stand „${ist.stand}“ statt „${e.stand}“`;
    if (JSON.stringify(ist.saetze) !== JSON.stringify(e.saetze.map(flach))) return `Sätze ${kurz(JSON.stringify(ist.saetze), 160)} statt ${kurz(JSON.stringify(e.saetze), 160)}`;
    if (begruendung !== undefined && ist.begruendung !== begruendung) return `Begründung „${ist.begruendung}“ statt „${begruendung}“`;
    return null;
  };
  const lade = (titel: string) => klicke(seite, new RegExp(`^${escapeRegex(titel)}$`), '[role="group"][aria-label="Szenario laden"]');
  /** Fällt ein Urteil — mit einem Klick auf den Knopf in der Karte der Antwort. */
  const urteile = async (kandidat: string, fall: string, urteil: keyof typeof URTEILSNAME) => {
    await seite.evaluate(
      (z, name) => {
        const karte = document.querySelector(`[data-antwort="${z}"]`);
        const knopf = [...(karte?.querySelectorAll("button") ?? [])].find((b) => (b.textContent ?? "").trim() === name);
        (knopf as HTMLElement | undefined)?.click();
      },
      vergleichszelle(kandidat, fall),
      URTEILSNAME[urteil]
    );
    await warte(80);
  };
  const gewichte = async (kriterium: string, wert: number) => {
    await seite.evaluate(
      (k, w) => {
        const el = document.getElementById(`vg-gewicht-${k}`) as HTMLInputElement | null;
        if (!el) return;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(el, String(w));
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      },
      kriterium,
      wert
    );
    await warte(80);
  };

  pruefe("der Hinweis der Lektion steht über dem Vergleich", (await text(seite, "main")).includes(flach(c.hinweis)));
  if (c.schritte.length > 1) pruefe(`${c.schritte.length} Schritte`, (await anzahl(seite, `${band} [role="tab"]`)) === c.schritte.length);
  const auftrag = await text(seite, 'section[aria-label="Auftrag"]');
  const vorbereitet = labor.kandidaten.every((k) => k.herkunft.art === "vorbereitet");
  pruefe("der Auftrag an die Kandidaten steht im Wortlaut da — und woher die Antworten stammen", auftrag.includes(flach(c.auftrag)) && (await seite.evaluate(() => document.querySelector("[data-herkunft]")?.getAttribute("data-herkunft") ?? "")) === (vorbereitet ? "vorbereitet" : "erhoben") && (!vorbereitet || auftrag.includes("stammen nicht von einem Modell")));
  const anfang = lageVonVergleich(labor.szenarien[0]);
  let befund = await zeigt(anfang);
  pruefe("am Anfang steht der erste vorbereitete Stand — verdeckt, ohne Namen, die Bilanz geschlossen", befund === null && (await geladen()) === labor.szenarien[0].id, befund ?? `geladen: ${await geladen()}`);
  const vorn = new Set(labor.faelle.map((f) => vergleichsreihe(labor, f.id, true)[0].id));
  pruefe("verdeckt steht über die Fälle hinweg nicht immer derselbe Kandidat vorn", labor.faelle.length < 2 || vorn.size > 1, [...vorn].join(","));

  // Jeden vorbereiteten Stand laden.
  for (const v of labor.szenarien) {
    await lade(v.titel);
    befund = await zeigt(lageVonVergleich(v));
    const e = entscheideVergleich(labor, v);
    pruefe(`Stand „${v.titel}“: ${v.verdeckt ? "verdeckt" : `aufgedeckt, ${e.stand}${e.sieger ? ` — ${e.sieger.name}` : ""}`} wie berechnet`, befund === null && (await geladen()) === v.id, befund ?? `geladen: ${await geladen()}`);
  }

  // Von Hand: verdeckt jede Antwort so beurteilen wie die Redaktion, aufdecken, die Gewichte eines vorbereiteten Stands einstellen.
  const redaktion = vergleichsurteile(labor);
  const ziel = labor.szenarien.find((v) => !v.verdeckt && JSON.stringify(lageVonVergleich(v).urteile) === JSON.stringify(lageVonVergleich({ ...v, urteile: redaktion }).urteile));
  await lade(labor.szenarien[0].titel);
  for (const a of labor.antworten) await urteile(a.kandidat, a.fall, a.urteil);
  const beurteilt: Vergleichslage = lageVonVergleich({ ...anfang, urteile: redaktion });
  befund = await zeigt(beurteilt);
  pruefe("verdeckt alle Antworten beurteilt: Die Urteile stehen an den Karten, die Bilanz bleibt zu", befund === null, befund ?? "");
  await klicke(seite, /^Aufdecken$/, '[aria-label^="Modellvergleich"]');
  const offen: Vergleichslage = { ...beurteilt, verdeckt: false };
  befund = await zeigt(offen);
  pruefe("aufgedeckt: Namen und Dauer stehen da, Bilanz, Gewichte und Rangfolge wie berechnet", befund === null, befund ?? "");
  if (ziel) {
    for (const k of VERGLEICHSKRITERIEN) await gewichte(k, ziel.gewichte[k]);
    befund = await zeigt(lageVonVergleich(ziel));
    pruefe(`von Hand beurteilt und gewichtet ergibt dasselbe wie der geladene Stand „${ziel.titel}“ — und wird als dieser erkannt`, befund === null && (await geladen()) === ziel.id, befund ?? `geladen: ${await geladen()}`);
  }
  const jetzt: Vergleichslage = ziel ? lageVonVergleich(ziel) : offen;
  // Ein Urteil zurücknehmen (derselbe Knopf noch einmal): Der Vergleich ist wieder offen.
  const erste = labor.antworten[0];
  await urteile(erste.kandidat, erste.fall, erste.urteil);
  const ohne: Vergleichslage = lageVonVergleich({ ...jetzt, urteile: Object.fromEntries(Object.entries(jetzt.urteile).filter(([k]) => k !== vergleichszelle(erste.kandidat, erste.fall))) });
  befund = await zeigt(ohne);
  pruefe("ein Urteil zurückgenommen: Die Entscheidung ist wieder offen", befund === null && entscheideVergleich(labor, ohne).stand === "offen", befund ?? "");
  await urteile(erste.kandidat, erste.fall, erste.urteil);

  // Die Begründung: frei geschrieben, im Protokoll mitgenommen.
  const grund = "Probe: Der Ausschluss entscheidet, nicht die Punktzahl.";
  await seite.evaluate((v) => {
    const el = document.getElementById("vg-begruendung") as HTMLTextAreaElement | null;
    if (!el) return;
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(el, v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, grund);
  await warte(120);
  befund = await zeigt(jetzt, grund);
  pruefe("die Begründung steht im Feld — die Rangfolge ändert sie nicht", befund === null, befund ?? "");

  const grenzen = await text(seite, 'section[aria-label="Grenzen"]');
  pruefe("die Grenzen des Vergleichs stehen darunter", c.grenzen.every((g) => grenzen.includes(flach(g))));

  await seite.evaluate(() => {
    const w = window as unknown as { __dokument?: Blob };
    const echt = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (b: Blob | MediaSource) => {
      if (b instanceof Blob) w.__dokument = b;
      return echt(b);
    };
  });
  await klicke(seite, new RegExp(`^${escapeRegex(c.export.knopf)}$`), 'section[aria-label="Rangfolge"]');
  const datei = await seite.evaluate(async () => (await (window as unknown as { __dokument?: Blob }).__dokument?.text()) ?? "");
  const tag = /Stand: (\d{4}-\d{2}-\d{2})/.exec(datei)?.[1] ?? "";
  const erwartet = alsVergleichsprotokoll({ titel: l.title, auftrag: c.auftrag, labor, lage: jetzt, begruendung: grund, hinweise: c.grenzen, datum: tag });
  pruefe(`das heruntergeladene Protokoll (${c.export.datei}) ist das, das die Engine für diese Lage schreibt — mit der leeren Tabelle für Modell, Version und Datum`, tag !== "" && datei === erwartet && datei.includes("| Fall | Modell | Version | Datum | Urteil | Dauer |"), datei === "" ? "keine Datei" : `${datei.length} Zeichen statt ${erwartet.length}`);

  // Letzter Schritt, Auflösung offen — das ist der Stand, der wiederkommen muss.
  const schluss = c.schritte[c.schritte.length - 1];
  if (c.schritte.length > 1) await klicke(seite, enthaelt(schluss.titel), band);
  await klicke(seite, /^Mit der Auflösung vergleichen$/);
  pruefe("die Auflösung des letzten Schritts lässt sich öffnen — mit dem Vergleich zur Redaktion", (await text(seite, "main")).includes(flach(schluss.aufloesung).slice(0, 60)) && (await seite.evaluate(() => document.querySelector("[data-abweichungen]")?.getAttribute("data-abweichungen") ?? "")) === "0");
  return async () => {
    const gewaehlt = await seite.evaluate((b) => document.querySelector(`${b} [aria-selected="true"]`)?.textContent ?? "", band);
    if (c.schritte.length > 1 && !gewaehlt.includes(schluss.titel)) return `der Schritt „${schluss.titel}“ ist nicht mehr gewählt, sondern „${gewaehlt}“`;
    const nachher = await zeigt(jetzt, grund);
    if (nachher !== null) return `der Stand steht nicht mehr da: ${nachher}`;
    return ziel && (await geladen()) !== ziel.id ? `der Stand „${ziel.titel}“ wird nicht mehr als geladen erkannt` : null;
  };
}

/**
 * Datenbank-Labor: Der Test baut dieselbe Datenbank mit demselben SQLite in Node
 * auf und vergleicht — Schema, Inhalt der Tabellen, Ausgang der Änderungen,
 * Ergebnis der Abfrage und das Urteil zur Aufgabe. Von Hand ausgeführt ergibt sich
 * dasselbe; schreibende Anweisungen im Abfragefeld ändern nichts; das Protokoll ist
 * das der Engine, und nach dem Neuladen steht alles wieder da.
 */
async function pruefeDatenbanklektion(seite: Page, l: Extract<Lektionsinhalt, { template: "datenbank" }>) {
  const c = l.content;
  const labor = c as Datenbanklabor;
  // sql.js bringt keine Typen mit; gebraucht wird nur der Start und die Klasse der Datenbank.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const sqlite = await (require("sql.js") as () => Promise<{ Database: new () => Db }>)();
  const neu = () => new sqlite.Database();
  const band = '[role="tablist"][aria-label="Schritte im Datenbank-Labor"]';
  const wurzel = '[aria-label^="Datenbank-Labor"]';
  const geladen = () => seite.evaluate(() => document.querySelector("[data-geladen]")?.getAttribute("data-geladen") ?? "");
  const bereit = await seite.waitForSelector(`${wurzel}[data-sqlite="da"]`, { timeout: 20000 }).then(() => true, () => false);
  pruefe("SQLite ist geladen — vom eigenen Server", bereit);
  /** Steht auf der Seite, was dasselbe SQLite im Test für diese Lage liefert? */
  const zeigt = async (lage: Datenbanklage, aufgabe: Datenbankaufgabe | null): Promise<string | null> => {
    const soll = berechneDatenbank(neu, labor, lage, aufgabe);
    const e = soll.entwurf;
    const ist = await seite.evaluate(() => {
      return {
        entwurf: document.querySelector('[aria-label="Entwurf wählen"] [aria-pressed="true"]')?.textContent?.trim() ?? null,
        schema: [...document.querySelectorAll("pre[data-schema]")].map((x) => `${x.getAttribute("data-schema")}|${x.textContent}`),
        inhalt: [...document.querySelectorAll("table[data-inhalt]")].map((t) => ({ name: t.getAttribute("data-inhalt"), zeilen: [...t.querySelectorAll("tbody tr")].map((r) => [...r.querySelectorAll("td")].map((z) => (z as HTMLElement).innerText.trim())) })),
        aenderungen: [...document.querySelectorAll('section[aria-label="Änderungen"] [data-aenderung]')].map((x) => `${x.getAttribute("data-aenderung")}:${x.getAttribute("data-angewandt")}:${x.getAttribute("data-ok")}`),
        aenderungstext: (document.querySelector('section[aria-label="Änderungen"]') as HTMLElement | null)?.innerText.replace(/\s+/g, " ") ?? "",
        feld: (document.getElementById("db-abfrage") as HTMLTextAreaElement | null)?.value ?? null,
        gelaufen: document.querySelector("pre[data-gelaufen]")?.textContent ?? null,
        leer: Boolean(document.querySelector("[data-ergebnis-leer]")),
        kopf: [...document.querySelectorAll("table[data-ergebnis] thead th")].map((x) => (x as HTMLElement).innerText.trim()),
        zeilen: [...document.querySelectorAll("table[data-ergebnis] tbody tr")].map((r) => [...r.querySelectorAll("td")].map((z) => (z as HTMLElement).innerText.trim())),
        fehler: (document.querySelector('section[aria-label="Ergebnis"] [data-fehler]') as HTMLElement | null)?.innerText.replace(/\s+/g, " ").trim() ?? null,
        urteil: document.querySelector('section[aria-label="Prüfung"] [data-urteil]')?.getAttribute("data-urteil") ?? null,
        pruefung: (document.querySelector('section[aria-label="Prüfung"]') as HTMLElement | null)?.innerText.replace(/\s+/g, " ") ?? "",
      };
    });
    const zelle = (w: Parameters<typeof alsDatenbankzelle>[0]) => (w === null ? "∅" : alsDatenbankzelle(w));
    if (labor.entwuerfe.length > 1 && ist.entwurf !== e.titel) return `gewählt ist der Entwurf „${ist.entwurf}“ statt „${e.titel}“`;
    // Das Schema ist die Anweisung, mit der die Engine die Tabelle anlegt; der Inhalt ist der, den SQLite liefert.
    const schema = e.tabellen.map((t) => `${t.name}|${alsSchema(t)}`);
    if (JSON.stringify(ist.schema) !== JSON.stringify(schema)) return `Schema ${kurz(JSON.stringify(ist.schema), 140)}`;
    const inhalt = soll.tabellen.map((t) => ({ name: t.tabelle.name, zeilen: t.zeilen.map((z) => z.map(zelle)) }));
    if (JSON.stringify(ist.inhalt) !== JSON.stringify(inhalt)) return `Inhalt der Tabellen ${kurz(JSON.stringify(ist.inhalt), 160)} statt ${kurz(JSON.stringify(inhalt), 160)}`;
    // Die Änderungen: ausgeführt oder nicht, gelungen oder abgelehnt — mit dem Satz dazu.
    const aenderungen = e.aenderungen.map((a) => {
      const s = soll.verlauf.find((x) => x.aenderung.id === a.id);
      return `${a.id}:${lage.angewandt.includes(a.id) ? 1 : 0}:${s ? (s.ok ? 1 : 0) : ""}`;
    });
    if (JSON.stringify(ist.aenderungen) !== JSON.stringify(aenderungen)) return `Änderungen ${JSON.stringify(ist.aenderungen)} statt ${JSON.stringify(aenderungen)}`;
    for (const s of soll.verlauf) if (!s.ok && !ist.aenderungstext.includes(flach(s.fehler ?? ""))) return `bei „${s.aenderung.titel}“ steht nicht, warum die Datenbank ablehnt`;
    // Das Feld, die gelaufene Abfrage und ihr Ergebnis.
    if (ist.feld !== lage.abfrage) return `im Feld steht ${kurz(JSON.stringify(ist.feld), 80)} statt ${kurz(JSON.stringify(lage.abfrage), 80)}`;
    if (lage.gelaufen === null) {
      if (!ist.leer) return "ohne ausgeführte Abfrage steht nicht da, dass keine gelaufen ist";
    } else {
      if (ist.gelaufen !== lage.gelaufen.trim()) return `als gelaufen steht ${kurz(JSON.stringify(ist.gelaufen), 80)} da`;
      const erg = soll.ergebnis!;
      if (!erg.ok) {
        if (ist.fehler !== flach(erg.fehler)) return `Fehler „${ist.fehler}“ statt „${erg.fehler}“`;
      } else {
        if (JSON.stringify(ist.kopf) !== JSON.stringify(erg.spalten)) return `das Ergebnis hat die Spalten ${JSON.stringify(ist.kopf)} statt ${JSON.stringify(erg.spalten)}`;
        const zeilen = erg.zeilen.map((z) => z.map(zelle));
        if (JSON.stringify(ist.zeilen) !== JSON.stringify(zeilen)) return `das Ergebnis zeigt ${kurz(JSON.stringify(ist.zeilen), 140)} statt ${kurz(JSON.stringify(zeilen), 140)}`;
      }
    }
    // Die Aufgabe: gemessen am Ergebnis der Musterabfrage auf derselben Datenbank.
    const urteil = soll.aufgabe ? soll.aufgabe.urteil : "";
    if (ist.urteil !== urteil) return `Urteil „${ist.urteil}“ statt „${urteil}“`;
    if (soll.aufgabe && !ist.pruefung.includes(flach(soll.aufgabe.aufgabe.frage))) return "die Frage der Aufgabe steht nicht da";
    if (soll.aufgabe?.urteil === "anders" && soll.aufgabe.grund && !ist.pruefung.includes(flach(soll.aufgabe.grund))) return `der Grund steht nicht da: ${soll.aufgabe.grund}`;
    return null;
  };
  const lade = (titel: string) => klicke(seite, new RegExp(`^${escapeRegex(titel)}$`), '[role="group"][aria-label="Szenario laden"]');
  /** Schreibt in das Abfragefeld — so, wie es eine Eingabe von Hand auslöst. */
  const schreibe = async (sql: string) => {
    await seite.evaluate((v) => {
      const el = document.getElementById("db-abfrage") as HTMLTextAreaElement | null;
      if (!el) return;
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(el, v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, sql);
    await warte(100);
  };
  const fuehreAus = async () => {
    await seite.evaluate(() => (document.querySelector("button[data-ausfuehren]") as HTMLElement | null)?.click());
    await warte(200);
  };

  pruefe("der Hinweis der Lektion steht über dem Labor", (await text(seite, "main")).includes(flach(c.hinweis)));
  if (c.schritte.length > 1) pruefe(`${c.schritte.length} Schritte`, (await anzahl(seite, `${band} [role="tab"]`)) === c.schritte.length);
  const erster = c.schritte[0];
  const aufgabeAn = (schritt: (typeof c.schritte)[number], entwurf: string): Datenbankaufgabe | null => (schritt.aufgabe && schritt.entwurf === entwurf ? schritt.aufgabe : null);
  const anfang = lageVonDatenbank(labor.szenarien[0]);
  let befund = await zeigt(anfang, aufgabeAn(erster, anfang.entwurf));
  pruefe("am Anfang steht der erste vorbereitete Stand — Schema, Inhalt und Ergebnis wie von SQLite geliefert", befund === null && (await geladen()) === labor.szenarien[0].id, befund ?? `geladen: ${await geladen()}`);

  // Jeden vorbereiteten Stand laden: Tabellen, Änderungen und Ergebnis wie berechnet.
  for (const v of labor.szenarien) {
    await lade(v.titel);
    const lage = lageVonDatenbank(v);
    befund = await zeigt(lage, aufgabeAn(erster, lage.entwurf));
    const b = berechneDatenbank(neu, labor, lage);
    pruefe(`Stand „${v.titel}“ (${b.entwurf.titel}): ${b.verlauf.length ? b.verlauf.map((s) => (s.ok ? "ausgeführt" : "abgelehnt")).join(", ") : "keine Änderung"}; Ergebnis ${b.ergebnis && b.ergebnis.ok ? `${b.ergebnis.zeilen.length} ${b.ergebnis.zeilen.length === 1 ? "Zeile" : "Zeilen"}` : "keines"} — wie berechnet`, befund === null && (await geladen()) === v.id, befund ?? `geladen: ${await geladen()}`);
  }

  // Von Hand: im letzten Schritt mit Aufgabe den ersten Stand seines Entwurfs laden, die Änderungen eines vorbereiteten Stands ausführen, die Musterabfrage schreiben und ausführen.
  const schritt = [...c.schritte].reverse().find((s) => s.aufgabe) ?? null;
  if (schritt?.aufgabe) {
    const aufgabe = schritt.aufgabe;
    if (c.schritte.length > 1) await klicke(seite, enthaelt(schritt.titel), band);
    const e = entwurfVon(labor, schritt.entwurf);
    const start = labor.szenarien.find((v) => v.entwurf === e.id)!;
    const ziel = [...labor.szenarien].reverse().find((v) => v.entwurf === e.id && v.angewandt.length > 0 && v.angewandt.every((id) => e.aenderungen.find((a) => a.id === id)?.scheitert !== true)) ?? start;
    await lade(start.titel);
    befund = await zeigt(lageVonDatenbank(start), aufgabe);
    pruefe(`der Schritt „${schritt.titel}“ arbeitet am Entwurf „${e.titel}“ und stellt seine Aufgabe`, befund === null, befund ?? "");
    for (const id of ziel.angewandt) await klicke(seite, new RegExp(`^${escapeRegex(e.aenderungen.find((a) => a.id === id)!.titel)} ausführen$`), 'section[aria-label="Änderungen"]', 200);
    await schreibe(aufgabe.muster);
    const geschrieben: Datenbanklage = { ...lageVonDatenbank(start), angewandt: [...ziel.angewandt], abfrage: aufgabe.muster };
    befund = await zeigt(geschrieben, aufgabe);
    pruefe("Änderungen ausgeführt, Abfrage geschrieben: Die Tabellen sind neu, das Ergebnis gehört noch zur alten Abfrage", befund === null, befund ?? "");
    await fuehreAus();
    const gelaufen: Datenbanklage = { ...geschrieben, gelaufen: aufgabe.muster };
    befund = await zeigt(gelaufen, aufgabe);
    pruefe("die Musterabfrage, von Hand ausgeführt: Das Ergebnis ist das gefragte", befund === null && berechneDatenbank(neu, labor, gelaufen, aufgabe).aufgabe?.urteil === "richtig", befund ?? "");

    // Eine andere Abfrage: Das Urteil nennt den Unterschied. Mit Strg + Enter ausgeführt.
    const andere = `SELECT * FROM ${e.tabellen[0].name};`;
    await schreibe(andere);
    await seite.focus("#db-abfrage");
    await seite.keyboard.down("Control");
    await seite.keyboard.press("Enter");
    await seite.keyboard.up("Control");
    await warte(200);
    const anders: Datenbanklage = { ...gelaufen, abfrage: andere, gelaufen: andere };
    befund = await zeigt(anders, aufgabe);
    pruefe("eine andere Abfrage, mit Strg + Enter ausgeführt: Ergebnis wie von SQLite, und die Prüfung nennt den Unterschied", befund === null && berechneDatenbank(neu, labor, anders, aufgabe).aufgabe?.urteil === "anders", befund ?? "");

    // Schreiben im Abfragefeld: abgewiesen, und in den Tabellen ändert sich nichts.
    const schreibend = `DELETE FROM ${e.tabellen[e.tabellen.length - 1].name};`;
    await schreibe(schreibend);
    await fuehreAus();
    const versucht: Datenbanklage = { ...gelaufen, abfrage: schreibend, gelaufen: schreibend };
    befund = await zeigt(versucht, aufgabe);
    const abgewiesen = berechneDatenbank(neu, labor, versucht, aufgabe);
    pruefe("eine löschende Anweisung im Abfragefeld wird abgewiesen — die Tabellen stehen unverändert da", befund === null && abgewiesen.ergebnis?.ok === false && /nur gelesen/.test(abgewiesen.ergebnis.fehler), befund ?? "");

    // Eine vorbereitete Abfrage ins Feld laden: Das Feld ändert sich, das Ergebnis bleibt, bis ausgeführt wird.
    if (e.abfragen.length > 0) {
      await seite.evaluate((id) => (document.querySelector(`button[data-vorbereitet="${id}"]`) as HTMLElement | null)?.click(), e.abfragen[0].id);
      await warte(120);
      befund = await zeigt({ ...versucht, abfrage: e.abfragen[0].sql }, aufgabe);
      pruefe("eine vorbereitete Abfrage steht im Feld; ausgeführt ist sie damit noch nicht", befund === null && (await text(seite, 'section[aria-label="Ergebnis"]')).includes("Im Feld steht inzwischen etwas anderes"), befund ?? "");
    }

    // Die letzte Änderung zurücknehmen: Die Datenbank wird ohne sie neu aufgebaut.
    await klicke(seite, /^Letzte zurücknehmen$/, 'section[aria-label="Änderungen"]', 200);
    const zurueck: Datenbanklage = { ...versucht, abfrage: e.abfragen.length > 0 ? e.abfragen[0].sql : versucht.abfrage, angewandt: ziel.angewandt.slice(0, -1) };
    befund = await zeigt(zurueck, aufgabe);
    pruefe("„Letzte zurücknehmen“ baut die Datenbank ohne die letzte Änderung neu auf", befund === null, befund ?? "");
    await klicke(seite, /^Zurücksetzen$/, 'section[aria-label="Ausgangslage"]');
    befund = await zeigt(lageVonDatenbank(start), aufgabe);
    pruefe("„Zurücksetzen“ stellt den ersten Stand des Entwurfs wieder her", befund === null && (await geladen()) === start.id, befund ?? "");
  }

  const grenzen = await text(seite, 'section[aria-label="Grenzen"]');
  pruefe("die Grenzen des Labors stehen daneben", c.grenzen.every((g) => grenzen.includes(flach(g))));

  // Das Protokoll zum Mitnehmen: die Datei, die die Engine für diese Lage schreibt — hier für den Stand mit den meisten Änderungen.
  const letzter = c.schritte[c.schritte.length - 1];
  if (c.schritte.length > 1) await klicke(seite, enthaelt(letzter.titel), band);
  const voll = [...labor.szenarien].filter((v) => v.entwurf === letzter.entwurf).sort((a, b) => b.angewandt.length - a.angewandt.length)[0] ?? labor.szenarien[0];
  await lade(voll.titel);
  await seite.evaluate(() => {
    const w = window as unknown as { __dokument?: Blob };
    const echt = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (b: Blob | MediaSource) => {
      if (b instanceof Blob) w.__dokument = b;
      return echt(b);
    };
  });
  await klicke(seite, new RegExp(`^${escapeRegex(c.export.knopf)}$`), 'section[aria-label="Prüfung"]');
  const datei = await seite.evaluate(async () => (await (window as unknown as { __dokument?: Blob }).__dokument?.text()) ?? "");
  const tag = /Stand vom (\d{4}-\d{2}-\d{2})/.exec(datei)?.[1] ?? "";
  const erwartet = alsDatenbankprotokoll({ titel: l.title, bild: berechneDatenbank(neu, labor, lageVonDatenbank(voll), aufgabeAn(letzter, voll.entwurf)), hinweise: c.grenzen, datum: tag });
  pruefe(`das heruntergeladene Protokoll (${c.export.datei}) ist das, das die Engine für diese Lage schreibt`, tag !== "" && datei === erwartet, datei === "" ? "keine Datei" : `${datei.length} Zeichen statt ${erwartet.length}`);

  // Letzter Schritt, der Stand mit den meisten Änderungen, Auflösung offen — das ist der Stand, der wiederkommen muss.
  await klicke(seite, /^Mit der Auflösung vergleichen$/);
  pruefe("die Auflösung des letzten Schritts lässt sich öffnen", (await text(seite, "main")).includes(flach(letzter.aufloesung).slice(0, 60)));
  return async () => {
    const gewaehlt = await seite.evaluate((b) => document.querySelector(`${b} [aria-selected="true"]`)?.textContent ?? "", band);
    if (c.schritte.length > 1 && !gewaehlt.includes(letzter.titel)) return `der Schritt „${letzter.titel}“ ist nicht mehr gewählt, sondern „${gewaehlt}“`;
    if (!(await seite.waitForSelector(`${wurzel}[data-sqlite="da"]`, { timeout: 20000 }).then(() => true, () => false))) return "SQLite ist nach dem Neuladen nicht wieder geladen";
    const nachher = await zeigt(lageVonDatenbank(voll), aufgabeAn(letzter, voll.entwurf));
    if (nachher !== null) return `der Stand „${voll.titel}“ steht nicht mehr da: ${nachher}`;
    return (await geladen()) === voll.id ? null : `der Stand „${voll.titel}“ wird nicht mehr als geladen erkannt`;
  };
}

/**
 * Testlabor: Jeder vorbereitete Stand zeigt die Anwendung, den Code der gewählten
 * Fassung, die Spur der Eingabe, die Fälle, ihre Läufe und die Bewertung so, wie
 * die Engine sie berechnet. Von Hand gebaut ergibt sich dasselbe; eine Änderung an
 * einem Fall verwirft die Läufe; das Protokoll ist das der Engine, und nach dem
 * Neuladen steht alles wieder da.
 */
async function pruefeTestlaborlektion(seite: Page, l: Extract<Lektionsinhalt, { template: "testlabor" }>) {
  const c = l.content;
  const labor = c as Testlaborbeschreibung;
  const p = labor.pruefling;
  const band = '[role="tablist"][aria-label="Schritte im Testlabor"]';
  const geladen = () => seite.evaluate(() => document.querySelector("[data-geladen]")?.getAttribute("data-geladen") ?? "");
  /** Steht auf der Seite, was die Engine für diese Lage berechnet? */
  const zeigt = async (lage: Testlage): Promise<string | null> => {
    const fassung = labor.fassungen.find((f) => f.id === lage.fassung)!;
    const live = laufeTest(p, fassung, lage.eingabe);
    const laeufe = testmatrix(labor, lage);
    const b = bewerteTestfaelle(labor, lage.faelle);
    const ist = await seite.evaluate(() => {
      return {
        eingabe: (document.getElementById("tl-eingabe") as HTMLInputElement | null)?.value ?? null,
        status: document.querySelector("[data-status]")?.getAttribute("data-status") ?? "",
        statustext: (document.querySelector("[data-status]") as HTMLElement | null)?.innerText.replace(/\s+/g, " ").trim() ?? "",
        ankommt: (document.querySelector("[data-ankommt]") as HTMLElement | null)?.innerText.replace(/\s+/g, " ").trim() ?? "",
        fassungen: [...document.querySelectorAll('section[aria-label="Fassung"] [data-fassung]')].map((x) => `${x.getAttribute("data-fassung")}:${x.getAttribute("data-gewaehlt")}:${(x.querySelector("input") as HTMLInputElement).checked ? 1 : 0}`),
        code: document.querySelector("pre[data-code]")?.textContent ?? "",
        codeVon: document.querySelector("pre[data-code]")?.getAttribute("data-code") ?? "",
        spur: [...document.querySelectorAll("ol[data-spur] > li")].map((x) => [...x.children].map((k) => k.textContent ?? "").join(" · ")),
        faelle: [...document.querySelectorAll('section[aria-label="Testfälle"] [data-fall]')].map((x) => `${(x.querySelector("input") as HTMLInputElement).value}|${(x.querySelector("select") as HTMLSelectElement).value}`),
        laeufe: [...document.querySelectorAll("table[data-matrix] thead th[data-lauf]")].map((x) => x.getAttribute("data-lauf")),
        zellen: [...document.querySelectorAll("table[data-matrix] td[data-zelle]")].map((x) => `${x.getAttribute("data-zelle")}=${x.getAttribute("data-bestanden")}`),
        summen: [...document.querySelectorAll("table[data-matrix] td[data-summe]")].map((x) => x.getAttribute("data-summe")),
        ohneLauf: document.querySelector('section[aria-label="Ergebnisse"] [data-laeufe="0"]') !== null,
        stand: document.querySelector("[data-stand]")?.getAttribute("data-stand") ?? "",
        standtext: (document.querySelector("[data-stand]") as HTMLElement | null)?.innerText.replace(/\s+/g, " ").trim() ?? "",
        befunde: [...document.querySelectorAll('section[aria-label="Prüfung"] [data-befund]')].map((x) => `${x.getAttribute("data-stufe")}|${(x as HTMLElement).innerText.replace(/\s+/g, " ").trim()}`),
      };
    });
    // Die Anwendung: das Feld, der Status nach der gewählten Fassung und was im Feld ankommt — mit sichtbarem Leerraum.
    if (ist.eingabe !== lage.eingabe) return `im Feld steht ${JSON.stringify(ist.eingabe)} statt ${JSON.stringify(lage.eingabe)}`;
    if (ist.status !== (live.ergebnis ? "ja" : "nein") || !ist.statustext.includes(alsTestergebnis(p, live.ergebnis))) return `Status „${ist.statustext}“ statt „${alsTestergebnis(p, live.ergebnis)}“`;
    if (!ist.ankommt.includes(flach(alsTesteingabe(lage.eingabe)))) return `unter dem Feld steht nicht ${alsTesteingabe(lage.eingabe)}: ${ist.ankommt}`;
    // Die Fassung: gewählt, und ihr Code ist der, den die Engine aus den Operationen erzeugt.
    const fassungen = labor.fassungen.map((f) => `${f.id}:${f.id === fassung.id ? "1:1" : "0:0"}`);
    if (JSON.stringify(ist.fassungen) !== JSON.stringify(fassungen)) return `Fassungen ${JSON.stringify(ist.fassungen)}`;
    if (ist.codeVon !== fassung.id || ist.code !== alsTestcode(p, fassung).join("\n")) return `der Code ist nicht der der Fassung „${fassung.titel}“: ${kurz(ist.code, 100)}`;
    const spur = live.spur.map((z) => `${z.code} · ${z.text}`);
    if (JSON.stringify(ist.spur) !== JSON.stringify(spur)) return `Spur ${kurz(JSON.stringify(ist.spur), 160)} statt ${kurz(JSON.stringify(spur), 160)}`;
    // Die Fälle und ihre Läufe nebeneinander.
    const faelle = lage.faelle.map((f) => `${f.eingabe}|${f.erwartet === null ? "" : f.erwartet ? "ja" : "nein"}`);
    if (JSON.stringify(ist.faelle) !== JSON.stringify(faelle)) return `Fälle ${JSON.stringify(ist.faelle)} statt ${JSON.stringify(faelle)}`;
    if (JSON.stringify(ist.laeufe) !== JSON.stringify(laeufe.map((x) => x.fassung.id))) return `Läufe ${JSON.stringify(ist.laeufe)} statt ${JSON.stringify(lage.gelaufen)}`;
    if (laeufe.length === 0 && !ist.ohneLauf) return "ohne Lauf steht nicht da, dass nichts gelaufen ist";
    const zellen = lage.faelle.flatMap((_, i) => laeufe.map((x) => `${i}:${x.fassung.id}=${x.ergebnisse[i].bestanden === null ? "" : x.ergebnisse[i].bestanden ? 1 : 0}`));
    if (JSON.stringify(ist.zellen) !== JSON.stringify(zellen)) return `Ergebnisse ${JSON.stringify(ist.zellen)} statt ${JSON.stringify(zellen)}`;
    if (JSON.stringify(ist.summen) !== JSON.stringify(laeufe.map((x) => `${x.fassung.id}:${x.bestanden}`))) return `Summen ${JSON.stringify(ist.summen)}`;
    // Die Bewertung der Fälle.
    if (ist.stand !== b.stand || !ist.standtext.includes(TESTSTAND[b.stand])) return `Stand „${ist.stand}“ statt „${b.stand}“`;
    const befunde = [...b.befunde.filter((x) => x.stufe === "fehler"), ...b.befunde.filter((x) => x.stufe === "hinweis"), ...b.befunde.filter((x) => x.stufe === "gut")].map((x) => `${x.stufe}|${flach(x.text)}`);
    if (JSON.stringify(ist.befunde) !== JSON.stringify(befunde)) return `Befunde ${kurz(JSON.stringify(ist.befunde), 160)} statt ${kurz(JSON.stringify(befunde), 160)}`;
    return null;
  };
  const lade = (titel: string) => klicke(seite, new RegExp(`^${escapeRegex(titel)}$`), '[role="group"][aria-label="Szenario laden"]');
  /** Schreibt in ein Feld oder wählt in einer Auswahl — so, wie es eine Eingabe von Hand auslöst. */
  const setze = async (id: string, wert: string) => {
    await seite.evaluate(
      (wo, v) => {
        const el = document.getElementById(wo) as HTMLInputElement | HTMLSelectElement | null;
        if (!el) return;
        const klasse = el instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement;
        Object.getOwnPropertyDescriptor(klasse.prototype, "value")?.set?.call(el, v);
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      },
      id,
      wert
    );
    await warte(100);
  };
  const waehle = async (fassung: string) => {
    await seite.evaluate((f) => (document.querySelector(`section[aria-label="Fassung"] [data-fassung="${f}"] input`) as HTMLElement | null)?.click(), fassung);
    await warte(100);
  };
  const fuehreAus = async () => {
    await seite.evaluate(() => (document.querySelector("button[data-ausfuehren]") as HTMLElement | null)?.click());
    await warte(150);
  };

  pruefe("der Hinweis der Lektion steht über dem Labor", (await text(seite, "main")).includes(flach(c.hinweis)));
  if (c.schritte.length > 1) pruefe(`${c.schritte.length} Schritte`, (await anzahl(seite, `${band} [role="tab"]`)) === c.schritte.length);
  pruefe("die Anforderung steht bei den Testfällen", (await text(seite, 'section[aria-label="Testfälle"]')).includes(flach(p.anforderung)));
  const anfang = lageVonTest(labor.szenarien[0]);
  let befund = await zeigt(anfang);
  pruefe("am Anfang steht der erste vorbereitete Stand — und er ist als geladen erkannt", befund === null && (await geladen()) === labor.szenarien[0].id, befund ?? `geladen: ${await geladen()}`);

  // Jeden vorbereiteten Stand laden: Anwendung, Code, Spur, Läufe und Bewertung wie berechnet.
  for (const v of labor.szenarien) {
    await lade(v.titel);
    befund = await zeigt(lageVonTest(v));
    const laeufe = testmatrix(labor, v);
    pruefe(`Stand „${v.titel}“: ${v.faelle.length} ${v.faelle.length === 1 ? "Fall" : "Fälle"}, ${laeufe.map((x) => `${x.fassung.titel} ${x.bestanden}/${v.faelle.length}`).join(", ") || "kein Lauf"} — „${TESTSTAND[bewerteTestfaelle(labor, v.faelle).stand]}“ wie berechnet`, befund === null && (await geladen()) === v.id, befund ?? `geladen: ${await geladen()}`);
  }

  // Von Hand: vom ersten Stand aus alle Fälle entfernen, die des abgesicherten Stands anlegen, an seinen Fassungen laufen lassen — das Labor erkennt ihn an seiner Lage.
  const ziel = labor.szenarien.find((v) => v.gelaufen.length > 0 && bewerteTestfaelle(labor, v.faelle).stand === "abgesichert" && v.gelaufen[v.gelaufen.length - 1] === v.fassung);
  if (ziel) {
    await lade(labor.szenarien[0].titel);
    for (let i = anfang.faelle.length; i > 0; i--) await klicke(seite, new RegExp(`^Fall ${i} entfernen$`), 'section[aria-label="Testfälle"]', 120);
    pruefe("alle Fälle entfernt: Es steht da, dass es nichts auszuführen gibt — und der Knopf ist gesperrt", (await anzahl(seite, 'section[aria-label="Testfälle"] [data-fall]')) === 0 && (await seite.evaluate(() => (document.querySelector("button[data-ausfuehren]") as HTMLButtonElement | null)?.disabled === true)) && (await text(seite, 'section[aria-label="Ergebnisse"]')).includes("Ohne Fälle gibt es nichts auszuführen"));
    for (const [i, f] of ziel.faelle.entries()) {
      await klicke(seite, /^Testfall hinzufügen$/, 'section[aria-label="Testfälle"]', 150);
      await setze(`tl-fall-${i}-eingabe`, f.eingabe);
      await setze(`tl-fall-${i}-erwartet`, f.erwartet === null ? "" : f.erwartet ? "ja" : "nein");
    }
    await setze("tl-eingabe", ziel.eingabe);
    const ohneLauf: Testlage = { ...lageVonTest(ziel), fassung: anfang.fassung, gelaufen: [] };
    befund = await zeigt(ohneLauf);
    pruefe("neu angelegte Fälle sind noch nirgends gelaufen — die Bewertung der Fälle steht trotzdem schon da", befund === null, befund ?? "");
    for (const g of ziel.gelaufen) {
      await waehle(g);
      await fuehreAus();
    }
    befund = await zeigt(lageVonTest(ziel));
    pruefe(`von Hand angelegt und ausgeführt ergibt dasselbe wie der geladene Stand „${ziel.titel}“ — und wird als dieser erkannt`, befund === null && (await geladen()) === ziel.id, befund ?? `geladen: ${await geladen()}`);

    // Eine Erwartung umdrehen: Die Läufe sind verworfen, und die Prüfung nennt den Widerspruch zur Anforderung.
    const i0 = ziel.faelle.findIndex((f) => f.erwartet !== null);
    const gedreht: Testlage = { ...lageVonTest(ziel), faelle: ziel.faelle.map((f, i) => (i === i0 ? { ...f, erwartet: !f.erwartet } : f)), gelaufen: [] };
    await setze(`tl-fall-${i0}-erwartet`, gedreht.faelle[i0].erwartet ? "ja" : "nein");
    befund = await zeigt(gedreht);
    pruefe("eine Erwartung gegen die Anforderung: Die Läufe sind verworfen, die Prüfung meldet den Widerspruch", befund === null && bewerteTestfaelle(labor, gedreht.faelle).stand === "widerspruch", befund ?? "");
    await fuehreAus();
    const gelaufen: Testlage = { ...gedreht, gelaufen: [gedreht.fassung] };
    befund = await zeigt(gelaufen);
    pruefe("neu ausgeführt: Der Fall mit der falschen Erwartung schlägt an der richtigen Fassung fehl", befund === null && testmatrix(labor, gelaufen)[0].ergebnisse[i0].bestanden === false, befund ?? "");
    await setze(`tl-fall-${i0}-erwartet`, ziel.faelle[i0].erwartet ? "ja" : "nein");

    // Die Eingabe aus dem Feld als Fall übernehmen: ein Fall ohne Erwartung — ein Hinweis, kein Fehler.
    if (ziel.faelle.length < (labor.faelleMax ?? 8)) {
      await setze("tl-eingabe", "  x  ");
      await klicke(seite, /^Als Testfall übernehmen$/, 'section[aria-label="Beispielanwendung"]', 150);
      const mehr: Testlage = { ...lageVonTest(ziel), eingabe: "  x  ", faelle: [...ziel.faelle, { eingabe: "  x  ", erwartet: null }], gelaufen: [] };
      befund = await zeigt(mehr);
      const fokus = await seite.evaluate(() => document.activeElement?.id ?? "");
      pruefe("„Als Testfall übernehmen“ legt die Eingabe aus dem Feld als Fall ohne Erwartung an — der Fokus steht in seinem Eingabefeld", befund === null && fokus === `tl-fall-${ziel.faelle.length}-eingabe`, befund ?? `Fokus: ${fokus}`);
    }
    await klicke(seite, /^Zurücksetzen$/, 'section[aria-label="Ausgangslage"]');
    befund = await zeigt(anfang);
    pruefe("„Zurücksetzen“ stellt den ersten Stand wieder her", befund === null && (await geladen()) === labor.szenarien[0].id, befund ?? "");
  }

  // Eine andere Fassung wählen: Anwendung, Code und Spur folgen sofort — die Läufe bleiben, bis neu ausgeführt wird.
  const andere = labor.fassungen.find((f) => f.id !== anfang.fassung && laufeTest(p, f, anfang.eingabe).ergebnis !== laufeTest(p, labor.fassungen.find((x) => x.id === anfang.fassung)!, anfang.eingabe).ergebnis);
  if (andere) {
    await waehle(andere.id);
    const gewechselt: Testlage = { ...anfang, fassung: andere.id };
    befund = await zeigt(gewechselt);
    pruefe(`Fassung „${andere.titel}“ gewählt: Der Status der Anwendung wechselt, Code und Spur sind die der Fassung`, befund === null, befund ?? "");
    await klicke(seite, /^Zurücksetzen$/, 'section[aria-label="Ausgangslage"]');
  }

  const grenzen = await text(seite, 'section[aria-label="Grenzen"]');
  pruefe("die Grenzen des Labors stehen daneben", c.grenzen.every((g) => grenzen.includes(flach(g))));

  // Das Protokoll zum Mitnehmen: die Datei, die die Engine für diese Lage schreibt — hier für einen Stand mit Lücke und zwei Läufen.
  const schief = labor.szenarien.find((v) => v.gelaufen.length > 1 && bewerteTestfaelle(labor, v.faelle).stand === "luecke") ?? labor.szenarien[labor.szenarien.length - 1];
  await lade(schief.titel);
  await seite.evaluate(() => {
    const w = window as unknown as { __dokument?: Blob };
    const echt = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (b: Blob | MediaSource) => {
      if (b instanceof Blob) w.__dokument = b;
      return echt(b);
    };
  });
  await klicke(seite, new RegExp(`^${escapeRegex(c.export.knopf)}$`), 'section[aria-label="Prüfung"]');
  const datei = await seite.evaluate(async () => (await (window as unknown as { __dokument?: Blob }).__dokument?.text()) ?? "");
  const tag = /Stand vom (\d{4}-\d{2}-\d{2})/.exec(datei)?.[1] ?? "";
  const erwartet = alsTestprotokoll({ titel: l.title, labor, lage: lageVonTest(schief), hinweise: c.grenzen, datum: tag });
  pruefe(`das heruntergeladene Protokoll (${c.export.datei}) ist das, das die Engine für diese Lage schreibt`, tag !== "" && datei === erwartet, datei === "" ? "keine Datei" : `${datei.length} Zeichen statt ${erwartet.length}`);

  // Letzter Schritt, ein Stand mit Lücke, Auflösung offen — das ist der Stand, der wiederkommen muss.
  const schluss = c.schritte[c.schritte.length - 1];
  if (c.schritte.length > 1) await klicke(seite, enthaelt(schluss.titel), band);
  await lade(schief.titel);
  await klicke(seite, /^Mit der Auflösung vergleichen$/);
  pruefe("die Auflösung des letzten Schritts lässt sich öffnen", (await text(seite, "main")).includes(flach(schluss.aufloesung).slice(0, 60)));
  return async () => {
    const gewaehlt = await seite.evaluate((b) => document.querySelector(`${b} [aria-selected="true"]`)?.textContent ?? "", band);
    if (c.schritte.length > 1 && !gewaehlt.includes(schluss.titel)) return `der Schritt „${schluss.titel}“ ist nicht mehr gewählt, sondern „${gewaehlt}“`;
    const nachher = await zeigt(lageVonTest(schief));
    if (nachher !== null) return `der Stand „${schief.titel}“ steht nicht mehr da: ${nachher}`;
    return (await geladen()) === schief.id ? null : `der Stand „${schief.titel}“ wird nicht mehr als geladen erkannt`;
  };
}

/**
 * Datenlabor, Vorauswahl: Jeder vorbereitete Stand zeigt, wer weiterkommt, die
 * Quote je Gruppe und die Prüfung so, wie die Engine sie berechnet. Von Hand
 * geschaltet ergibt sich dasselbe; der Bericht ist der der Engine, und nach dem
 * Neuladen stehen die Kriterien wieder so da.
 */
async function pruefeVorauswahllektion(seite: Page, l: Extract<Lektionsinhalt, { template: "datenlabor" }>) {
  const c = l.content;
  const labor = c as Labor;
  const band = '[role="tablist"][aria-label="Schritte im Datenlabor"]';
  const geladen = () => seite.evaluate(() => document.querySelector("[data-geladen]")?.getAttribute("data-geladen") ?? "");
  const zeigt = async (lage: Lage): Promise<string | null> => {
    const soll = waehleLabor(labor, lage);
    if (!soll) return "die Tabelle ist keine Vorauswahl";
    const ist = await seite.evaluate(() => {
      return {
        kriterien: [...document.querySelectorAll('section[aria-label="Kriterien"] [data-kriterium]')].map((x) => `${x.getAttribute("data-kriterium")}:${x.getAttribute("data-aktiv")}:${(x.querySelector("input") as HTMLInputElement).checked ? 1 : 0}`),
        weiter: Number(document.querySelector('section[aria-label="Wer weiterkommt"] span[data-weiter]')?.getAttribute("data-weiter")),
        zeilen: [...document.querySelectorAll("table[data-auswahl] tbody tr")].map((r) => `${r.getAttribute("data-zeile")}:${r.getAttribute("data-weiter")}:${(r.querySelector("td[data-ergebnis]") as HTMLElement).innerText.replace(/\s+/g, " ").trim()}`),
        erste: Object.fromEntries([...(document.querySelector("table[data-auswahl] tbody tr")?.querySelectorAll("td[data-spalte]") ?? [])].map((x) => [x.getAttribute("data-spalte") ?? "", (x as HTMLElement).innerText.replace(/\s+/g, " ").trim()])),
        kopf: [...document.querySelectorAll("table[data-auswahl] thead th")].map((x) => (x as HTMLElement).innerText.trim()),
        quoten: [...document.querySelectorAll('section[aria-label="Quoten"] [data-quote]')].map((x) => `${x.getAttribute("data-quote")}:${x.getAttribute("data-zahl")}:${x.getAttribute("data-prozent")}:${(x as HTMLElement).innerText.replace(/\s+/g, " ").trim()}`),
        raus: Number(document.querySelector("[data-raus]")?.getAttribute("data-raus")),
        ohne: Number(document.querySelector("[data-ohne]")?.getAttribute("data-ohne")),
        stand: document.querySelector("[data-stand]")?.getAttribute("data-stand") ?? "",
        standtext: (document.querySelector("[data-stand]") as HTMLElement | null)?.innerText.replace(/\s+/g, " ") ?? "",
        befunde: [...document.querySelectorAll("[data-befund]")].map((x) => `${x.getAttribute("data-stufe")}|${(x as HTMLElement).innerText.replace(/\s+/g, " ").trim()}`),
      };
    });
    const t = soll.tabelle;
    const label = (key: string) => t.spalten.find((s) => s.key === key)!.label;
    const kriterien = soll.auswahl.kriterien.map((k) => `${k.spalte}:${soll.lage.aktiv.includes(k.spalte) ? "1:1" : "0:0"}`);
    if (JSON.stringify(ist.kriterien) !== JSON.stringify(kriterien)) return `Kriterien ${JSON.stringify(ist.kriterien)} statt ${JSON.stringify(kriterien)}`;
    if (ist.weiter !== soll.weiter) return `${ist.weiter} kommen weiter statt ${soll.weiter}`;
    const zeilen = soll.zeilen.map((z) => `${z.name}:${z.weiter ? 1 : 0}:${z.weiter ? "weiter" : `nicht weiter · ${z.scheitert.map((k) => label(k.spalte)).join(", ")}`}`);
    if (JSON.stringify(ist.zeilen) !== JSON.stringify(zeilen)) return `Zeilen ${kurz(JSON.stringify(ist.zeilen), 140)} statt ${kurz(JSON.stringify(zeilen), 140)}`;
    for (const [i, s] of t.spalten.entries()) if (ist.erste[s.key] !== flach(alsLaborzelle(soll.zeilen[0].zellen[i], s))) return `die erste Zeile zeigt unter „${s.label}“: ${ist.erste[s.key]}`;
    // Das Ergebnis steht gleich neben dem Namen der Zeile — nicht am Rand, wo es aus dem Bild rollt.
    if (ist.kopf[0] !== label(soll.auswahl.name) || ist.kopf[1] !== "Ergebnis" || ist.kopf.length !== t.spalten.length + 1) return `Spaltenköpfe ${JSON.stringify(ist.kopf)}`;
    const quoten = soll.quoten.map((q) => `${q.gruppe}:${q.weiter}:${q.prozent}:${q.gruppe} ${q.weiter} von ${q.alle} · ${q.prozent} %`);
    if (JSON.stringify(ist.quoten) !== JSON.stringify(quoten)) return `Quoten ${JSON.stringify(ist.quoten)} statt ${JSON.stringify(quoten)}`;
    if (ist.raus !== soll.erfuelltAberRaus.length || ist.ohne !== soll.weiterOhneErfuellt.length) return `zu Unrecht draußen ${ist.raus}, zu Unrecht drin ${ist.ohne} statt ${soll.erfuelltAberRaus.length} und ${soll.weiterOhneErfuellt.length}`;
    if (ist.stand !== soll.stand || !ist.standtext.includes(LABORWAHLSTAND[soll.stand].titel)) return `Stand „${ist.stand}“ statt „${soll.stand}“`;
    const befunde = [...soll.befunde.filter((b) => b.stufe === "fehler"), ...soll.befunde.filter((b) => b.stufe === "hinweis")].map((b) => `${b.stufe}|${flach(b.text)}`);
    if (JSON.stringify(ist.befunde) !== JSON.stringify(befunde)) return `Befunde ${kurz(JSON.stringify(ist.befunde), 160)} statt ${kurz(JSON.stringify(befunde), 160)}`;
    return null;
  };
  const lade = (titel: string) => klicke(seite, new RegExp(`^${escapeRegex(titel)}$`), '[role="group"][aria-label="Szenario laden"]');
  const schalte = async (key: string) => {
    await seite.evaluate((k) => (document.querySelector(`section[aria-label="Kriterien"] [data-kriterium="${k}"] input`) as HTMLElement | null)?.click(), key);
    await warte(120);
  };

  pruefe("der Hinweis der Lektion steht über dem Labor", (await text(seite, "main")).includes(flach(c.hinweis)));
  if (c.schritte.length > 1) pruefe(`${c.schritte.length} Schritte`, (await anzahl(seite, `${band} [role="tab"]`)) === c.schritte.length);
  const anfang = lageVonLabor(labor, labor.szenarien[0]);
  let befund = await zeigt(anfang);
  pruefe("am Anfang steht der erste vorbereitete Stand — und er ist als geladen erkannt", befund === null && (await geladen()) === labor.szenarien[0].id, befund ?? `geladen: ${await geladen()}`);
  // Am Schalter steht nicht, was ein Kriterium taugt — das sagt erst die Prüfung.
  const schalter = await text(seite, 'section[aria-label="Kriterien"]');
  pruefe("am Schalter verrät kein Kriterium, ob es Anforderung oder Stellvertreter ist", !/Stellvertreter|Anforderung/.test(schalter), kurz(schalter, 120));

  for (const v of labor.szenarien) {
    await lade(v.titel);
    const lage = lageVonLabor(labor, v);
    befund = await zeigt(lage);
    const e = waehleLabor(labor, lage)!;
    pruefe(`Stand „${v.titel}“: ${e.weiter} von ${e.zeilen.length} weiter, Quoten ${e.quoten.map((q) => `${q.gruppe} ${q.prozent} %`).join(" und ")}, Prüfung „${LABORWAHLSTAND[e.stand].titel}“ wie berechnet`, befund === null && (await geladen()) === v.id, befund ?? `geladen: ${await geladen()}`);
  }

  // Von Hand: vom ersten Stand aus Haken für Haken zum sachlichen — das Labor erkennt ihn an seinen Kriterien.
  const ziel = labor.szenarien.find((v) => waehleLabor(labor, lageVonLabor(labor, v))?.stand === "sachlich");
  if (ziel) {
    await lade(labor.szenarien[0].titel);
    const nach = lageVonLabor(labor, ziel);
    for (const k of [...nach.aktiv.filter((x) => !anfang.aktiv.includes(x)), ...anfang.aktiv.filter((x) => !nach.aktiv.includes(x))]) await schalte(k);
    befund = await zeigt(nach);
    pruefe(`von Hand geschaltet ergibt dasselbe wie der geladene Stand „${ziel.titel}“ — und wird als dieser erkannt`, befund === null && (await geladen()) === ziel.id, befund ?? `geladen: ${await geladen()}`);
    // Einen Stellvertreter dazu: Die Prüfung kippt, und der Befund nennt seine Begründung.
    const t = labor.tabellen.find((x) => x.id === nach.tabelle)!;
    const dazu = t.auswahl!.kriterien.find((k) => k.art === "stellvertreter" && !nach.aktiv.includes(k.spalte));
    if (dazu) {
      await schalte(dazu.spalte);
      const mit: Lage = { ...nach, aktiv: [...nach.aktiv, dazu.spalte] };
      befund = await zeigt(mit);
      pruefe(`„${dazu.text}“ dazugeschaltet: Die Prüfung meldet „${LABORWAHLSTAND.stellvertreter.titel}“ und nennt die Begründung`, befund === null && waehleLabor(labor, mit)!.stand === "stellvertreter" && (await text(seite, 'section[aria-label="Prüfung"]')).includes(flach(dazu.begruendung)), befund ?? "");
    }
    await klicke(seite, /^Zurücksetzen$/, 'section[aria-label="Ausgangslage"]');
    befund = await zeigt(anfang);
    pruefe("„Zurücksetzen“ stellt den ersten Stand wieder her", befund === null, befund ?? "");
  }

  const grenzen = await text(seite, 'section[aria-label="Grenzen"]');
  pruefe("die Grenzen des Labors stehen daneben", c.grenzen.every((g) => grenzen.includes(flach(g))));

  // Der Bericht zum Mitnehmen: die Datei, die die Engine für diese Kriterien schreibt.
  const schief = labor.szenarien.find((v, i) => i > 0 && waehleLabor(labor, lageVonLabor(labor, v))?.stand === "stellvertreter") ?? labor.szenarien[labor.szenarien.length - 1];
  await lade(schief.titel);
  await seite.evaluate(() => {
    const w = window as unknown as { __dokument?: Blob };
    const echt = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (b: Blob | MediaSource) => {
      if (b instanceof Blob) w.__dokument = b;
      return echt(b);
    };
  });
  await klicke(seite, new RegExp(`^${escapeRegex(c.export.knopf)}$`), 'section[aria-label="Prüfung"]');
  const datei = await seite.evaluate(async () => (await (window as unknown as { __dokument?: Blob }).__dokument?.text()) ?? "");
  const tag = /Stand vom (\d{4}-\d{2}-\d{2})/.exec(datei)?.[1] ?? "";
  const erwartet = alsLaborwahlbericht({ titel: l.title, ergebnis: waehleLabor(labor, lageVonLabor(labor, schief))!, hinweise: c.grenzen, datum: tag });
  pruefe(`der heruntergeladene Bericht (${c.export.datei}) ist der, den die Engine für diese Kriterien schreibt`, tag !== "" && datei === erwartet, datei === "" ? "keine Datei" : `${datei.length} Zeichen statt ${erwartet.length}`);

  // Letzter Schritt, ein Stand mit Stellvertreter, Auflösung offen — das ist der Stand, der wiederkommen muss.
  const schluss = c.schritte[c.schritte.length - 1];
  if (c.schritte.length > 1) await klicke(seite, enthaelt(schluss.titel), band);
  await lade(schief.titel);
  await klicke(seite, /^Mit der Auflösung vergleichen$/);
  pruefe("die Auflösung des letzten Schritts lässt sich öffnen", (await text(seite, "main")).includes(flach(schluss.aufloesung).slice(0, 60)));
  return async () => {
    const gewaehlt = await seite.evaluate((b) => document.querySelector(`${b} [aria-selected="true"]`)?.textContent ?? "", band);
    if (c.schritte.length > 1 && !gewaehlt.includes(schluss.titel)) return `der Schritt „${schluss.titel}“ ist nicht mehr gewählt, sondern „${gewaehlt}“`;
    const nachher = await zeigt(lageVonLabor(labor, schief));
    if (nachher !== null) return `der Stand „${schief.titel}“ steht nicht mehr da: ${nachher}`;
    return (await geladen()) === schief.id ? null : `der Stand „${schief.titel}“ wird nicht mehr als geladen erkannt`;
  };
}

async function pruefeMappenlektion(seite: Page, l: Extract<Lektionsinhalt, { template: "workspace" }>) {
  const c = l.content;
  const bereiche = c.bereiche as Mappenbereich[];
  const regeln = c.regeln as Mappenregel[];
  const band = '[role="tablist"][aria-label="Schritte in der Arbeitsmappe"]';
  const lage = (sz: { zustand: unknown }) => leseZustand(bereiche, sz.zustand);
  const anfang = leseZustand(bereiche, c.anfang);
  const geladen = () => seite.evaluate(() => document.querySelector('[aria-label="Szenario laden"] [aria-pressed="true"]')?.textContent ?? "");
  /** Ein Feld so setzen, dass React es bemerkt — gleich, ob Eingabe, Auswahl, Textfeld oder Haken. */
  const trage = async (id: string, wert: Mappenwert) => {
    await seite.evaluate(
      (wo, v) => {
        const el = document.getElementById(wo) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
        if (!el) return;
        if (el instanceof HTMLInputElement && el.type === "checkbox") {
          if (el.checked !== (v === true)) el.click();
          return;
        }
        const klasse = el instanceof HTMLSelectElement ? HTMLSelectElement : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
        Object.getOwnPropertyDescriptor(klasse.prototype, "value")?.set?.call(el, v === null ? "" : typeof v === "number" ? String(v).replace(".", ",") : String(v));
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      },
      id,
      wert
    );
    await warte(120);
  };
  /** Steht auf der Seite, was die Engine für diesen Stand ausrechnet — Prüfung, Kennzahlen, Zeitplan? */
  const zeigt = async (zustand: Mappenzustand): Promise<string | null> => {
    const befunde = pruefeStand(bereiche, regeln, zustand);
    const fehler = befunde.filter((b) => b.stufe === "fehler").map((b) => flach(b.text));
    const hinweise = befunde.filter((b) => b.stufe === "hinweis").map((b) => flach(b.text));
    const ist = await seite.evaluate(() => ({
      ok: Boolean(document.querySelector('section[aria-label="Prüfung"] [data-pruefung="ok"]')),
      fehler: [...document.querySelectorAll('section[aria-label="Prüfung"] [data-befund]')].map((x) => (x as HTMLElement).innerText.replace(/\s+/g, " ").trim()),
      hinweise: [...document.querySelectorAll('section[aria-label="Prüfung"] [data-hinweis]')].map((x) => (x as HTMLElement).innerText.replace(/\s+/g, " ").trim()),
      kennzahlen: Object.fromEntries([...document.querySelectorAll("[data-kennzahl]")].map((x) => [x.getAttribute("data-kennzahl"), (x as HTMLElement).innerText.replace(/\s+/g, " ").trim()])),
      bloecke: document.querySelectorAll('section[aria-label="Zeitplan"] [data-block]').length,
      offen: document.querySelector('section[aria-label="Zeitplan"] [data-offen]')?.getAttribute("data-offen") ?? null,
      marken: document.querySelectorAll('section[aria-label="Leiste"] [data-marke]').length,
      ohne: document.querySelector('section[aria-label="Leiste"] [data-leiste-ohne]')?.getAttribute("data-leiste-ohne") ?? null,
      belege: [...document.querySelectorAll('section[aria-label="Belege"] [data-gruppe]')].map((x) => `${x.getAttribute("data-gruppe")}:${x.getAttribute("data-belege")}:${x.getAttribute("data-quellen")}:${x.getAttribute("data-genug")}`),
      belegtext: (document.querySelector('section[aria-label="Belege"]') as HTMLElement | null)?.innerText.replace(/\s+/g, " ") ?? "",
      belegOffen: document.querySelector('section[aria-label="Belege"] [data-offen]')?.getAttribute("data-offen") ?? null,
      belegFrei: [...document.querySelectorAll('section[aria-label="Belege"] [data-frei]')].map((x) => x.getAttribute("data-frei")),
      tafel: [...document.querySelectorAll('section[aria-label="Tafel"] [data-spalte]')].map((x) => `${x.getAttribute("data-spalte")}|${[...x.querySelectorAll("[data-karte]")].map((k) => k.getAttribute("data-karte")).join(",")}|${x.getAttribute("data-summe")}|${x.getAttribute("data-ueber")}`),
      tafeltext: [...document.querySelectorAll('section[aria-label="Tafel"] [data-spalte]')].map((x) => (x as HTMLElement).innerText.replace(/\s+/g, " ")),
      tafelOffen: document.querySelector('section[aria-label="Tafel"] [data-offen]')?.getAttribute("data-offen") ?? null,
      stich: document.querySelector('section[aria-label="Gültigkeit"] [data-stich]')?.getAttribute("data-stich") ?? null,
      spannen: [...document.querySelectorAll('section[aria-label="Gültigkeit"] [data-spanne]')].map((x) => `${x.getAttribute("data-spanne")}=${x.getAttribute("data-gilt")}`),
      markenfunde: document.querySelector('section[aria-label="Markenkarte"] [data-marke-funde]')?.getAttribute("data-marke-funde") ?? null,
      kontraste: Object.fromEntries([...document.querySelectorAll('section[aria-label="Markenkarte"] [data-kontrast]')].map((x) => [x.getAttribute("data-kontrast"), (x as HTMLElement).innerText.trim()])),
    }));
    if (ist.ok !== (fehler.length === 0)) return fehler.length === 0 ? `die Prüfung meldet: ${kurz(ist.fehler.join(" | "), 200)}` : `die Prüfung meldet nichts, erwartet: ${kurz(fehler.join(" | "), 200)}`;
    if (JSON.stringify(ist.fehler) !== JSON.stringify(fehler)) return `Befunde ${kurz(JSON.stringify(ist.fehler), 220)} statt ${kurz(JSON.stringify(fehler), 220)}`;
    if (JSON.stringify(ist.hinweise) !== JSON.stringify(hinweise)) return `Hinweise ${kurz(JSON.stringify(ist.hinweise), 200)} statt ${kurz(JSON.stringify(hinweise), 200)}`;
    const erg = kennzahlenVon(c.groessen as Groesse[], c.fest, c.kennzahlen, zustand).ergebnisse;
    for (const k of c.kennzahlen) {
      const soll = flach(erg[k.key] === null ? (k.ohneWert ?? "Nicht berechenbar.") : alsZahl(erg[k.key], k.einheit, k.nachkomma));
      if (!(ist.kennzahlen[k.key] ?? "").includes(soll)) return `Kennzahl „${k.label}“: ${kurz(ist.kennzahlen[k.key] ?? "fehlt", 80)} statt ${soll}`;
    }
    if (c.zeitplan) {
      const zeilen = zustand[c.zeitplan.bereich] ?? [];
      const drin = bloecke(zeilen, c.zeitplan.start, c.zeitplan.dauer, c.zeitplan.name).length;
      if (ist.bloecke !== drin) return `${ist.bloecke} Blöcke im Zeitplan statt ${drin}`;
      if (ist.offen !== String(zeilen.length - drin)) return `${ist.offen} nicht eingeplant statt ${zeilen.length - drin}`;
    }
    if (c.leiste) {
      const reihe = c.leiste;
      const zeilen = zustand[reihe.bereich] ?? [];
      const drin = zeilen.filter((z) => typeof z[reihe.feld] === "number" && (z[reihe.feld] as number) >= reihe.von && (z[reihe.feld] as number) <= reihe.bis).length;
      if (ist.marken !== drin) return `${ist.marken} Marken auf der Leiste statt ${drin}`;
      if (ist.ohne !== String(zeilen.length - drin)) return `${ist.ohne} ohne Platz auf der Leiste statt ${zeilen.length - drin}`;
    }
    if (c.belege) {
      const k = c.belege;
      const b = belegbild(k, zustand);
      const soll = b.gruppen.map((g) => `${g.zeile}:${g.belege.length}:${g.quellen}:${g.belege.length >= k.mindestens && (k.quellen === undefined || g.quellen >= k.quellen) ? 1 : 0}`);
      if (JSON.stringify(ist.belege) !== JSON.stringify(soll)) return `Belege ${JSON.stringify(ist.belege)} statt ${JSON.stringify(soll)}`;
      for (const g of b.gruppen) for (const x of g.belege) if (!ist.belegtext.includes(flach(x.text))) return `im Belegbild fehlt unter „${g.name}“: ${kurz(x.text, 60)}`;
      if (ist.belegOffen !== String(b.offen.length)) return `${ist.belegOffen} nicht zugeordnet statt ${b.offen.length}`;
      if (JSON.stringify(ist.belegFrei) !== JSON.stringify(b.ohneEintrag.map((f) => f.wert))) return `ohne Eintrag: ${JSON.stringify(ist.belegFrei)}`;
    }
    if (c.tafel) {
      // Die Tafel: je Spalte ihre Einträge in der Reihenfolge der Liste, die Summe und ob sie über der Grenze liegt — und die Namen stehen da.
      const t = tafelbild(c.tafel, zustand);
      const soll = t.spalten.map((s) => `${s.id}|${s.karten.map((k) => k.zeile).join(",")}|${s.summe ?? ""}|${s.ueber ? 1 : 0}`);
      if (JSON.stringify(ist.tafel) !== JSON.stringify(soll)) return `Tafel ${JSON.stringify(ist.tafel)} statt ${JSON.stringify(soll)}`;
      for (const [i, s] of t.spalten.entries()) for (const k of s.karten) if (!ist.tafeltext[i].includes(flach(k.name))) return `auf der Tafel fehlt unter „${s.titel}“: ${kurz(k.name, 60)}`;
      for (const [i, s] of t.spalten.entries()) if (s.hoechstens !== null && !ist.tafeltext[i].includes(`von höchstens ${s.hoechstens.toLocaleString("de-DE")}`)) return `unter „${s.titel}“ fehlt die Obergrenze`;
      if (ist.tafelOffen !== String(t.offen.length)) return `${ist.tafelOffen} neben der Tafel statt ${t.offen.length}`;
    }
    if (c.gueltigkeit) {
      const g = c.gueltigkeit;
      const stich = stelle(bereiche.find((b) => b.id === g.stich.bereich)?.felder.find((f) => f.key === g.stich.feld), zustand[g.stich.bereich]?.[0]?.[g.stich.feld]);
      const soll = g.reihen.flatMap((r) => spannen(bereiche.find((b) => b.id === r.bereich)!, zustand[r.bereich] ?? [], r.von, r.bis, r.name, stich).map((sp) => `${r.bereich}:${sp.zeile}=${sp.gilt === null ? "offen" : sp.gilt ? "ja" : "nein"}`));
      if (ist.stich !== (stich === null ? "" : String(stich))) return `Marke im Gültigkeitsbild an Stelle „${ist.stich}“ statt „${stich ?? ""}“`;
      if (JSON.stringify(ist.spannen) !== JSON.stringify(soll)) return `Gültigkeit ${kurz(JSON.stringify(ist.spannen), 200)} statt ${kurz(JSON.stringify(soll), 200)}`;
    }
    if (c.marke) {
      const k = c.marke;
      const farben = zustand[k.farben.bereich]?.[0] ?? {};
      for (const [was, key] of [["text", k.farben.text], ["akzent", k.farben.akzent]] as const) {
        const wert = kontrast(farben[key], farben[k.farben.hinter]);
        const soll = wert === null ? "—" : alsKontrast(wert);
        if (ist.kontraste[was] !== soll) return `Markenkarte, Kontrast ${was}: „${ist.kontraste[was]}“ statt „${soll}“`;
      }
      const woerter = k.woerter ? wortliste(k.woerter, zustand) : [];
      const funde = k.proben ? (zustand[k.proben.bereich] ?? []).reduce((n, z) => n + fundstellen(typeof z[k.proben!.feld] === "string" ? (z[k.proben!.feld] as string).trim() : "", woerter).length, 0) : 0;
      if (ist.markenfunde !== String(funde)) return `${ist.markenfunde} markierte Wörter auf der Markenkarte statt ${funde}`;
    }
    return null;
  };

  pruefe("der Hinweis der Lektion steht über der Mappe", (await text(seite, "main")).includes(flach(c.hinweis)));
  if (c.schritte.length > 1) pruefe(`${c.schritte.length} Schritte`, (await anzahl(seite, `${band} [role="tab"]`)) === c.schritte.length);
  const start = c.szenarien.find((sz) => JSON.stringify(lage(sz)) === JSON.stringify(anfang));
  let befund = await zeigt(anfang);
  pruefe(
    `${bereiche.length === 1 ? "ein Bereich" : `${bereiche.length} Bereiche`} mit den Einträgen des Anfangs — Prüfung und Kennzahlen wie berechnet`,
    befund === null && (await anzahl(seite, "[data-bereich]")) === bereiche.length && (await Promise.all(bereiche.map((b) => anzahl(seite, `[data-bereich="${b.id}"] [data-zeile]`)))).every((n, i) => n === anfang[bereiche[i].id].length) && (!start || (await geladen()) === start.titel),
    befund ?? `geladen: ${await geladen()}`
  );

  // Jedes Szenario laden: Auf der Seite steht, was die Engine für diesen Stand ausrechnet.
  // Eine Regel über Summe oder Anzahl spricht über mehrere Einträge zugleich: Ihr Satz steht einmal unter der Liste, nicht an jedem Eintrag.
  const sammelregeln = new Set(regeln.filter((r) => r.art === "summe" || r.art === "anzahl").map((r) => r.id));
  let zusammenGesehen = 0;
  let zusammenFalsch: string | null = null;
  for (const sz of c.szenarien) {
    await klicke(seite, new RegExp(`^${escapeRegex(sz.titel)}$`), 'section[aria-label="Ausgangslage"]');
    befund = await zeigt(lage(sz));
    pruefe(`Szenario „${sz.titel}“: Prüfung${c.kennzahlen.length ? ", Kennzahlen" : ""}${c.zeitplan ? ", Zeitplan" : ""}${c.leiste ? ", Leiste" : ""}${c.gueltigkeit ? ", Gültigkeit" : ""}${c.belege ? ", Belege" : ""}${c.tafel ? ", Tafel" : ""}${c.marke ? ", Markenkarte" : ""} wie berechnet`, befund === null, befund ?? "");
    const gemeinsame = pruefeStand(bereiche, regeln, lage(sz)).filter((b) => sammelregeln.has(b.regel) && b.zeilen.length > 1);
    const soll = gemeinsame.map((b) => `${b.bereich}:${b.regel}:${b.zeilen.length}`).sort();
    const da = (await seite.evaluate(() => [...document.querySelectorAll("[data-bereich]")].flatMap((b) => [...b.querySelectorAll("[data-zusammen] li")].map((li) => `${b.getAttribute("data-bereich")}:${li.getAttribute("data-regel")}:${li.getAttribute("data-eintraege")}`)))).sort();
    const wiederholt = await seite.evaluate((texte) => [...document.querySelectorAll("[data-zeile]")].filter((z) => texte.some((t) => (z as HTMLElement).innerText.includes(t))).length, gemeinsame.map((b) => b.text));
    zusammenGesehen += soll.length;
    if (JSON.stringify(da) !== JSON.stringify(soll) || wiederholt > 0) zusammenFalsch ??= `„${sz.titel}“: unter den Listen ${da.join(", ") || "nichts"}, erwartet ${soll.join(", ") || "nichts"}; an ${wiederholt} Einträgen wiederholt`;
  }
  if (zusammenGesehen > 0) pruefe("eine Meldung über mehrere Einträge steht einmal unter ihrer Liste — nicht an jedem Eintrag", zusammenFalsch === null, zusammenFalsch ?? "");

  // Von Hand: vom Anfang aus Feld für Feld zu einem anderen Szenario — die Mappe erkennt es an seinen Werten.
  await klicke(seite, /^Zurücksetzen$/, 'section[aria-label="Ausgangslage"]');
  const zweites = c.szenarien.find((sz) => sz !== start && bereiche.every((b) => lage(sz)[b.id].length === anfang[b.id].length)) ?? null;
  if (zweites) {
    const ziel = lage(zweites);
    for (const b of bereiche) for (const [i, z] of ziel[b.id].entries()) for (const f of b.felder) if (z[f.key] !== anfang[b.id][i][f.key]) await trage(`am-${b.id}-${i}-${f.key}`, z[f.key]);
    befund = await zeigt(ziel);
    pruefe("von Hand eingetragen ergibt dasselbe wie das geladene Szenario — und wird als dieses erkannt", befund === null && (await geladen()) === zweites.titel, befund ?? `geladen: ${await geladen()}`);
    await klicke(seite, /^Zurücksetzen$/, 'section[aria-label="Ausgangslage"]');
  }

  // Ein neuer, leerer Eintrag: Die Prüfung nennt, was ihm fehlt. Entfernt, ist der Stand wieder der alte.
  const liste = bereiche.find((b) => b.art === "liste" && anfang[b.id].length < (b.hoechstens ?? 24));
  if (liste) {
    await klicke(seite, new RegExp(`^${escapeRegex(liste.eintrag ?? "Eintrag")} hinzufügen$`), `[data-bereich="${liste.id}"]`);
    const leer = Object.fromEntries(liste.felder.map((f) => [f.key, f.art === "haken" ? false : f.art === "text" || f.art === "lang" ? "" : null]));
    const mehr: Mappenzustand = { ...anfang, [liste.id]: [...anfang[liste.id], leer] };
    befund = await zeigt(mehr);
    const n = anfang[liste.id].length;
    pruefe("ein neuer Eintrag ist leer, und die Prüfung nennt, was ihm fehlt", befund === null && (await anzahl(seite, `[data-bereich="${liste.id}"] [data-zeile]`)) === n + 1, befund ?? "");
    await klicke(seite, new RegExp(`^${escapeRegex(liste.eintrag ?? "Eintrag")} ${n + 1} entfernen$`), `[data-bereich="${liste.id}"]`);
    befund = await zeigt(anfang);
    pruefe("entfernt, ist der Stand wieder der des Anfangs", befund === null && (await anzahl(seite, `[data-bereich="${liste.id}"] [data-zeile]`)) === n, befund ?? "");
  }

  const grenzen = await text(seite, 'section[aria-label="Grenzen"]');
  pruefe("die Grenzen der Mappe stehen bei der Prüfung", c.grenzen.every((g) => grenzen.includes(flach(g))));

  // Das Dokument zum Mitnehmen: Die Datei, die der Knopf erzeugt, ist die, die die Engine für diesen Stand schreibt.
  const loesung = c.szenarien.find((sz) => pruefeStand(bereiche, regeln, lage(sz)).every((b) => b.stufe !== "fehler")) ?? c.szenarien[0];
  await klicke(seite, new RegExp(`^${escapeRegex(loesung.titel)}$`), 'section[aria-label="Ausgangslage"]');
  await seite.evaluate(() => {
    const w = window as unknown as { __dokument?: Blob };
    const echt = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (b: Blob | MediaSource) => {
      if (b instanceof Blob) w.__dokument = b;
      return echt(b);
    };
  });
  await klicke(seite, new RegExp(`^${escapeRegex(c.export.knopf)}$`), 'section[aria-label="Prüfung"]');
  const datei = await seite.evaluate(async () => (await (window as unknown as { __dokument?: Blob }).__dokument?.text()) ?? "");
  const tag = /Stand: (\d{4}-\d{2}-\d{2})/.exec(datei)?.[1] ?? "";
  const zl = lage(loesung);
  const erg = kennzahlenVon(c.groessen as Groesse[], c.fest, c.kennzahlen, zl).ergebnisse;
  const tafel = c.tafel ? { titel: c.tafel.titel, einheit: c.tafel.summe?.einheit, ...tafelbild(c.tafel, zl) } : undefined;
  const erwartet = alsDokument({ titel: l.title, bereiche, zustand: zl, befunde: pruefeStand(bereiche, regeln, zl), kennzahlen: c.kennzahlen.map((k) => ({ label: k.label, text: erg[k.key] === null ? (k.ohneWert ?? "nicht berechenbar") : alsZahl(erg[k.key], k.einheit, k.nachkomma) })), tafel, hinweise: c.grenzen, datum: tag });
  pruefe(`das heruntergeladene Dokument (${c.export.datei}) ist das, das die Engine für diesen Stand schreibt`, tag !== "" && datei === erwartet, datei === "" ? "keine Datei" : `${datei.length} Zeichen statt ${erwartet.length}`);
  if (c.export.druck) {
    // Die Druckfassung: dieselbe Mappe als eigenständige Seite — ohne Skript, ohne fremde Quelle, in den Farben der Marke.
    await seite.evaluate(() => void delete (window as unknown as { __dokument?: Blob }).__dokument);
    await klicke(seite, new RegExp(`^${escapeRegex(c.export.druck.knopf)}$`), 'section[aria-label="Prüfung"]');
    const druck = await seite.evaluate(async () => {
      const b = (window as unknown as { __dokument?: Blob }).__dokument;
      return { text: (await b?.text()) ?? "", typ: b?.type ?? "" };
    });
    const m = c.marke;
    const farben = m ? (zl[m.farben.bereich]?.[0] ?? {}) : {};
    const schrift = m?.schrift ? (zl[m.schrift.bereich]?.[0] ?? {}) : {};
    const bild = m ? { hinter: farben[m.farben.hinter], text: farben[m.farben.text], akzent: farben[m.farben.akzent], kopfschrift: m.schrift ? schrift[m.schrift.kopf] : null, textschrift: m.schrift ? schrift[m.schrift.text] : null } : {};
    const soll = alsDruckseite({ titel: l.title, bereiche, zustand: zl, befunde: pruefeStand(bereiche, regeln, zl), kennzahlen: c.kennzahlen.map((k) => ({ label: k.label, text: erg[k.key] === null ? (k.ohneWert ?? "nicht berechenbar") : alsZahl(erg[k.key], k.einheit, k.nachkomma) })), tafel, hinweise: c.grenzen, datum: tag }, bild);
    pruefe(
      `die Druckfassung (${c.export.druck.datei}) ist die Seite, die die Engine für diesen Stand schreibt — ohne Skript und ohne fremde Quelle`,
      druck.text === soll && druck.typ.startsWith("text/html") && !/<script|<img|<link|<iframe|<[^>]*\son[a-z]+\s*=|javascript:|https?:|url\(/i.test(druck.text),
      druck.text === "" ? "keine Datei" : `${druck.text.length} Zeichen statt ${soll.length}, Typ ${druck.typ}`
    );
  }

  // Letzter Schritt, ein Szenario mit Befunden, Auflösung offen — das ist der Stand, der wiederkommen muss.
  const letzter = c.schritte[c.schritte.length - 1];
  if (c.schritte.length > 1) await klicke(seite, enthaelt(letzter.titel), band);
  const mitBefund = c.szenarien.find((sz) => sz !== start && pruefeStand(bereiche, regeln, lage(sz)).some((b) => b.stufe === "fehler")) ?? c.szenarien[1];
  await klicke(seite, new RegExp(`^${escapeRegex(mitBefund.titel)}$`), 'section[aria-label="Ausgangslage"]');
  await klicke(seite, /^Mit der Auflösung vergleichen$/);
  pruefe("die Auflösung des letzten Schritts lässt sich öffnen", (await text(seite, "main")).includes(flach(letzter.aufloesung).slice(0, 60)));
  return async () => {
    if (c.schritte.length > 1 && !(await seite.evaluate((b) => document.querySelector(`${b} [aria-selected="true"]`)?.textContent ?? "", band)).includes(letzter.titel)) return `der Schritt „${letzter.titel}“ ist nicht mehr gewählt`;
    const nachher = await zeigt(lage(mitBefund));
    if (nachher !== null) return `der Stand des Szenarios „${mitBefund.titel}“ steht nicht mehr da: ${nachher}`;
    if ((await geladen()) !== mitBefund.titel) return `das Szenario „${mitBefund.titel}“ wird nicht mehr als geladen erkannt`;
    return null;
  };
}

// ——— Ablauf ———

async function haupt(email: string, passwort: string): Promise<number> {
  const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined, args: ["--no-sandbox"], defaultViewport: { width: 1440, height: 1000 } });
  try {
    const seite = await browser.newPage();
    // Ohne Laufanimationen: Die Werkbank zeigt das Ergebnis sofort, die Prüfung wartet nicht auf Bewegung.
    await seite.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    let fehler: string[] = [];
    seite.on("pageerror", (e) => fehler.push(`Seitenfehler: ${(e as Error).message}`));
    seite.on("console", (m) => {
      if (m.type() === "error") fehler.push(`Konsole: ${m.text().slice(0, 200)}`);
    });

    await seite.goto(`${basis}/login`, { waitUntil: "networkidle0" });
    await seite.type('input[type="email"]', email);
    await seite.type('input[type="password"]', passwort);
    await Promise.all([seite.waitForNavigation({ waitUntil: "networkidle0", timeout: 30_000 }).catch(() => null), seite.click('button[type="submit"]')]);
    await seite.goto(`${basis}/akademie`, { waitUntil: "networkidle0" });
    if (await klicke(seite, /^Gerät anmelden$/)) await warte(2500);

    for (const id of ids) {
      fehler = [];
      const adresse = `${basis}/akademie/lektion/${encodeURIComponent(id)}`;
      await seite.goto(adresse, { waitUntil: "networkidle0" });
      const kennung = await seite.evaluate(() => document.querySelector("[data-lektion]")?.getAttribute("data-lektion") ?? "");
      lektionsname = kennung || id;
      console.log(`\n${lektionsname}${kennung ? "" : " — keine programmierte Lektion auf dieser Seite"}`);
      if (!kennung) {
        pruefe("die Seite zeigt eine programmierte Lektion", false, "Schalter aus, kein Zugang oder keine veröffentlichte Fassung");
        continue;
      }
      const l = ladeDatei(kennung);
      if (!l) {
        pruefe(`content/akademie/lektionen/${kennung}.json liegt vor und ist gültig`, false);
        continue;
      }
      const vorlage = await seite.evaluate(() => document.querySelector("[data-lektion]")?.getAttribute("data-vorlage") ?? "");
      pruefe(`Vorlage „${l.template}“ wie in der Datei`, vorlage === l.template, `auf der Seite: ${vorlage}`);

      // ——— Rahmen ———
      const rahmen = flach(await seite.evaluate(() => (document.querySelector("[data-lektion]") as HTMLElement).innerText));
      pruefe("der Rahmen zeigt Titel des Praxisfalls, Lernziele und den Hinweis „kein KI-Modell“", l.learningObjectives.every((z) => rahmen.includes(flach(z))) && rahmen.includes("rechnet kein KI-Modell") && (!l.practiceCase || rahmen.includes(l.practiceCase)));
      pruefe(`${l.sections.length} Abschnitte in der Navigation`, (await anzahl(seite, 'nav[aria-label="Abschnitte der Lektion"] button')) === l.sections.length);
      const buehne = l.sections.findIndex((s) => s.type === "stage");
      const oeffneBuehne = async () => {
        await seite.evaluate((n) => document.querySelectorAll<HTMLButtonElement>('nav[aria-label="Abschnitte der Lektion"] button')[n]?.click(), buehne);
        await warte(1000);
      };
      await oeffneBuehne();

      // ——— Bühne ———
      let nachNeuladen: (() => Promise<string | null>) | null = null;
      if (l.template === "workflow-lab") nachNeuladen = await pruefeWerkbank(seite, l);
      else if (l.template === "prompt-studio") nachNeuladen = await pruefeStudio(seite, l);
      else if (l.template === "motion") nachNeuladen = await pruefeBuehne(seite, l);
      else if (l.template === "prompt-test") nachNeuladen = await pruefePruefstand(seite, l);
      else if (l.template === "llm-explorer") nachNeuladen = await pruefeExplorer(seite, l);
      else if (l.template === "vorlagen") nachNeuladen = await pruefeVorlagen(seite, l);
      else if (l.template === "rechner") nachNeuladen = await pruefeRechnerlektion(seite, l);
      else if (l.template === "matrix") nachNeuladen = await pruefeMatrixlektion(seite, l);
      else if (l.template === "workspace") nachNeuladen = await pruefeMappenlektion(seite, l);
      else if (l.template === "szenario") nachNeuladen = await pruefeSzenariolektion(seite, l);
      else if (l.template === "datenlabor") nachNeuladen = l.content.tabellen.every((x) => x.auswahl) ? await pruefeVorauswahllektion(seite, l) : await pruefeDatenlaborlektion(seite, l);
      else if (l.template === "testlabor") nachNeuladen = await pruefeTestlaborlektion(seite, l);
      else if (l.template === "datenbank") nachNeuladen = await pruefeDatenbanklektion(seite, l);
      else if (l.template === "vergleich") nachNeuladen = await pruefeVergleichslektion(seite, l);

      // ——— Telefonbreite ———
      await seite.setViewport({ width: 390, height: 844 });
      await warte(400);
      pruefe("bei Telefonbreite rollt nichts seitlich", await keinQuerrollen(seite));
      await seite.setViewport({ width: 1440, height: 1000 });
      await warte(300);

      // ——— Speichern und Wiederkommen ———
      // Ohne zu warten: Die letzte Änderung ist noch nicht gespeichert, wenn die Seite neu geladen wird.
      // Sie muss trotzdem da sein — der Rahmen schickt sie beim Verlassen hinterher.
      if (nachNeuladen) {
        await seite.goto(adresse, { waitUntil: "networkidle0" });
        await warte(900);
        const offen = await seite.evaluate(() => document.querySelector('nav[aria-label="Abschnitte der Lektion"] [aria-current]')?.textContent ?? "");
        if (!flach(offen).includes(l.sections[buehne].title)) await oeffneBuehne();
        // Die Bühne lädt ihren Code nach. Geprüft wird erst, wenn sie da ist — sonst misst der Test die Ladezeit statt des Stands.
        await seite.waitForFunction(() => !document.querySelector("[data-laedt]"), { timeout: 10000 }).catch(() => {});
        await warte(200);
        const befund = await nachNeuladen();
        pruefe("nach dem Neuladen ist der Stand wieder da", befund === null, befund ?? "");
      }
      pruefe("keine Fehler in der Konsole", fehler.length === 0, fehler.slice(0, 3).join(" | "));
    }
  } finally {
    await browser.close();
  }

  console.log(`\n${bestanden} bestanden, ${durchgefallen.length} nicht bestanden`);
  if (durchgefallen.length > 0) console.log(durchgefallen.map((d) => `  ✗ ${d}`).join("\n"));
  return durchgefallen.length > 0 ? 1 : 0;
}

haupt(email, passwort).then(
  (code) => process.exit(code),
  (fehler) => {
    console.error(fehler);
    process.exit(1);
  }
);
