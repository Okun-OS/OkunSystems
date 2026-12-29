/**
 * Das OKUN Radar zur Selbstanalyse.
 *
 * Dieselben Fragen und dieselbe Rechnung wie im Gespräch — nur führt hier
 * niemand durch. Daraus folgt alles, was diese Datei anders macht:
 *
 *  1. **Der Bericht muss allein tragen.** Im Gespräch erklärt ein Mensch, was
 *     eine Zahl bedeutet und was man als Nächstes tut. Hier steht es im
 *     Bericht: je Dimension eine Lesart, je Handlungsfeld erste Schritte, die
 *     ein Betrieb ohne uns gehen kann.
 *  2. **Es ist kein Verkaufsgespräch.** Die Achse „Passung zu OKUN Systems"
 *     und die Stufen A/B/C sind Werkzeuge des Vertriebs. Der Käufer bekommt
 *     ein Gesamtbild seines Betriebs, kein Urteil darüber, ob er ein guter
 *     Kunde wäre.
 *  3. **Mehr als ein Ablauf.** Ohne die Viertelstunde im Nacken lassen sich
 *     bis zu drei Abläufe im Detail betrachten. In die Gesamtzahlen geht der
 *     erste ein — genau wie im Gespräch, damit beide Fassungen vergleichbar
 *     bleiben; die weiteren stehen mit ihren eigenen Befunden daneben.
 *
 * Unverändert gilt: keine erfundenen Zahlen, keine Einsparversprechen, und ein
 * ehrliches „gut aufgestellt" ist ein reguläres Ergebnis.
 *
 * Alles hier ist rein: keine Datenbank, kein Netz, keine KI. Freie Angaben
 * werden wörtlich wiedergegeben und nicht gedeutet.
 */

import {
  ACHSEN_FRAGE,
  ACHSEN_LABEL,
  DIMENSIONEN,
  FRAGE_NACH_KEY,
  KATALOG_VERSION,
  POTENZIALFELDER,
  PROFIL_FELDER,
  SCHWELLEN,
  SPOTLIGHT_PROZESSE,
  THEMEN,
  band,
  type DimensionKey,
  type PotenzialfeldKey,
  type RadarFrage,
} from "./catalog";
import {
  aktiveFragen,
  bewerteRadar,
  spotlightVorschlaege,
  type RadarEingabe,
  type RadarErgebnis,
} from "./engine";
import { liveProfil, type DimensionWert, type LiveProfil } from "./live";
import type { FrageAnsicht } from "./views";

/** Fassung des Berichtsaufbaus. Steigt, wenn sich seine Form ändert. */
export const SELBST_VERSION = 1;

/** So viele Abläufe lassen sich im Detail betrachten. */
export const MAX_ABLAEUFE = 3;

// ─── Stand ───────────────────────────────────────────────────────────────────

export type SelbstProfil = {
  firma?: string;
  branche?: string;
  groesse?: string;
  modell?: string;
  bereiche?: string[];
  herausforderung?: string;
  ziel?: string;
};

export type SelbstAblauf = {
  key: string;
  /** Antworten auf die Fragen zu diesem Ablauf. Leere Liste = übersprungen. */
  antworten: Record<string, string[]>;
};

export type SelbstStand = {
  profil: SelbstProfil;
  /** Antworten des Potenzialchecks. Leere Liste = übersprungen. */
  antworten: Record<string, string[]>;
  /** Der erste Ablauf ist der Hauptablauf. */
  ablaeufe: SelbstAblauf[];
};

export function leererStand(): SelbstStand {
  return { profil: {}, antworten: {}, ablaeufe: [] };
}

/**
 * Was aus der Datenbank kommt, in einen Stand, dem man trauen kann.
 *
 * JSON-Spalten tragen keinen Typ. Unbekannte Schlüssel fallen heraus, statt
 * weiter unten als „Antwort" zu gelten.
 */
export function leseStand(roh: { profil?: unknown; antworten?: unknown; ablaeufe?: unknown }): SelbstStand {
  const stand = leererStand();

  const profil = (roh.profil && typeof roh.profil === "object" ? roh.profil : {}) as Record<string, unknown>;
  for (const feld of SELBST_PROFIL) {
    const wert = profil[feld.key];
    if (feld.art === "mehrfach") {
      if (Array.isArray(wert)) {
        const erlaubt = new Set(feld.optionen.map((o) => o.key));
        stand.profil.bereiche = wert.filter((w): w is string => typeof w === "string" && erlaubt.has(w));
      }
    } else if (typeof wert === "string" && wert.trim()) {
      (stand.profil as Record<string, unknown>)[feld.key] = wert;
    }
  }

  stand.antworten = leseAntworten(roh.antworten, "potenzial");

  if (Array.isArray(roh.ablaeufe)) {
    for (const a of roh.ablaeufe.slice(0, MAX_ABLAEUFE)) {
      if (!a || typeof a !== "object") continue;
      const key = (a as { key?: unknown }).key;
      if (typeof key !== "string" || !ablaufLabel(key)) continue;
      if (stand.ablaeufe.some((x) => x.key === key)) continue;
      stand.ablaeufe.push({
        key,
        antworten: leseAntworten((a as { antworten?: unknown }).antworten, "spotlight"),
      });
    }
  }
  return stand;
}

function leseAntworten(roh: unknown, phase: "potenzial" | "spotlight"): Record<string, string[]> {
  const aus: Record<string, string[]> = {};
  if (!roh || typeof roh !== "object") return aus;
  for (const [key, wert] of Object.entries(roh as Record<string, unknown>)) {
    const f = FRAGE_NACH_KEY.get(key);
    if (!f || f.phase !== phase || !Array.isArray(wert)) continue;
    const bekannt = new Set(f.optionen.map((o) => o.key));
    aus[key] = wert.filter((w): w is string => typeof w === "string" && bekannt.has(w));
  }
  return aus;
}

function ablaufLabel(key: string): string | null {
  return SPOTLIGHT_PROZESSE.find((p) => p.key === key)?.label ?? null;
}

/**
 * Der Stand in der Form, die die Bewertung erwartet.
 *
 * Immer mit genau einem Ablauf: Die Rechnung kennt nur einen. Welcher, sagt
 * der Aufrufer — ohne Angabe der Hauptablauf.
 */
export function eingabeFuer(stand: SelbstStand, ablaufIndex = 0): RadarEingabe {
  const ablauf = stand.ablaeufe[ablaufIndex] ?? null;
  const alle = { ...stand.antworten, ...(ablauf?.antworten ?? {}) };
  return {
    antworten: Object.entries(alle).map(([frageKey, optionKeys]) => ({
      frageKey,
      optionKeys,
      uebersprungen: optionKeys.length === 0,
    })),
    spotlightKey: ablauf?.key ?? null,
    bereiche: stand.profil.bereiche ?? [],
  };
}

// ─── Profil ──────────────────────────────────────────────────────────────────

type ProfilOption = { key: string; label: string };

function optionenAus(key: string): ProfilOption[] {
  // Die Auswahl kommt aus dem Katalog — dieselben Schlüssel wie im Gespräch,
  // damit die Vorschläge für die Abläufe auf beiden Wegen gleich ausfallen.
  return (PROFIL_FELDER.find((f) => f.key === key)?.optionen ?? []).map((o) => ({ key: o.key, label: o.label }));
}

export type SelbstProfilFeld =
  | { key: "firma" | "branche" | "herausforderung" | "ziel"; art: "text" | "absatz"; label: string; hinweis: string | null; pflicht: boolean; max: number; platzhalter: string }
  | { key: "groesse" | "modell"; art: "auswahl"; label: string; hinweis: string | null; pflicht: boolean; optionen: ProfilOption[] }
  | { key: "bereiche"; art: "mehrfach"; label: string; hinweis: string | null; pflicht: boolean; optionen: ProfilOption[] };

/**
 * Die Eckdaten, in der Ansprache an den Betrieb selbst.
 *
 * Der Katalog beschriftet diese Felder für den Berater („wörtlich aufnehmen").
 * Wer allein davor sitzt, braucht eine Frage, keine Regieanweisung.
 */
export const SELBST_PROFIL: SelbstProfilFeld[] = [
  { key: "firma", art: "text", label: "Wie heißt Ihr Betrieb?", hinweis: "Steht später über Ihrem Bericht.", pflicht: true, max: 120, platzhalter: "Name des Betriebs" },
  { key: "branche", art: "text", label: "In welcher Branche arbeiten Sie?", hinweis: "So, wie Sie es selbst sagen würden.", pflicht: false, max: 120, platzhalter: "zum Beispiel Elektroinstallation" },
  { key: "groesse", art: "auswahl", label: "Wie viele Menschen arbeiten im Betrieb?", hinweis: null, pflicht: true, optionen: optionenAus("groesse") },
  { key: "modell", art: "auswahl", label: "Womit verdient Ihr Betrieb sein Geld?", hinweis: null, pflicht: false, optionen: optionenAus("modell") },
  { key: "bereiche", art: "mehrfach", label: "Welche Bereiche gibt es bei Ihnen im Haus?", hinweis: "Mehrfachauswahl. Danach richten sich die Abläufe, die wir Ihnen später zum genauen Hinsehen vorschlagen.", pflicht: false, optionen: optionenAus("bereiche") },
  { key: "herausforderung", art: "absatz", label: "Was ist im Moment Ihre größte Baustelle?", hinweis: "In Ihren eigenen Worten. Der Satz steht unverändert in Ihrem Bericht — er wird nicht ausgewertet.", pflicht: false, max: 600, platzhalter: "Ein, zwei Sätze genügen." },
  { key: "ziel", art: "absatz", label: "Was soll in einem Jahr anders sein?", hinweis: null, pflicht: false, max: 600, platzhalter: "Ein, zwei Sätze genügen." },
];

export type ProfilPruefung =
  | { ok: true; profil: SelbstProfil }
  | { ok: false; fehler: Record<string, string> };

export function pruefeProfil(roh: unknown): ProfilPruefung {
  const eingang = (roh && typeof roh === "object" ? roh : {}) as Record<string, unknown>;
  const profil: SelbstProfil = {};
  const fehler: Record<string, string> = {};

  for (const feld of SELBST_PROFIL) {
    const wert = eingang[feld.key];
    if (feld.art === "mehrfach") {
      const erlaubt = new Set(feld.optionen.map((o) => o.key));
      const liste = Array.isArray(wert) ? wert.filter((w): w is string => typeof w === "string") : [];
      if (liste.some((w) => !erlaubt.has(w))) fehler[feld.key] = "Unbekannte Auswahl.";
      else profil.bereiche = [...new Set(liste)];
      continue;
    }
    const text = typeof wert === "string" ? wert.trim() : "";
    if (!text) {
      if (feld.pflicht) fehler[feld.key] = "Bitte ausfüllen.";
      continue;
    }
    if (feld.art === "auswahl") {
      if (!feld.optionen.some((o) => o.key === text)) fehler[feld.key] = "Unbekannte Auswahl.";
      else profil[feld.key] = text;
      continue;
    }
    if (text.length > feld.max) {
      fehler[feld.key] = `Höchstens ${feld.max} Zeichen.`;
      continue;
    }
    profil[feld.key] = text;
  }

  return Object.keys(fehler).length > 0 ? { ok: false, fehler } : { ok: true, profil };
}

function profilVollstaendig(profil: SelbstProfil): boolean {
  return SELBST_PROFIL.filter((f) => f.pflicht).every((f) => {
    const wert = profil[f.key];
    return typeof wert === "string" && wert.trim().length > 0;
  });
}

/** Branche und Größe als eine Zeile. Nur, was angegeben wurde. */
function eckdaten(profil: SelbstProfil): string | null {
  const teile: string[] = [];
  if (profil.branche) teile.push(profil.branche);
  const groesse = optionenAus("groesse").find((o) => o.key === profil.groesse)?.label;
  if (groesse) teile.push(groesse === "nur ich" ? "Ein-Personen-Betrieb" : `${groesse} Mitarbeitende`);
  return teile.length > 0 ? teile.join(" · ") : null;
}

// ─── Ablauf der Analyse ──────────────────────────────────────────────────────

export type SelbstSchritt =
  | { art: "profil"; id: "profil"; erledigt: boolean }
  | {
      art: "frage";
      /** „P4" im Potenzialcheck, „sp_angebot:S2" bei einem Ablauf. */
      id: string;
      frage: FrageAnsicht;
      ablauf: { index: number; key: string; label: string; anzahl: number } | null;
      gewaehlt: string[];
      uebersprungen: boolean;
      erledigt: boolean;
    }
  | { art: "ablaufwahl"; id: "ablaufwahl"; erledigt: boolean }
  | { art: "abschluss"; id: "abschluss"; erledigt: false };

function frageSchritt(
  f: RadarFrage,
  id: string,
  antworten: Record<string, string[]>,
  ablauf: { index: number; key: string; label: string; anzahl: number } | null
): Extract<SelbstSchritt, { art: "frage" }> {
  const gegeben = antworten[f.key];
  return {
    art: "frage",
    id,
    ablauf,
    frage: {
      key: f.key,
      phase: f.phase,
      // Bei den Ablauf-Fragen steht statt des Themas, um welchen Ablauf es
      // geht — „dieser Ablauf" in der Frage braucht einen Namen daneben.
      thema: ablauf
        ? `${ablauf.anzahl > 1 ? `Ablauf ${ablauf.index + 1} von ${ablauf.anzahl} · ` : ""}${ablauf.label}`
        : THEMEN[f.thema],
      frage: f.frage,
      modus: f.modus,
      nummer: 0,
      gesamt: 0,
      symbol: f.symbol ?? null,
      betonung: f.betonung ?? [],
      optionen: f.optionen.map((o) => ({
        key: o.key,
        label: o.label,
        hinweis: o.hinweis ?? null,
        symbol: o.symbol ?? null,
        rolle: o.unbekannt ? ("unbekannt" as const) : o.keinBefund ? ("keinBefund" as const) : ("sache" as const),
      })),
    },
    gewaehlt: gegeben ?? [],
    uebersprungen: gegeben !== undefined && gegeben.length === 0,
    erledigt: gegeben !== undefined,
  };
}

/**
 * Der Weg durch die Analyse, in der Reihenfolge, in der er gegangen wird.
 *
 * Aus dem Stand abgeleitet, nicht gespeichert: Ändert jemand eine frühe
 * Antwort, ändert sich der Weg dahinter von selbst — eine Folgefrage, die
 * ihre Voraussetzung verliert, steht dann einfach nicht mehr da.
 */
export function schritte(stand: SelbstStand): SelbstSchritt[] {
  const liste: SelbstSchritt[] = [{ art: "profil", id: "profil", erledigt: profilVollstaendig(stand.profil) }];

  const potenzial = aktiveFragen(eingabeFuer(stand)).filter((f) => f.phase === "potenzial");
  for (const f of potenzial) liste.push(frageSchritt(f, f.key, stand.antworten, null));

  liste.push({ art: "ablaufwahl", id: "ablaufwahl", erledigt: stand.ablaeufe.length > 0 });

  stand.ablaeufe.forEach((ablauf, index) => {
    const label = ablaufLabel(ablauf.key) ?? ablauf.key;
    const fragen = aktiveFragen(eingabeFuer(stand, index)).filter((f) => f.phase === "spotlight");
    for (const f of fragen) {
      liste.push(
        frageSchritt(f, `${ablauf.key}:${f.key}`, ablauf.antworten, {
          index,
          key: ablauf.key,
          label,
          anzahl: stand.ablaeufe.length,
        })
      );
    }
  });

  liste.push({ art: "abschluss", id: "abschluss", erledigt: false });

  // Die Zählung läuft über alle Fragen — „7 von 22" ist die Angabe, die
  // jemandem sagt, wie lange es noch dauert. Solange kein Ablauf gewählt ist,
  // zählen dessen Fragen schon mit: Sie kommen sicher, und die Zahl an der
  // Frage soll dieselbe sein wie am Fortschrittsbalken.
  const fragen = liste.filter((s): s is Extract<SelbstSchritt, { art: "frage" }> => s.art === "frage");
  const gesamt = fragen.length + ausstehendeFragen(stand);
  fragen.forEach((s, i) => {
    s.frage.nummer = i + 1;
    s.frage.gesamt = gesamt;
  });
  return liste;
}

/** Fragen, die sicher noch kommen, aber noch nicht im Weg stehen: die zum ersten Ablauf. */
function ausstehendeFragen(stand: SelbstStand): number {
  return stand.ablaeufe.length === 0 ? FRAGEN_JE_ABLAUF : 0;
}

/** Der erste Schritt, an dem noch etwas fehlt. */
export function offenerSchritt(stand: SelbstStand): string {
  return schritte(stand).find((s) => s.art === "abschluss" || !s.erledigt)!.id;
}

export function kannAbschliessen(stand: SelbstStand): boolean {
  return offenerSchritt(stand) === "abschluss";
}

export type Aenderung = { ok: true; stand: SelbstStand } | { ok: false; grund: string };

/**
 * Eine Antwort setzen.
 *
 * `optionKeys` leer heißt übersprungen: Die Frage gilt als gesehen, zählt
 * aber nicht — und senkt die Aussagekraft, statt still durchzugehen.
 */
export function setzeAntwort(stand: SelbstStand, schrittId: string, optionKeys: string[]): Aenderung {
  const schritt = schritte(stand).find((s) => s.id === schrittId);
  if (!schritt || schritt.art !== "frage") return { ok: false, grund: "Diese Frage steht gerade nicht an." };

  const f = FRAGE_NACH_KEY.get(schritt.frage.key)!;
  const gewaehlt = [...new Set(optionKeys)]
    .map((k) => f.optionen.find((o) => o.key === k))
    .filter((o): o is RadarFrage["optionen"][number] => Boolean(o));
  if (gewaehlt.length !== new Set(optionKeys).size) return { ok: false, grund: "Unbekannte Antwort." };
  if (f.modus === "einfach" && gewaehlt.length > 1) return { ok: false, grund: "Hier ist nur eine Antwort möglich." };

  // „Weiß ich nicht" und „nichts davon" vertragen sich mit keiner Sachantwort.
  const alleine = gewaehlt.find((o) => o.unbekannt || o.keinBefund);
  const keys = alleine ? [alleine.key] : gewaehlt.map((o) => o.key);

  const neu: SelbstStand = {
    profil: stand.profil,
    antworten: { ...stand.antworten },
    ablaeufe: stand.ablaeufe.map((a) => ({ key: a.key, antworten: { ...a.antworten } })),
  };
  if (schritt.ablauf) neu.ablaeufe[schritt.ablauf.index].antworten[f.key] = keys;
  else neu.antworten[f.key] = keys;

  return { ok: true, stand: raeumeAuf(neu) };
}

/** Antworten auf Fragen, die nicht mehr gestellt werden, fallen weg. */
function raeumeAuf(stand: SelbstStand): SelbstStand {
  const aktiv = new Set(
    aktiveFragen(eingabeFuer(stand))
      .filter((f) => f.phase === "potenzial")
      .map((f) => f.key)
  );
  for (const key of Object.keys(stand.antworten)) {
    if (!aktiv.has(key)) delete stand.antworten[key];
  }
  return stand;
}

/** Die Abläufe festlegen. Was zu einem beibehaltenen Ablauf schon gesagt wurde, bleibt. */
export function waehleAblaeufe(stand: SelbstStand, keys: string[]): Aenderung {
  if (keys.length < 1) return { ok: false, grund: "Bitte wählen Sie mindestens einen Ablauf." };
  if (keys.length > MAX_ABLAEUFE) return { ok: false, grund: `Höchstens ${MAX_ABLAEUFE} Abläufe.` };
  if (new Set(keys).size !== keys.length) return { ok: false, grund: "Ein Ablauf ist doppelt gewählt." };
  if (keys.some((k) => !ablaufLabel(k))) return { ok: false, grund: "Unbekannter Ablauf." };

  return {
    ok: true,
    stand: {
      profil: stand.profil,
      antworten: { ...stand.antworten },
      ablaeufe: keys.map((key) => ({
        key,
        antworten: { ...(stand.ablaeufe.find((a) => a.key === key)?.antworten ?? {}) },
      })),
    },
  };
}

// ─── Ansicht für den Weg durch die Analyse ───────────────────────────────────

export type SelbstAnsicht = {
  profilFelder: SelbstProfilFeld[];
  profil: SelbstProfil;
  schritte: SelbstSchritt[];
  /** Hier geht es weiter. */
  offen: string;
  fortschritt: { beantwortet: number; gesamt: number; prozent: number };
  /** Das Bild, das beim Antworten entsteht. Nicht erfasste Dimensionen bleiben leer. */
  live: LiveProfil;
  ablaufAuswahl: Array<{ key: string; label: string; empfohlen: boolean }>;
  gewaehlteAblaeufe: string[];
  maxAblaeufe: number;
  kannAbschliessen: boolean;
  uebersprungen: number;
};

export function selbstAnsicht(stand: SelbstStand): SelbstAnsicht {
  const alle = schritte(stand);
  const fragen = alle.filter((s): s is Extract<SelbstSchritt, { art: "frage" }> => s.art === "frage");
  const erledigt = fragen.filter((s) => s.erledigt).length;
  // Solange kein Ablauf gewählt ist, steht dessen Fragenzahl noch aus. Der
  // Stand zählt sie mit, sonst spränge der Balken bei der Wahl zurück.
  const gesamt = fragen.length + ausstehendeFragen(stand);
  const offen = alle.find((s) => s.art === "abschluss" || !s.erledigt)!.id;

  return {
    profilFelder: SELBST_PROFIL,
    profil: stand.profil,
    schritte: alle,
    offen,
    fortschritt: {
      beantwortet: erledigt,
      gesamt,
      prozent: gesamt === 0 ? 0 : Math.round((erledigt / gesamt) * 100),
    },
    live: liveProfil(eingabeFuer(stand)),
    ablaufAuswahl: spotlightVorschlaege(stand.profil.bereiche ?? []),
    gewaehlteAblaeufe: stand.ablaeufe.map((a) => a.key),
    maxAblaeufe: MAX_ABLAEUFE,
    kannAbschliessen: offen === "abschluss",
    uebersprungen: fragen.filter((s) => s.uebersprungen).length,
  };
}

const FRAGEN_JE_ABLAUF = [...FRAGE_NACH_KEY.values()].filter((f) => f.phase === "spotlight" && !f.wenn).length;

// ─── Lesarten und Empfehlungen ───────────────────────────────────────────────

type Lage = "ausbau" | "solide" | "stark";

function lageVon(wert: number): Lage {
  return wert < 2 ? "ausbau" : wert <= 3.5 ? "solide" : "stark";
}

export const LAGE_LABEL: Record<Lage, string> = {
  ausbau: "ausbaufähig",
  solide: "solide",
  stark: "stark",
};

/**
 * Was ein Wert auf einer Dimension bedeutet.
 *
 * Beschreibt, was die Fragen dieser Dimension messen — nicht mehr. Kein
 * Branchenvergleich, keine Hochrechnung.
 */
export const DIMENSION_LESART: Record<DimensionKey, Record<Lage, string>> = {
  prozesse: {
    ausbau: "Der Weg eines Auftrags hängt noch stark an Papier und Handarbeit.",
    solide: "Der Auftragsweg ist teils digital, teils von Hand — die Wechsel dazwischen kosten Zeit.",
    stark: "Aufträge laufen weitgehend digital durch.",
  },
  systeme: {
    ausbau: "Ihre Programme arbeiten nebeneinander; die Verbindung stellt ein Mensch her.",
    solide: "Ein Teil Ihrer Programme ist verbunden, ein Teil wird von Hand überbrückt.",
    stark: "Ihre Programme sind überschaubar und geben ihre Daten selbst weiter.",
  },
  automatisierung: {
    ausbau: "Wiederkehrendes wird fast vollständig von Menschen angestoßen und übertragen.",
    solide: "Einzelnes läuft automatisch, vieles Wiederkehrende noch von Hand.",
    stark: "Wiederkehrende Abläufe laufen überwiegend ohne Zutun.",
  },
  daten: {
    ausbau: "Angaben werden mehrfach erfasst, und Zahlen müssen zusammengesucht werden.",
    solide: "Die Datenlage trägt im Alltag, hat aber Lücken bei Mehrfacherfassung oder Überblick.",
    stark: "Angaben stehen an einer Stelle, und Zahlen sind schnell zur Hand.",
  },
  organisation: {
    ausbau: "Abläufe hängen an einzelnen Personen; fällt jemand aus, fehlt das Wissen.",
    solide: "Ein Teil der Abläufe ist festgehalten, ein Teil steckt in Köpfen.",
    stark: "Abläufe sind festgehalten; eine Vertretung kann übernehmen.",
  },
};

export type Empfehlung = {
  /** Warum das Feld zählt — ein Satz. */
  worum: string;
  /** Erste Schritte, die ein Betrieb ohne fremde Hilfe gehen kann. */
  schritte: string[];
  /** Woran man merkt, dass es wirkt. Beobachtbar, ohne Messgerät. */
  woran: string;
  /** Ab wann fremde Hilfe sinnvoll ist. */
  hilfe: string;
};

/**
 * Was ein Betrieb in einem Handlungsfeld selbst tun kann.
 *
 * Jeder Schritt ist so gewählt, dass er ohne neues Programm und ohne uns
 * beginnt. Es steht bewusst nirgends, wie viel Zeit oder Geld er spart — das
 * weiß das Radar nicht, und eine Zahl, die niemand belegen kann, wäre genau
 * das Versprechen, das dieses Werkzeug nicht macht.
 */
export const EMPFEHLUNGEN: Record<PotenzialfeldKey, Empfehlung> = {
  prozessautomatisierung: {
    worum: "Handgriffe, die sich ständig wiederholen und immer gleich ablaufen, sind die Arbeit, die ein System am zuverlässigsten übernimmt.",
    schritte: [
      "Führen Sie eine Woche lang eine Strichliste: Welche Handgriffe wiederholen sich täglich? Mitschreiben, nicht aus dem Gedächtnis schätzen.",
      "Wählen Sie den einen Handgriff, der am häufigsten vorkommt und immer gleich abläuft.",
      "Prüfen Sie, ob Ihr vorhandenes Programm ihn schon abnehmen kann: Vorlagen, Regeln, Serienfunktionen und automatische Erinnerungen sind oft eingebaut und ungenutzt.",
      "Stellen Sie erst diesen einen Ablauf um und lassen Sie ihn eine Weile laufen, bevor der nächste folgt.",
    ],
    woran: "Der Handgriff taucht auf Ihrer Strichliste nicht mehr auf — und niemand muss daran erinnern.",
    hilfe: "Wenn der Ablauf über mehrere Programme läuft oder Ihr Programm die Funktion nicht mitbringt.",
  },
  systemintegration: {
    worum: "Wo Programme nicht miteinander sprechen, wird ein Mensch zur Schnittstelle — mit Abtippen, Wartezeit und Übertragungsfehlern.",
    schritte: [
      "Zeichnen Sie auf einem Blatt auf, welche Angabe von welchem Programm in welches wandert — und wer sie heute hinüberträgt.",
      "Markieren Sie die Übergabe, die am häufigsten vorkommt.",
      "Fragen Sie bei den Herstellern beider Programme nach einer Schnittstelle oder nach Export und Import. Viele haben eine, die nur nie eingerichtet wurde.",
      "Legen Sie fest, welches Programm für welche Angabe das führende ist.",
    ],
    woran: "Eine Angabe wird nur noch in einem Programm gepflegt und erscheint im anderen von selbst.",
    hilfe: "Wenn es keine fertige Schnittstelle gibt oder mehr als zwei Programme zusammenspielen sollen.",
  },
  doppelerfassung: {
    worum: "Jede Angabe, die zweimal eingetippt wird, kann an zwei Stellen verschieden sein — und irgendwann ist sie es.",
    schritte: [
      "Sammeln Sie, was bei Ihnen mehrfach eingetragen wird: Kundendaten, Artikel, Preise, Zeiten.",
      "Bestimmen Sie für jede dieser Angaben genau einen Ort, an dem sie gepflegt wird.",
      "Ersetzen Sie die zweite Eingabe durch Abruf: verknüpfen, importieren oder wenigstens aus der führenden Quelle kopieren statt neu eintippen.",
      "Räumen Sie Schattenlisten ab. Die private Tabelle neben dem System ist meist der Ursprung der zweiten Eingabe.",
    ],
    woran: "Bei einer Änderung muss niemand mehr fragen, wo sie überall nachgetragen werden muss.",
    hilfe: "Wenn die doppelte Eingabe daran liegt, dass zwei Programme nicht verbunden sind.",
  },
  prozessstruktur: {
    worum: "Abläufe, die nur in Köpfen existieren, stehen still, sobald der Kopf im Urlaub ist.",
    schritte: [
      "Wählen Sie den Ablauf, bei dem ein Ausfall am meisten wehtun würde.",
      "Lassen Sie die Person, die ihn beherrscht, die Schritte in Stichpunkten aufschreiben. Eine Seite genügt.",
      "Lassen Sie eine zweite Person den Ablauf einmal nur nach dieser Seite durchführen — und ergänzen Sie, wo sie hängen bleibt.",
      "Legen Sie fest, wer vertritt und wer entscheidet, wenn etwas vom Normalfall abweicht.",
    ],
    woran: "Die Vertretung kommt durch, ohne die abwesende Person anzurufen.",
    hilfe: "Wenn Zuständigkeiten strittig sind oder der Ablauf erst neu geordnet werden muss, bevor man ihn festhält.",
  },
  transparenz: {
    worum: "Zahlen, die erst zusammengesucht werden müssen, kommen zu spät, um danach zu steuern.",
    schritte: [
      "Legen Sie wenige Zahlen fest, die Sie jede Woche wissen wollen — zum Beispiel offene Aufträge, offene Angebote und offene Rechnungen.",
      "Klären Sie für jede, in welchem Programm sie entsteht.",
      "Richten Sie dort eine gespeicherte Auswertung oder Ansicht ein, statt jedes Mal neu zu filtern.",
      "Schauen Sie diese Zahlen an einem festen Tag an — immer am selben.",
    ],
    woran: "Sie können die Frage nach dem Stand beantworten, ohne jemanden zu fragen.",
    hilfe: "Wenn die Zahlen aus mehreren Programmen zusammengeführt werden müssen.",
  },
  einsatzplanung: {
    worum: "Die Planung von Menschen und Einsätzen ändert sich täglich. Auf Papier oder in einer Tabelle ist jede Änderung Handarbeit für alle Beteiligten.",
    schritte: [
      "Halten Sie fest, auf welchem Weg Änderungen heute bekannt werden: Aushang, Anruf, Nachricht.",
      "Legen Sie einen einzigen gültigen Plan fest, den alle Betroffenen selbst einsehen können.",
      "Erfassen Sie Abwesenheiten dort, wo auch geplant wird — nicht in einer zweiten Liste.",
      "Prüfen Sie, welche Angaben aus der Planung später ohnehin gebraucht werden, etwa Zeiten für die Abrechnung, und erfassen Sie sie gleich mit.",
    ],
    woran: "Eine Planänderung erreicht alle Betroffenen, ohne dass jemand telefoniert.",
    hilfe: "Wenn Planung, Zeiterfassung und Abrechnung zusammenhängen sollen.",
  },
  dokumente: {
    worum: "Unterlagen, die gesucht werden müssen, kosten jedes Mal Zeit — und manchmal die Frist.",
    schritte: [
      "Legen Sie eine Ablage fest, die dem Vorgang folgt (Kunde, Auftrag, Dokument) und nicht der Person, die ablegt.",
      "Einigen Sie sich auf eine Benennung für Dateien: Datum, Vorgang, Art.",
      "Bestimmen Sie einen Ort für eingehende Unterlagen und einen festen Zeitpunkt, an dem sie einsortiert werden.",
      "Scannen Sie Papier beim Eingang, nicht erst bei Bedarf.",
    ],
    woran: "Jemand findet eine Unterlage zu einem fremden Vorgang, ohne zu fragen.",
    hilfe: "Wenn Aufbewahrungsfristen, Freigaben oder die Verknüpfung mit Ihrem Auftragsprogramm eine Rolle spielen.",
  },
  kundenprozess: {
    worum: "Zwischen Anfrage und Auftrag entscheidet sich, ob aus einem Interessenten ein Kunde wird — und dort geht am leichtesten etwas unter.",
    schritte: [
      "Führen Sie alle Anfragen an einer Stelle zusammen, egal auf welchem Weg sie kommen.",
      "Geben Sie jeder Anfrage einen Stand: neu, Angebot verschickt, nachgefasst, gewonnen, verloren.",
      "Legen Sie Bausteine für Ihre häufigsten Angebote an, statt jedes neu zu schreiben.",
      "Tragen Sie beim Versand eines Angebots gleich den Termin zum Nachfassen ein.",
    ],
    woran: "Sie sehen auf einen Blick, welche Angebote offen sind und bei welchen das Nachfassen ansteht.",
    hilfe: "Wenn Anfragen, Angebote und Aufträge in einem durchgehenden Ablauf landen sollen.",
  },
};

// ─── Bericht ─────────────────────────────────────────────────────────────────

export type Gesamtbild = "offen" | "gut" | "ansatz" | "deutlich";

const GESAMTBILD_TITEL: Record<Gesamtbild, string> = {
  offen: "Das Bild ist noch nicht vollständig",
  gut: "Gut aufgestellt — kein dringender Handlungsbedarf erkennbar",
  ansatz: "Solide Basis mit einzelnen Ansatzpunkten",
  deutlich: "Deutlicher Handlungsbedarf — und klar benennbar, wo",
};

export type BerichtFeld = {
  key: PotenzialfeldKey;
  label: string;
  beschreibung: string;
  /** Die eigenen Angaben, die dieses Feld stützen. */
  belege: string[];
  empfehlung: Empfehlung;
};

export type BerichtAblauf = {
  key: string;
  label: string;
  haupt: boolean;
  /** Was der Betrieb zu diesem Ablauf gesagt hat. */
  aussagen: string[];
  /** Wie viel Reibung die Angaben zeigen. Null, wenn zu wenig beantwortet ist. */
  reibung: "gering" | "mittel" | "hoch" | null;
  lesart: string;
  /** Das Handlungsfeld, in das dieser Ablauf gehört — mit seinen Schritten. */
  feld: { key: PotenzialfeldKey; label: string; schritte: string[] } | null;
};

export type SelbstBericht = {
  version: number;
  katalogVersion: string;
  erstelltAm: string;
  firma: string;
  eckdaten: string | null;
  /** Die eigenen Worte des Betriebs. Unverändert, nicht ausgewertet. */
  herausforderung: string | null;
  ziel: string | null;

  gesamtbild: { art: Gesamtbild; titel: string; text: string };
  /** Anteil der Kernfragen mit einer verwertbaren Antwort, in Prozent. */
  aussagekraft: number;
  zahlenBelastbar: boolean;
  achsen: Array<{
    key: "reife" | "potenzial";
    label: string;
    frage: string;
    /** Null, wenn die Angaben für eine Zahl nicht reichen. */
    wert: number | null;
    band: string;
  }>;
  /** `lageText` ausgeschrieben, damit die Oberfläche nichts nachschlagen muss. */
  dimensionen: Array<DimensionWert & { lage: Lage | null; lageText: string | null; lesart: string }>;
  staerken: Array<{ titel: string; text: string; dimension: string }>;
  hinweise: Array<{ titel: string; text: string; dimension: string }>;
  felder: BerichtFeld[];
  ablaeufe: BerichtAblauf[];
  /** Angaben, die sich widersprechen. Zum Nachprüfen, nicht als Vorwurf. */
  pruefen: string[];
  /** Kernfragen ohne verwertbare Antwort. */
  offen: string[];
  angaben: Array<{ gruppe: string; zeilen: Array<{ frage: string; antwort: string[] }> }>;
  /**
   * Ob ein Hinweis auf das Strategiegespräch passt. Nie bei „gut aufgestellt":
   * Wer keinen Bedarf hat, bekommt von uns keinen Termin angeboten.
   */
  gespraechPasst: boolean;
};

const REIFE_SATZ: Record<string, string> = {
  gering: "Ihr Betrieb steht bei der Digitalisierung noch am Anfang",
  mittel: "Ihr Betrieb ist digital solide, aber nicht durchgehend aufgestellt",
  hoch: "Ihr Betrieb ist digital gut aufgestellt",
};

function aufzaehlung(teile: string[]): string {
  if (teile.length <= 1) return teile[0] ?? "";
  return `${teile.slice(0, -1).join(", ")} und ${teile[teile.length - 1]}`;
}

function bestimmeGesamtbild(e: RadarErgebnis): Gesamtbild {
  const potenzial = e.achsen.find((a) => a.achse === "potenzial")!.wert;
  // Zuerst die Frage, ob die Angaben überhaupt ein Urteil tragen — in beide
  // Richtungen. Dann das ehrliche „gut", bevor ein einzelner Ausschlag zählt.
  if (e.aussagekraft < SCHWELLEN.aussagekraftFuerUrteil) return "offen";
  if (potenzial < SCHWELLEN.niedrig) return "gut";
  const dicht = e.felder.filter((f) => f.belege.length >= SCHWELLEN.belegeDichtesFeld).length;
  if (potenzial >= SCHWELLEN.hoch || dicht >= 2) return "deutlich";
  return "ansatz";
}

function gesamtbildText(art: Gesamtbild, e: RadarErgebnis): string {
  const reife = e.achsen.find((a) => a.achse === "reife")!;
  const potenzial = e.achsen.find((a) => a.achse === "potenzial")!;
  const reifeSatz = e.zahlenBelastbar
    ? `Ihr Betrieb erreicht beim digitalen Reifegrad ${reife.wert} von 100 Punkten`
    : (REIFE_SATZ[reife.band] ?? REIFE_SATZ.mittel);
  const felder = aufzaehlung(e.felder.map((f) => f.label));

  switch (art) {
    case "offen": {
      const n = e.offeneFragen.length;
      return [
        `${reifeSatz} — soweit Ihre bisherigen Angaben reichen.`,
        `Zu ${n === 1 ? "einer Kernfrage" : `${n} Kernfragen`} liegt noch keine verwertbare Antwort vor; für ein klares Bild in die eine oder andere Richtung genügt das nicht.`,
        "Ergänzen Sie die offenen Punkte, dann wird aus der Tendenz eine Aussage.",
      ].join(" ");
    }
    case "gut":
      return [
        `${reifeSatz} — in den betrachteten Punkten läuft das rund.`,
        "Aus Ihren Angaben ergibt sich kein Handlungsbedarf, der ein größeres Vorhaben rechtfertigen würde.",
        "Das ist ausdrücklich ein gutes Ergebnis und kein Platzhalter für eine Empfehlung.",
      ].join(" ");
    case "deutlich":
      return [
        `${reifeSatz}.`,
        e.zahlenBelastbar
          ? `Gleichzeitig liegt das erkennbare Optimierungspotenzial bei ${potenzial.wert} von 100 — belegt durch Ihre eigenen Angaben.`
          : "Gleichzeitig ist das erkennbare Optimierungspotenzial deutlich.",
        felder ? `Am stärksten zeigt es sich bei ${felder}.` : "",
      ]
        .filter(Boolean)
        .join(" ");
    case "ansatz":
      return [
        `${reifeSatz}.`,
        e.zahlenBelastbar
          ? `Das erkennbare Optimierungspotenzial liegt bei ${potenzial.wert} von 100: kein Umbau, aber Stellen, an denen sich Ansetzen lohnt.`
          : "Das erkennbare Optimierungspotenzial liegt im mittleren Bereich: kein Umbau, aber Stellen, an denen sich Ansetzen lohnt.",
        felder ? `Anhaltspunkte zeigen sich bei ${felder}.` : "",
      ]
        .filter(Boolean)
        .join(" ");
  }
}

const REIBUNG_LESART: Record<"gering" | "mittel" | "hoch", string> = {
  gering: "Nach Ihren Angaben läuft dieser Ablauf weitgehend glatt.",
  mittel: "Dieser Ablauf funktioniert, kostet nach Ihren Angaben aber spürbar Handarbeit oder Abstimmung.",
  hoch: "Dieser Ablauf verlangt nach Ihren Angaben viel Handarbeit, Abstimmung oder Nacharbeit.",
};

/**
 * Ein Beleg zu einem Ablauf, an den Betrieb gerichtet.
 *
 * Der Katalog schreibt für den Berater: „der betrachtete Ablauf", „der
 * Betrieb sieht". Im Bericht steht der Ablauf als Überschrift darüber, und
 * der Leser ist der Betrieb selbst.
 */
export function ablaufAussage(beleg: string): string {
  return beleg
    .replace(/^Der Betrieb benennt den betrachteten Ablauf/, "Sie benennen diesen Ablauf")
    .replace(/^Der Betrieb sieht den betrachteten Ablauf/, "Sie sehen diesen Ablauf")
    .replace(/\bDer betrachtete Ablauf\b/, "Dieser Ablauf")
    .replace(/\bAm betrachteten Ablauf\b/, "An diesem Ablauf")
    .replace(/\bIm betrachteten Ablauf\b/, "In diesem Ablauf")
    .replace(/\bden betrachteten Ablauf\b/, "diesen Ablauf");
}

/**
 * Derselbe Beleg unter einem Handlungsfeld.
 *
 * Dort steht kein Ablauf als Überschrift darüber — „dieser Ablauf" hinge in
 * der Luft. Also beim Namen: Es ist immer der Hauptablauf, denn nur der geht
 * in die Felder ein.
 */
export function feldBeleg(beleg: string, hauptablauf: string | null): string {
  if (!hauptablauf) return ablaufAussage(beleg);
  const name = `Ablauf „${hauptablauf}“`;
  return beleg
    .replace(/^Der Betrieb benennt den betrachteten Ablauf/, `Sie benennen den ${name}`)
    .replace(/^Der Betrieb sieht den betrachteten Ablauf/, `Sie sehen den ${name}`)
    .replace(/\bDer betrachtete Ablauf\b/, `Der ${name}`)
    .replace(/\bAm betrachteten Ablauf\b/, `Am ${name}`)
    .replace(/\bIm betrachteten Ablauf\b/, `Im ${name}`)
    .replace(/\bden betrachteten Ablauf\b/, `den ${name}`);
}

function berichteAblauf(stand: SelbstStand, index: number): BerichtAblauf {
  const ablauf = stand.ablaeufe[index];
  const prozess = SPOTLIGHT_PROZESSE.find((p) => p.key === ablauf.key)!;

  const aussagen: string[] = [];
  let sachantworten = 0;
  for (const [key, optionKeys] of Object.entries(ablauf.antworten)) {
    const f = FRAGE_NACH_KEY.get(key);
    if (!f) continue;
    const gewaehlt = optionKeys
      .map((k) => f.optionen.find((o) => o.key === k))
      .filter((o): o is RadarFrage["optionen"][number] => Boolean(o));
    if (gewaehlt.length > 0) sachantworten++;
    for (const o of gewaehlt) aussagen.push(ablaufAussage(o.beleg));
  }

  // Dieselbe Rechnung wie überall, nur auf die Fragen dieses einen Ablaufs
  // beschränkt. Eine Zahl wird daraus nicht — fünf Fragen tragen keine —,
  // wohl aber die Einordnung gering, mittel oder hoch.
  let reibung: BerichtAblauf["reibung"] = null;
  if (sachantworten >= 3) {
    const nurAblauf: RadarEingabe = {
      antworten: Object.entries(ablauf.antworten).map(([frageKey, optionKeys]) => ({
        frageKey,
        optionKeys,
        uebersprungen: optionKeys.length === 0,
      })),
      spotlightKey: ablauf.key,
    };
    const potenzial = bewerteRadar(nurAblauf).achsen.find((a) => a.achse === "potenzial")!;
    reibung = band(potenzial.wert) as "gering" | "mittel" | "hoch";
  }

  const feldKey = prozess.felder[0] as PotenzialfeldKey | undefined;
  return {
    key: ablauf.key,
    label: prozess.label,
    haupt: index === 0,
    aussagen,
    reibung,
    lesart: reibung ? REIBUNG_LESART[reibung] : "Zu diesem Ablauf liegen zu wenige Angaben für eine Einordnung vor.",
    feld:
      feldKey && reibung && reibung !== "gering"
        ? { key: feldKey, label: POTENZIALFELDER[feldKey].label, schritte: EMPFEHLUNGEN[feldKey].schritte }
        : null,
  };
}

function alleAngaben(stand: SelbstStand): SelbstBericht["angaben"] {
  const zeilen = (antworten: Record<string, string[]>, fragen: RadarFrage[]) =>
    fragen.map((f) => {
      const keys = antworten[f.key];
      const labels = (keys ?? [])
        .map((k) => f.optionen.find((o) => o.key === k)?.label)
        .filter((l): l is string => Boolean(l));
      return { frage: f.frage, antwort: labels.length > 0 ? labels : ["übersprungen"] };
    });

  const gruppen: SelbstBericht["angaben"] = [
    {
      gruppe: "Digitalisierungs- und Potenzialcheck",
      zeilen: zeilen(
        stand.antworten,
        aktiveFragen(eingabeFuer(stand)).filter((f) => f.phase === "potenzial")
      ),
    },
  ];
  stand.ablaeufe.forEach((a, i) => {
    gruppen.push({
      gruppe: `Ablauf: ${ablaufLabel(a.key) ?? a.key}`,
      zeilen: zeilen(
        a.antworten,
        aktiveFragen(eingabeFuer(stand, i)).filter((f) => f.phase === "spotlight")
      ),
    });
  });
  return gruppen;
}

/**
 * Der Bericht.
 *
 * Eine Funktion des Stands und sonst nichts: Dieselben Angaben ergeben
 * denselben Bericht, an jedem Tag und auf jedem Rechner. Das Datum kommt von
 * außen, damit das auch im Test gilt.
 */
export function erstelleBericht(stand: SelbstStand, jetzt: Date): SelbstBericht {
  const eingabe = eingabeFuer(stand);
  const e = bewerteRadar(eingabe);
  const live = liveProfil(eingabe);
  const art = bestimmeGesamtbild(e);

  const reife = e.achsen.find((a) => a.achse === "reife")!;
  const potenzial = e.achsen.find((a) => a.achse === "potenzial")!;
  const hauptablauf = stand.ablaeufe[0] ? ablaufLabel(stand.ablaeufe[0].key) : null;

  return {
    version: SELBST_VERSION,
    katalogVersion: KATALOG_VERSION,
    erstelltAm: jetzt.toISOString(),
    firma: stand.profil.firma?.trim() || "Ihr Betrieb",
    eckdaten: eckdaten(stand.profil),
    herausforderung: stand.profil.herausforderung?.trim() || null,
    ziel: stand.profil.ziel?.trim() || null,

    gesamtbild: { art, titel: GESAMTBILD_TITEL[art], text: gesamtbildText(art, e) },
    aussagekraft: e.aussagekraft,
    zahlenBelastbar: e.zahlenBelastbar,
    achsen: [reife, potenzial].map((a) => ({
      key: a.achse as "reife" | "potenzial",
      label: ACHSEN_LABEL[a.achse],
      frage: ACHSEN_FRAGE[a.achse],
      wert: e.zahlenBelastbar ? a.wert : null,
      band: a.band,
    })),
    dimensionen: live.dimensionen.map((d) => {
      const lage = d.wert === null ? null : lageVon(d.wert);
      return {
        ...d,
        lage,
        lageText: lage ? LAGE_LABEL[lage] : null,
        lesart: lage ? DIMENSION_LESART[d.key][lage] : "Dazu liegt keine Angabe vor.",
      };
    }),
    staerken: live.beobachtungen
      .filter((b) => b.art === "staerke")
      .map((b) => ({ titel: b.titel, text: b.text, dimension: b.dimensionLabel })),
    hinweise: live.beobachtungen
      .filter((b) => b.art === "hinweis")
      .map((b) => ({ titel: b.titel, text: b.text, dimension: b.dimensionLabel })),
    felder: e.felder.map((f) => ({
      key: f.key,
      label: f.label,
      beschreibung: f.beschreibung,
      belege: f.belege.map((beleg) => feldBeleg(beleg, hauptablauf)),
      empfehlung: EMPFEHLUNGEN[f.key],
    })),
    ablaeufe: stand.ablaeufe.map((_, i) => berichteAblauf(stand, i)),
    // Auch hier spricht der Katalog vom „betrachteten Ablauf" — gemeint ist der Hauptablauf.
    pruefen: e.widersprueche.map((w) => feldBeleg(w, hauptablauf)),
    offen: e.offeneFragen.map((o) => o.frage),
    angaben: alleAngaben(stand),
    gespraechPasst: art === "ansatz" || art === "deutlich",
  };
}

/** Alle Schritte eines Berichts, die sich abhaken lassen: „feld:nummer". */
export function abhakbar(bericht: SelbstBericht): string[] {
  return bericht.felder.flatMap((f) => f.empfehlung.schritte.map((_, i) => `${f.key}:${i}`));
}

// ─── Vergleich ───────────────────────────────────────────────────────────────

export type Richtung = "besser" | "schlechter" | "gleich" | "offen";

export type Vergleich =
  | { vergleichbar: false; vom: string; grund: string }
  | {
      vergleichbar: true;
      vom: string;
      achsen: Array<{ label: string; alt: number | null; neu: number | null; altBand: string; neuBand: string; richtung: Richtung }>;
      dimensionen: Array<{ key: DimensionKey; label: string; alt: number | null; neu: number | null; richtung: Richtung }>;
      felderNeu: string[];
      felderWeg: string[];
      felderGeblieben: string[];
    };

const BAND_RANG: Record<string, number> = { gering: 0, mittel: 1, hoch: 2 };

/**
 * Was sich seit der letzten Analyse bewegt hat.
 *
 * Nur zwischen Analysen mit demselben Fragenkatalog: Zwei Ergebnisse aus
 * verschiedenen Fragen zu vergleichen hieße, eine Veränderung zu zeigen, die
 * es im Betrieb nie gab.
 *
 * Die Richtung hängt an der Achse. Mehr Reife ist besser — mehr
 * Optimierungspotenzial heißt, dass mehr offen ist, und ist es nicht.
 */
export function vergleiche(alt: SelbstBericht, neu: SelbstBericht): Vergleich {
  if (alt.katalogVersion !== neu.katalogVersion) {
    return {
      vergleichbar: false,
      vom: alt.erstelltAm,
      grund: "Der Fragenkatalog hat sich seit der früheren Analyse geändert. Die beiden Ergebnisse lassen sich deshalb nicht Punkt für Punkt vergleichen.",
    };
  }

  const richtung = (a: number | null, n: number | null, mehrIstBesser: boolean): Richtung => {
    if (a === null || n === null) return "offen";
    if (a === n) return "gleich";
    return n > a === mehrIstBesser ? "besser" : "schlechter";
  };

  const achsen = neu.achsen.map((n) => {
    const a = alt.achsen.find((x) => x.key === n.key)!;
    const mehrIstBesser = n.key === "reife";
    let r = richtung(a.wert, n.wert, mehrIstBesser);
    // Ohne belastbare Zahl auf einer Seite bleibt der Vergleich der Bänder.
    if (r === "offen" && a.band !== n.band) {
      r = BAND_RANG[n.band] > BAND_RANG[a.band] === mehrIstBesser ? "besser" : "schlechter";
    } else if (r === "offen") {
      r = "gleich";
    }
    return { label: n.label, alt: a.wert, neu: n.wert, altBand: a.band, neuBand: n.band, richtung: r };
  });

  const dimensionen = neu.dimensionen.map((n) => {
    const a = alt.dimensionen.find((x) => x.key === n.key);
    return {
      key: n.key,
      label: DIMENSIONEN[n.key].label,
      alt: a?.wert ?? null,
      neu: n.wert,
      richtung: richtung(a?.wert ?? null, n.wert, true),
    };
  });

  const vorher = new Set(alt.felder.map((f) => f.key));
  const jetzt = new Set(neu.felder.map((f) => f.key));
  return {
    vergleichbar: true,
    vom: alt.erstelltAm,
    achsen,
    dimensionen,
    felderNeu: neu.felder.filter((f) => !vorher.has(f.key)).map((f) => f.label),
    felderWeg: alt.felder.filter((f) => !jetzt.has(f.key)).map((f) => f.label),
    felderGeblieben: neu.felder.filter((f) => vorher.has(f.key)).map((f) => f.label),
  };
}

/**
 * Die Einordnung, wie sie im Gespräch entstünde — für die Verwaltung.
 *
 * Der Käufer sieht sie nicht. Sie beantwortet eine andere Frage als sein
 * Bericht: nicht „wie steht mein Betrieb da", sondern „wäre das ein Fall für
 * uns".
 */
export function interneEinordnung(stand: SelbstStand): { stufe: string; passung: number; gruende: string[] } {
  const e = bewerteRadar(eingabeFuer(stand));
  return {
    stufe: e.stufe,
    passung: e.achsen.find((a) => a.achse === "fit")!.wert,
    gruende: e.stufeGrund,
  };
}
