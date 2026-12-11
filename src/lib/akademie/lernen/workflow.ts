/**
 * Die Workflow-Engine der interaktiven Lektionen.
 *
 * Sie führt nichts aus, was die Welt verändert: Eine „Aktion" ist ein
 * Eintrag im Protokoll, kein Versand und kein Zugriff auf ein System. Alles
 * ist deterministisch — derselbe Ablauf mit demselben Testfall ergibt immer
 * dasselbe Protokoll, Schritt für Schritt nachvollziehbar.
 *
 * Bewusst nicht enthalten: Netzwerk, frei programmierbare Knoten, parallele
 * Zweige. Ein Ausgang führt zu genau einem nächsten Schritt.
 */
import { alsText, setzeEin } from "../vorlage";

export const WORKFLOW_ENGINE = 1;
export const WORKFLOW_SCHEMA = 1;
/** Mehr Schritte macht kein Lauf — eine Schleife endet hier statt nie. */
export const SCHRITTLIMIT = 50;
/** So lange wartet eine simulierte Aktion, bevor sie als fehlgeschlagen gilt. */
const TIMEOUT_MS = 2000;

export type Wert = string | number | boolean | null;
export type Daten = Record<string, Wert>;

export const KNOTENARTEN = ["trigger", "transform", "klassifikation", "bedingung", "aktion", "freigabe", "fehler"] as const;
export type Knotenart = (typeof KNOTENARTEN)[number];

export const KNOTENNAME: Record<Knotenart, string> = {
  trigger: "Auslöser",
  transform: "Daten zuordnen",
  klassifikation: "Einordnen",
  bedingung: "Bedingung",
  aktion: "Aktion",
  freigabe: "Freigabe",
  fehler: "Fehler abfangen",
};

/** Welche Ausgänge ein Knoten hat. Ein Fehler-Knoten ist ein Ende. */
export const AUSGAENGE: Record<Knotenart, readonly string[]> = {
  trigger: ["weiter"],
  transform: ["weiter"],
  klassifikation: ["weiter"],
  bedingung: ["ja", "nein"],
  aktion: ["weiter", "fehler"],
  freigabe: ["freigegeben", "abgelehnt"],
  fehler: [],
};

export const AUSGANGSNAME: Record<string, string> = {
  weiter: "weiter",
  ja: "ja",
  nein: "nein",
  fehler: "bei Fehler",
  freigegeben: "freigegeben",
  abgelehnt: "abgelehnt",
};

export const OPERATOREN = [
  "vorhanden",
  "fehlt",
  "gleich",
  "ungleich",
  "groesser",
  "groesser_gleich",
  "kleiner",
  "kleiner_gleich",
  "enthaelt",
] as const;
export type Operator = (typeof OPERATOREN)[number];

export const OPERATORNAME: Record<Operator, string> = {
  vorhanden: "ist ausgefüllt",
  fehlt: "ist leer",
  gleich: "ist gleich",
  ungleich: "ist ungleich",
  groesser: "ist größer als",
  groesser_gleich: "ist mindestens",
  kleiner: "ist kleiner als",
  kleiner_gleich: "ist höchstens",
  enthaelt: "enthält",
};

/** Diese Operatoren vergleichen mit nichts — sie schauen nur, ob etwas da ist. */
export const OHNE_WERT: readonly Operator[] = ["vorhanden", "fehlt"];

export type Zuordnung = {
  ziel: string;
  /** Ein Feldname — oder, mit `fest`, ein Text mit {{feld}}-Platzhaltern. */
  quelle: string;
  fest?: boolean;
};

export type Knoten = {
  id: string;
  art: Knotenart;
  titel: string;
  x: number;
  y: number;
  /** transform */
  zuordnungen?: Zuordnung[];
  /** bedingung */
  feld?: string;
  operator?: Operator;
  wert?: string;
  /** aktion: Schlüssel aus dem Katalog des Szenarios */
  aktion?: string;
  /** aktion: höchstens einmal je Wert dieses Feldes — schützt vor doppelter Ausführung */
  einmalJe?: string;
  /** aktion: so oft wird nach einer Zeitüberschreitung neu versucht */
  wiederholungen?: number;
  /** klassifikation: in welches Feld das Ergebnis geschrieben wird */
  zielfeld?: string;
  /** freigabe: wer freigibt */
  wer?: string;
};

export type Kante = { id: string; von: string; ausgang: string; nach: string };
export type Workflow = { schema: number; knoten: Knoten[]; kanten: Kante[] };

export type Feld = { key: string; label: string; art: "text" | "zahl" };
export type Aktionsart = {
  key: string;
  label: string;
  /** Ohne diese Felder schlägt die Aktion fehl. */
  pflicht: string[];
  /** Was die Aktion im Protokoll hinterlässt, mit {{feld}}-Platzhaltern. */
  ergebnis: string;
};
export type Szenario = { felder: Feld[]; aktionen: Aktionsart[] };

export type Testfall = {
  id: string;
  titel: string;
  beschreibung?: string;
  /** Was der Auslöser liefert. */
  daten: Daten;
  /** Vorbereitetes Ergebnis für „Einordnen" — kein Modell rechnet zur Laufzeit. */
  vorbereitet?: { kategorie?: string; sicherheit?: number };
  /** Vorbereitete Entscheidung für eine Freigabe. */
  freigabe?: "freigegeben" | "abgelehnt";
  /** Eine Aktion antwortet die ersten Male nicht. */
  stoerung?: { aktion: string; fehlversuche: number };
};

// ——— Werte lesen ———

export function istLeer(w: Wert | undefined): boolean {
  return w === null || w === undefined || (typeof w === "string" && w.trim() === "");
}

function alsZahl(w: Wert | undefined): number | null {
  if (typeof w === "number") return Number.isFinite(w) ? w : null;
  if (typeof w !== "string" || w.trim() === "") return null;
  const n = Number(w.trim().replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function zeige(w: Wert | undefined): string {
  if (istLeer(w)) return "leer";
  return typeof w === "string" ? `„${w}“` : String(w);
}

function feldname(szenario: Szenario, key: string): string {
  return szenario.felder.find((f) => f.key === key)?.label ?? key;
}

function alsTexte(daten: Daten): Record<string, string> {
  return Object.fromEntries(Object.entries(daten).map(([k, v]) => [k, istLeer(v) ? "" : String(v)]));
}

// ——— Bedingungen ———

/**
 * Eine Bedingung auswerten — mit der Begründung, die im Protokoll steht.
 *
 * Ein leeres Feld erfüllt keinen Vergleich: „Plätze größer als 10" ist bei
 * fehlender Platzzahl nicht wahr und nicht falsch, sondern nicht prüfbar.
 * Die Engine entscheidet dann für „nein" und sagt es dazu.
 */
export function werteBedingungAus(
  daten: Daten,
  feld: string,
  operator: Operator,
  wert: string,
  szenario: Szenario
): { erfuellt: boolean; begruendung: string } {
  const name = feldname(szenario, feld);
  const ist = daten[feld];
  const op = OPERATORNAME[operator];

  if (operator === "vorhanden" || operator === "fehlt") {
    const da = !istLeer(ist);
    const erfuellt = operator === "vorhanden" ? da : !da;
    return { erfuellt, begruendung: da ? `${name} ist ausgefüllt: ${zeige(ist)}.` : `${name} ist leer.` };
  }

  if (istLeer(ist)) {
    return { erfuellt: false, begruendung: `${name} ist leer — „${op} ${wert}“ lässt sich nicht prüfen. Das Ergebnis ist nein.` };
  }

  if (operator === "enthaelt") {
    const erfuellt = String(ist).toLowerCase().includes(wert.trim().toLowerCase());
    return { erfuellt, begruendung: `${name} ${zeige(ist)} enthält „${wert}“ ${erfuellt ? "" : "nicht"}`.trim() + "." };
  }

  const a = alsZahl(ist);
  const b = alsZahl(wert);

  if (operator === "gleich" || operator === "ungleich") {
    const gleich = a !== null && b !== null ? a === b : String(ist).trim().toLowerCase() === wert.trim().toLowerCase();
    const erfuellt = operator === "gleich" ? gleich : !gleich;
    return { erfuellt, begruendung: `${name} ist ${zeige(ist)}, verglichen mit „${wert}“: ${gleich ? "gleich" : "nicht gleich"}.` };
  }

  if (a === null || b === null) {
    return {
      erfuellt: false,
      begruendung: `${a === null ? `${name} ${zeige(ist)}` : `Der Vergleichswert „${wert}“`} ist keine Zahl — „${op}“ lässt sich nicht prüfen. Das Ergebnis ist nein.`,
    };
  }
  const erfuellt =
    operator === "groesser" ? a > b : operator === "groesser_gleich" ? a >= b : operator === "kleiner" ? a < b : a <= b;
  const zeichen = { groesser: ">", groesser_gleich: "≥", kleiner: "<", kleiner_gleich: "≤" }[operator];
  return { erfuellt, begruendung: `${name}: ${a} ${zeichen} ${b} ist ${erfuellt ? "wahr" : "falsch"}.` };
}

// ——— Prüfen ———

export type Befund = { art: "fehler" | "hinweis"; text: string; knotenId?: string; kanteId?: string };

function nachfolger(w: Workflow, id: string): string[] {
  return w.kanten.filter((k) => k.von === id).map((k) => k.nach);
}

/** Führt von `start` ein Weg zu `ziel`? */
export function erreicht(w: Workflow, start: string, ziel: string): boolean {
  const gesehen = new Set<string>();
  const offen = [start];
  while (offen.length > 0) {
    const id = offen.pop() as string;
    if (id === ziel) return true;
    if (gesehen.has(id)) continue;
    gesehen.add(id);
    offen.push(...nachfolger(w, id));
  }
  return false;
}

/**
 * Darf diese Verbindung gezogen werden?
 *
 * Der Editor fragt vor jedem Verbinden — so entsteht ein ungültiger Ablauf
 * gar nicht erst, und der Grund steht da, statt dass die Linie stumm
 * zurückspringt.
 */
export function kanteErlaubt(w: Workflow, von: string, ausgang: string, nach: string): { ok: true } | { ok: false; grund: string } {
  const a = w.knoten.find((k) => k.id === von);
  const b = w.knoten.find((k) => k.id === nach);
  if (!a || !b) return { ok: false, grund: "Einer der beiden Schritte existiert nicht." };
  if (!AUSGAENGE[a.art].includes(ausgang)) return { ok: false, grund: `„${a.titel}“ hat keinen Ausgang „${ausgang}“.` };
  if (von === nach) return { ok: false, grund: "Ein Schritt kann nicht auf sich selbst zeigen." };
  if (b.art === "trigger") return { ok: false, grund: "Ein Auslöser steht am Anfang — zu ihm führt nichts hin." };
  if (erreicht(w, nach, von)) return { ok: false, grund: "Das ergäbe einen Kreis: Der Ablauf käme wieder hier vorbei und würde nie enden." };
  return { ok: true };
}

export function pruefeWorkflow(w: Workflow, szenario: Szenario): Befund[] {
  const befunde: Befund[] = [];
  const nachId = new Map<string, Knoten>();
  for (const k of w.knoten) {
    if (nachId.has(k.id)) befunde.push({ art: "fehler", text: `Die Kennung „${k.id}“ gibt es zweimal.`, knotenId: k.id });
    nachId.set(k.id, k);
  }

  const ausloeser = w.knoten.filter((k) => k.art === "trigger");
  if (ausloeser.length === 0) befunde.push({ art: "fehler", text: "Es fehlt ein Auslöser — ohne ihn beginnt nichts." });
  if (ausloeser.length > 1) befunde.push({ art: "fehler", text: "Es gibt mehrere Auslöser. Dieser Editor kennt genau einen Anfang." });

  const belegt = new Set<string>();
  for (const kante of w.kanten) {
    const a = nachId.get(kante.von);
    const b = nachId.get(kante.nach);
    if (!a || !b) {
      befunde.push({ art: "fehler", text: "Eine Verbindung zeigt auf einen Schritt, den es nicht gibt.", kanteId: kante.id });
      continue;
    }
    if (!AUSGAENGE[a.art].includes(kante.ausgang)) {
      befunde.push({ art: "fehler", text: `„${a.titel}“ hat keinen Ausgang „${kante.ausgang}“.`, kanteId: kante.id });
    }
    if (b.art === "trigger") befunde.push({ art: "fehler", text: "Zu einem Auslöser führt keine Verbindung.", kanteId: kante.id });
    if (kante.von === kante.nach) befunde.push({ art: "fehler", text: `„${a.titel}“ zeigt auf sich selbst.`, kanteId: kante.id });
    const port = `${kante.von}:${kante.ausgang}`;
    if (belegt.has(port)) {
      befunde.push({ art: "fehler", text: `Der Ausgang „${AUSGANGSNAME[kante.ausgang] ?? kante.ausgang}“ von „${a.titel}“ führt an zwei Stellen. Ein Ausgang führt zu genau einem Schritt.`, kanteId: kante.id });
    }
    belegt.add(port);
  }

  // Kreise: Tiefensuche mit drei Farben.
  const farbe = new Map<string, 0 | 1 | 2>();
  let kreis: string | null = null;
  const besuche = (id: string, weg: string[]) => {
    if (kreis) return;
    farbe.set(id, 1);
    for (const n of nachfolger(w, id)) {
      if (!nachId.has(n)) continue;
      if (farbe.get(n) === 1) {
        const ab = weg.indexOf(n);
        kreis = [...weg.slice(ab), n].map((x) => nachId.get(x)?.titel ?? x).join(" → ");
        return;
      }
      if (!farbe.get(n)) besuche(n, [...weg, n]);
    }
    farbe.set(id, 2);
  };
  for (const k of w.knoten) if (!farbe.get(k.id)) besuche(k.id, [k.id]);
  if (kreis) befunde.push({ art: "fehler", text: `Der Ablauf läuft im Kreis: ${kreis}.` });

  for (const k of w.knoten) {
    if (k.art === "bedingung") {
      if (!k.feld || !k.operator) befunde.push({ art: "fehler", text: `„${k.titel}“ prüft noch nichts: Feld und Vergleich fehlen.`, knotenId: k.id });
      else if (!OHNE_WERT.includes(k.operator) && !(k.wert ?? "").trim()) {
        befunde.push({ art: "fehler", text: `„${k.titel}“ braucht einen Vergleichswert.`, knotenId: k.id });
      }
    }
    if (k.art === "aktion") {
      if (!k.aktion) befunde.push({ art: "fehler", text: `„${k.titel}“ weiß noch nicht, was zu tun ist.`, knotenId: k.id });
      else if (!szenario.aktionen.some((a) => a.key === k.aktion)) {
        befunde.push({ art: "fehler", text: `„${k.titel}“ nennt eine Aktion, die es hier nicht gibt.`, knotenId: k.id });
      }
    }
    if (k.art === "transform" && (k.zuordnungen ?? []).some((z) => !z.ziel.trim())) {
      befunde.push({ art: "fehler", text: `In „${k.titel}“ hat eine Zuordnung kein Zielfeld.`, knotenId: k.id });
    }
  }

  // Was vom Auslöser aus nie erreicht wird, läuft nie.
  if (ausloeser.length === 1) {
    for (const k of w.knoten) {
      if (k.art !== "trigger" && !erreicht(w, ausloeser[0].id, k.id)) {
        befunde.push({ art: "hinweis", text: `„${k.titel}“ ist mit nichts verbunden und wird nie erreicht.`, knotenId: k.id });
      }
    }
  }
  return befunde;
}

// ——— Ausführen ———

export type Schritt = {
  nr: number;
  knotenId: string;
  art: Knotenart;
  titel: string;
  eingang: Daten;
  ausgang: Daten;
  /** Über welchen Ausgang es weiterging — null am Ende. */
  ausgangsport: string | null;
  kanteId: string | null;
  status: "ok" | "fehler" | "uebersprungen" | "wartet";
  meldung: string;
  begruendung?: string;
  /** Simulierte Dauer — eine Größenordnung, keine Messung. */
  dauerMs: number;
  versuche?: number;
};

export type Ausgefuehrt = { knotenId: string; aktion: string; label: string; ergebnis: string; schluessel: string | null };

export type Laufende = "fertig" | "ohne_aktion" | "fehler" | "abgefangen" | "wartet" | "schrittlimit";

export type Lauf = {
  testfallId: string;
  schritte: Schritt[];
  ende: Laufende;
  endeText: string;
  aktionen: Ausgefuehrt[];
  dauerMs: number;
};

export type Laufoptionen = {
  /** Was in früheren Läufen schon ausgeführt wurde — für „höchstens einmal". */
  gedaechtnis?: Set<string>;
  /** Entscheidungen für Freigaben, je Knoten. */
  entscheidungen?: Record<string, "freigegeben" | "abgelehnt">;
};

/**
 * Einen Testfall durch den Ablauf schicken.
 *
 * Prüft den Ablauf nicht selbst — das tut `pruefeWorkflow` vorher. Gegen
 * einen Kreis, der trotzdem hier ankommt, schützt das Schrittlimit.
 */
export function fuehreAus(w: Workflow, testfall: Testfall, szenario: Szenario, optionen: Laufoptionen = {}): Lauf {
  const gedaechtnis = optionen.gedaechtnis ?? new Set<string>();
  const schritte: Schritt[] = [];
  const aktionen: Ausgefuehrt[] = [];
  const fertig = (ende: Laufende, endeText: string): Lauf => ({
    testfallId: testfall.id,
    schritte,
    ende,
    endeText,
    aktionen,
    dauerMs: schritte.reduce((s, x) => s + x.dauerMs, 0),
  });

  const start = w.knoten.find((k) => k.art === "trigger");
  if (!start) return fertig("fehler", "Es gibt keinen Auslöser.");

  let knoten: Knoten | undefined = start;
  let daten: Daten = {};
  let letzterFehler: string | null = null;

  while (knoten) {
    if (schritte.length >= SCHRITTLIMIT) {
      return fertig("schrittlimit", `Nach ${SCHRITTLIMIT} Schritten abgebrochen — der Ablauf dreht sich im Kreis.`);
    }
    const k: Knoten = knoten;
    const eingang: Daten = { ...daten };
    let port: string | null = null;
    let status: Schritt["status"] = "ok";
    let meldung = "";
    let begruendung: string | undefined;
    let dauerMs = 0;
    let versuche: number | undefined;

    if (k.art === "trigger") {
      daten = { ...testfall.daten };
      meldung = `Ausgelöst: ${testfall.titel}.`;
      port = "weiter";
    } else if (k.art === "transform") {
      const leer: string[] = [];
      const neu: Daten = { ...daten };
      for (const z of k.zuordnungen ?? []) {
        if (!z.ziel.trim()) continue;
        if (z.fest) {
          neu[z.ziel] = alsText(setzeEin(z.quelle, alsTexte(daten))) || null;
        } else {
          const w0 = daten[z.quelle];
          neu[z.ziel] = istLeer(w0) ? null : (w0 as Wert);
          if (istLeer(w0)) leer.push(`${feldname(szenario, z.ziel)} (aus ${z.quelle || "—"})`);
        }
      }
      daten = neu;
      const n = (k.zuordnungen ?? []).filter((z) => z.ziel.trim()).length;
      meldung = n === 0 ? "Nichts zugeordnet — die Daten gehen unverändert weiter." : `${n} ${n === 1 ? "Feld" : "Felder"} zugeordnet.`;
      if (leer.length > 0) begruendung = `Leer geblieben: ${leer.join(", ")}. Die Quelle hatte dort keinen Wert.`;
      dauerMs = 4;
      port = "weiter";
    } else if (k.art === "klassifikation") {
      const ziel = k.zielfeld?.trim() || "kategorie";
      const kat = testfall.vorbereitet?.kategorie;
      daten = { ...daten, [ziel]: kat ?? "unbekannt" };
      const s = testfall.vorbereitet?.sicherheit;
      meldung = kat
        ? `Eingeordnet als „${kat}“${typeof s === "number" ? ` (Sicherheit ${s.toFixed(2).replace(".", ",")})` : ""}.`
        : "Für diesen Testfall liegt keine Einordnung vor — eingetragen wird „unbekannt“.";
      begruendung = "Vorbereitetes Ergebnis: In dieser Übung rechnet kein Modell.";
      dauerMs = 380;
      port = "weiter";
    } else if (k.art === "bedingung") {
      const erg = werteBedingungAus(daten, k.feld ?? "", k.operator ?? "vorhanden", k.wert ?? "", szenario);
      port = erg.erfuellt ? "ja" : "nein";
      meldung = `${feldname(szenario, k.feld ?? "")} ${OPERATORNAME[k.operator ?? "vorhanden"]}${OHNE_WERT.includes(k.operator ?? "vorhanden") ? "" : ` ${k.wert ?? ""}`}? ${erg.erfuellt ? "Ja." : "Nein."}`;
      begruendung = erg.begruendung;
      dauerMs = 1;
    } else if (k.art === "aktion") {
      const art = szenario.aktionen.find((a) => a.key === k.aktion);
      dauerMs = 160;
      if (!art) {
        status = "fehler";
        meldung = "Diese Aktion ist nicht eingerichtet.";
        port = "fehler";
      } else {
        const schluessel = k.einmalJe && !istLeer(daten[k.einmalJe]) ? `${art.key}:${String(daten[k.einmalJe])}` : null;
        const fehlt = art.pflicht.filter((f) => istLeer(daten[f]));
        if (schluessel && gedaechtnis.has(schluessel)) {
          status = "uebersprungen";
          meldung = `${art.label}: für ${zeige(daten[k.einmalJe as string])} schon erledigt — kein zweites Mal.`;
          begruendung = "Dieselbe Anfrage kam ein zweites Mal an. Die Aktion merkt sich, was sie schon getan hat.";
          dauerMs = 2;
          port = "weiter";
        } else if (fehlt.length > 0) {
          status = "fehler";
          meldung = `${art.label} schlägt fehl: ${fehlt.length === 1 ? "Pflichtfeld" : "Pflichtfelder"} ${fehlt.map((f) => `„${feldname(szenario, f)}“`).join(", ")} ${fehlt.length === 1 ? "fehlt" : "fehlen"}.`;
          port = "fehler";
        } else {
          const stoert = testfall.stoerung?.aktion === art.key ? testfall.stoerung.fehlversuche : 0;
          const erlaubt = 1 + Math.max(0, Math.floor(k.wiederholungen ?? 0));
          if (stoert >= erlaubt) {
            status = "fehler";
            versuche = erlaubt;
            dauerMs = erlaubt * TIMEOUT_MS;
            meldung = `${art.label}: keine Antwort nach ${erlaubt} ${erlaubt === 1 ? "Versuch" : "Versuchen"} (Zeitüberschreitung).`;
            port = "fehler";
          } else {
            versuche = stoert + 1;
            dauerMs = stoert * TIMEOUT_MS + 160;
            const ergebnis = alsText(setzeEin(art.ergebnis, alsTexte(daten)));
            aktionen.push({ knotenId: k.id, aktion: art.key, label: art.label, ergebnis, schluessel });
            if (schluessel) gedaechtnis.add(schluessel);
            meldung = `${art.label} — simuliert, nichts wurde verschickt.`;
            begruendung = stoert > 0 ? `${stoert} ${stoert === 1 ? "Versuch" : "Versuche"} ohne Antwort, dann gelungen. ${ergebnis}` : ergebnis;
            port = "weiter";
          }
        }
      }
      if (status === "fehler") letzterFehler = meldung;
    } else if (k.art === "freigabe") {
      const entscheidung = optionen.entscheidungen?.[k.id] ?? testfall.freigabe;
      if (!entscheidung) {
        schritte.push({ nr: schritte.length + 1, knotenId: k.id, art: k.art, titel: k.titel, eingang, ausgang: { ...daten }, ausgangsport: null, kanteId: null, status: "wartet", meldung: `Wartet auf die Freigabe${k.wer ? ` durch ${k.wer}` : ""}.`, dauerMs: 0 });
        return fertig("wartet", `Der Lauf hält an: ${k.wer || "Ein Mensch"} muss entscheiden.`);
      }
      port = entscheidung;
      meldung = `${k.wer || "Ein Mensch"} hat ${entscheidung === "freigegeben" ? "freigegeben" : "abgelehnt"}.`;
      begruendung = "Vorbereitete Entscheidung des Testfalls.";
    } else {
      // Fehler abfangen: ein Ende, an dem jemand Bescheid weiß.
      schritte.push({ nr: schritte.length + 1, knotenId: k.id, art: k.art, titel: k.titel, eingang, ausgang: { ...daten }, ausgangsport: null, kanteId: null, status: "ok", meldung: `Abgefangen: ${letzterFehler ?? "ein Fehler"}`, dauerMs: 2 });
      return fertig("abgefangen", "Ein Fehler ist aufgetreten und wurde abgefangen — jemand erfährt davon.");
    }

    const kante: Kante | undefined = port ? w.kanten.find((x) => x.von === k.id && x.ausgang === port) : undefined;
    schritte.push({ nr: schritte.length + 1, knotenId: k.id, art: k.art, titel: k.titel, eingang, ausgang: { ...daten }, ausgangsport: port, kanteId: kante?.id ?? null, status, meldung, begruendung, dauerMs, versuche });

    if (!kante) {
      if (status === "fehler") return fertig("fehler", `Abgebrochen: ${meldung} Niemand fängt den Fehler ab.`);
      if (aktionen.length > 0) return fertig("fertig", "Der Lauf ist durch.");
      // Eine Dublette, die nichts mehr auslöst, ist ein gutes Ende — kein leeres.
      return schritte.some((x) => x.status === "uebersprungen")
        ? fertig("fertig", "Der Lauf ist durch, ohne etwas doppelt auszulösen: Diese Anfrage war schon erledigt.")
        : fertig("ohne_aktion", "Der Lauf endet hier, ohne dass etwas ausgelöst wurde.");
    }
    knoten = w.knoten.find((x) => x.id === kante.nach);
  }
  return fertig("fehler", "Eine Verbindung führt ins Leere.");
}

/** Mehrere Testfälle nacheinander — mit gemeinsamem Gedächtnis, damit eine Dublette als solche auffällt. */
export function fuehreAlleAus(w: Workflow, testfaelle: Testfall[], szenario: Szenario): Lauf[] {
  const gedaechtnis = new Set<string>();
  return testfaelle.map((t) => fuehreAus(w, t, szenario, { gedaechtnis }));
}

/** Die letzte tatsächlich ausgeführte Aktion eines Laufs — das, woran man sein Ergebnis misst. */
export function ergebnisVon(lauf: Lauf): string {
  if (lauf.ende === "fehler" || lauf.ende === "schrittlimit") return "fehler";
  if (lauf.ende === "abgefangen") return "abgefangen";
  if (lauf.ende === "wartet") return "wartet";
  if (lauf.aktionen.length === 0 && lauf.schritte.some((x) => x.status === "uebersprungen")) return "schon_erledigt";
  return lauf.aktionen.at(-1)?.aktion ?? "nichts";
}

export type Erwartung = { testfall: string; ergebnis: string };

/** Trifft der Ablauf, was die Aufgabe verlangt? Je Testfall eine Antwort. */
export function gleicheAb(laeufe: Lauf[], erwartet: Erwartung[]): { testfall: string; erwartet: string; ist: string; trifft: boolean }[] {
  return erwartet.map((e) => {
    const lauf = laeufe.find((l) => l.testfallId === e.testfall);
    const ist = lauf ? ergebnisVon(lauf) : "nichts";
    return { testfall: e.testfall, erwartet: e.ergebnis, ist, trifft: ist === e.ergebnis };
  });
}

// ——— Bearbeiten ———

export function neueKennung(w: Workflow, art: Knotenart): string {
  const kurz = { trigger: "t", transform: "z", klassifikation: "e", bedingung: "b", aktion: "a", freigabe: "f", fehler: "x" }[art];
  let n = 1;
  while (w.knoten.some((k) => k.id === `${kurz}${n}`)) n++;
  return `${kurz}${n}`;
}

/** Eine Verbindung ziehen. Was am selben Ausgang hing, wird ersetzt. */
export function mitKante(w: Workflow, von: string, ausgang: string, nach: string): Workflow {
  const kanten = w.kanten.filter((k) => !(k.von === von && k.ausgang === ausgang));
  return { ...w, kanten: [...kanten, { id: `${von}-${ausgang}-${nach}`, von, ausgang, nach }] };
}

export function ohneKante(w: Workflow, kanteId: string): Workflow {
  return { ...w, kanten: w.kanten.filter((k) => k.id !== kanteId) };
}

export function ohneKnoten(w: Workflow, id: string): Workflow {
  return { ...w, knoten: w.knoten.filter((k) => k.id !== id), kanten: w.kanten.filter((k) => k.von !== id && k.nach !== id) };
}

export function mitKnoten(w: Workflow, id: string, teil: Partial<Knoten>): Workflow {
  return { ...w, knoten: w.knoten.map((k) => (k.id === id ? { ...k, ...teil } : k)) };
}

/**
 * Die Schritte in Lesereihenfolge — für die Listenansicht.
 *
 * Vom Auslöser aus der Reihe nach, jeder Schritt einmal; was nicht
 * verbunden ist, steht am Ende.
 */
export function inReihenfolge(w: Workflow): Knoten[] {
  const reihe: Knoten[] = [];
  const gesehen = new Set<string>();
  const gehe = (id: string) => {
    if (gesehen.has(id)) return;
    const k = w.knoten.find((x) => x.id === id);
    if (!k) return;
    gesehen.add(id);
    reihe.push(k);
    for (const port of AUSGAENGE[k.art]) {
      const kante = w.kanten.find((x) => x.von === id && x.ausgang === port);
      if (kante) gehe(kante.nach);
    }
  };
  const start = w.knoten.find((k) => k.art === "trigger");
  if (start) gehe(start.id);
  for (const k of w.knoten) gehe(k.id);
  return reihe;
}

// ——— Export und Import ———

export function alsExport(w: Workflow, titel: string): string {
  return JSON.stringify({ art: "okun-workflow", schema: WORKFLOW_SCHEMA, titel, knoten: w.knoten, kanten: w.kanten }, null, 2);
}

const istText = (x: unknown): x is string => typeof x === "string";

/**
 * Einen exportierten Ablauf wieder einlesen.
 *
 * Streng: Was nicht genau so aussieht wie ein Export dieses Editors, wird
 * abgewiesen — mit dem Grund. Nichts aus der Datei wird ausgeführt; sie
 * beschreibt nur Kästen und Linien.
 */
export function leseImport(text: string): { workflow: Workflow } | { fehler: string } {
  let roh: unknown;
  try {
    roh = JSON.parse(text);
  } catch {
    return { fehler: "Das ist keine gültige JSON-Datei." };
  }
  if (!roh || typeof roh !== "object") return { fehler: "Die Datei enthält keinen Ablauf." };
  const o = roh as Record<string, unknown>;
  if (o.art !== "okun-workflow") return { fehler: "Die Datei stammt nicht aus diesem Editor." };
  if (o.schema !== WORKFLOW_SCHEMA) return { fehler: `Die Datei hat Schema ${String(o.schema)}, erwartet wird ${WORKFLOW_SCHEMA}.` };
  if (!Array.isArray(o.knoten) || !Array.isArray(o.kanten)) return { fehler: "Schritte oder Verbindungen fehlen." };
  if (o.knoten.length > 40 || o.kanten.length > 80) return { fehler: "Der Ablauf ist größer, als dieser Editor fasst." };

  const knoten: Knoten[] = [];
  for (const r of o.knoten as Record<string, unknown>[]) {
    if (!r || !istText(r.id) || !istText(r.titel) || !KNOTENARTEN.includes(r.art as Knotenart)) return { fehler: "Ein Schritt ist unvollständig oder von unbekannter Art." };
    const k: Knoten = {
      id: r.id.slice(0, 24),
      art: r.art as Knotenart,
      titel: r.titel.slice(0, 80),
      x: Number.isFinite(r.x) ? Math.max(0, Math.min(2000, Number(r.x))) : 0,
      y: Number.isFinite(r.y) ? Math.max(0, Math.min(1400, Number(r.y))) : 0,
    };
    if (istText(r.feld)) k.feld = r.feld.slice(0, 40);
    if (OPERATOREN.includes(r.operator as Operator)) k.operator = r.operator as Operator;
    if (istText(r.wert)) k.wert = r.wert.slice(0, 80);
    if (istText(r.aktion)) k.aktion = r.aktion.slice(0, 40);
    if (istText(r.einmalJe)) k.einmalJe = r.einmalJe.slice(0, 40);
    if (istText(r.zielfeld)) k.zielfeld = r.zielfeld.slice(0, 40);
    if (istText(r.wer)) k.wer = r.wer.slice(0, 60);
    if (Number.isFinite(r.wiederholungen)) k.wiederholungen = Math.max(0, Math.min(5, Math.floor(Number(r.wiederholungen))));
    if (Array.isArray(r.zuordnungen)) {
      k.zuordnungen = (r.zuordnungen as Record<string, unknown>[])
        .filter((z) => z && istText(z.ziel) && istText(z.quelle))
        .slice(0, 12)
        .map((z) => ({ ziel: (z.ziel as string).slice(0, 40), quelle: (z.quelle as string).slice(0, 200), ...(z.fest === true ? { fest: true } : {}) }));
    }
    knoten.push(k);
  }
  const kanten: Kante[] = [];
  for (const r of o.kanten as Record<string, unknown>[]) {
    if (!r || !istText(r.von) || !istText(r.nach) || !istText(r.ausgang)) return { fehler: "Eine Verbindung ist unvollständig." };
    kanten.push({ id: `${r.von}-${r.ausgang}-${r.nach}`, von: r.von, ausgang: r.ausgang, nach: r.nach });
  }
  return { workflow: { schema: WORKFLOW_SCHEMA, knoten, kanten } };
}
