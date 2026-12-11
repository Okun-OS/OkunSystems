/**
 * Die Vorlagenbibliothek — die Rechnung.
 *
 * Eine Vorlagenkarte ist mehr als ein gespeicherter Prompt: Sie hat eine
 * Kennung, eine Kategorie, benannte Variablen mit Beispiel, eine Version
 * und einen Abnahmetest. Hier steht, was sich daran mit festen Regeln
 * prüfen und rechnen lässt — ob etwas fehlt, was sich zwischen zwei
 * Versionen geändert hat, wie die Karte als Datei aussieht.
 *
 * Ausgeführt wird nichts. Ob eine Vorlage ihren Abnahmetest besteht, zeigt
 * erst ein echtes Modell; die Karte hält fest, woran man es dann misst.
 */
import { alsText, offene, platzhalterIn, setzeEin, type Teil } from "../vorlage";

export const VORLAGEN_ENGINE = 1;
export const KARTEN_MAX = 12;
export const VERSIONEN_MAX = 10;

export type Variable = { name: string; beschreibung: string; beispiel: string };
export type Abnahme = { titel: string; werte: Record<string, string>; erwartung: string };
export type Version = { nr: number; text: string; notiz: string; am: string };
export type Karte = {
  id: string;
  kennung: string;
  titel: string;
  kategorie: string;
  zweck: string;
  variablen: Variable[];
  abnahme: Abnahme;
  /** Die letzte Version ist die gültige. */
  versionen: Version[];
};

export const aktuell = (k: Karte): Version => k.versionen[k.versionen.length - 1] ?? { nr: 1, text: "", notiz: "", am: "" };

export function leereKarte(id: string, kennung: string, kategorie: string, am: string): Karte {
  return { id, kennung, titel: "", kategorie, zweck: "", variablen: [], abnahme: { titel: "", werte: {}, erwartung: "" }, versionen: [{ nr: 1, text: "", notiz: "Erste Fassung", am }] };
}

/** Die nächste freie Kennung mit diesem Buchstaben: P-01, P-02 … */
export function naechsteKennung(karten: Karte[], buchstabe = "P"): string {
  const belegt = new Set(karten.map((k) => k.kennung));
  for (let n = 1; n < 100; n++) {
    const kennung = `${buchstabe}-${String(n).padStart(2, "0")}`;
    if (!belegt.has(kennung)) return kennung;
  }
  return `${buchstabe}-99`;
}

/**
 * Die Variablen einer Karte an ihren Text angleichen.
 *
 * Was im Text als {{Platzhalter}} steht, ist eine Variable — in der
 * Reihenfolge des Textes. Beschreibung und Beispiel bleiben erhalten, wenn
 * die Variable schon bekannt war; was nicht mehr im Text steht, fällt weg.
 */
export function gleicheVariablenAb(text: string, bisher: Variable[]): Variable[] {
  return platzhalterIn(text)
    .slice(0, 10)
    .map((name) => bisher.find((v) => v.name === name) ?? { name, beschreibung: "", beispiel: "" });
}

export function mitText(karte: Karte, text: string): Karte {
  const versionen = karte.versionen.map((v, i) => (i === karte.versionen.length - 1 ? { ...v, text } : v));
  const variablen = gleicheVariablenAb(text, karte.variablen);
  const namen = new Set(variablen.map((v) => v.name));
  const werte = Object.fromEntries(Object.entries(karte.abnahme.werte).filter(([k]) => namen.has(k)));
  return { ...karte, versionen, variablen, abnahme: { ...karte.abnahme, werte } };
}

/** Der Text mit eingesetzten Werten — was fehlt, bleibt als [Lücke] sichtbar. */
export function vorschau(text: string, werte: Record<string, string>): { teile: Teil[]; text: string; luecken: string[] } {
  const teile = setzeEin(text, werte);
  return { teile, text: alsText(teile), luecken: offene(teile) };
}

export const beispielwerte = (k: Karte): Record<string, string> => Object.fromEntries(k.variablen.map((v) => [v.name, v.beispiel]));

export type Hinweis = { art: "fehlt" | "rat"; feld: string; text: string };

/**
 * Was an einer Karte noch fehlt.
 *
 * „fehlt" ist, ohne das die Karte niemand anderes benutzen kann. „rat" ist
 * ein Hinweis, mit dem sie besser wird. Eine Note gibt es nicht.
 */
export function pruefeKarte(karte: Karte, alle: Karte[] = []): Hinweis[] {
  const h: Hinweis[] = [];
  const text = aktuell(karte).text;
  if (!/^[A-Z]{1,3}-\d{2}$/.test(karte.kennung.trim())) h.push({ art: "fehlt", feld: "kennung", text: "Die Kennung fehlt oder hat nicht die Form P-01. An ihr erkennt jeder dieselbe Vorlage wieder." });
  else if (alle.some((k) => k.id !== karte.id && k.kennung === karte.kennung)) h.push({ art: "fehlt", feld: "kennung", text: `Die Kennung ${karte.kennung} gibt es schon. Zwei Vorlagen mit derselben Kennung sind das Problem, das die Karte lösen soll.` });
  if (!karte.titel.trim()) h.push({ art: "fehlt", feld: "titel", text: "Der Titel fehlt: Wofür ist diese Vorlage, in fünf Wörtern?" });
  if (!karte.kategorie.trim()) h.push({ art: "fehlt", feld: "kategorie", text: "Die Kategorie fehlt. Ohne sie findet in drei Monaten niemand die Vorlage wieder." });
  if (!karte.zweck.trim()) h.push({ art: "fehlt", feld: "zweck", text: "Der Zweck fehlt: Wann nimmt man diese Vorlage — und wann nicht?" });
  if (!text.trim()) h.push({ art: "fehlt", feld: "text", text: "Der Prompt fehlt." });
  else if (karte.variablen.length === 0) h.push({ art: "rat", feld: "text", text: "Der Prompt hat keine {{Platzhalter}}. Dann ist er ein fertiger Text für genau einen Fall — eine Vorlage wird er erst, wenn das Wechselnde eine Variable ist." });
  for (const v of karte.variablen) {
    if (!v.beschreibung.trim()) h.push({ art: "fehlt", feld: `variable:${v.name}`, text: `Die Variable {{${v.name}}} hat keine Beschreibung: Was gehört dort hinein?` });
    if (!v.beispiel.trim()) h.push({ art: "rat", feld: `variable:${v.name}`, text: `Die Variable {{${v.name}}} hat kein Beispiel. Mit Beispiel sieht man sofort, wie ausführlich die Angabe sein soll.` });
  }
  if (!karte.abnahme.titel.trim() || !karte.abnahme.erwartung.trim()) {
    h.push({ art: "fehlt", feld: "abnahme", text: "Der Abnahmetest fehlt: ein Fall und woran man erkennt, dass die Vorlage ihn besteht. Ohne ihn lässt sich keine Änderung prüfen." });
  }
  return h;
}

export const istFertig = (karte: Karte, alle: Karte[] = []): boolean => pruefeKarte(karte, alle).every((x) => x.art !== "fehlt");

/**
 * Eine neue Version anlegen.
 *
 * Die alte bleibt stehen — das ist der Sinn. Ohne geänderten Text entsteht
 * keine Version; bei zu vielen fällt die älteste nach der ersten heraus,
 * die erste bleibt als Ausgangspunkt.
 */
export function neueVersion(karte: Karte, text: string, notiz: string, am: string): Karte {
  if (text.trim() === aktuell(karte).text.trim()) return karte;
  const nr = aktuell(karte).nr + 1;
  let versionen = [...karte.versionen, { nr, text, notiz: notiz.trim().slice(0, 200) || "Ohne Notiz", am }];
  if (versionen.length > VERSIONEN_MAX) versionen = [versionen[0], ...versionen.slice(versionen.length - (VERSIONEN_MAX - 1))];
  const variablen = gleicheVariablenAb(text, karte.variablen);
  const namen = new Set(variablen.map((v) => v.name));
  return { ...karte, versionen, variablen, abnahme: { ...karte.abnahme, werte: Object.fromEntries(Object.entries(karte.abnahme.werte).filter(([k]) => namen.has(k))) } };
}

/**
 * Eine neue Version beginnen, bevor etwas geändert wird.
 *
 * Die bisherige Version wird eingefroren; gearbeitet wird an einer Kopie mit der nächsten Nummer.
 * So bleibt stehen, was andere gerade benutzen.
 */
export function beginneVersion(karte: Karte, notiz: string, am: string): Karte {
  const jetzt = aktuell(karte);
  let versionen = [...karte.versionen, { nr: jetzt.nr + 1, text: jetzt.text, notiz: notiz.trim().slice(0, 200) || "Ohne Notiz", am }];
  if (versionen.length > VERSIONEN_MAX) versionen = [versionen[0], ...versionen.slice(versionen.length - (VERSIONEN_MAX - 1))];
  return { ...karte, versionen };
}

export type Stueck = { art: "gleich" | "neu" | "weg"; text: string };

/**
 * Was sich zwischen zwei Texten geändert hat — Wort für Wort.
 *
 * Gesucht wird die längste gemeinsame Wortfolge; alles andere ist entfernt
 * oder neu. Bei sehr langen Texten wird zeilenweise statt wortweise
 * verglichen, damit die Rechnung klein bleibt.
 */
export function unterschied(alt: string, neu: string): Stueck[] {
  const teile = (t: string): string[] => t.match(/\s+|[^\s]+/g) ?? [];
  let a = teile(alt);
  let b = teile(neu);
  if (a.length * b.length > 400_000) {
    a = alt.split(/(?<=\n)/);
    b = neu.split(/(?<=\n)/);
  }
  const n = a.length;
  const m = b.length;
  const l: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) l[i][j] = a[i] === b[j] ? l[i + 1][j + 1] + 1 : Math.max(l[i + 1][j], l[i][j + 1]);
  const aus: Stueck[] = [];
  const lege = (art: Stueck["art"], text: string) => {
    const letztes = aus[aus.length - 1];
    if (letztes && letztes.art === art) letztes.text += text;
    else aus.push({ art, text });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      lege("gleich", a[i++]);
      j++;
    } else if (l[i + 1][j] >= l[i][j + 1]) lege("weg", a[i++]);
    else lege("neu", b[j++]);
  }
  while (i < n) lege("weg", a[i++]);
  while (j < m) lege("neu", b[j++]);
  return aus;
}

/** Hat sich überhaupt etwas geändert — und wie viel? */
export function aenderungsumfang(stuecke: Stueck[]): { neu: number; weg: number } {
  const woerter = (t: string) => (t.trim() === "" ? 0 : t.trim().split(/\s+/).length);
  return { neu: stuecke.filter((s) => s.art === "neu").reduce((n, s) => n + woerter(s.text), 0), weg: stuecke.filter((s) => s.art === "weg").reduce((n, s) => n + woerter(s.text), 0) };
}

// ——— Lesen und Schreiben ———

const istObjekt = (x: unknown): x is Record<string, unknown> => Boolean(x) && typeof x === "object" && !Array.isArray(x);
const kurz = (x: unknown, max: number): string => (typeof x === "string" ? x.slice(0, max) : "");

/** Gespeicherte Karten lesen — Feld für Feld, nichts wird ungeprüft übernommen. */
export function leseKarten(roh: unknown): Karte[] {
  if (!Array.isArray(roh)) return [];
  const aus: Karte[] = [];
  for (const r of roh) {
    if (!istObjekt(r) || typeof r.id !== "string") continue;
    const versionen: Version[] = Array.isArray(r.versionen)
      ? r.versionen
          .filter(istObjekt)
          .slice(-VERSIONEN_MAX)
          .map((v, i) => ({ nr: typeof v.nr === "number" && Number.isFinite(v.nr) ? Math.max(1, Math.floor(v.nr)) : i + 1, text: kurz(v.text, 2000), notiz: kurz(v.notiz, 200), am: kurz(v.am, 30) }))
      : [];
    if (versionen.length === 0) versionen.push({ nr: 1, text: "", notiz: "Erste Fassung", am: "" });
    const variablen: Variable[] = Array.isArray(r.variablen)
      ? r.variablen
          .filter(istObjekt)
          .slice(0, 10)
          .map((v) => ({ name: kurz(v.name, 30), beschreibung: kurz(v.beschreibung, 160), beispiel: kurz(v.beispiel, 400) }))
          .filter((v) => /^[\p{L}\p{N}_-]{1,30}$/u.test(v.name))
      : [];
    const ab = istObjekt(r.abnahme) ? r.abnahme : {};
    const werte = istObjekt(ab.werte) ? Object.fromEntries(Object.entries(ab.werte).filter(([, v]) => typeof v === "string").slice(0, 10).map(([k, v]) => [k.slice(0, 30), (v as string).slice(0, 400)])) : {};
    aus.push({
      id: r.id.slice(0, 30),
      kennung: kurz(r.kennung, 8),
      titel: kurz(r.titel, 80),
      kategorie: kurz(r.kategorie, 40),
      zweck: kurz(r.zweck, 300),
      variablen,
      abnahme: { titel: kurz(ab.titel, 80), werte, erwartung: kurz(ab.erwartung, 300) },
      versionen,
    });
    if (aus.length >= KARTEN_MAX) break;
  }
  return aus;
}

const einzeilig = (t: string) => t.replace(/\|/g, "/").replace(/\s+/g, " ").trim();

/** Eine Karte als Markdown — so, wie sie in einem Wiki oder einem geteilten Ordner liegen kann. */
export function karteAlsMarkdown(k: Karte): string {
  const v = aktuell(k);
  const z = [
    `## ${k.kennung} · ${einzeilig(k.titel) || "Ohne Titel"}`,
    "",
    `- Kategorie: ${einzeilig(k.kategorie) || "—"}`,
    `- Version: v${v.nr}${v.am ? ` (${v.am.slice(0, 10)})` : ""}`,
    `- Zweck: ${einzeilig(k.zweck) || "—"}`,
    "",
    "### Prompt",
    "",
    "```",
    v.text.trim(),
    "```",
  ];
  if (k.variablen.length > 0) {
    z.push("", "### Variablen", "", "| Variable | Was hineingehört | Beispiel |", "| --- | --- | --- |");
    for (const x of k.variablen) z.push(`| \`{{${x.name}}}\` | ${einzeilig(x.beschreibung) || "—"} | ${einzeilig(x.beispiel) || "—"} |`);
    z.push("", "### Beispiel", "", "```", vorschau(v.text, beispielwerte(k)).text, "```");
  }
  z.push("", "### Abnahmetest", "", `- Fall: ${einzeilig(k.abnahme.titel) || "—"}`);
  for (const x of k.variablen) z.push(`  - \`{{${x.name}}}\`: ${einzeilig(k.abnahme.werte[x.name] ?? "") || "(leer)"}`);
  z.push(`- Bestanden, wenn: ${einzeilig(k.abnahme.erwartung) || "—"}`);
  if (k.versionen.length > 1) {
    z.push("", "### Versionen", "");
    for (const x of k.versionen) z.push(`- v${x.nr}${x.am ? ` (${x.am.slice(0, 10)})` : ""}: ${einzeilig(x.notiz) || "—"}`);
  }
  return z.join("\n");
}

export function alsMarkdown(karten: Karte[], titel: string): string {
  return [`# ${einzeilig(titel)}`, "", ...karten.flatMap((k) => [karteAlsMarkdown(k), ""]), "_Erstellt in der OKUN Academy. Die Vorlagen sind an keinem Modell getestet — der Abnahmetest sagt, woran man sie misst._", ""].join("\n");
}

export function alsJson(karten: Karte[], titel: string): string {
  return JSON.stringify(
    {
      art: "okun-vorlagen",
      schema: 1,
      titel,
      vorlagen: karten.map((k) => ({ kennung: k.kennung, titel: k.titel, kategorie: k.kategorie, zweck: k.zweck, version: aktuell(k).nr, prompt: aktuell(k).text, variablen: k.variablen, abnahme: k.abnahme, versionen: k.versionen })),
    },
    null,
    2
  );
}
