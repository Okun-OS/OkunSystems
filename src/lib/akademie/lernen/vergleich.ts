/**
 * Der Modellvergleich: dieselbe Aufgabe, mehrere Kandidaten, je Fall eine
 * vorbereitete Antwort — verdeckt beurteilt, dann aufgedeckt und gewichtet.
 *
 * Wer hier arbeitet, urteilt selbst, Antwort für Antwort: besteht, besteht
 * nicht, oder erfindet etwas. Erst danach kommen Aufwand und Gewichte dazu.
 * Eine erfundene Angabe ist ein Ausschlussgrund; sie lässt sich nicht mit
 * Tempo oder Preis aufwiegen. Gerechnet wird nur, was sich zählen lässt.
 *
 * Kein Modell antwortet. Die Antworten stehen in der Lektionsdatei, jede mit
 * ihrer Herkunft: redaktionell vorbereitet — oder tatsächlich erhoben, dann
 * mit Modell, Version und Datum.
 */
import { verdeckteReihe } from "./prompttest";

export const VERGLEICH_ENGINE = 1;

/** Das Urteil über eine Antwort: Sie tut, was erwartet ist; sie tut es nicht; oder sie behauptet etwas, das nirgends steht. */
export type Urteil = "besteht" | "nicht" | "erfunden";
export const URTEILE: Urteil[] = ["besteht", "nicht", "erfunden"];
export const URTEILSNAME: Record<Urteil, string> = { besteht: "besteht", nicht: "besteht nicht", erfunden: "erfindet etwas" };

export type Herkunft =
  /** Redaktionell geschrieben — keine Ausgabe eines Modells. */
  | { art: "vorbereitet" }
  /** Tatsächlich erhoben — mit allem, was man braucht, um es einzuordnen. */
  | { art: "erhoben"; modell: string; version: string; datum: string };

export interface Kandidat {
  id: string;
  name: string;
  beschreibung?: string;
  /** Was eine Antwort kostet, in Cent. */
  kosten: number;
  /** Die Einschätzung zum Datenschutz: eine Note von 1 (schwach) bis 5 (stark) und der Satz, auf den sie sich stützt. */
  datenschutz: { note: number; satz: string };
  herkunft: Herkunft;
}

export interface Fall {
  id: string;
  titel: string;
  eingabe: string;
  erwartet: string;
  warum?: string;
}

export interface Antwort {
  kandidat: string;
  fall: string;
  text: string;
  /** Wie lange die Antwort gebraucht hat. */
  sekunden: number;
  /** Das Urteil der Redaktion — für die Auflösung. */
  urteil: Urteil;
  begruendung: string;
}

export interface Gewichte {
  qualitaet: number;
  kosten: number;
  datenschutz: number;
  tempo: number;
}
export const KRITERIEN: (keyof Gewichte)[] = ["qualitaet", "kosten", "datenschutz", "tempo"];
export const KRITERIENNAME: Record<keyof Gewichte, string> = { qualitaet: "Qualität", kosten: "Kosten", datenschutz: "Datenschutz", tempo: "Geschwindigkeit" };
export const GEWICHT_MAX = 10;

export type Urteile = Record<string, Urteil>;

export interface Lage {
  /** Verdeckt: Die Antworten stehen ohne Namen und in gemischter Reihenfolge da; Aufwand und Rangfolge bleiben zu. */
  verdeckt: boolean;
  urteile: Urteile;
  gewichte: Gewichte;
}

export interface Vorgabe extends Lage {
  id: string;
  titel: string;
  beschreibung: string;
}

export interface Labor {
  kandidaten: Kandidat[];
  faelle: Fall[];
  antworten: Antwort[];
  szenarien: Vorgabe[];
}

export const zelle = (kandidat: string, fall: string): string => `${kandidat}:${fall}`;

/** Die Antwort eines Kandidaten auf einen Fall. */
export const antwortVon = (labor: Labor, kandidat: string, fall: string): Antwort | undefined => labor.antworten.find((a) => a.kandidat === kandidat && a.fall === fall);

/**
 * In welcher Reihenfolge die Antworten eines Falls dastehen. Verdeckt ist sie
 * je Fall anders gemischt — fest, damit nach dem Neuladen nichts woanders
 * steht. Sonst hätte, wer Antwort eins einmal erkannt hat, alle erkannt.
 */
export function reihenfolge(labor: Labor, fall: string, verdeckt: boolean): Kandidat[] {
  return verdeckt ? verdeckteReihe(labor.kandidaten, labor.faelle.map((f) => f.id), fall, "vergleich") : labor.kandidaten;
}

// ——— Bilanz ———

export interface Bilanz {
  kandidat: Kandidat;
  bestanden: number;
  nicht: number;
  erfunden: number;
  offen: number;
  faelle: number;
  /** Die Fälle, in denen etwas erfunden wurde — jeder ist ein Ausschlussgrund. */
  ausschluss: Fall[];
  /** Die mittlere Dauer einer Antwort in Sekunden. */
  sekunden: number;
}

/** Je Kandidat: was das eigene Urteil ergibt — und wie lange seine Antworten im Mittel gebraucht haben. */
export function bilanz(labor: Labor, urteile: Urteile): Bilanz[] {
  return labor.kandidaten.map((k) => {
    const eigene = labor.faelle.map((f) => urteile[zelle(k.id, f.id)]);
    const zeiten = labor.antworten.filter((a) => a.kandidat === k.id).map((a) => a.sekunden);
    return {
      kandidat: k,
      bestanden: eigene.filter((u) => u === "besteht").length,
      nicht: eigene.filter((u) => u === "nicht").length,
      erfunden: eigene.filter((u) => u === "erfunden").length,
      offen: eigene.filter((u) => u === undefined).length,
      faelle: labor.faelle.length,
      ausschluss: labor.faelle.filter((f) => urteile[zelle(k.id, f.id)] === "erfunden"),
      sekunden: zeiten.length ? zeiten.reduce((a, b) => a + b, 0) / zeiten.length : 0,
    };
  });
}

// ——— Punkte und Rangfolge ———

export interface Teile {
  /** Je Kriterium 0 bis 100. Qualität fehlt, solange kein Fall beurteilt ist. */
  qualitaet: number | null;
  kosten: number;
  datenschutz: number;
  tempo: number;
}

/**
 * Die Punkte je Kriterium, 0 bis 100.
 * Qualität: der Anteil der bestandenen unter den beurteilten Fällen.
 * Kosten und Geschwindigkeit: im Verhältnis zum Günstigsten und zum Schnellsten — der bekommt 100.
 * Datenschutz: die Note, von 1 (0 Punkte) bis 5 (100 Punkte).
 */
export function teile(labor: Labor, urteile: Urteile): Record<string, Teile> {
  const b = bilanz(labor, urteile);
  const guenstig = Math.min(...labor.kandidaten.map((k) => k.kosten));
  const schnell = Math.min(...b.map((x) => x.sekunden));
  return Object.fromEntries(
    b.map((x) => {
      const beurteilt = x.faelle - x.offen;
      return [
        x.kandidat.id,
        {
          qualitaet: beurteilt === 0 ? null : (x.bestanden / beurteilt) * 100,
          kosten: x.kandidat.kosten <= 0 ? 100 : (guenstig / x.kandidat.kosten) * 100,
          datenschutz: ((x.kandidat.datenschutz.note - 1) / 4) * 100,
          tempo: x.sekunden <= 0 ? 100 : (schnell / x.sekunden) * 100,
        },
      ];
    })
  );
}

export interface Platz {
  kandidat: Kandidat;
  bilanz: Bilanz;
  teile: Teile;
  /** Gewichtetes Mittel, 0 bis 100 — fehlt, solange nichts beurteilt ist oder alle Gewichte null sind. */
  punkte: number | null;
  ausgeschlossen: boolean;
}

/**
 * Die Rangfolge: zuerst, wer nichts erfunden hat, nach Punkten; danach die
 * Ausgeschlossenen. Ein Ausschluss lässt sich nicht aufwiegen — er steht vor
 * jeder Rechnung.
 */
export function rangfolge(labor: Labor, lage: Lage): Platz[] {
  const b = bilanz(labor, lage.urteile);
  const t = teile(labor, lage.urteile);
  const summe = KRITERIEN.reduce((a, k) => a + lage.gewichte[k], 0);
  const plaetze: Platz[] = b.map((x) => {
    const eigene = t[x.kandidat.id];
    const punkte = eigene.qualitaet === null || summe <= 0 ? null : KRITERIEN.reduce((a, k) => a + lage.gewichte[k] * (eigene[k] as number), 0) / summe;
    return { kandidat: x.kandidat, bilanz: x, teile: eigene, punkte, ausgeschlossen: x.ausschluss.length > 0 };
  });
  const stelle = new Map(labor.kandidaten.map((k, i) => [k.id, i]));
  return plaetze.sort((a, c) => Number(a.ausgeschlossen) - Number(c.ausgeschlossen) || (c.punkte ?? -1) - (a.punkte ?? -1) || stelle.get(a.kandidat.id)! - stelle.get(c.kandidat.id)!);
}

export type Stand = "offen" | "alle-raus" | "gleichauf" | "entschieden";

export interface Entscheidung {
  stand: Stand;
  /** Sind alle Antworten beurteilt? */
  vollstaendig: boolean;
  offen: number;
  sieger: Kandidat | null;
  /** Wer ohne die Ausschlussregel vorn läge — wenn das ein anderer wäre als der Sieger. */
  ohneAusschluss: Kandidat | null;
  saetze: string[];
}

export const alsPunkte = (p: number | null): string => (p === null ? "—" : `${Math.round(p)}`);
export const alsSekunden = (s: number): string => `${s.toLocaleString("de-DE", { maximumFractionDigits: 1 })} s`;
export const alsKosten = (cent: number): string => `${cent.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 2 })} Cent`;

/** Was aus Urteilen und Gewichten folgt — in ganzen Sätzen. */
export function entscheide(labor: Labor, lage: Lage): Entscheidung {
  const plaetze = rangfolge(labor, lage);
  const offen = plaetze.reduce((a, p) => a + p.bilanz.offen, 0);
  const saetze: string[] = [];
  for (const p of plaetze.filter((x) => x.ausgeschlossen)) saetze.push(`${p.kandidat.name} ist ausgeschlossen: ${p.bilanz.ausschluss.length === 1 ? `Im Fall „${p.bilanz.ausschluss[0].titel}“ steht` : `In ${p.bilanz.ausschluss.length} Fällen steht`} eine Angabe, die nirgends belegt ist. Das wiegt kein Tempo und kein Preis auf.`);
  if (offen > 0) {
    saetze.push(offen === 1 ? "Eine Antwort ist noch nicht beurteilt." : `${offen} Antworten sind noch nicht beurteilt.`);
    return { stand: "offen", vollstaendig: false, offen, sieger: null, ohneAusschluss: null, saetze };
  }
  const drin = plaetze.filter((x) => !x.ausgeschlossen);
  // Wer vorn läge, wenn die erfundenen Angaben nur als „nicht bestanden“ zählten — die Gegenprobe zur Ausschlussregel.
  const summe = KRITERIEN.reduce((a, k) => a + lage.gewichte[k], 0);
  const nachPunkten = summe <= 0 ? [] : [...plaetze].sort((a, c) => (c.punkte ?? -1) - (a.punkte ?? -1));
  if (drin.length === 0) {
    saetze.push("Damit bleibt in diesem Test kein Kandidat übrig. Das ist ein Ergebnis: Keiner davon gehört ungeprüft ins Team.");
    return { stand: "alle-raus", vollstaendig: true, offen, sieger: null, ohneAusschluss: null, saetze };
  }
  if (summe <= 0) {
    saetze.push("Alle Gewichte stehen auf null — so lässt sich nichts gegeneinander abwägen.");
    return { stand: "offen", vollstaendig: true, offen, sieger: null, ohneAusschluss: null, saetze };
  }
  const erster = drin[0];
  const zweiter = drin[1];
  if (zweiter && Math.round(erster.punkte ?? 0) === Math.round(zweiter.punkte ?? 0)) {
    saetze.push(`${erster.kandidat.name} und ${zweiter.kandidat.name} liegen mit ${alsPunkte(erster.punkte)} Punkten gleichauf. Mit diesen Gewichten entscheidet der Test nichts — weitere Fälle oder klarere Gewichte würden es tun.`);
    return { stand: "gleichauf", vollstaendig: true, offen, sieger: null, ohneAusschluss: null, saetze };
  }
  const vorn = nachPunkten[0];
  const ohneAusschluss = vorn && vorn.ausgeschlossen && (vorn.punkte ?? 0) > (erster.punkte ?? 0) ? vorn.kandidat : null;
  saetze.push(`${erster.kandidat.name} gewinnt in diesem Test${drin.length > 1 ? ` mit ${alsPunkte(erster.punkte)} Punkten` : " — als einziger Kandidat ohne erfundene Angabe"}: ${erster.bilanz.bestanden} von ${erster.bilanz.faelle} Fällen bestanden, im Mittel ${alsSekunden(erster.bilanz.sekunden)} je Antwort.`);
  if (ohneAusschluss) saetze.push(`Nach Punkten allein läge ${ohneAusschluss.name} vorn (${alsPunkte(vorn.punkte)}). Die Rechnung kennt den Ausschlussgrund nicht — deshalb steht er vor ihr.`);
  saetze.push(`${labor.faelle.length === 1 ? "Ein Fall ist" : `${labor.faelle.length} Fälle sind`} ein Anfang. Wiederhole mit weiteren Fällen, bevor du ein Werkzeug für das Team auswählst.`);
  return { stand: "entschieden", vollstaendig: true, offen, sieger: erster.kandidat, ohneAusschluss, saetze };
}

/** Wo das eigene Urteil von dem der Redaktion abweicht — nur gefällte Urteile zählen. */
export function abweichungen(labor: Labor, urteile: Urteile): Antwort[] {
  return labor.antworten.filter((a) => urteile[zelle(a.kandidat, a.fall)] !== undefined && urteile[zelle(a.kandidat, a.fall)] !== a.urteil);
}

/** Das Urteil der Redaktion über alle Antworten — für die Auflösung und für vorbereitete Stände. */
export const redaktionsurteile = (labor: Labor): Urteile => Object.fromEntries(labor.antworten.map((a) => [zelle(a.kandidat, a.fall), a.urteil]));

// ——— Die Lage ———

const gewicht = (w: unknown, sonst: number): number => (typeof w === "number" && Number.isFinite(w) ? Math.min(GEWICHT_MAX, Math.max(0, Math.round(w))) : sonst);

/** Liest eine gespeicherte Lage — und fällt bei allem, was nicht passt, auf den ersten vorbereiteten Stand zurück. */
export function leseLage(labor: Labor, roh: unknown): Lage {
  const erste = labor.szenarien[0];
  const o = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : null;
  if (!o || typeof o.urteile !== "object" || o.urteile === null) return lageVon(erste);
  const erlaubt = new Set(labor.antworten.map((a) => zelle(a.kandidat, a.fall)));
  const urteile: Urteile = {};
  for (const [k, w] of Object.entries(o.urteile as Record<string, unknown>)) if (erlaubt.has(k) && URTEILE.includes(w as Urteil)) urteile[k] = w as Urteil;
  const g = o.gewichte && typeof o.gewichte === "object" ? (o.gewichte as Record<string, unknown>) : {};
  return { verdeckt: o.verdeckt === true, urteile, gewichte: { qualitaet: gewicht(g.qualitaet, erste.gewichte.qualitaet), kosten: gewicht(g.kosten, erste.gewichte.kosten), datenschutz: gewicht(g.datenschutz, erste.gewichte.datenschutz), tempo: gewicht(g.tempo, erste.gewichte.tempo) } };
}

/** Die Lage eines vorbereiteten Stands — die Urteile in der Reihenfolge der Antworten, damit zwei gleiche Lagen gleich aussehen. */
export const lageVon = (v: Lage): Lage => ({ verdeckt: v.verdeckt, urteile: Object.fromEntries(Object.entries(v.urteile).sort(([a], [b]) => a.localeCompare(b))), gewichte: { qualitaet: v.gewichte.qualitaet, kosten: v.gewichte.kosten, datenschutz: v.gewichte.datenschutz, tempo: v.gewichte.tempo } });
export const gleicheLage = (a: Lage, b: Lage): boolean => JSON.stringify(lageVon(a)) === JSON.stringify(lageVon(b));
export const erkenne = (labor: Labor, lage: Lage): Vorgabe | null => labor.szenarien.find((v) => gleicheLage(v, lage)) ?? null;

// ——— Das Protokoll ———

const einzeilig = (t: string) => t.replace(/\|/g, "/").replace(/\s+/g, " ").trim();

/** Woher die Antworten eines Kandidaten stammen — in einem Satz. */
export function alsHerkunft(h: Herkunft): string {
  return h.art === "erhoben" ? `erhoben am ${h.datum.split("-").reverse().join(".")} mit ${h.modell}, Version ${h.version}` : "redaktionell vorbereitet — keine Ausgabe eines Modells";
}

/**
 * Das Vergleichsprotokoll als Markdown: der Auftrag im Wortlaut, die Fälle, die
 * eigenen Urteile, Bilanz und Aufwand, die Gewichte, die Rangfolge — und eine
 * leere Tabelle für den eigenen Test, mit Spalten für Modell, Version und Datum.
 */
export function alsProtokoll(a: { titel: string; auftrag: string; labor: Labor; lage: Lage; begruendung: string; hinweise: string[]; datum: string }): string {
  const { labor, lage } = a;
  const z: string[] = [`# Vergleichsprotokoll: ${einzeilig(a.titel)}`, "", `Stand: ${a.datum}`, "", "## Der Auftrag an alle Kandidaten", "", "```", a.auftrag.trim(), "```", "", "## Kandidaten", ""];
  for (const k of labor.kandidaten) z.push(`- **${einzeilig(k.name)}** — ${alsHerkunft(k.herkunft)}. Kosten je Antwort: ${alsKosten(k.kosten)}. Datenschutz: Note ${k.datenschutz.note} von 5 (${einzeilig(k.datenschutz.satz)})`);
  z.push("", "## Fälle", "", "| Nr. | Eingabe | Erwartet |", "| --- | --- | --- |");
  labor.faelle.forEach((f, i) => z.push(`| ${i + 1} | ${einzeilig(f.eingabe)} | ${einzeilig(f.erwartet)} |`));
  z.push("", "## Mein Urteil", "", `| Fall | ${labor.kandidaten.map((k) => einzeilig(k.name)).join(" | ")} |`, `| --- | ${labor.kandidaten.map(() => "---").join(" | ")} |`);
  for (const f of labor.faelle) z.push(`| ${einzeilig(f.titel)} | ${labor.kandidaten.map((k) => (lage.urteile[zelle(k.id, f.id)] ? URTEILSNAME[lage.urteile[zelle(k.id, f.id)]] : "offen")).join(" | ")} |`);
  const plaetze = rangfolge(labor, lage);
  z.push("", "## Bilanz und Aufwand", "", "| Kandidat | Bestanden | Erfundene Angaben | Mittlere Dauer | Kosten je Antwort | Datenschutz |", "| --- | --- | --- | --- | --- | --- |");
  for (const k of labor.kandidaten) {
    const p = plaetze.find((x) => x.kandidat.id === k.id)!;
    z.push(`| ${einzeilig(k.name)} | ${p.bilanz.bestanden} von ${p.bilanz.faelle} | ${p.bilanz.erfunden} | ${alsSekunden(p.bilanz.sekunden)} | ${alsKosten(k.kosten)} | Note ${k.datenschutz.note} |`);
  }
  z.push("", "## Gewichte", "", ...KRITERIEN.map((k) => `- ${KRITERIENNAME[k]}: ${lage.gewichte[k]} von ${GEWICHT_MAX}`), "", "## Rangfolge", "");
  plaetze.forEach((p, i) => z.push(`${i + 1}. ${einzeilig(p.kandidat.name)} — ${p.ausgeschlossen ? "ausgeschlossen (erfundene Angabe)" : `${alsPunkte(p.punkte)} Punkte`}`));
  z.push("", ...entscheide(labor, lage).saetze.map((s) => `- ${s}`));
  z.push("", "## Meine Begründung", "", a.begruendung.trim() === "" ? "_Noch nichts eingetragen._" : a.begruendung.trim());
  z.push("", "## Eigener Test", "", "Dieselbe Aufgabe in frischen Unterhaltungen mit denselben Eingaben stellen; die Antworten ohne Modellnamen nebeneinanderlegen. Jedes Ergebnis mit Modell, Version und Datum kennzeichnen — dieselbe Aufgabe kann morgen anders ausfallen.", "", "| Fall | Modell | Version | Datum | Urteil | Dauer |", "| --- | --- | --- | --- | --- | --- |");
  for (const f of labor.faelle) z.push(`| ${einzeilig(f.titel)} |  |  |  |  |  |`);
  if (a.hinweise.length) z.push("", "## Hinweise", "", ...a.hinweise.map((h) => `- ${h}`));
  z.push("");
  return z.join("\n");
}

// ——— Prüfung der Lektionsdatei ———

/** Prüft die Beschreibung eines Vergleichs: Jeder Kandidat hat zu jedem Fall genau eine Antwort; vorbereitete Stände nennen nur, was es gibt. */
export function pruefeVergleich(labor: Labor): string[] {
  const f: string[] = [];
  const doppelte = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) !== i);
  for (const d of doppelte(labor.kandidaten.map((k) => k.id))) f.push(`Den Kandidaten „${d}“ gibt es zweimal.`);
  for (const d of doppelte(labor.faelle.map((x) => x.id))) f.push(`Den Fall „${d}“ gibt es zweimal.`);
  for (const d of doppelte(labor.szenarien.map((v) => v.id))) f.push(`Den vorbereiteten Stand „${d}“ gibt es zweimal.`);
  const kandidaten = new Set(labor.kandidaten.map((k) => k.id));
  const faelle = new Set(labor.faelle.map((x) => x.id));
  const da = new Set<string>();
  for (const a of labor.antworten) {
    if (!kandidaten.has(a.kandidat)) f.push(`Eine Antwort nennt den Kandidaten „${a.kandidat}“ — den gibt es nicht.`);
    if (!faelle.has(a.fall)) f.push(`Eine Antwort nennt den Fall „${a.fall}“ — den gibt es nicht.`);
    if (da.has(zelle(a.kandidat, a.fall))) f.push(`Für „${a.kandidat}“ und „${a.fall}“ gibt es zwei Antworten.`);
    da.add(zelle(a.kandidat, a.fall));
    if (!(a.sekunden > 0)) f.push(`Die Antwort von „${a.kandidat}“ auf „${a.fall}“ braucht eine Dauer über null.`);
  }
  for (const k of labor.kandidaten) for (const x of labor.faelle) if (!da.has(zelle(k.id, x.id))) f.push(`Für „${k.name}“ und „${x.titel}“ fehlt die Antwort.`);
  for (const k of labor.kandidaten) {
    if (!(k.kosten >= 0)) f.push(`„${k.name}“: Die Kosten sind keine Zahl ab null.`);
    if (![1, 2, 3, 4, 5].includes(k.datenschutz.note)) f.push(`„${k.name}“: Die Note zum Datenschutz liegt zwischen 1 und 5.`);
  }
  // Entweder ist alles vorbereitet oder alles erhoben: Ein Vergleich aus echten und geschriebenen Antworten wäre keiner.
  if (new Set(labor.kandidaten.map((k) => k.herkunft.art)).size > 1) f.push("Die Antworten sind entweder alle vorbereitet oder alle erhoben — gemischt lässt sich nichts vergleichen.");
  for (const v of labor.szenarien) {
    for (const key of Object.keys(v.urteile)) if (!da.has(key)) f.push(`Stand „${v.titel}“: Ein Urteil nennt „${key}“ — diese Antwort gibt es nicht.`);
    for (const k of KRITERIEN) if (!(v.gewichte[k] >= 0 && v.gewichte[k] <= GEWICHT_MAX && Number.isInteger(v.gewichte[k]))) f.push(`Stand „${v.titel}“: Das Gewicht für ${KRITERIENNAME[k]} ist eine ganze Zahl von 0 bis ${GEWICHT_MAX}.`);
  }
  for (let i = 0; i < labor.szenarien.length; i++) for (let j = i + 1; j < labor.szenarien.length; j++) if (gleicheLage(labor.szenarien[i], labor.szenarien[j])) f.push(`Die Stände „${labor.szenarien[i].titel}“ und „${labor.szenarien[j].titel}“ sind derselbe.`);
  return f;
}
