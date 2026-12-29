import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

/**
 * Das persönliche Exemplar.
 *
 * Eine heruntergeladene Unterlage trägt in der Fußzeile jeder Seite, für wen
 * sie ist. Das hindert niemanden am Weitergeben — aber wer es tut, gibt
 * seinen Namen mit. Kein Kopierschutz, sondern ein Grund, es zu lassen.
 */

/** Größere Dateien bleiben, wie sie sind: Das Umschreiben kostet Speicher und Zeit bei jedem Abruf. */
export const STEMPEL_MAX_BYTES = 25 * 1024 * 1024;

/**
 * Die Zeile in der Fußzeile.
 *
 * Nur Zeichen, die die eingebaute Schrift kennt (Westeuropa). Alles andere
 * wird ersetzt — ein Fragezeichen im Namen ist besser als ein Download, der
 * scheitert.
 */
export function stempeltext({ name, email, datum }: { name: string | null; email: string; datum: Date }): string {
  const wer = name?.trim() ? `${name.trim()} (${email})` : email;
  const tag = datum.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
  const text = `Persönliches Exemplar für ${wer} · ${tag} · OKUN Academy · Weitergabe nicht gestattet`;
  return Array.from(text.normalize("NFC"))
    .map((z) => {
      const c = z.codePointAt(0) ?? 0;
      return (c >= 0x20 && c <= 0x7e) || (c >= 0xa1 && c <= 0xff) ? z : "?";
    })
    .join("")
    .slice(0, 180);
}

/**
 * Die Zeile auf jede Seite setzen.
 *
 * Gibt `null` zurück, wenn sich die Datei nicht bearbeiten lässt — etwa weil
 * sie verschlüsselt oder beschädigt ist. Dann geht das Original hinaus.
 */
export async function personalisiere(pdf: Uint8Array, text: string): Promise<Uint8Array | null> {
  if (pdf.byteLength > STEMPEL_MAX_BYTES) return null;
  try {
    const dokument = await PDFDocument.load(pdf);
    const schrift = await dokument.embedFont(StandardFonts.Helvetica);
    for (const seite of dokument.getPages()) {
      const { width } = seite.getSize();
      // So klein wie nötig, damit die Zeile auf die Seite passt.
      let groesse = 7;
      while (groesse > 4 && schrift.widthOfTextAtSize(text, groesse) > width - 40) groesse -= 0.5;
      const breite = schrift.widthOfTextAtSize(text, groesse);
      seite.drawText(text, {
        x: Math.max(20, (width - breite) / 2),
        y: 12,
        size: groesse,
        font: schrift,
        color: rgb(0.42, 0.42, 0.42),
      });
    }
    // Auch dort, wo ein Programm die Eigenschaften der Datei zeigt.
    dokument.setSubject(text);
    return await dokument.save();
  } catch (fehler) {
    console.warn("[akademie] PDF ließ sich nicht personalisieren:", (fehler as Error).message);
    return null;
  }
}
