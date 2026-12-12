/**
 * Das Prompt Studio — die Rechnung.
 *
 * Ein Prompt wird hier aus Bausteinen gesetzt, mit Platzhaltern gefüllt,
 * mit einer anderen Fassung verglichen und exportiert. Ausgeführt wird er
 * nicht: Kein Modell antwortet, und nichts in diesem Studio tut so.
 *
 * Geprüft wird nur, was sich mit festen Regeln prüfen lässt — ob ein
 * Baustein da ist, ob ein Platzhalter offen ist, ob im Format eine Zahl
 * steht. Ob der Prompt gut ist, entscheidet das nicht.
 */
import { alsText, offene, platzhalterIn, setzeEin } from "../vorlage";

export const PROMPT_ENGINE = 1;
export const PROMPT_SCHEMA = 1;

export type Regelart = "zahl" | "ausschluss" | "frage";

export type Baustein = {
  key: string;
  label: string;
  /** Die Frage, die dieser Baustein beantwortet. */
  leitfrage: string;
  erklaerung: string;
  /** Feste Regeln, nach denen das Studio einen Hinweis gibt. */
  regeln?: { art: Regelart; hinweis: string }[];
};

export type Bausteinstand = Record<string, { an: boolean; text: string }>;

export function leererStand(bausteine: Baustein[]): Bausteinstand {
  return Object.fromEntries(bausteine.map((b) => [b.key, { an: false, text: "" }]));
}

export function standAus(bausteine: Baustein[], texte: Record<string, string | undefined>): Bausteinstand {
  return Object.fromEntries(bausteine.map((b) => [b.key, { an: Boolean(texte[b.key]?.trim()), text: texte[b.key] ?? "" }]));
}

export type Teilstueck = { key: string; label: string; text: string; luecken: string[] };

/**
 * Den Prompt aus den eingeschalteten Bausteinen setzen.
 *
 * In der Reihenfolge der Bausteine, je Baustein ein Absatz. Platzhalter
 * werden gefüllt; was offen bleibt, steht als [Lücke] im Text und in der
 * Liste — so kopiert niemand einen Prompt mit Löchern, ohne es zu sehen.
 */
export function setzeZusammen(
  bausteine: Baustein[],
  stand: Bausteinstand,
  variablen: Record<string, string> = {}
): { text: string; teile: Teilstueck[]; luecken: string[] } {
  const teile: Teilstueck[] = [];
  for (const b of bausteine) {
    const s = stand[b.key];
    if (!s?.an || !s.text.trim()) continue;
    const gesetzt = setzeEin(s.text, variablen);
    teile.push({ key: b.key, label: b.label, text: alsText(gesetzt), luecken: offene(gesetzt) });
  }
  return {
    text: teile.map((t) => t.text).join("\n"),
    teile,
    luecken: [...new Set(teile.flatMap((t) => t.luecken))],
  };
}

/** Welche Platzhalter in den eingeschalteten Bausteinen vorkommen. */
export function variablenIn(bausteine: Baustein[], stand: Bausteinstand): string[] {
  const namen: string[] = [];
  for (const b of bausteine) {
    const s = stand[b.key];
    if (!s?.an) continue;
    for (const n of platzhalterIn(s.text)) if (!namen.includes(n)) namen.push(n);
  }
  return namen;
}

export function woerter(text: string): number {
  return text.trim() === "" ? 0 : text.trim().split(/\s+/u).length;
}

const AUSSCHLUSS = /\b(kein|keine|keinen|keinem|keiner|nicht|ohne|nie|niemals|vermeide|verzichte|weder)\b/iu;

function regelTrifft(art: Regelart, text: string): boolean {
  if (art === "zahl") return /\d/u.test(text) || /\b(ein|eine|einen|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|zwölf|zwanzig|fünfzig|hundert)\b/iu.test(text);
  if (art === "ausschluss") return AUSSCHLUSS.test(text);
  return text.includes("?");
}

export type Hinweis = { art: "fehlt" | "luecke" | "regel"; key?: string; text: string };

/**
 * Was die festen Regeln zu einem Prompt sagen.
 *
 * Drei Arten von Hinweisen, keine Note: ein Baustein fehlt, ein Platzhalter
 * ist offen, eine Regel des Bausteins greift nicht. Die Regeln sind bewusst
 * grob — sie finden, was fehlt, nicht, was gut ist.
 */
export function pruefePrompt(bausteine: Baustein[], stand: Bausteinstand, variablen: Record<string, string> = {}): Hinweis[] {
  const hinweise: Hinweis[] = [];
  for (const b of bausteine) {
    const s = stand[b.key];
    if (!s?.an || !s.text.trim()) {
      hinweise.push({ art: "fehlt", key: b.key, text: `${b.label} fehlt. ${b.leitfrage}` });
      continue;
    }
    // Geprüft wird der Text, wie er hinausgeht: Eine Zahl kann auch aus einem Platzhalter kommen.
    const gefuellt = alsText(setzeEin(s.text, variablen));
    for (const r of b.regeln ?? []) {
      if (!regelTrifft(r.art, gefuellt)) hinweise.push({ art: "regel", key: b.key, text: r.hinweis });
    }
  }
  for (const name of setzeZusammen(bausteine, stand, variablen).luecken) {
    hinweise.push({ art: "luecke", text: `Der Platzhalter {{${name}}} ist noch leer.` });
  }
  return hinweise;
}

export type Unterschied = "gleich" | "neu" | "entfernt" | "geaendert";

/** Was sich von Fassung A zu Fassung B je Baustein geändert hat. */
export function unterschied(bausteine: Baustein[], a: Bausteinstand, b: Bausteinstand): Record<string, Unterschied> {
  const text = (s: Bausteinstand, key: string) => (s[key]?.an ? s[key].text.trim() : "");
  return Object.fromEntries(
    bausteine.map((x) => {
      const ta = text(a, x.key);
      const tb = text(b, x.key);
      return [x.key, ta === tb ? "gleich" : !ta ? "neu" : !tb ? "entfernt" : "geaendert"] as const;
    })
  );
}

export type Fassung = { id: string; name: string; stand: Bausteinstand; variablen: Record<string, string>; am: string };

export const FASSUNGEN_MAX = 12;

/** Eine Fassung ablegen. Die älteste fällt heraus, wenn es zu viele werden. */
export function mitFassung(fassungen: Fassung[], neu: Fassung): Fassung[] {
  return [...fassungen, neu].slice(-FASSUNGEN_MAX);
}

// ——— Export ———

export function alsMarkdown(titel: string, bausteine: Baustein[], stand: Bausteinstand, variablen: Record<string, string>): string {
  const { text, teile, luecken } = setzeZusammen(bausteine, stand, variablen);
  const zeilen = [`# ${titel}`, "", "## Prompt", "", "```", text, "```", "", "## Bausteine", ""];
  for (const b of bausteine) {
    const t = teile.find((x) => x.key === b.key);
    zeilen.push(`- **${b.label}:** ${t ? t.text.replace(/\n+/g, " ") : "— nicht gesetzt"}`);
  }
  if (luecken.length > 0) zeilen.push("", `Offene Platzhalter: ${luecken.map((l) => `{{${l}}}`).join(", ")}`);
  zeilen.push("", "_Erstellt im Prompt Studio der OKUN Academy. Nicht gegen ein Modell getestet._", "");
  return zeilen.join("\n");
}

export function alsJson(titel: string, bausteine: Baustein[], stand: Bausteinstand, variablen: Record<string, string>): string {
  return JSON.stringify(
    {
      art: "okun-prompt",
      schema: PROMPT_SCHEMA,
      titel,
      bausteine: bausteine.map((b) => ({ key: b.key, label: b.label, an: Boolean(stand[b.key]?.an), text: stand[b.key]?.text ?? "" })),
      variablen,
      prompt: setzeZusammen(bausteine, stand, variablen).text,
    },
    null,
    2
  );
}
