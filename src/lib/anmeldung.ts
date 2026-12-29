import { createHash } from "node:crypto";

/**
 * Die Drosselung der Anmeldung.
 *
 * Wer das Passwort eines Kontos rät, bekommt aus einem Netz fünf Versuche in
 * einer Viertelstunde. Danach ist dieses Konto aus diesem Netz gesperrt, bis
 * der älteste Fehlversuch aus dem Fenster fällt.
 *
 * Gesperrt wird das Paar aus Konto und Netz, nicht das Konto: Sonst könnte
 * jeder, der eine Adresse kennt, deren Besitzer aussperren, indem er fünfmal
 * falsch rät. So trifft die Sperre den, der rät — und den Besitzer nur, wenn
 * er im selben Netz sitzt.
 *
 * Was das nicht aufhält: jemanden, der aus sehr vielen Netzen zugleich rät.
 * Dagegen hilft die Bestätigung per Code (Zwei-Faktor), nicht eine Sperre.
 */

export const FEHLVERSUCHE_MAX = 5;
export const FENSTER_MS = 15 * 60 * 1000;
/** So lange bleibt ein Fehlversuch höchstens liegen. */
export const AUFBEWAHRUNG_MS = 24 * 60 * 60 * 1000;

/**
 * Bis wann ist gesperrt?
 *
 * `fehlversuche` sind die Zeitpunkte der Fehlversuche dieses Paars. Liegen
 * fünf oder mehr im Fenster, endet die Sperre, wenn so viele davon
 * herausgefallen sind, dass wieder ein Versuch frei ist.
 */
export function gesperrtBis(fehlversuche: readonly Date[], jetzt: Date = new Date()): Date | null {
  const imFenster = fehlversuche
    .map((d) => d.getTime())
    .filter((t) => t > jetzt.getTime() - FENSTER_MS && t <= jetzt.getTime())
    .sort((a, b) => a - b);
  if (imFenster.length < FEHLVERSUCHE_MAX) return null;
  return new Date(imFenster[imFenster.length - FEHLVERSUCHE_MAX] + FENSTER_MS);
}

/** „in 12 Minuten" — aufgerundet, nie „in 0 Minuten". */
export function wartezeit(bis: Date, jetzt: Date = new Date()): string {
  const minuten = Math.max(1, Math.ceil((bis.getTime() - jetzt.getTime()) / 60_000));
  return minuten === 1 ? "in einer Minute" : `in ${minuten} Minuten`;
}

function pruefsumme(art: string, wert: string): string {
  const pfeffer = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || "";
  return createHash("sha256").update(`${pfeffer}:${art}:${wert}`).digest("hex");
}

/** Das Konto, wie die Drosselung es kennt: ohne Rücksicht auf Groß- und Kleinschreibung. */
export function kontoSchluessel(email: string): string {
  return pruefsumme("konto", email.trim().toLowerCase());
}

/**
 * Das Netz, aus dem die Anfrage kommt.
 *
 * `x-real-ip` setzt der Eingang des Betreibers selbst. `x-forwarded-for`
 * kann ein Besucher mitschicken; steht dort eine Kette, ist nur ihr letztes
 * Glied vom Eingang geschrieben — das erste könnte erfunden sein, und wer es
 * bei jedem Versuch wechselt, hätte sonst unbegrenzt viele Versuche.
 */
export function netzSchluessel(kopf: { get(name: string): string | null }): string {
  const echt = kopf.get("x-real-ip")?.trim();
  const kette = kopf.get("x-forwarded-for")?.split(",").map((t) => t.trim()).filter(Boolean) ?? [];
  return pruefsumme("netz", echt || kette[kette.length - 1] || "unbekannt");
}
