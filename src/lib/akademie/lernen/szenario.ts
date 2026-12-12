/**
 * Das Szenario: ein vorbereiteter Fall, durch den Lernende sich entscheiden —
 * ein Verkaufsgespräch, eine Rechtefrage, ein Prozess mit zwei Fehlern.
 *
 * Der Fall ist ein Netz aus Stationen. Jede Station schildert eine Lage und
 * bietet zwei bis vier Möglichkeiten; jede Möglichkeit hat eine Folge, eine
 * Begründung und führt zur nächsten Station oder ans Ende. Unterwegs ändern
 * sich Größen („Klarheit“, „Druck“), und ein Vermerk füllt sich. Nichts davon
 * wird erzeugt: Jede Lage, jede Folge und jede Begründung steht in der
 * Lektionsdatei. Kein Modell spielt die Gegenseite.
 */

export const SZENARIO_ENGINE = 1;

/** Höchstens so viele Entscheidungen hat ein Weg — danach ist jeder Fall zu Ende. */
export const WEG_MAX = 12;

/** Eine Größe, die sich unterwegs ändert. `gut` sagt, in welche Richtung es besser wird. */
export type Groesse = { key: string; label: string; start: number; min: number; max: number; gut: "hoch" | "niedrig"; erklaerung?: string };

/** Eine Art von Zug („Rückfrage“, „Druck“) — für die Marke an der Möglichkeit und die Bilanz am Ende. */
export type Zugart = { key: string; label: string; ton: "gut" | "neutral" | "heikel" };

/** Ein Feld des Vermerks, der sich unterwegs füllt — etwa „Herkunft“ oder „Nächster Schritt“. */
export type Vermerkfeld = { key: string; label: string };

export type Moeglichkeit = {
  id: string;
  text: string;
  /** Die Art des Zugs — ein Schlüssel aus `zugarten`. */
  art?: string;
  /** Was sich dadurch ändert: Größe → Zuschlag oder Abzug. */
  wirkung?: Record<string, number>;
  /** Was daraufhin geschieht. */
  folge: string;
  /** Warum — die fachliche Begründung. */
  begruendung: string;
  /** Was dadurch im Vermerk steht. */
  notiz?: { feld: string; text: string }[];
  /** Die nächste Station; `null` beendet den Fall. */
  weiter: string | null;
};

export type Station = { id: string; titel: string; /** Wer spricht oder was vorliegt — „Kundin“, „Posteingang“. */ quelle?: string; lage: string; frage: string; moeglichkeiten: Moeglichkeit[] };

/** Ein Verlauf: derselbe Fall mit einer anderen Ausgangslage — und einer eigenen ersten Station. */
export type Verlauf = { id: string; titel: string; beschreibung: string; start: string };

/** Wie ein Fall ausgehen kann. Der erste Ausgang, dessen Bedingungen alle zutreffen, gilt; der letzte hat keine. */
export type Ausgang = { id: string; titel: string; text: string; wenn?: Schwelle[] };

/** Eine Bedingung an das Ende: eine Größe, die Zahl der Züge einer Art oder die Zahl der gefüllten Vermerkfelder. */
export type Schwelle = { groesse?: string; zugart?: string; vermerk?: true; mindestens?: number; hoechstens?: number };

export type Fall = { groessen: Groesse[]; zugarten: Zugart[]; vermerk: Vermerkfeld[]; verlaeufe: Verlauf[]; stationen: Station[]; ausgaenge: Ausgang[] };

export type Schritt = { station: Station; wahl: Moeglichkeit };

export type Stand = {
  verlauf: Verlauf;
  /** Was schon entschieden ist — in der Reihenfolge des Wegs. */
  weg: Schritt[];
  /** Die Station, an der eine Entscheidung ansteht; `null`, wenn der Fall zu Ende ist. */
  jetzt: Station | null;
  werte: Record<string, number>;
  /** Je Vermerkfeld, was dort steht — in der Reihenfolge, in der es dazukam. */
  vermerk: Record<string, string[]>;
  /** Wie oft welche Zugart gewählt wurde. */
  zuege: Record<string, number>;
  ende: boolean;
  ausgang: Ausgang | null;
};

const begrenze = (g: Groesse, n: number) => Math.min(g.max, Math.max(g.min, n));

/** Trifft eine Schwelle auf das Ende zu? */
function trifft(s: Schwelle, werte: Record<string, number>, zuege: Record<string, number>, gefuellt: number): boolean {
  const n = s.groesse !== undefined ? (werte[s.groesse] ?? 0) : s.zugart !== undefined ? (zuege[s.zugart] ?? 0) : s.vermerk ? gefuellt : 0;
  return (s.mindestens === undefined || n >= s.mindestens) && (s.hoechstens === undefined || n <= s.hoechstens);
}

/**
 * Einen Weg durchspielen: von der ersten Station des Verlaufs aus, Wahl für
 * Wahl. Eine Wahl, die es an ihrer Station nicht gibt, beendet das Lesen —
 * alles davor bleibt. So übersteht ein gespeicherter Stand auch eine
 * geänderte Lektionsdatei.
 */
export function spiele(fall: Fall, verlaufId: string | undefined, wahlen: string[]): Stand {
  const verlauf = fall.verlaeufe.find((v) => v.id === verlaufId) ?? fall.verlaeufe[0];
  const stationen = new Map(fall.stationen.map((s) => [s.id, s]));
  const werte = Object.fromEntries(fall.groessen.map((g) => [g.key, begrenze(g, g.start)]));
  const vermerk: Record<string, string[]> = Object.fromEntries(fall.vermerk.map((f) => [f.key, []]));
  const zuege: Record<string, number> = Object.fromEntries(fall.zugarten.map((z) => [z.key, 0]));
  const weg: Schritt[] = [];
  let jetzt: Station | null = stationen.get(verlauf.start) ?? null;
  let ende = false;
  for (const id of wahlen.slice(0, WEG_MAX)) {
    if (!jetzt) break;
    const wahl: Moeglichkeit | undefined = jetzt.moeglichkeiten.find((m) => m.id === id);
    if (!wahl) break;
    weg.push({ station: jetzt, wahl });
    for (const g of fall.groessen) if (wahl.wirkung?.[g.key]) werte[g.key] = begrenze(g, werte[g.key] + wahl.wirkung[g.key]);
    for (const n of wahl.notiz ?? []) if (vermerk[n.feld]) vermerk[n.feld].push(n.text);
    if (wahl.art && wahl.art in zuege) zuege[wahl.art] += 1;
    if (wahl.weiter === null) {
      jetzt = null;
      ende = true;
    } else {
      jetzt = stationen.get(wahl.weiter) ?? null;
      if (!jetzt) ende = true;
    }
  }
  if (!ende && weg.length >= WEG_MAX) {
    jetzt = null;
    ende = true;
  }
  const gefuellt = fall.vermerk.filter((f) => vermerk[f.key].length > 0).length;
  const ausgang = ende ? (fall.ausgaenge.find((a) => (a.wenn ?? []).every((s) => trifft(s, werte, zuege, gefuellt))) ?? null) : null;
  return { verlauf, weg, jetzt, werte, vermerk, zuege, ende, ausgang };
}

/** Die Wahlen eines gespeicherten Stands lesen — nur Zeichenketten, nur so viele, wie ein Weg lang sein darf. */
export function leseWahlen(roh: unknown): string[] {
  return Array.isArray(roh) ? roh.filter((x): x is string => typeof x === "string").slice(0, WEG_MAX) : [];
}

/** Alle vollständigen Wege eines Verlaufs — für die Prüfung der Vorlage und für Tests. Bricht bei mehr als `grenze` Wegen ab. */
export function alleWege(fall: Fall, verlaufId: string, grenze = 2000): string[][] {
  const stationen = new Map(fall.stationen.map((s) => [s.id, s]));
  const start = fall.verlaeufe.find((v) => v.id === verlaufId)?.start;
  const aus: string[][] = [];
  const geh = (id: string | null, weg: string[]) => {
    if (aus.length >= grenze) return;
    const s = id === null ? undefined : stationen.get(id);
    if (!s || weg.length >= WEG_MAX) return void aus.push(weg);
    for (const m of s.moeglichkeiten) geh(m.weiter, [...weg, m.id]);
  };
  if (start !== undefined) geh(start, []);
  return aus;
}

// ——— Export ———

const zeile = (t: string) => t.replace(/\s*\n\s*/g, " ").trim();

export type Protokoll = { titel: string; fall: Fall; stand: Stand; hinweise: string[]; datum: string };

/** Der Weg als Markdown zum Mitnehmen: jede Station mit Wahl, Folge und Begründung, die Größen, der Vermerk, der Ausgang. */
export function alsProtokoll(p: Protokoll): string {
  const { fall, stand } = p;
  const art = (key: string | undefined) => fall.zugarten.find((z) => z.key === key)?.label;
  const z: string[] = [`# ${zeile(p.titel)}`, "", `Stand: ${p.datum}`, "", `Verlauf: **${zeile(stand.verlauf.titel)}** — ${zeile(stand.verlauf.beschreibung)}`];
  if (stand.weg.length === 0) z.push("", "Noch keine Entscheidung getroffen.");
  stand.weg.forEach((s, i) => {
    z.push("", `## ${i + 1}. ${zeile(s.station.titel)}`, "", `${s.station.quelle ? `**${zeile(s.station.quelle)}:** ` : ""}${zeile(s.station.lage)}`, "", `**Entscheidung${art(s.wahl.art) ? ` (${art(s.wahl.art)})` : ""}:** ${zeile(s.wahl.text)}`, "", `**Folge:** ${zeile(s.wahl.folge)}`, "", `**Warum:** ${zeile(s.wahl.begruendung)}`);
  });
  if (fall.groessen.length) {
    z.push("", "## Stand der Größen", "");
    for (const g of fall.groessen) z.push(`- **${g.label}:** ${stand.werte[g.key]} von ${g.max}`);
  }
  if (fall.vermerk.length) {
    z.push("", "## Vermerk", "");
    for (const f of fall.vermerk) z.push(`- **${f.label}:** ${stand.vermerk[f.key].length ? stand.vermerk[f.key].map(zeile).join(" · ") : "noch offen"}`);
  }
  z.push("", "## Ausgang", "");
  if (!stand.ende) z.push("Der Fall ist noch nicht zu Ende gespielt.");
  else if (stand.ausgang) z.push(`**${zeile(stand.ausgang.titel)}** — ${zeile(stand.ausgang.text)}`);
  else z.push("Der Fall ist zu Ende.");
  if (p.hinweise.length) z.push("", "## Hinweise", "", ...p.hinweise.map((h) => `- ${h}`));
  z.push("");
  return z.join("\n");
}

// ——— Prüfung der Vorlage selbst ———

/** Prüfungen an einem Fall, die das Schema nicht ausdrücken kann. Leere Liste heißt: in Ordnung. */
export function pruefeSzenario(fall: Fall): string[] {
  const f: string[] = [];
  const doppelt = (namen: string[], was: string) => {
    const gesehen = new Set<string>();
    for (const n of namen) {
      if (gesehen.has(n)) f.push(`${was} „${n}“ gibt es zweimal.`);
      gesehen.add(n);
    }
  };
  doppelt(fall.groessen.map((g) => g.key), "Die Größe");
  doppelt(fall.zugarten.map((z) => z.key), "Die Zugart");
  doppelt(fall.vermerk.map((v) => v.key), "Das Vermerkfeld");
  doppelt(fall.verlaeufe.map((v) => v.id), "Den Verlauf");
  doppelt(fall.stationen.map((s) => s.id), "Die Station");
  doppelt(fall.ausgaenge.map((a) => a.id), "Den Ausgang");
  const stationen = new Map(fall.stationen.map((s) => [s.id, s]));
  const groessen = new Set(fall.groessen.map((g) => g.key));
  const zugarten = new Set(fall.zugarten.map((z) => z.key));
  const vermerk = new Set(fall.vermerk.map((v) => v.key));
  for (const g of fall.groessen) {
    if (!(g.min < g.max)) f.push(`„${g.label}“: Das Minimum liegt nicht unter dem Maximum.`);
    else if (g.start < g.min || g.start > g.max) f.push(`„${g.label}“: Der Anfangswert liegt außerhalb des Bereichs.`);
  }
  for (const s of fall.stationen) {
    doppelt(s.moeglichkeiten.map((m) => `${s.id}/${m.id}`), "Die Möglichkeit");
    for (const m of s.moeglichkeiten) {
      const wo = `Station „${s.id}“, Möglichkeit „${m.id}“`;
      if (m.weiter !== null && !stationen.has(m.weiter)) f.push(`${wo}: Die Station „${m.weiter}“ gibt es nicht.`);
      if (m.art !== undefined && !zugarten.has(m.art)) f.push(`${wo}: Die Zugart „${m.art}“ gibt es nicht.`);
      for (const key of Object.keys(m.wirkung ?? {})) if (!groessen.has(key)) f.push(`${wo}: Die Größe „${key}“ gibt es nicht.`);
      for (const n of m.notiz ?? []) if (!vermerk.has(n.feld)) f.push(`${wo}: Das Vermerkfeld „${n.feld}“ gibt es nicht.`);
    }
  }
  // Kein Weg führt im Kreis: Wer zurückkehren könnte, käme nie an.
  const farbe = new Map<string, 1 | 2>();
  const kreis = (id: string): boolean => {
    if (farbe.get(id) === 1) return true;
    if (farbe.get(id) === 2) return false;
    farbe.set(id, 1);
    for (const m of stationen.get(id)?.moeglichkeiten ?? []) if (m.weiter !== null && stationen.has(m.weiter) && kreis(m.weiter)) return true;
    farbe.set(id, 2);
    return false;
  };
  if (fall.stationen.some((s) => kreis(s.id))) f.push("Ein Weg führt im Kreis — jede Station darf auf einem Weg nur einmal vorkommen.");
  else {
    const erreicht = new Set<string>();
    for (const v of fall.verlaeufe) {
      if (!stationen.has(v.start)) {
        f.push(`Verlauf „${v.titel}“: Die erste Station „${v.start}“ gibt es nicht.`);
        continue;
      }
      const wege = alleWege(fall, v.id);
      if (wege.length < 2) f.push(`Verlauf „${v.titel}“ hat nur einen Weg — dann gibt es nichts zu entscheiden.`);
      if (wege.some((w) => w.length >= WEG_MAX)) f.push(`Verlauf „${v.titel}“: Ein Weg hat mehr als ${WEG_MAX - 1} Entscheidungen.`);
      for (const w of wege) for (const s of spiele(fall, v.id, w).weg) erreicht.add(s.station.id);
      // Jeder zu Ende gespielte Weg braucht einen Ausgang.
      if (fall.ausgaenge.length && wege.some((w) => spiele(fall, v.id, w).ausgang === null)) f.push(`Verlauf „${v.titel}“: Mindestens ein Weg endet ohne Ausgang — der letzte Ausgang darf keine Bedingung haben.`);
    }
    for (const s of fall.stationen) if (!erreicht.has(s.id)) f.push(`Die Station „${s.id}“ erreicht kein Verlauf.`);
  }
  for (const a of fall.ausgaenge) {
    for (const s of a.wenn ?? []) {
      const wo = `Ausgang „${a.titel}“`;
      const genannt = [s.groesse !== undefined, s.zugart !== undefined, s.vermerk === true].filter(Boolean).length;
      if (genannt !== 1) f.push(`${wo}: Eine Bedingung nennt genau eines — eine Größe, eine Zugart oder den Vermerk.`);
      if (s.groesse !== undefined && !groessen.has(s.groesse)) f.push(`${wo}: Die Größe „${s.groesse}“ gibt es nicht.`);
      if (s.zugart !== undefined && !zugarten.has(s.zugart)) f.push(`${wo}: Die Zugart „${s.zugart}“ gibt es nicht.`);
      if (s.mindestens === undefined && s.hoechstens === undefined) f.push(`${wo}: Es fehlt „mindestens“ oder „hoechstens“.`);
    }
  }
  return [...new Set(f)];
}
