import { zeichen, zeilen, type Daten } from "./felder";

/**
 * Arbeitsbücher — die Rechnung.
 *
 * Ein Arbeitsbuch ist ein Eintrag der Bibliothek mit Abschnitten und Fragen.
 * Hier wird daraus die Form, in der es ausgefüllt wird, und aus den
 * Antworten das Blatt, das man mitnimmt.
 */

export type Frageart = "text" | "zeile" | "auswahl" | "haken" | "skala";

export type Frage = {
  /** Woran die Antwort hängt. Bleibt, auch wenn die Frage verschoben wird. */
  kennung: string;
  frage: string;
  hilfe: string;
  art: Frageart;
  optionen: string[];
};

export type Abschnitt = { titel: string; einleitung: string; fragen: Frage[] };

export type Antwort = string | string[];
export type Antworten = Record<string, Antwort>;

const ARTEN: readonly Frageart[] = ["text", "zeile", "auswahl", "haken", "skala"];
export const SKALA = ["1", "2", "3", "4", "5"] as const;

export function abschnitteAus(daten: Daten): Abschnitt[] {
  return zeilen(daten, "abschnitte")
    .map((a, i) => ({
      titel: zeichen(a, "titel"),
      einleitung: zeichen(a, "einleitung"),
      fragen: zeilen(a, "fragen")
        .map((f, j) => {
          const optionen = zeichen(f, "optionen")
            .split(",")
            .map((o) => o.trim())
            .filter(Boolean);
          const gewuenscht = zeichen(f, "art") as Frageart;
          // Eine Auswahl ohne Möglichkeiten wäre nicht zu beantworten — sie wird zur freien Zeile.
          const art: Frageart = !ARTEN.includes(gewuenscht)
            ? "text"
            : (gewuenscht === "auswahl" || gewuenscht === "haken") && optionen.length === 0
              ? "zeile"
              : gewuenscht;
          return {
            // Ältere Einträge ohne Kennung: die Stelle muss genügen.
            kennung: zeichen(f, "kennung") || `p${i}-${j}`,
            frage: zeichen(f, "frage"),
            hilfe: zeichen(f, "hilfe"),
            art,
            optionen,
          };
        })
        .filter((f) => f.frage),
    }))
    .filter((a) => a.fragen.length > 0);
}

export function leseAntworten(roh: string | null | undefined): Antworten {
  try {
    const gelesen: unknown = JSON.parse(roh ?? "{}");
    if (!gelesen || typeof gelesen !== "object" || Array.isArray(gelesen)) return {};
    const antworten: Antworten = {};
    for (const [k, v] of Object.entries(gelesen as Record<string, unknown>)) {
      if (typeof v === "string") antworten[k] = v;
      else if (Array.isArray(v)) antworten[k] = v.filter((x): x is string => typeof x === "string");
    }
    return antworten;
  } catch {
    return {};
  }
}

const TEXT_MAX = 6000;

/**
 * Was aus dem Browser kommt, in Form bringen.
 *
 * Behalten wird nur, was zu einer Frage dieses Arbeitsbuchs gehört und zu
 * ihrer Art passt: eine der Möglichkeiten, eine Zahl der Skala, ein Text in
 * vernünftiger Länge.
 */
export function bereinigeAntworten(abschnitte: readonly Abschnitt[], eingabe: unknown): Antworten {
  const roh = (eingabe && typeof eingabe === "object" && !Array.isArray(eingabe) ? eingabe : {}) as Record<string, unknown>;
  const sauber: Antworten = {};
  for (const a of abschnitte) {
    for (const f of a.fragen) {
      const w = roh[f.kennung];
      if (f.art === "haken") {
        const gewaehlt = Array.isArray(w) ? w.filter((x): x is string => typeof x === "string" && f.optionen.includes(x)) : [];
        if (gewaehlt.length > 0) sauber[f.kennung] = [...new Set(gewaehlt)];
      } else if (typeof w === "string") {
        const text = w.replace(/\r/g, "").slice(0, f.art === "zeile" ? 400 : TEXT_MAX);
        if (f.art === "auswahl" && !f.optionen.includes(text)) continue;
        if (f.art === "skala" && !(SKALA as readonly string[]).includes(text)) continue;
        if (text.trim()) sauber[f.kennung] = text;
      }
    }
  }
  return sauber;
}

function beantwortet(antwort: Antwort | undefined): boolean {
  return Array.isArray(antwort) ? antwort.length > 0 : Boolean(antwort?.trim());
}

export function fortschritt(abschnitte: readonly Abschnitt[], antworten: Antworten): { beantwortet: number; von: number } {
  const fragen = abschnitte.flatMap((a) => a.fragen);
  return { beantwortet: fragen.filter((f) => beantwortet(antworten[f.kennung])).length, von: fragen.length };
}

// ——— Das Blatt zum Mitnehmen ———

function esc(wert: string): string {
  return wert.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function antwortHtml(f: Frage, antwort: Antwort | undefined): string {
  if (!beantwortet(antwort)) return `<p class="leer">— nicht ausgefüllt —</p>`;
  if (Array.isArray(antwort)) return `<ul>${antwort.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  if (f.art === "skala") return `<p class="antwort">${esc(antwort as string)} von 5</p>`;
  return `<p class="antwort">${esc(antwort as string).replace(/\n/g, "<br>")}</p>`;
}

/**
 * Das ausgefüllte Arbeitsbuch als Seite für den Druck.
 *
 * Mit Namen und Datum in der Fußzeile: Es ist das Arbeitsergebnis einer
 * Person, und so soll es auch aussehen, wenn es weitergereicht wird.
 */
export function arbeitsbuchHtml({
  titel,
  kurz,
  abschnitte,
  antworten,
  name,
  datum,
  istTest,
}: {
  titel: string;
  kurz: string | null;
  abschnitte: readonly Abschnitt[];
  antworten: Antworten;
  name: string;
  datum: Date;
  istTest: boolean;
}): string {
  const tag = datum.toLocaleDateString("de-DE", { day: "2-digit", month: "long", year: "numeric" });
  const stand = fortschritt(abschnitte, antworten);
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8">
<title>${esc(titel)}</title>
<style>
  @page { size: A4; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Helvetica, Arial, sans-serif; color: #10212f; font-size: 10.5pt; line-height: 1.5; }
  .kopf { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid #d5dde5; padding-bottom: 4mm; margin-bottom: 8mm; }
  .marke { font-size: 11pt; font-weight: 700; letter-spacing: .02em; }
  .marke span { color: #0092cc; }
  .wer { font-size: 8.5pt; color: #6b7a89; text-align: right; }
  h1 { font-size: 19pt; line-height: 1.2; margin: 0 0 2mm; }
  .kurz { color: #4a5a69; margin: 0 0 3mm; }
  .stand { font-size: 8.5pt; color: #6b7a89; margin: 0 0 8mm; }
  .test { display: inline-block; border: 1px solid #c98a00; color: #a06d00; font-size: 8pt; padding: 0 2mm; border-radius: 1mm; margin-left: 2mm; }
  h2 { font-size: 12.5pt; margin: 9mm 0 2mm; padding-top: 3mm; border-top: 1px solid #e3e9ef; break-after: avoid; }
  .einleitung { color: #4a5a69; margin: 0 0 4mm; }
  .frage { margin: 0 0 5mm; break-inside: avoid; }
  .frage h3 { font-size: 10.5pt; margin: 0 0 1mm; }
  .antwort, .frage ul { margin: 0; padding: 2.5mm 3.5mm; background: #f3f6f9; border-left: 2px solid #0092cc; border-radius: 0 1mm 1mm 0; }
  .frage ul { padding-left: 8mm; }
  .leer { margin: 0; color: #9aa7b3; font-style: italic; }
</style></head><body>
<div class="kopf">
  <div class="marke">OKUN <span>Academy</span></div>
  <div class="wer">${esc(name)}<br>${esc(tag)}</div>
</div>
<h1>${esc(titel)}${istTest ? `<span class="test">Testinhalt</span>` : ""}</h1>
${kurz ? `<p class="kurz">${esc(kurz)}</p>` : ""}
<p class="stand">${stand.beantwortet} von ${stand.von} Fragen ausgefüllt</p>
${abschnitte
  .map(
    (a) => `<section>
  ${a.titel ? `<h2>${esc(a.titel)}</h2>` : ""}
  ${a.einleitung ? `<p class="einleitung">${esc(a.einleitung).replace(/\n/g, "<br>")}</p>` : ""}
  ${a.fragen.map((f) => `<div class="frage"><h3>${esc(f.frage)}</h3>${antwortHtml(f, antworten[f.kennung])}</div>`).join("\n  ")}
</section>`
  )
  .join("\n")}
</body></html>`;
}
