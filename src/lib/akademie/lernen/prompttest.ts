/**
 * Der Prüfstand für Prompts — die Rechnung.
 *
 * Mehrere Fassungen eines Prompts, mehrere Testfälle, je Paar eine
 * vorbereitete Ausgabe. Wer hier arbeitet, urteilt selbst: besteht oder
 * besteht nicht. Gerechnet wird nur, was sich zählen lässt — wie viele Fälle
 * eine Fassung besteht und welche sie gegenüber ihrer Vorgängerin verliert.
 *
 * Kein Modell antwortet. Die Ausgaben stehen in der Lektionsdatei, mit
 * Herkunft; eigene Testfälle haben deshalb keine Ausgabe, sondern eine
 * Erwartung — zum Mitnehmen an ein echtes Modell.
 */
export const PROMPTTEST_ENGINE = 1;

export type Variante = { id: string; name: string; prompt: string; aenderung?: string };
export type Testfall = { id: string; titel: string; eingabe: string; erwartet: string; warum?: string };
export type Ausgabe = { variante: string; fall: string; text: string; besteht: boolean; begruendung: string };
export type EigenerFall = { id: string; eingabe: string; erwartet: string };

/** Das eigene Urteil je Paar: true besteht, false besteht nicht, fehlt = noch nicht beurteilt. */
export type Urteile = Record<string, boolean>;

export const zelle = (variante: string, fall: string): string => `${variante}:${fall}`;

export const EIGENE_MAX = 12;

export type Bilanz = { variante: string; bestanden: number; durchgefallen: number; offen: number; faelle: number };

/** Je Fassung: wie viele Fälle sie nach dem eigenen Urteil besteht. */
export function bilanz(varianten: string[], faelle: string[], urteile: Urteile): Bilanz[] {
  return varianten.map((v) => {
    let bestanden = 0;
    let durchgefallen = 0;
    for (const f of faelle) {
      const u = urteile[zelle(v, f)];
      if (u === true) bestanden++;
      else if (u === false) durchgefallen++;
    }
    return { variante: v, bestanden, durchgefallen, offen: faelle.length - bestanden - durchgefallen, faelle: faelle.length };
  });
}

export type Regression = { von: string; nach: string; fall: string };

/**
 * Regressionen: Fälle, die eine Fassung bestand und ihre Nachfolgerin nicht mehr.
 *
 * Verglichen wird jede Fassung mit der vorigen in der Reihe. Eine Regression
 * zählt nur, wo beide Urteile gefällt sind — ein offenes Feld ist kein Befund.
 */
export function regressionen(varianten: string[], faelle: string[], urteile: Urteile): Regression[] {
  const funde: Regression[] = [];
  for (let i = 1; i < varianten.length; i++) {
    for (const f of faelle) {
      if (urteile[zelle(varianten[i - 1], f)] === true && urteile[zelle(varianten[i], f)] === false) {
        funde.push({ von: varianten[i - 1], nach: varianten[i], fall: f });
      }
    }
  }
  return funde;
}

/** Das Urteil der Redaktion als Urteile — für die Auflösung. */
export function redaktionsurteile(ausgaben: Ausgabe[]): Urteile {
  return Object.fromEntries(ausgaben.map((a) => [zelle(a.variante, a.fall), a.besteht]));
}

/** Wo das eigene Urteil von dem der Redaktion abweicht — nur gefällte Urteile zählen. */
export function abweichungen(urteile: Urteile, ausgaben: Ausgabe[], varianten: string[], faelle: string[]): Ausgabe[] {
  return ausgaben.filter((a) => varianten.includes(a.variante) && faelle.includes(a.fall) && urteile[zelle(a.variante, a.fall)] !== undefined && urteile[zelle(a.variante, a.fall)] !== a.besteht);
}

/**
 * Eine feste, aber nicht offensichtliche Reihenfolge — für das verdeckte Bewerten.
 *
 * Wer weiß, welche Fassung eine Antwort geschrieben hat, urteilt milder über
 * die, die er für die bessere hält. Verdeckt stehen die Antworten je Fall in
 * anderer Reihenfolge und ohne Namen. Dieselbe Eingabe ergibt immer dieselbe
 * Reihenfolge: Nach dem Neuladen steht nichts woanders.
 */
export function mische<T>(liste: T[], schluessel: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < schluessel.length; i++) {
    h ^= schluessel.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const zufall = () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const kopie = [...liste];
  for (let i = kopie.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [kopie[i], kopie[j]] = [kopie[j], kopie[i]];
  }
  // Eine Mischung, die nichts mischt, verdeckt nichts: dann um eins weiterdrehen.
  if (kopie.length > 1 && kopie.every((x, i) => x === liste[i])) kopie.push(kopie.shift() as T);
  return kopie;
}

/**
 * Die Reihenfolge der Antworten eines Falls beim verdeckten Bewerten — über alle
 * Fälle einer Runde gesehen.
 *
 * Bei zwei Antworten kennt `mische` nur eine Reihenfolge, die keine ist: die
 * vertauschte. Stünde sie in jedem Fall da, wäre nach dem ersten Aufdecken alles
 * erkannt. Deshalb entscheidet bei zwei Antworten der Schlüssel je Fall, ob
 * getauscht wird; und stünde am Ende doch in jedem Fall dieselbe Antwort vorn,
 * rückt jeder zweite Fall um eins weiter. Dieselbe Eingabe ergibt immer dieselbe
 * Reihenfolge.
 */
export function verdeckteReihe<T>(liste: T[], faelle: string[], fall: string, schluessel: string): T[] {
  if (liste.length < 2) return [...liste];
  const drehe = (reihe: T[], um: number) => [...reihe.slice(um % reihe.length), ...reihe.slice(0, um % reihe.length)];
  const eine = (f: string): T[] => {
    if (liste.length > 2) return mische(liste, `${schluessel}:${f}`);
    let h = 2166136261;
    for (const c of `${schluessel}:${f}`) {
      h ^= c.charCodeAt(0);
      h = Math.imul(h, 16777619);
    }
    return drehe(liste, (h >>> 0) % 2);
  };
  const alle = faelle.map(eine);
  const i = faelle.indexOf(fall);
  if (i < 0) return eine(fall);
  const gleich = alle.length > 1 && alle.every((r) => r[0] === alle[0][0]);
  return gleich && i % 2 === 1 ? drehe(alle[i], 1) : alle[i];
}

/** Einen gespeicherten Stand lesen — nur, was zu dieser Lektion gehört. */
export function leseUrteile(roh: unknown, varianten: string[], faelle: string[]): Urteile {
  if (!roh || typeof roh !== "object") return {};
  const erlaubt = new Set(varianten.flatMap((v) => faelle.map((f) => zelle(v, f))));
  const aus: Urteile = {};
  for (const [k, w] of Object.entries(roh as Record<string, unknown>)) {
    if (erlaubt.has(k) && typeof w === "boolean") aus[k] = w;
  }
  return aus;
}

export function leseEigene(roh: unknown): EigenerFall[] {
  if (!Array.isArray(roh)) return [];
  const aus: EigenerFall[] = [];
  for (const r of roh as Record<string, unknown>[]) {
    if (!r || typeof r.id !== "string" || typeof r.eingabe !== "string" || typeof r.erwartet !== "string") continue;
    aus.push({ id: r.id.slice(0, 30), eingabe: r.eingabe.slice(0, 600), erwartet: r.erwartet.slice(0, 300) });
    if (aus.length >= EIGENE_MAX) break;
  }
  return aus;
}

const einzeilig = (t: string) => t.replace(/\|/g, "/").replace(/\s+/g, " ").trim();

/**
 * Das Testprotokoll als Markdown — zum Mitnehmen.
 *
 * Oben die Fassungen im Wortlaut, dann die Testfälle mit Erwartung, dann die
 * Matrix der eigenen Urteile. Am Ende die eigenen Fälle mit leeren Spalten:
 * Dort trägt ein, wer die Fassungen an einem echten Modell prüft.
 */
export function alsTestprotokoll(
  titel: string,
  varianten: Variante[],
  faelle: Testfall[],
  urteile: Urteile,
  eigene: EigenerFall[],
  datum: string
): string {
  const zeichen = (u: boolean | undefined) => (u === true ? "besteht" : u === false ? "besteht nicht" : "offen");
  const z: string[] = [`# Testprotokoll: ${einzeilig(titel)}`, "", `Stand: ${datum}`, "", "## Fassungen", ""];
  for (const v of varianten) {
    z.push(`### ${einzeilig(v.name)}`, "", "```", v.prompt.trim(), "```", "");
    if (v.aenderung) z.push(`Änderung: ${einzeilig(v.aenderung)}`, "");
  }
  z.push("## Testfälle", "", "| Nr. | Eingabe | Erwartet |", "| --- | --- | --- |");
  faelle.forEach((f, i) => z.push(`| ${i + 1} | ${einzeilig(f.eingabe)} | ${einzeilig(f.erwartet)} |`));
  z.push("", "## Mein Urteil über die Beispielausgaben", "", `| Testfall | ${varianten.map((v) => einzeilig(v.name)).join(" | ")} |`, `| --- | ${varianten.map(() => "---").join(" | ")} |`);
  for (const f of faelle) z.push(`| ${einzeilig(f.titel)} | ${varianten.map((v) => zeichen(urteile[zelle(v.id, f.id)])).join(" | ")} |`);
  const b = bilanz(varianten.map((v) => v.id), faelle.map((f) => f.id), urteile);
  z.push(`| **Bestanden** | ${b.map((x) => `${x.bestanden} von ${x.faelle}`).join(" | ")} |`);
  const r = regressionen(varianten.map((v) => v.id), faelle.map((f) => f.id), urteile);
  if (r.length > 0) {
    const name = (id: string) => einzeilig(varianten.find((v) => v.id === id)?.name ?? id);
    const fall = (id: string) => einzeilig(faelle.find((f) => f.id === id)?.titel ?? id);
    z.push("", "## Regressionen", "", ...r.map((x) => `- ${fall(x.fall)}: bestand bei „${name(x.von)}“, besteht nicht mehr bei „${name(x.nach)}“`));
  }
  if (eigene.length > 0) {
    z.push("", "## Eigene Testfälle", "", "| Nr. | Eingabe | Erwartet | Ergebnis | Modell und Datum |", "| --- | --- | --- | --- | --- |");
    eigene.forEach((e, i) => z.push(`| ${i + 1} | ${einzeilig(e.eingabe)} | ${einzeilig(e.erwartet)} |  |  |`));
  }
  z.push(
    "",
    "## Am echten Modell prüfen",
    "",
    "- Jede Fassung mit jedem Testfall ausführen — auch mit denen, die vorher bestanden waren.",
    "- Modell und Datum notieren: Dieselbe Fassung kann auf einem anderen Modell anders ausfallen.",
    "- Einen Fall, der einmal durchgefallen ist, in der Liste behalten.",
    "",
    "_Die Beispielausgaben in der Lektion sind redaktionell geschrieben und stammen nicht von einem Modell._",
    ""
  );
  return z.join("\n");
}
