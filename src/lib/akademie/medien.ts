/**
 * Die Auslieferung von Videos — die Rechnung.
 *
 * Ein Video ohne DRM lässt sich von dem, der es sehen darf, auch
 * mitschneiden; das verhindert hier nichts. Verhindert wird, dass die
 * Adresse des Videos weitergereicht werden kann, dass zwei Geräte
 * gleichzeitig laden, und dass ein Konto ein Video beliebig oft zieht.
 */

/** So oft darf ein Konto ein Video an einem Tag höchstens vollständig laden. */
export const LADEN_MAX_FACH = 10;
/** Ab so vielen vollständigen Ladungen an einem Tag steht es in der Verdachtsliste. */
export const AUFFAELLIG_AB_FACH = 3;
/**
 * Unter dieser Menge greift keine der beiden Schwellen.
 *
 * Jeder Sprung im Video lädt ein Stück neu, und der Server zählt, was er
 * losschickt — nicht, was der Browser davon behält. Bei einem kurzen Clip
 * wäre das Zehnfache schnell erreicht, ohne dass jemand etwas Unrechtes tut.
 */
export const LADEN_MINDESTENS = BigInt(1024 * 1024 * 1024);
export const AUFFAELLIG_MINDESTENS = BigInt(512 * 1024 * 1024);

const groesser = (a: bigint, b: bigint) => (a > b ? a : b);

/** Der Tag, unter dem gezählt wird. */
export function tagVon(d: Date = new Date()): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Die Größe der ganzen Datei, wie der Speicher sie nennt.
 *
 * Bei einem Ausschnitt steht sie hinter dem Schrägstrich („bytes 0-99/1234"),
 * bei einer ganzen Antwort ist es die Länge.
 */
export function groesseAus(contentRange: string | null, contentLength: number | null): bigint | null {
  const m = contentRange?.match(/\/(\d+)\s*$/);
  if (m) return BigInt(m[1]);
  if (!contentRange && typeof contentLength === "number" && contentLength > 0) return BigInt(contentLength);
  return null;
}

/** Ist für heute genug geladen? Ohne bekannte Größe gibt es keine Grenze. */
export function ladegrenzeErreicht(bytes: bigint, groesse: bigint | null): boolean {
  if (!groesse || groesse <= BigInt(0)) return false;
  return bytes >= groesser(groesse * BigInt(LADEN_MAX_FACH), LADEN_MINDESTENS);
}

/** Auffällig viel geladen — ein Hinweis für die Verwaltung, keine Sperre. */
export function auffaelligGeladen(bytes: bigint, groesse: bigint | null): boolean {
  if (!groesse || groesse <= BigInt(0)) return false;
  return bytes >= groesser(groesse * BigInt(AUFFAELLIG_AB_FACH), AUFFAELLIG_MINDESTENS);
}

/** Wie oft die Datei rechnerisch geladen wurde — für die Verwaltung. */
export function ladungen(bytes: bigint, groesse: bigint | null): number {
  if (!groesse || groesse <= BigInt(0)) return 0;
  return Number((bytes * BigInt(10)) / groesse) / 10;
}

/**
 * Wie lange eine signierte Adresse gilt, wenn das Video nicht über den
 * eigenen Server läuft.
 *
 * Lang genug, um die Lektion mit Pausen zu sehen; kurz genug, dass eine
 * weitergereichte Adresse bald nichts mehr wert ist. Läuft sie mitten im
 * Ansehen ab, holt sich der Abspieler eine neue.
 */
export function gueltigkeitSekunden(minuten: number | null | undefined): number {
  const m = typeof minuten === "number" && minuten > 0 ? minuten : 20;
  return Math.max(30, Math.min(180, m * 2 + 15)) * 60;
}

/** Nur Bereichsangaben, wie ein Browser sie schickt — nichts anderes geht an den Speicher. */
/**
 * Welche Bytes eine Bereichsanfrage meint — für Dateien, die der Server selbst ausliefert.
 *
 * Genau ein Bereich, drei Formen: „ab hier", „von bis" und „die letzten n". Alles andere,
 * und alles hinter dem Ende der Datei, ist kein gültiger Bereich.
 */
export function bytebereich(kopf: string | null, groesse: number): { von: number; bis: number } | null {
  const m = kopf?.trim().match(/^bytes=(\d*)-(\d*)$/);
  if (!m || (m[1] === "" && m[2] === "") || !(groesse > 0)) return null;
  if (m[1] === "") {
    const letzte = Number(m[2]);
    return letzte > 0 ? { von: Math.max(0, groesse - letzte), bis: groesse - 1 } : null;
  }
  const von = Number(m[1]);
  const bis = m[2] === "" ? groesse - 1 : Math.min(Number(m[2]), groesse - 1);
  return von < groesse && bis >= von ? { von, bis } : null;
}

export function bereich(kopf: string | null): string | null {
  if (!kopf) return null;
  const rein = kopf.trim();
  return /^bytes=(\d+-\d*|-\d+)$/.test(rein) ? rein : null;
}
