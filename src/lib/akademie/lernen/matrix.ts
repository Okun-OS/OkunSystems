/**
 * Die Bewertungsmatrix: mehrere Möglichkeiten nach gewichteten Kriterien
 * bewerten und reihen.
 *
 * Alles hier ist Rechnen nach festen Regeln — kein Modell, kein Netz. Jede
 * Bewertung ist eine ganze Note von 1 bis 5, jedes Gewicht eine ganze Zahl
 * von 0 bis 5. Daraus wird je Möglichkeit eine Punktzahl von 0 bis 100:
 *
 *   Punkte = Summe(Gewicht × Erfüllung) ÷ Summe(Gewicht) × 100
 *
 * „Erfüllung“ ist die Note auf 0 bis 1 gebracht — bei Kriterien, bei denen
 * wenig besser ist (Aufwand, Risiko), umgekehrt. Ohne Gewicht gibt es keine
 * Punktzahl: Dann steht da ein Satz, keine Null.
 *
 * Verglichen wird, was man sieht: die auf ganze Punkte gerundete Zahl.
 * Gleiche Punkte teilen sich einen Rang.
 */

export const MATRIX_ENGINE = 1;

export const NOTE_MIN = 1;
export const NOTE_MAX = 5;
export const GEWICHT_MAX = 5;

export type Kriterium = {
  key: string;
  label: string;
  /** `hoch`: Eine hohe Note ist gut (Nutzen). `niedrig`: Eine niedrige Note ist gut (Aufwand, Risiko). */
  richtung: "hoch" | "niedrig";
  gewicht: number;
  frage: string;
  /** Wofür jede Note steht — fünf Beschriftungen von 1 bis 5. */
  stufen?: string[];
};

export type Kandidat = {
  id: string;
  titel: string;
  beschreibung?: string;
  werte: Record<string, number>;
  /** Worauf sich eine Note stützt — je Kriterium ein Satz. */
  belege?: Record<string, string>;
  /** Kriterien, deren Note nicht belegt ist, sondern angenommen. */
  annahmen?: string[];
  /** Kriterien, deren Note der Lernende geändert hat — der Beleg der Vorlage gilt dafür nicht mehr. */
  geaendert?: string[];
  /** Vom Lernenden selbst angelegt. */
  eigen?: boolean;
};

export type Gewichte = Record<string, number>;
export type Noten = Record<string, Record<string, number>>;

const ganz = (roh: unknown, min: number, max: number, sonst: number): number => {
  const n = typeof roh === "number" ? roh : typeof roh === "string" && roh.trim() !== "" ? Number(roh) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : sonst;
};

/** Eine Note in den Bereich bringen; was keine Zahl ist, wird zur Mitte. */
export const alsNote = (roh: unknown, sonst = 3): number => ganz(roh, NOTE_MIN, NOTE_MAX, sonst);
/** Ein Gewicht in den Bereich bringen. */
export const alsGewicht = (roh: unknown, sonst = 1): number => ganz(roh, 0, GEWICHT_MAX, sonst);

/** Die Gewichte, mit denen eine Lektion beginnt. */
export function startgewichte(kriterien: Kriterium[]): Gewichte {
  return Object.fromEntries(kriterien.map((k) => [k.key, alsGewicht(k.gewicht)]));
}

/** Gespeicherte Gewichte lesen: Unbekanntes fällt weg, Fehlendes bekommt den Startwert. */
export function leseGewichte(kriterien: Kriterium[], roh: unknown): Gewichte {
  const o = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : {};
  return Object.fromEntries(kriterien.map((k) => [k.key, alsGewicht(o[k.key], alsGewicht(k.gewicht))]));
}

/** Die Noten eines Kandidaten für alle Kriterien — Fehlendes zählt als Mitte. */
export function notenVon(kriterien: Kriterium[], werte: unknown, sonst?: Record<string, number>): Record<string, number> {
  const o = werte && typeof werte === "object" ? (werte as Record<string, unknown>) : {};
  return Object.fromEntries(kriterien.map((k) => [k.key, alsNote(o[k.key], alsNote(sonst?.[k.key]))]));
}

/** Wie weit eine Note das Kriterium erfüllt: 0 bis 1. */
export function erfuellung(k: Kriterium, note: number): number {
  const x = (alsNote(note) - NOTE_MIN) / (NOTE_MAX - NOTE_MIN);
  return k.richtung === "hoch" ? x : 1 - x;
}

/** Der Anteil jedes Kriteriums am Ganzen, in Prozent; ohne Gewicht überall 0. */
export function anteile(kriterien: Kriterium[], gewichte: Gewichte): Record<string, number> {
  const summe = kriterien.reduce((a, k) => a + alsGewicht(gewichte[k.key], 0), 0);
  return Object.fromEntries(kriterien.map((k) => [k.key, summe > 0 ? (alsGewicht(gewichte[k.key], 0) / summe) * 100 : 0]));
}

/** Was jedes Kriterium zur Punktzahl beiträgt. Die Beiträge ergeben zusammen die Punktzahl. */
export function beitraege(kriterien: Kriterium[], gewichte: Gewichte, werte: Record<string, number>): { key: string; punkte: number; moeglich: number }[] {
  const a = anteile(kriterien, gewichte);
  return kriterien.map((k) => ({ key: k.key, punkte: a[k.key] * erfuellung(k, werte[k.key]), moeglich: a[k.key] }));
}

/** Die Punktzahl mit Gewichten, wie sie kommen — auch über den Regler hinaus. Nur für die Proben der Sensitivität. */
function punkteFrei(kriterien: Kriterium[], gewichte: Record<string, number>, werte: Record<string, number>): number | null {
  const summe = kriterien.reduce((a, k) => a + Math.max(0, gewichte[k.key] ?? 0), 0);
  if (summe <= 0) return null;
  return kriterien.reduce((a, k) => a + (Math.max(0, gewichte[k.key] ?? 0) / summe) * 100 * erfuellung(k, werte[k.key]), 0);
}

const geklemmt = (kriterien: Kriterium[], gewichte: Gewichte): Gewichte => Object.fromEntries(kriterien.map((k) => [k.key, alsGewicht(gewichte[k.key], 0)]));

/** Die Punktzahl von 0 bis 100 — oder `null`, wenn kein Kriterium Gewicht hat. */
export function punkte(kriterien: Kriterium[], gewichte: Gewichte, werte: Record<string, number>): number | null {
  return punkteFrei(kriterien, geklemmt(kriterien, gewichte), werte);
}

/** Die Zahl, die man sieht — und nach der verglichen wird. */
export const sichtbar = (p: number): number => Math.round(p + 1e-9);

export type Platz = { id: string; titel: string; punkte: number | null; rang: number | null; geteilt: boolean };

/**
 * Die Rangfolge: nach sichtbaren Punkten, die meisten zuerst. Gleiche Punkte
 * teilen sich den Rang; der nächste Rang wird übersprungen (1, 1, 3).
 * Innerhalb eines Rangs bleibt die Reihenfolge der Liste.
 */
export function rangfolge(kriterien: Kriterium[], gewichte: Gewichte, kandidaten: Kandidat[]): Platz[] {
  const mit = kandidaten.map((k, i) => ({ k, i, p: punkte(kriterien, gewichte, k.werte) }));
  if (mit.some((x) => x.p === null)) return mit.map(({ k }) => ({ id: k.id, titel: k.titel, punkte: null, rang: null, geteilt: false }));
  const sortiert = [...mit].sort((a, b) => sichtbar(b.p!) - sichtbar(a.p!) || a.i - b.i);
  return sortiert.map((x) => ({
    id: x.k.id,
    titel: x.k.titel,
    punkte: x.p,
    rang: sortiert.findIndex((y) => sichtbar(y.p!) === sichtbar(x.p!)) + 1,
    geteilt: sortiert.filter((y) => sichtbar(y.p!) === sichtbar(x.p!)).length > 1,
  }));
}

/** Wer mit diesen Gewichten vorn liegt — mehrere bei Gleichstand, niemand ohne Gewicht. Nach Kennung sortiert. */
function vorn(kriterien: Kriterium[], gewichte: Record<string, number>, kandidaten: Kandidat[]): string[] {
  const p = kandidaten.map((c) => ({ id: c.id, p: punkteFrei(kriterien, gewichte, c.werte) }));
  if (p.length === 0 || p.some((x) => x.p === null)) return [];
  const max = Math.max(...p.map((x) => sichtbar(x.p!)));
  return p
    .filter((x) => sichtbar(x.p!) === max)
    .map((x) => x.id)
    .sort();
}

/** Wer vorn liegt — mehrere bei Gleichstand, niemand ohne Gewicht. */
export function spitze(kriterien: Kriterium[], gewichte: Gewichte, kandidaten: Kandidat[]): string[] {
  return vorn(kriterien, geklemmt(kriterien, gewichte), kandidaten);
}

export type Probe = { key: string; label: string; ohne: string[]; doppelt: string[]; kippt: boolean };

const gleich = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Die Sensitivität: Was geschieht mit der Spitze, wenn ein einzelnes
 * Kriterium wegfällt oder doppelt zählt? „Kippt“ heißt: In einem der beiden
 * Fälle liegt jemand anderes vorn als jetzt.
 *
 * Verdoppelt wird ohne Obergrenze — es geht um die Richtung, nicht um den
 * Regler. Ein Kriterium ohne Gewicht zählt zur Probe einfach.
 */
export function sensitivitaet(kriterien: Kriterium[], gewichte: Gewichte, kandidaten: Kandidat[]): Probe[] {
  const g = geklemmt(kriterien, gewichte);
  const jetzt = vorn(kriterien, g, kandidaten);
  return kriterien.map((k) => {
    const ohne = vorn(kriterien, { ...g, [k.key]: 0 }, kandidaten);
    const doppelt = vorn(kriterien, { ...g, [k.key]: g[k.key] === 0 ? 1 : g[k.key] * 2 }, kandidaten);
    return { key: k.key, label: k.label, ohne, doppelt, kippt: !gleich(ohne, jetzt) || !gleich(doppelt, jetzt) };
  });
}

/**
 * Stärken und Schwächen eines Eintrags: wo er die meisten Punkte holt, und
 * wo er die meisten liegen lässt. Liegen mehrere Kriterien gleichauf, stehen
 * alle da — sonst hinge die Begründung an der Reihenfolge der Kriterien.
 */
export function begruendung(kriterien: Kriterium[], gewichte: Gewichte, werte: Record<string, number>): { staerken: string[]; schwaechen: string[] } {
  const b = beitraege(kriterien, gewichte, werte).filter((x) => x.moeglich > 0);
  if (b.length === 0) return { staerken: [], schwaechen: [] };
  const geholt = Math.max(...b.map((x) => x.punkte));
  const verloren = Math.max(...b.map((x) => x.moeglich - x.punkte));
  return {
    staerken: geholt > 1e-9 ? b.filter((x) => Math.abs(x.punkte - geholt) < 1e-9).map((x) => x.key) : [],
    schwaechen: verloren > 1e-9 ? b.filter((x) => Math.abs(x.moeglich - x.punkte - verloren) < 1e-9).map((x) => x.key) : [],
  };
}

/** Wofür eine Note bei diesem Kriterium steht. */
export function stufe(k: Kriterium, note: number): string {
  return k.stufen?.[alsNote(note) - NOTE_MIN] ?? "";
}

const zahl = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 0 });

/** Der Satz, der eine Platzierung begründet. */
export function satz(kriterien: Kriterium[], gewichte: Gewichte, kandidat: Kandidat): string {
  const { staerken, schwaechen } = begruendung(kriterien, gewichte, kandidat.werte);
  if (staerken.length === 0 && schwaechen.length === 0) return "Ohne Gewicht keine Begründung.";
  // Ein einzelnes Kriterium steht mit seiner Stufe da, mehrere nur mit Namen und Note — sonst wird der Satz zur Liste.
  const liste = (keys: string[]) => {
    const teile = keys.map((key) => {
      const k = kriterien.find((c) => c.key === key)!;
      const n = kandidat.werte[key];
      return `${k.label} ${n}${keys.length === 1 && stufe(k, n) ? ` (${stufe(k, n)})` : ""}`;
    });
    return teile.length > 1 ? `${teile.slice(0, -1).join(", ")} und ${teile[teile.length - 1]}` : teile[0];
  };
  if (staerken.length === 0) return `Holt nirgends Punkte; am meisten fehlt bei ${liste(schwaechen)}.`;
  if (schwaechen.length === 0) return `Holt die meisten Punkte bei ${liste(staerken)} und lässt nirgends Punkte liegen.`;
  if (gleich(staerken, schwaechen)) return `Holt und verliert gleich viel bei ${liste(staerken)}.`;
  return `Holt die meisten Punkte bei ${liste(staerken)}, lässt die meisten liegen bei ${liste(schwaechen)}.`;
}

/** Die priorisierte Liste mit Begründung, als Markdown zum Mitnehmen. */
export function alsListe(titel: string, kriterien: Kriterium[], gewichte: Gewichte, kandidaten: Kandidat[], hinweise: string[], datum: string): string {
  const a = anteile(kriterien, gewichte);
  const plaetze = rangfolge(kriterien, gewichte, kandidaten);
  const proben = sensitivitaet(kriterien, gewichte, kandidaten);
  const von = (id: string) => kandidaten.find((k) => k.id === id)!;
  const namen = (ids: string[]) => (ids.length ? ids.map((id) => `„${von(id).titel}“`).join(" und ") : "niemand — dann hat kein Kriterium mehr Gewicht");
  const z: string[] = [`# ${titel} — priorisierte Liste`, "", `Stand: ${datum}`, "", "## Gewichtung", "", "| Kriterium | Gewicht | Anteil | Gut ist |", "| --- | --- | --- | --- |"];
  for (const k of kriterien) z.push(`| ${k.label} | ${alsGewicht(gewichte[k.key], 0)} | ${zahl(a[k.key])} % | ${k.richtung === "hoch" ? "eine hohe Note" : "eine niedrige Note"} |`);
  z.push("", "## Rangfolge", "");
  if (plaetze.some((p) => p.punkte === null)) z.push("Kein Kriterium hat Gewicht — ohne Gewichtung gibt es keine Rangfolge.");
  for (const p of plaetze) {
    if (p.punkte === null) continue;
    const k = von(p.id);
    z.push(`### ${p.rang}. ${k.titel} — ${sichtbar(p.punkte)} von 100 Punkten${p.geteilt ? " (geteilter Rang)" : ""}${k.eigen ? " · eigener Eintrag" : ""}`, "");
    if (k.beschreibung) z.push(k.beschreibung, "");
    z.push(satz(kriterien, gewichte, k), "");
    for (const c of kriterien) {
      const n = k.werte[c.key];
      const anders = k.geaendert?.includes(c.key);
      const annahme = !anders && !k.eigen && k.annahmen?.includes(c.key);
      z.push(`- ${c.label}: ${n}${stufe(c, n) ? ` — ${stufe(c, n)}` : ""}${k.eigen ? " · eigene Einschätzung" : ""}${anders ? " · **geändert** (eigene Einschätzung)" : ""}${annahme ? " · **Annahme**" : ""}${!anders && !k.eigen && k.belege?.[c.key] ? ` · ${k.belege[c.key]}` : ""}`);
    }
    z.push("");
  }
  z.push("## Wie fest steht die Spitze?", "");
  const jetzt = plaetze.filter((p) => p.rang === 1).map((p) => p.id);
  if (jetzt.length === 0) z.push("Ohne Gewichtung lässt sich das nicht sagen.");
  else {
    z.push(`Vorn ${jetzt.length > 1 ? "liegen gleichauf" : "liegt"}: ${namen(jetzt)}.`, "");
    for (const p of proben) z.push(`- ${p.label}: ohne dieses Kriterium vorn ${namen(p.ohne)}; doppelt gewichtet vorn ${namen(p.doppelt)}${p.kippt ? " — **die Spitze hängt an diesem Kriterium**" : ""}.`);
    if (!proben.some((p) => p.kippt)) z.push("", "Kein einzelnes Kriterium kippt die Spitze.");
  }
  const offene = kandidaten.flatMap((k) => {
    if (k.eigen) return [`„${k.titel}“: alle Noten sind eine eigene Einschätzung.`];
    const label = (key: string) => kriterien.find((c) => c.key === key)?.label ?? key;
    const anders = k.geaendert ?? [];
    return [...anders.map((key) => `„${k.titel}“ · ${label(key)}: geändert — eigene Einschätzung.`), ...(k.annahmen ?? []).filter((key) => !anders.includes(key)).map((key) => `„${k.titel}“ · ${label(key)}: angenommen, nicht belegt.`)];
  });
  if (offene.length) z.push("", "## Was angenommen ist", "", ...offene.map((o) => `- ${o}`));
  if (hinweise.length) z.push("", "## Hinweise", "", ...hinweise.map((h) => `- ${h}`));
  z.push("");
  return z.join("\n");
}

/** Prüfungen an einer Matrix, die das Schema nicht ausdrücken kann. Leere Liste heißt: in Ordnung. */
export function pruefeMatrix(kriterien: Kriterium[], kandidaten: Kandidat[]): string[] {
  const f: string[] = [];
  const keys = new Set<string>();
  for (const k of kriterien) {
    if (keys.has(k.key)) f.push(`Das Kriterium „${k.key}“ gibt es zweimal.`);
    keys.add(k.key);
    if (k.stufen && k.stufen.length !== NOTE_MAX - NOTE_MIN + 1) f.push(`„${k.label}“ braucht genau fünf Stufen, eine je Note.`);
  }
  const ids = new Set<string>();
  for (const c of kandidaten) {
    if (ids.has(c.id)) f.push(`Den Eintrag „${c.id}“ gibt es zweimal.`);
    ids.add(c.id);
    for (const k of kriterien) if (!(k.key in c.werte)) f.push(`„${c.titel}“ hat keine Note für „${k.label}“.`);
    for (const key of [...Object.keys(c.werte), ...Object.keys(c.belege ?? {}), ...(c.annahmen ?? [])]) if (!keys.has(key)) f.push(`„${c.titel}“ nennt das unbekannte Kriterium „${key}“.`);
  }
  return [...new Set(f)];
}
