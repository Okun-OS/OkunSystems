/**
 * Wiederholen — die Rechnung.
 *
 * Fünf Fächer, wie im Karteikasten: Was man gewusst hat, wandert ein Fach
 * weiter und kommt später wieder; was man nicht gewusst hat, fängt vorn an.
 * Die Pausen wachsen, weil sich etwas, das man dreimal gewusst hat, nicht
 * mehr täglich zu prüfen lohnt.
 */

/** Tage bis zur nächsten Wiederholung, je Fach. Fach 1 ist das erste. */
export const PAUSEN = [1, 3, 7, 16, 35] as const;
export const FAECHER = PAUSEN.length;

/** So viele neue Karten kommen höchstens an einem Tag dazu. */
export const NEU_JE_TAG = 8;
/** So viele Karten zeigt eine Sitzung höchstens — danach ist es genug für heute. */
export const SITZUNG_MAX = 25;

const TAG_MS = 24 * 60 * 60 * 1000;

export type Kartenstand = { fach: number; faelligAm: Date };

/**
 * Wo eine Karte nach einer Antwort liegt.
 *
 * Gewusst: ein Fach weiter, bis ins letzte. Nicht gewusst: zurück ins erste
 * — und zwar so, dass sie in derselben Sitzung noch einmal kommen kann.
 *
 * Aufsteigen kann nur eine Karte, die dran war. Wer eine Karte verfehlt und
 * sie zwei Minuten später weiß, hat sie gerade gelesen, nicht behalten: Sie
 * bleibt in ihrem Fach und kommt nach dessen Pause wieder. Sonst läge die
 * verfehlte Karte am Ende weiter hinten als die, die jemand sofort wusste.
 */
export function naechsterStand(fach: number, gewusst: boolean, jetzt: Date = new Date(), warDran = true): Kartenstand {
  if (!gewusst) return { fach: 1, faelligAm: new Date(jetzt.getTime() + 10 * 60 * 1000) };
  if (!warDran && fach >= 1) {
    const bleibt = Math.min(FAECHER, fach);
    return { fach: bleibt, faelligAm: new Date(jetzt.getTime() + PAUSEN[bleibt - 1] * TAG_MS) };
  }
  // Eine neue Karte (Fach 0) landet nach der ersten richtigen Antwort im ersten Fach.
  const neu = Math.min(FAECHER, Math.max(1, fach + 1));
  return { fach: neu, faelligAm: new Date(jetzt.getTime() + PAUSEN[neu - 1] * TAG_MS) };
}

export type Kandidat = { id: string; frage: string; antwort: string; erklaerung: string; art: "begriff" | "karte" };
export type Stand = { eintragId: string; fach: number; faelligAm: Date; createdAt: Date };

/**
 * Was jetzt dran ist.
 *
 * Zuerst, was fällig ist — das Älteste zuerst. Dann neue Karten, aber nur so
 * viele, wie heute noch dazukommen dürfen: Wer am ersten Tag dreißig neue
 * Begriffe bekommt, hat am zweiten dreißig fällige.
 */
export function sitzung(
  kandidaten: readonly Kandidat[],
  staende: readonly Stand[],
  jetzt: Date = new Date()
): { karten: (Kandidat & { fach: number })[]; faellig: number; neu: number; gesamt: number; gelernt: number } {
  const nach = new Map(staende.map((s) => [s.eintragId, s]));
  const bekannt = new Set(kandidaten.map((k) => k.id));

  const faellig = kandidaten
    .filter((k) => {
      const s = nach.get(k.id);
      return s !== undefined && s.faelligAm.getTime() <= jetzt.getTime();
    })
    .sort((a, b) => (nach.get(a.id) as Stand).faelligAm.getTime() - (nach.get(b.id) as Stand).faelligAm.getTime());

  const mitternacht = new Date(jetzt);
  mitternacht.setHours(0, 0, 0, 0);
  const heuteNeu = staende.filter((s) => bekannt.has(s.eintragId) && s.createdAt.getTime() >= mitternacht.getTime()).length;
  const neue = kandidaten.filter((k) => !nach.has(k.id)).slice(0, Math.max(0, NEU_JE_TAG - heuteNeu));

  const karten = [
    ...faellig.map((k) => ({ ...k, fach: (nach.get(k.id) as Stand).fach })),
    ...neue.map((k) => ({ ...k, fach: 0 })),
  ].slice(0, SITZUNG_MAX);

  return {
    karten,
    faellig: faellig.length,
    neu: neue.length,
    gesamt: kandidaten.length,
    // „Gelernt" heißt: mindestens einmal gewusst und über das erste Fach hinaus.
    gelernt: staende.filter((s) => bekannt.has(s.eintragId) && s.fach >= 2).length,
  };
}

/** Wie die Karten über die Fächer verteilt sind — für die Übersicht. */
export function verteilung(staende: readonly { fach: number }[], gesamt: number): number[] {
  const faecher = new Array<number>(FAECHER + 1).fill(0);
  for (const s of staende) faecher[Math.min(FAECHER, Math.max(1, s.fach))]++;
  // Fach 0: was es gibt, aber noch nie gezeigt wurde.
  faecher[0] = Math.max(0, gesamt - staende.length);
  return faecher;
}

// ——— Erinnerungen ———

export const ERINNERUNG_NACH_TAGEN = 7;
export const ERINNERUNG_ABSTAND_TAGE = 7;
/** Wer so lange nicht da war, bekommt keine weitere — vier Nachrichten sind genug. */
export const ERINNERUNG_BIS_TAGE = 30;

/**
 * Soll diese Person jetzt eine Erinnerung bekommen?
 *
 * Nur, wer sie selbst eingeschaltet hat; nur nach einer Woche ohne Lernen;
 * höchstens eine in der Woche — und nicht, wenn es nichts mehr zu tun gibt.
 * Eine Erinnerung an einen abgeschlossenen Kurs wäre bloß Post. Nach vier
 * Wochen ohne Besuch ist Schluss: Wer auf vier Nachrichten nicht kommt,
 * kommt auch auf die fünfte nicht, und jede weitere ist nur noch lästig.
 */
export function sollErinnern({
  gewuenscht,
  zuletztGelernt,
  zuletztErinnert,
  offeneSchritte,
  faelligeKarten,
  jetzt = new Date(),
}: {
  gewuenscht: boolean;
  zuletztGelernt: Date | null;
  zuletztErinnert: Date | null;
  offeneSchritte: number;
  faelligeKarten: number;
  jetzt?: Date;
}): boolean {
  if (!gewuenscht) return false;
  if (offeneSchritte === 0 && faelligeKarten === 0) return false;
  // Wer noch nie gelernt hat, bekommt keine Erinnerung an etwas, das er nie begonnen hat.
  if (!zuletztGelernt) return false;
  const still = jetzt.getTime() - zuletztGelernt.getTime();
  if (still < ERINNERUNG_NACH_TAGEN * TAG_MS || still > ERINNERUNG_BIS_TAGE * TAG_MS) return false;
  if (zuletztErinnert && jetzt.getTime() - zuletztErinnert.getTime() < ERINNERUNG_ABSTAND_TAGE * TAG_MS) return false;
  return true;
}
