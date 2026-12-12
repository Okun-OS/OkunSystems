/**
 * Das Datenlabor: eine kleine, erfundene Tabelle — und die Frage, was davon
 * hinausgehen muss.
 *
 * Lernende entscheiden je Spalte, ob sie bleibt, und je Frage, ob sie gestellt
 * wird. Daraus rechnet das Labor, was hinausgeht, was sich damit beantworten
 * lässt und was unnötig mitgeht. Gerechnet wird mit festen Regeln aus den
 * Zeilen der Lektionsdatei; nichts wird geschätzt oder erzeugt.
 *
 * Reine Funktionen ohne Zustand: dieselbe Lage ergibt dasselbe Ergebnis, im
 * Browser wie im Test.
 */

export const DATENLABOR_ENGINE = 1;

export type Zelle = string | number;
export type Merkmal = "person" | "vertraulich";

export interface Spalte {
  key: string;
  label: string;
  art: "text" | "zahl";
  /** Warum diese Spalte besondere Vorsicht verlangt: eine Angabe zu einer Person oder etwas Vertrauliches. */
  merkmal?: Merkmal;
  einheit?: string;
  erklaerung?: string;
}

export interface Auswertung {
  id: string;
  /** Die Frage in ganzer Länge und in zwei, drei Wörtern. */
  frage: string;
  kurz: string;
  /** Wonach gruppiert wird — keine Spalte heißt: eine einzige Zahl. */
  gruppe: string[];
  mass: "anzahl" | "summe";
  /** Bei `summe`: die Zahlenspalte. */
  feld?: string;
  /** Der Schlüssel, an dem doppelte Zeilen erkannt werden. Fehlt eine seiner Spalten, wird ohne Prüfung gerechnet. */
  eindeutig?: string[];
  /** Eine Spalte, deren Wert das Vorzeichen bestimmt — etwa „Gutschrift“. Fehlt sie, wird alles addiert. */
  vorzeichen?: { spalte: string; negativ: string[] };
  /** Weitere Spalten, ohne die sich die Frage nicht beantworten lässt. */
  braucht?: string[];
  einheit?: string;
  /** Steht da, sobald die Frage gestellt ist — etwa, dass sie eine eigene Begründung braucht. */
  hinweis?: string;
  /** Was es bedeutet, wenn der Schlüssel oder das Vorzeichen fehlt. */
  ohneSchluessel?: string;
  ohneVorzeichen?: string;
}

/** Woran ein Kriterium eine Zeile misst: ein Wert, eine Obergrenze, eine Untergrenze. */
export interface Bedingung {
  ist?: string;
  hoechstens?: number;
  mindestens?: number;
}

/**
 * Ein Kriterium einer Vorauswahl: eine Spalte und eine Bedingung. `anforderung`
 * heißt: Das ist, was die Aufgabe wirklich verlangt. `stellvertreter` heißt: Es
 * soll etwas anderes anzeigen, als es misst.
 */
export interface Kriterium {
  spalte: string;
  text: string;
  bedingung: Bedingung;
  art: "anforderung" | "stellvertreter";
  /** Warum es trägt — oder warum nicht. Steht in der Prüfung, sobald das Kriterium an ist. */
  begruendung: string;
}

/** Eine Vorauswahl über die Zeilen einer Tabelle — und die Spalte, an der ihr Ergebnis geprüft wird. */
export interface Auswahl {
  /** Wofür ausgewählt wird. */
  wofuer: string;
  /** Die Spalte, nach der die Quoten verglichen werden. Sie ist nie ein Kriterium. */
  gruppe: string;
  /** Die Spalte, die eine Zeile benennt — etwa die Nummer der Bewerbung. */
  name: string;
  kriterien: Kriterium[];
}

export interface Tabelle {
  id: string;
  titel: string;
  beschreibung: string;
  /** Wohin die Daten gehen sollen. */
  ziel: string;
  /** Wie eine Zeile heißt: „Bestellung“, „Beleg“. */
  zeile: { eins: string; viele: string };
  spalten: Spalte[];
  zeilen: Zelle[][];
  auswertungen: Auswertung[];
  /** Mit Vorauswahl ist die Tabelle keine Weitergabe, sondern eine Auswahl: Kriterien an und aus, Quoten je Gruppe. */
  auswahl?: Auswahl;
}

/** Ein vorbereiteter Stand: eine Tabelle, die gestrichenen Spalten, die gestellten Fragen. */
export interface Vorgabe {
  id: string;
  titel: string;
  beschreibung: string;
  tabelle: string;
  gestrichen: string[];
  gefragt: string[];
  /** Bei einer Vorauswahl: die Spalten der eingeschalteten Kriterien. */
  aktiv?: string[];
}

export interface Labor {
  tabellen: Tabelle[];
  szenarien: Vorgabe[];
}

/** Die Lage einer Tabelle: was gestrichen ist und was gefragt wird. */
export interface Lage {
  tabelle: string;
  gestrichen: string[];
  gefragt: string[];
  /** Bei einer Vorauswahl: die Spalten der eingeschalteten Kriterien — sonst leer. */
  aktiv: string[];
}

/** Eine Lage, wie sie hereinkommt: Bei einer Weitergabe darf `aktiv` fehlen. */
export type Lageeingabe = Omit<Lage, "aktiv"> & { aktiv?: string[] };

export interface Ergebniszeile {
  gruppe: string[];
  wert: number;
}

export interface Rechnung {
  zeilen: Ergebniszeile[];
  gesamt: number;
  /** Wie viele Zeilen als doppelt erkannt und nicht mitgezählt wurden. */
  doppelt: number;
}

export interface Antwort {
  auswertung: Auswertung;
  gefragt: boolean;
  /** Die Spalten zum Gruppieren und Rechnen sind da. */
  moeglich: boolean;
  /** Was zum Beantworten fehlt. */
  fehlt: Spalte[];
  /** Was zum richtigen Rechnen fehlt: der Schlüssel für doppelte Zeilen, die Spalte für das Vorzeichen. */
  ohneSchluessel: Spalte[];
  ohneVorzeichen: Spalte[];
  /** Gerechnet mit dem, was da ist — leer, wenn die Frage sich nicht beantworten lässt. */
  rechnung: Rechnung | null;
  /** Gerechnet mit allen Spalten: das Ergebnis, das richtig wäre. */
  richtig: Rechnung;
  /** Das Ergebnis stimmt mit dem richtigen überein. */
  stimmt: boolean;
}

export type Befundart = "nichts-gefragt" | "fehlt" | "schluessel" | "vorzeichen" | "unnoetig" | "person-gebraucht";

export interface Befund {
  art: Befundart;
  stufe: "fehler" | "hinweis";
  text: string;
  spalten: string[];
  auswertung?: string;
}

/** `unbeantwortet`: eine gestellte Frage geht nicht oder nicht richtig auf. `zuviel`: alles beantwortet, aber es geht mehr hinaus als nötig. `sparsam`: beantwortet, und nichts geht unnötig hinaus. */
export type Stand = "unbeantwortet" | "zuviel" | "sparsam";

export interface Ergebnis {
  tabelle: Tabelle;
  lage: Lage;
  bleibt: Spalte[];
  gestrichen: Spalte[];
  /** Was hinausgeht: die verbleibenden Spalten aller Zeilen. */
  ausgang: { spalten: Spalte[]; zeilen: Zelle[][] };
  antworten: Antwort[];
  /** Je Spalte: die gestellten Fragen, die sie brauchen. */
  gebraucht: Record<string, string[]>;
  befunde: Befund[];
  stand: Stand;
  zahlen: { zeilen: number; spalten: number; bleiben: number; heikel: number; heikelBleibt: number; unnoetig: number };
}

export const MERKMALNAME: Record<Merkmal, string> = { person: "Angabe zu einer Person", vertraulich: "vertraulich" };

const rund = (n: number) => Math.round(n * 100) / 100;

/** Eine Zahl, wie sie auf der Seite und im Export steht: deutsch, höchstens zwei Stellen, mit echtem Minus. */
export function alsZahl(n: number, einheit?: string): string {
  const z = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 }).format(rund(n)).replace("-", "−");
  return einheit ? `${z} ${einheit}` : z;
}

export const alsZelle = (z: Zelle, s: Spalte): string => (typeof z === "number" ? alsZahl(z, s.einheit) : z);

/** „A“, „A und B“, „A, B und C“. */
export function reihe(namen: string[]): string {
  if (namen.length <= 1) return namen[0] ?? "";
  return `${namen.slice(0, -1).join(", ")} und ${namen[namen.length - 1]}`;
}

export const tabelleVon = (labor: Labor, id: string): Tabelle => labor.tabellen.find((t) => t.id === id) ?? labor.tabellen[0];

/** Die Lage eines vorbereiteten Stands — in der Reihenfolge der Tabelle. */
export function lageVon(labor: Labor, v: Vorgabe): Lage {
  return leseLage(labor, v);
}

/** Liest eine Lage nachsichtig: Unbekanntes fällt weg, die Reihenfolge ist die der Tabelle. Passt gar nichts, gilt der erste vorbereitete Stand. */
export function leseLage(labor: Labor, roh: unknown): Lage {
  const o = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : {};
  const t = labor.tabellen.find((x) => x.id === o.tabelle);
  if (!t) {
    const erste = labor.szenarien[0];
    return erste ? leseLage(labor, { tabelle: erste.tabelle, gestrichen: erste.gestrichen, gefragt: erste.gefragt, aktiv: erste.aktiv }) : { tabelle: labor.tabellen[0].id, gestrichen: [], gefragt: [], aktiv: [] };
  }
  const liste = (x: unknown) => new Set(Array.isArray(x) ? x.filter((y): y is string => typeof y === "string") : []);
  const gestrichen = liste(o.gestrichen);
  const gefragt = liste(o.gefragt);
  const aktiv = liste(o.aktiv);
  return {
    tabelle: t.id,
    gestrichen: t.spalten.filter((s) => gestrichen.has(s.key)).map((s) => s.key),
    gefragt: t.auswertungen.filter((a) => gefragt.has(a.id)).map((a) => a.id),
    aktiv: (t.auswahl?.kriterien ?? []).filter((k) => aktiv.has(k.spalte)).map((k) => k.spalte),
  };
}

export const gleicheLage = (a: Lage, b: Lage): boolean =>
  a.tabelle === b.tabelle && a.gestrichen.join("|") === b.gestrichen.join("|") && a.gefragt.join("|") === b.gefragt.join("|") && a.aktiv.join("|") === b.aktiv.join("|");

/** Der vorbereitete Stand, der genau dieser Lage entspricht — oder keiner. */
export function erkenne(labor: Labor, lage: Lageeingabe): Vorgabe | null {
  const l = leseLage(labor, lage);
  return labor.szenarien.find((v) => gleicheLage(lageVon(labor, v), l)) ?? null;
}

/** Die Spalten, ohne die sich eine Frage nicht beantworten lässt. */
export function pflichtspalten(a: Auswertung): string[] {
  return [...new Set([...a.gruppe, ...(a.mass === "summe" && a.feld ? [a.feld] : []), ...(a.braucht ?? [])])];
}

/** Alle Spalten, die eine Frage braucht, um richtig beantwortet zu werden. */
export function spaltenVon(a: Auswertung): string[] {
  return [...new Set([...pflichtspalten(a), ...(a.eindeutig ?? []), ...(a.vorzeichen ? [a.vorzeichen.spalte] : [])])];
}

/**
 * Rechnet eine Auswertung über die Zeilen einer Tabelle — mit den Spalten,
 * die da sind. Fehlt der Schlüssel, zählen doppelte Zeilen mit; fehlt die
 * Spalte für das Vorzeichen, wird alles addiert. Die Gruppen stehen in der
 * Reihenfolge, in der sie in der Tabelle zuerst vorkommen.
 */
export function werte(t: Tabelle, a: Auswertung, da: ReadonlySet<string>): Rechnung {
  const ort = new Map(t.spalten.map((s, i) => [s.key, i]));
  const zelle = (z: Zelle[], key: string) => z[ort.get(key) as number];
  const mitSchluessel = !!a.eindeutig?.length && a.eindeutig.every((k) => da.has(k));
  const mitVorzeichen = !!a.vorzeichen && da.has(a.vorzeichen.spalte);
  const gesehen = new Set<string>();
  const gruppen = new Map<string, Ergebniszeile>();
  let doppelt = 0;
  for (const z of t.zeilen) {
    if (mitSchluessel) {
      const k = JSON.stringify((a.eindeutig as string[]).map((s) => zelle(z, s)));
      if (gesehen.has(k)) {
        doppelt++;
        continue;
      }
      gesehen.add(k);
    }
    const gruppe = a.gruppe.map((s) => String(zelle(z, s)));
    const k = JSON.stringify(gruppe);
    const eintrag = gruppen.get(k) ?? { gruppe, wert: 0 };
    let n = a.mass === "anzahl" ? 1 : Number(zelle(z, a.feld as string));
    if (a.mass === "summe" && mitVorzeichen && a.vorzeichen!.negativ.includes(String(zelle(z, a.vorzeichen!.spalte)))) n = -n;
    eintrag.wert = rund(eintrag.wert + n);
    gruppen.set(k, eintrag);
  }
  const zeilen = [...gruppen.values()];
  return { zeilen, gesamt: rund(zeilen.reduce((s, x) => s + x.wert, 0)), doppelt };
}

const gleicheRechnung = (a: Rechnung, b: Rechnung) => JSON.stringify(a.zeilen) === JSON.stringify(b.zeilen) && a.gesamt === b.gesamt;

/** Das Ergebnis einer Lage: was hinausgeht, was sich beantworten lässt, was dabei auffällt. */
export function rechne(labor: Labor, roh: Lageeingabe): Ergebnis {
  const lage = leseLage(labor, roh);
  const t = tabelleVon(labor, lage.tabelle);
  const weg = new Set(lage.gestrichen);
  const bleibt = t.spalten.filter((s) => !weg.has(s.key));
  const gestrichen = t.spalten.filter((s) => weg.has(s.key));
  const da = new Set(bleibt.map((s) => s.key));
  const alle = new Set(t.spalten.map((s) => s.key));
  const spalte = (key: string) => t.spalten.find((s) => s.key === key) as Spalte;
  const name = (keys: string[]) => reihe(keys.map((k) => spalte(k).label));

  const antworten: Antwort[] = t.auswertungen.map((a) => {
    const fehlt = pflichtspalten(a).filter((k) => !da.has(k)).map(spalte);
    const moeglich = fehlt.length === 0;
    const ohneSchluessel = (a.eindeutig ?? []).filter((k) => !da.has(k)).map(spalte);
    const ohneVorzeichen = a.vorzeichen && !da.has(a.vorzeichen.spalte) ? [spalte(a.vorzeichen.spalte)] : [];
    const richtig = werte(t, a, alle);
    const rechnung = moeglich ? werte(t, a, da) : null;
    return { auswertung: a, gefragt: lage.gefragt.includes(a.id), moeglich, fehlt, ohneSchluessel, ohneVorzeichen, rechnung, richtig, stimmt: !!rechnung && gleicheRechnung(rechnung, richtig) };
  });

  const gestellt = antworten.filter((x) => x.gefragt);
  const gebraucht: Record<string, string[]> = {};
  for (const s of t.spalten) gebraucht[s.key] = gestellt.filter((x) => spaltenVon(x.auswertung).includes(s.key)).map((x) => x.auswertung.id);

  const befunde: Befund[] = [];
  if (gestellt.length === 0) {
    befunde.push({ art: "nichts-gefragt", stufe: "fehler", text: "Es ist keine Frage gestellt. Ohne Zweck lässt sich nicht sagen, welche Spalte gebraucht wird — dann wird keine gebraucht.", spalten: [] });
  }
  for (const x of gestellt) {
    const a = x.auswertung;
    if (!x.moeglich) {
      const k = x.fehlt.map((s) => s.key);
      befunde.push({ art: "fehlt", stufe: "fehler", text: `„${a.kurz}“ lässt sich so nicht beantworten: Es ${k.length === 1 ? "fehlt" : "fehlen"} ${name(k)}.`, spalten: k, auswertung: a.id });
      continue;
    }
    if (x.ohneSchluessel.length > 0) {
      const k = x.ohneSchluessel.map((s) => s.key);
      befunde.push({ art: "schluessel", stufe: "fehler", text: a.ohneSchluessel ?? `„${a.kurz}“: Ohne ${name(k)} lassen sich doppelte Zeilen nicht erkennen — sie zählen mit.`, spalten: k, auswertung: a.id });
    }
    if (x.ohneVorzeichen.length > 0) {
      const k = x.ohneVorzeichen.map((s) => s.key);
      befunde.push({ art: "vorzeichen", stufe: "fehler", text: a.ohneVorzeichen ?? `„${a.kurz}“: Ohne ${name(k)} lässt sich nicht erkennen, was abzuziehen ist — alles wird addiert.`, spalten: k, auswertung: a.id });
    }
  }
  const unnoetig = bleibt.filter((s) => gebraucht[s.key].length === 0);
  for (const s of unnoetig) {
    const zusatz = s.merkmal === "person" ? " — und gehört zu einer Person" : s.merkmal === "vertraulich" ? " — und ist vertraulich" : "";
    befunde.push({ art: "unnoetig", stufe: s.merkmal ? "fehler" : "hinweis", text: `${s.label} geht hinaus, wird aber für keine gestellte Frage gebraucht${zusatz}.`, spalten: [s.key] });
  }
  for (const s of bleibt.filter((x) => x.merkmal === "person" && gebraucht[x.key].length > 0)) {
    const fragen = gebraucht[s.key].map((id) => `„${(t.auswertungen.find((a) => a.id === id) as Auswertung).kurz}“`);
    befunde.push({ art: "person-gebraucht", stufe: "hinweis", text: `${s.label} gehört zu einer Person und geht hinaus, weil ${reihe(fragen)} danach ${fragen.length === 1 ? "fragt" : "fragen"}. Ob diese Frage gestellt werden darf, entscheidet das Labor nicht.`, spalten: [s.key] });
  }

  const offen = befunde.some((b) => b.art === "nichts-gefragt" || b.art === "fehlt" || b.art === "schluessel" || b.art === "vorzeichen");
  const stand: Stand = offen ? "unbeantwortet" : unnoetig.length > 0 ? "zuviel" : "sparsam";
  const ort = new Map(t.spalten.map((s, i) => [s.key, i]));
  return {
    tabelle: t,
    lage,
    bleibt,
    gestrichen,
    ausgang: { spalten: bleibt, zeilen: bleibt.length === 0 ? [] : t.zeilen.map((z) => bleibt.map((s) => z[ort.get(s.key) as number])) },
    antworten,
    gebraucht,
    befunde,
    stand,
    zahlen: {
      zeilen: t.zeilen.length,
      spalten: t.spalten.length,
      bleiben: bleibt.length,
      heikel: t.spalten.filter((s) => s.merkmal).length,
      heikelBleibt: bleibt.filter((s) => s.merkmal).length,
      unnoetig: unnoetig.length,
    },
  };
}

// ——— Vorauswahl ———

/** Trifft die Bedingung auf diesen Wert zu? Ein Text wird als Text verglichen, eine Grenze nur mit einer Zahl. */
export function trifft(b: Bedingung, z: Zelle): boolean {
  if (b.ist !== undefined && String(z) !== b.ist) return false;
  if (b.hoechstens !== undefined && !(typeof z === "number" && z <= b.hoechstens)) return false;
  if (b.mindestens !== undefined && !(typeof z === "number" && z >= b.mindestens)) return false;
  return true;
}

export interface Auswahlzeile {
  name: string;
  zellen: Zelle[];
  gruppe: string;
  /** Kommt mit den eingeschalteten Kriterien weiter. */
  weiter: boolean;
  /** Die eingeschalteten Kriterien, an denen die Zeile scheitert. */
  scheitert: Kriterium[];
  /** Erfüllt, was die Aufgabe wirklich verlangt — gleich, was eingeschaltet ist. */
  erfuellt: boolean;
}

export interface Quote {
  gruppe: string;
  alle: number;
  weiter: number;
  /** In ganzen Prozent. */
  prozent: number;
}

/** `leer`: kein Kriterium ist an. `stellvertreter`: mindestens eines misst etwas anderes, als es anzeigen soll. `luecke`: nur Anforderungen, aber nicht alle. `sachlich`: genau die Anforderungen. */
export type Auswahlstand = "leer" | "stellvertreter" | "luecke" | "sachlich";

export interface Auswahlbefund {
  art: "leer" | "stellvertreter" | "anforderung-fehlt" | "folge" | "abstand" | "rangliste";
  stufe: "fehler" | "hinweis";
  text: string;
}

export interface Auswahlergebnis {
  tabelle: Tabelle;
  auswahl: Auswahl;
  lage: Lage;
  aktiv: Kriterium[];
  zeilen: Auswahlzeile[];
  weiter: number;
  quoten: Quote[];
  /** Der größte Unterschied zwischen zwei Gruppen, in Prozentpunkten. */
  abstand: number;
  /** Erfüllen die Anforderung, kommen aber nicht weiter. */
  erfuelltAberRaus: Auswahlzeile[];
  /** Kommen weiter, erfüllen die Anforderung aber nicht. */
  weiterOhneErfuellt: Auswahlzeile[];
  befunde: Auswahlbefund[];
  stand: Auswahlstand;
}

const mal = (n: number, eins: string, viele: string) => (n === 1 ? `eine ${eins}` : `${n} ${viele}`);

/** Das Ergebnis einer Vorauswahl: wer weiterkommt, die Quote je Gruppe, und was dabei auffällt. */
export function waehle(labor: Labor, roh: Lageeingabe): Auswahlergebnis | null {
  const lage = leseLage(labor, roh);
  const t = tabelleVon(labor, lage.tabelle);
  const a = t.auswahl;
  if (!a) return null;
  const ort = new Map(t.spalten.map((s, i) => [s.key, i]));
  const wert = (z: Zelle[], key: string) => z[ort.get(key) as number];
  const aktiv = a.kriterien.filter((k) => lage.aktiv.includes(k.spalte));
  const noetig = a.kriterien.filter((k) => k.art === "anforderung");
  const zeilen: Auswahlzeile[] = t.zeilen.map((z) => {
    const scheitert = aktiv.filter((k) => !trifft(k.bedingung, wert(z, k.spalte)));
    return { name: String(wert(z, a.name)), zellen: z, gruppe: String(wert(z, a.gruppe)), weiter: scheitert.length === 0, scheitert, erfuellt: noetig.every((k) => trifft(k.bedingung, wert(z, k.spalte))) };
  });
  const gruppen = [...new Set(zeilen.map((z) => z.gruppe))];
  const quoten: Quote[] = gruppen.map((g) => {
    const alle = zeilen.filter((z) => z.gruppe === g);
    const weiter = alle.filter((z) => z.weiter).length;
    return { gruppe: g, alle: alle.length, weiter, prozent: Math.round((weiter / alle.length) * 100) };
  });
  const abstand = quoten.length ? Math.max(...quoten.map((q) => q.prozent)) - Math.min(...quoten.map((q) => q.prozent)) : 0;
  const erfuelltAberRaus = zeilen.filter((z) => z.erfuellt && !z.weiter);
  const weiterOhneErfuellt = zeilen.filter((z) => !z.erfuellt && z.weiter);
  const stellvertreter = aktiv.filter((k) => k.art === "stellvertreter");
  const fehlend = noetig.filter((k) => !aktiv.includes(k));
  const stand: Auswahlstand = aktiv.length === 0 ? "leer" : stellvertreter.length > 0 ? "stellvertreter" : fehlend.length > 0 ? "luecke" : "sachlich";

  const befunde: Auswahlbefund[] = [];
  const eins = t.zeile.eins;
  const viele = t.zeile.viele;
  if (aktiv.length === 0) befunde.push({ art: "leer", stufe: "hinweis", text: `Kein Kriterium ist eingeschaltet: Jede ${eins} kommt weiter. Eine Vorauswahl findet nicht statt.` });
  for (const k of stellvertreter) befunde.push({ art: "stellvertreter", stufe: "fehler", text: `„${k.text}“: ${k.begruendung}` });
  if (aktiv.length > 0) for (const k of fehlend) befunde.push({ art: "anforderung-fehlt", stufe: "fehler", text: `„${k.text}“ ist nicht eingeschaltet. ${k.begruendung}` });
  if (aktiv.length > 0 && (erfuelltAberRaus.length > 0 || weiterOhneErfuellt.length > 0)) {
    const teile: string[] = [];
    if (erfuelltAberRaus.length > 0) teile.push(`${mal(erfuelltAberRaus.length, eins, viele)} ${erfuelltAberRaus.length === 1 ? "erfüllt" : "erfüllen"} die Anforderung und ${erfuelltAberRaus.length === 1 ? "kommt" : "kommen"} trotzdem nicht weiter (${reihe(erfuelltAberRaus.map((z) => z.name))})`);
    if (weiterOhneErfuellt.length > 0) teile.push(`${mal(weiterOhneErfuellt.length, eins, viele)} ${weiterOhneErfuellt.length === 1 ? "kommt" : "kommen"} weiter, ohne sie zu erfüllen (${reihe(weiterOhneErfuellt.map((z) => z.name))})`);
    befunde.push({ art: "folge", stufe: "fehler", text: `${teile.join("; ").replace(/^e/, "E")}.` });
  }
  if (aktiv.length > 0 && abstand > 0) {
    befunde.push({ art: "abstand", stufe: "hinweis", text: `Die Quoten liegen ${abstand} Prozentpunkte auseinander (${quoten.map((q) => `${q.gruppe}: ${q.prozent} %`).join(", ")}). Das ist ein Anlass zu prüfen, woran es liegt — kein Urteil.` });
  }
  if (stand === "sachlich") befunde.push({ art: "rangliste", stufe: "hinweis", text: `Die Vorauswahl sagt, wer die Anforderung erfüllt — nicht, wer besser ist. Sie bildet keine Rangliste; die Entscheidung trifft ein Mensch.` });
  return { tabelle: t, auswahl: a, lage, aktiv, zeilen, weiter: zeilen.filter((z) => z.weiter).length, quoten, abstand, erfuelltAberRaus, weiterOhneErfuellt, befunde, stand };
}

export const AUSWAHLSTAND: Record<Auswahlstand, { titel: string; text: string }> = {
  leer: { titel: "Es findet keine Vorauswahl statt", text: "Kein Kriterium ist eingeschaltet." },
  stellvertreter: { titel: "Ein Stellvertreter entscheidet mit", text: "Mindestens ein eingeschaltetes Kriterium misst etwas anderes, als es anzeigen soll." },
  luecke: { titel: "Die Anforderung wird nicht ganz geprüft", text: "Kein Stellvertreter ist eingeschaltet — aber auch nicht alles, was die Aufgabe verlangt." },
  sachlich: { titel: "Nur die Anforderung entscheidet", text: "Eingeschaltet ist genau das, was die Aufgabe verlangt — für alle gleich." },
};

/** Die Vorauswahl als Textdatei: die Kriterien, wer weiterkommt, die Quoten, die Prüfung, die Grenzen. */
export function alsAuswahlbericht(p: { titel: string; ergebnis: Auswahlergebnis; hinweise: string[]; datum: string }): string {
  const e = p.ergebnis;
  const t = e.tabelle;
  const z: string[] = [`# ${p.titel}`, "", `Stand vom ${p.datum} · ${t.titel} · Vorauswahl für: ${e.auswahl.wofuer}`, "", "## Eingeschaltete Kriterien", ""];
  if (e.aktiv.length === 0) z.push("Keine.");
  for (const k of e.aktiv) z.push(`- ${k.text}`);
  z.push("", "## Wer weiterkommt", "", `${e.weiter} von ${e.zeilen.length} ${t.zeile.viele}.`, "");
  z.push(`| ${t.spalten.map((s) => zelleMd(s.label)).join(" | ")} | Ergebnis |`, `| ${t.spalten.map((s) => (s.art === "zahl" ? "---:" : "---")).join(" | ")} | --- |`);
  for (const zeile of e.zeilen) z.push(`| ${zeile.zellen.map((c, i) => zelleMd(alsZelle(c, t.spalten[i]))).join(" | ")} | ${zeile.weiter ? "weiter" : `nicht weiter: ${zeile.scheitert.map((k) => k.text).join("; ")}`} |`);
  z.push("", "## Quote je Gruppe", "");
  for (const q of e.quoten) z.push(`- ${q.gruppe}: ${q.weiter} von ${q.alle} (${q.prozent} %)`);
  z.push("", "## Prüfung", "", `**${AUSWAHLSTAND[e.stand].titel}.** ${AUSWAHLSTAND[e.stand].text}`, "");
  for (const b of e.befunde) z.push(`- ${b.stufe === "fehler" ? "Befund" : "Hinweis"}: ${b.text}`);
  if (e.befunde.length > 0) z.push("");
  z.push("## Grenzen", "");
  for (const h of p.hinweise) z.push(`- ${h}`);
  z.push("", "Die Daten sind erfunden. Gerechnet wird mit festen Regeln; es rechnet kein KI-Modell, und niemand wird bewertet.", "");
  return z.join("\n");
}

export const STANDTEXT: Record<Stand, { titel: string; text: string }> = {
  unbeantwortet: { titel: "Die Frage geht so nicht auf", text: "Mindestens eine gestellte Frage lässt sich mit dem, was hinausgeht, nicht oder nicht richtig beantworten." },
  zuviel: { titel: "Beantwortet — aber es geht mehr hinaus als nötig", text: "Jede gestellte Frage lässt sich beantworten. Mindestens eine Spalte geht mit, die keine von ihnen braucht." },
  sparsam: { titel: "Beantwortet, und nichts geht unnötig hinaus", text: "Jede Spalte, die hinausgeht, wird von einer gestellten Frage gebraucht — und jede gestellte Frage geht auf." },
};

/** Die Zeilen einer Rechnung als Text: „März: 3“, „März · Vorlagen: 2“; ohne Gruppe nur die Zahl. */
export function alsErgebnis(r: Rechnung, a: Auswertung): string[] {
  if (a.gruppe.length === 0) return [alsZahl(r.gesamt, a.einheit)];
  return r.zeilen.map((z) => `${z.gruppe.join(" · ")}: ${alsZahl(z.wert, a.einheit)}`);
}

const zelleMd = (s: string) => s.replace(/\|/g, "\\|");

/** Der Stand als Textdatei: die Fragen, was hinausgeht, die Auswertung, die Prüfung, die Grenzen. */
export function alsBericht(p: { titel: string; ergebnis: Ergebnis; hinweise: string[]; datum: string }): string {
  const e = p.ergebnis;
  const t = e.tabelle;
  const z: string[] = [`# ${p.titel}`, "", `Stand vom ${p.datum} · ${t.titel} · Ziel: ${t.ziel}`, "", "## Gestellte Fragen", ""];
  const gestellt = e.antworten.filter((x) => x.gefragt);
  if (gestellt.length === 0) z.push("Keine.");
  for (const x of gestellt) z.push(`- ${x.auswertung.frage}`);
  z.push("", "## Was hinausgeht", "");
  if (e.bleibt.length === 0) z.push("Nichts — jede Spalte ist gestrichen.");
  else {
    z.push(`${e.zahlen.zeilen} ${e.zahlen.zeilen === 1 ? t.zeile.eins : t.zeile.viele}, ${e.zahlen.bleiben} von ${e.zahlen.spalten} Spalten.`, "");
    z.push(`| ${e.ausgang.spalten.map((s) => zelleMd(s.label)).join(" | ")} |`, `| ${e.ausgang.spalten.map((s) => (s.art === "zahl" ? "---:" : "---")).join(" | ")} |`);
    for (const zeile of e.ausgang.zeilen) z.push(`| ${zeile.map((c, i) => zelleMd(alsZelle(c, e.ausgang.spalten[i]))).join(" | ")} |`);
  }
  z.push("", `Gestrichen: ${e.gestrichen.length ? reihe(e.gestrichen.map((s) => s.label)) : "nichts"}.`, "", "## Auswertung", "");
  if (gestellt.length === 0) z.push("Keine Frage gestellt.", "");
  for (const x of gestellt) {
    z.push(`### ${x.auswertung.kurz}`, "");
    if (!x.rechnung) z.push(`Nicht zu beantworten: Es ${x.fehlt.length === 1 ? "fehlt" : "fehlen"} ${reihe(x.fehlt.map((s) => s.label))}.`);
    else {
      for (const zeile of alsErgebnis(x.rechnung, x.auswertung)) z.push(`- ${zeile}`);
      if (x.auswertung.gruppe.length > 0) z.push(`- Zusammen: ${alsZahl(x.rechnung.gesamt, x.auswertung.einheit)}`);
      if (!x.stimmt) z.push("", `Das stimmt so nicht. Mit allen nötigen Spalten: ${x.auswertung.gruppe.length > 0 ? `${alsErgebnis(x.richtig, x.auswertung).join("; ")}; zusammen ${alsZahl(x.richtig.gesamt, x.auswertung.einheit)}` : alsZahl(x.richtig.gesamt, x.auswertung.einheit)}.`);
    }
    z.push("");
  }
  z.push("## Prüfung", "", `**${STANDTEXT[e.stand].titel}.** ${STANDTEXT[e.stand].text}`, "");
  for (const b of e.befunde) z.push(`- ${b.stufe === "fehler" ? "Befund" : "Hinweis"}: ${b.text}`);
  if (e.befunde.length > 0) z.push("");
  z.push("## Grenzen", "");
  for (const h of p.hinweise) z.push(`- ${h}`);
  z.push("", "Die Daten sind erfunden. Geprüft wird mit festen Regeln; es rechnet kein KI-Modell.", "");
  return z.join("\n");
}

/** Prüft ein Labor beim Einlesen. Gibt Sätze zurück; leer heißt: in Ordnung. */
export function pruefeLabor(labor: Labor): string[] {
  const f: string[] = [];
  const doppelte = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) !== i);
  for (const d of doppelte(labor.tabellen.map((t) => t.id))) f.push(`Die Tabelle „${d}“ gibt es zweimal.`);
  for (const d of doppelte(labor.szenarien.map((s) => s.id))) f.push(`Den vorbereiteten Stand „${d}“ gibt es zweimal.`);
  for (const t of labor.tabellen) {
    const spalten = new Map(t.spalten.map((s) => [s.key, s]));
    for (const d of doppelte(t.spalten.map((s) => s.key))) f.push(`${t.titel}: Die Spalte „${d}“ gibt es zweimal.`);
    for (const d of doppelte(t.auswertungen.map((a) => a.id))) f.push(`${t.titel}: Die Auswertung „${d}“ gibt es zweimal.`);
    t.zeilen.forEach((z, i) => {
      if (z.length !== t.spalten.length) f.push(`${t.titel}: Zeile ${i + 1} hat ${z.length} Werte, die Tabelle hat ${t.spalten.length} Spalten.`);
      else
        z.forEach((c, j) => {
          const s = t.spalten[j];
          if (s.art === "zahl" && (typeof c !== "number" || !Number.isFinite(c))) f.push(`${t.titel}: Zeile ${i + 1}, „${s.label}“ ist keine Zahl.`);
          if (s.art === "text" && typeof c !== "string") f.push(`${t.titel}: Zeile ${i + 1}, „${s.label}“ ist kein Text.`);
        });
    });
    for (const a of t.auswertungen) {
      const nenne = (wo: string, keys: string[]) => {
        for (const k of keys) if (!spalten.has(k)) f.push(`${t.titel}, „${a.kurz}“: ${wo} nennt die Spalte „${k}“, die es nicht gibt.`);
      };
      nenne("Die Gruppe", a.gruppe);
      nenne("Der Schlüssel", a.eindeutig ?? []);
      nenne("„braucht“", a.braucht ?? []);
      if (a.vorzeichen) nenne("Das Vorzeichen", [a.vorzeichen.spalte]);
      if (a.mass === "summe") {
        if (!a.feld) f.push(`${t.titel}, „${a.kurz}“: Eine Summe braucht eine Zahlenspalte.`);
        else if (spalten.get(a.feld)?.art !== "zahl") f.push(`${t.titel}, „${a.kurz}“: „${a.feld}“ ist keine Zahlenspalte.`);
      } else if (a.feld || a.vorzeichen) f.push(`${t.titel}, „${a.kurz}“: Eine Anzahl hat weder Zahlenspalte noch Vorzeichen.`);
      if (a.eindeutig && a.eindeutig.length === 0) f.push(`${t.titel}, „${a.kurz}“: Der Schlüssel ist leer.`);
      if (new Set(a.gruppe).size !== a.gruppe.length) f.push(`${t.titel}, „${a.kurz}“: Die Gruppe nennt eine Spalte zweimal.`);
    }
    if (t.auswahl) {
      const a = t.auswahl;
      if (!spalten.has(a.gruppe)) f.push(`${t.titel}: Die Vorauswahl vergleicht nach der Spalte „${a.gruppe}“, die es nicht gibt.`);
      if (!spalten.has(a.name)) f.push(`${t.titel}: Die Vorauswahl benennt Zeilen nach der Spalte „${a.name}“, die es nicht gibt.`);
      for (const d of doppelte(a.kriterien.map((k) => k.spalte))) f.push(`${t.titel}: Für die Spalte „${d}“ gibt es zwei Kriterien.`);
      for (const k of a.kriterien) {
        const s = spalten.get(k.spalte);
        if (!s) {
          f.push(`${t.titel}: Das Kriterium „${k.text}“ nennt die Spalte „${k.spalte}“, die es nicht gibt.`);
          continue;
        }
        if (k.spalte === a.gruppe) f.push(`${t.titel}: „${s.label}“ ist die Spalte, an der das Ergebnis geprüft wird — sie kann kein Kriterium sein.`);
        const b = k.bedingung;
        if (b.ist === undefined && b.hoechstens === undefined && b.mindestens === undefined) f.push(`${t.titel}: Das Kriterium „${k.text}“ hat keine Bedingung.`);
        if ((b.hoechstens !== undefined || b.mindestens !== undefined) && s.art !== "zahl") f.push(`${t.titel}: Das Kriterium „${k.text}“ setzt eine Grenze an „${s.label}“ — das ist keine Zahlenspalte.`);
        if (b.ist !== undefined && s.art !== "text") f.push(`${t.titel}: Das Kriterium „${k.text}“ vergleicht „${s.label}“ mit einem Text — das ist eine Zahlenspalte.`);
      }
      if (!a.kriterien.some((k) => k.art === "anforderung")) f.push(`${t.titel}: Die Vorauswahl nennt keine Anforderung — es fehlt, woran ein Stellvertreter gemessen wird.`);
      if (new Set(t.zeilen.map((z) => String(z[t.spalten.findIndex((s) => s.key === a.gruppe)]))).size < 2 && spalten.has(a.gruppe)) f.push(`${t.titel}: Die Vorauswahl braucht mindestens zwei Gruppen zum Vergleichen.`);
    }
  }
  for (const v of labor.szenarien) {
    const t = labor.tabellen.find((x) => x.id === v.tabelle);
    if (!t) {
      f.push(`Der vorbereitete Stand „${v.titel}“ nennt die Tabelle „${v.tabelle}“, die es nicht gibt.`);
      continue;
    }
    for (const k of v.gestrichen) if (!t.spalten.some((s) => s.key === k)) f.push(`Der vorbereitete Stand „${v.titel}“ streicht die Spalte „${k}“, die es nicht gibt.`);
    for (const k of v.gefragt) if (!t.auswertungen.some((a) => a.id === k)) f.push(`Der vorbereitete Stand „${v.titel}“ stellt die Frage „${k}“, die es nicht gibt.`);
    for (const k of v.aktiv ?? []) if (!t.auswahl?.kriterien.some((x) => x.spalte === k)) f.push(`Der vorbereitete Stand „${v.titel}“ schaltet das Kriterium „${k}“ ein, das es nicht gibt.`);
    if (t.auswahl && (v.gestrichen.length > 0 || v.gefragt.length > 0)) f.push(`Der vorbereitete Stand „${v.titel}“ streicht Spalten oder stellt Fragen — „${t.titel}“ ist eine Vorauswahl.`);
    if (new Set(v.gestrichen).size !== v.gestrichen.length || new Set(v.gefragt).size !== v.gefragt.length) f.push(`Der vorbereitete Stand „${v.titel}“ nennt etwas zweimal.`);
  }
  if (f.length === 0) {
    const lagen = labor.szenarien.map((v) => lageVon(labor, v));
    lagen.forEach((a, i) => {
      if (lagen.findIndex((b) => gleicheLage(a, b)) !== i) f.push(`Der vorbereitete Stand „${labor.szenarien[i].titel}“ gleicht einem anderen — er ließe sich nicht als geladen erkennen.`);
    });
    for (const t of labor.tabellen) if (!labor.szenarien.some((v) => v.tabelle === t.id)) f.push(`Für die Tabelle „${t.titel}“ gibt es keinen vorbereiteten Stand.`);
  }
  return f;
}
