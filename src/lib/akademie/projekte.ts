import { sichereAdresse } from "./lektion";

/**
 * Das Portfolio — die Regeln.
 *
 * Ein Projekt gehört der Person, die es schreibt. Es hat vier Zustände, und
 * was in welchem erlaubt ist, steht hier und nirgends sonst.
 */

export const STATUS = ["entwurf", "eingereicht", "zurueck", "angenommen"] as const;
export type Projektstatus = (typeof STATUS)[number];

export function istStatus(wert: string): wert is Projektstatus {
  return (STATUS as readonly string[]).includes(wert);
}

export const STATUS_LABEL: Record<Projektstatus, string> = {
  entwurf: "Entwurf",
  eingereicht: "Eingereicht — wartet auf Rückmeldung",
  zurueck: "Zur Überarbeitung zurück",
  angenommen: "Angenommen",
};

/**
 * Lässt sich das Projekt noch ändern?
 *
 * Nicht, solange es zur Bewertung liegt — sonst läse jemand einen Text, der
 * sich unter ihm ändert. Und nicht mehr, wenn es angenommen ist: Was
 * bestätigt wurde, soll das sein, was bestätigt wurde.
 */
export function darfBearbeiten(status: Projektstatus): boolean {
  return status === "entwurf" || status === "zurueck";
}

export function darfLoeschen(status: Projektstatus): boolean {
  return status !== "eingereicht";
}

export type Projektinhalt = {
  titel: string;
  ausgangslage: string;
  vorgehen: string;
  ergebnis: string;
  werkzeuge: string;
  link: string | null;
};

const MAX = { titel: 160, text: 6000, werkzeuge: 300 };
/** So viel muss in jedem der drei Teile stehen, damit sich eine Rückmeldung lohnt. */
export const MINDESTENS = 60;

export function bereinige(eingabe: { [k in keyof Projektinhalt]?: unknown }): Projektinhalt {
  const text = (w: unknown, max: number) => (typeof w === "string" ? w.replace(/\r/g, "").trim().slice(0, max) : "");
  return {
    titel: text(eingabe.titel, MAX.titel),
    ausgangslage: text(eingabe.ausgangslage, MAX.text),
    vorgehen: text(eingabe.vorgehen, MAX.text),
    ergebnis: text(eingabe.ergebnis, MAX.text),
    werkzeuge: text(eingabe.werkzeuge, MAX.werkzeuge),
    link: sichereAdresse(text(eingabe.link, 500)),
  };
}

/** Was fehlt, bevor das Projekt eingereicht werden kann. */
export function fehltZumEinreichen(p: Projektinhalt, status: Projektstatus): string[] {
  if (!darfBearbeiten(status)) return ["Das Projekt ist schon eingereicht oder angenommen."];
  const fehlt: string[] = [];
  if (!p.titel) fehlt.push("ein Titel");
  if (p.ausgangslage.length < MINDESTENS) fehlt.push("die Ausgangslage (ein paar Sätze)");
  if (p.vorgehen.length < MINDESTENS) fehlt.push("das Vorgehen (ein paar Sätze)");
  if (p.ergebnis.length < MINDESTENS) fehlt.push("das Ergebnis (ein paar Sätze)");
  return fehlt;
}

/** So viele Projekte kann ein Konto anlegen. */
export const PROJEKTE_MAX = 30;

// ——— Das Portfolio zum Mitnehmen ———

function esc(wert: string): string {
  return wert.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const absatz = (text: string) => esc(text).replace(/\n/g, "<br>");

export type Portfolioprojekt = Projektinhalt & { status: Projektstatus; bewertetAm: Date | null };

/**
 * Das Portfolio als Seite für den Druck.
 *
 * Ein angenommenes Projekt trägt den Vermerk, dass es angesehen wurde —
 * mehr nicht. Es ist kein Zeugnis und sieht auch nicht so aus.
 */
export function portfolioHtml({ projekte, name, datum }: { projekte: readonly Portfolioprojekt[]; name: string; datum: Date }): string {
  const tag = (d: Date) => d.toLocaleDateString("de-DE", { day: "2-digit", month: "long", year: "numeric" });
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8">
<title>KI-Portfolio ${esc(name)}</title>
<style>
  @page { size: A4; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Helvetica, Arial, sans-serif; color: #10212f; font-size: 10.5pt; line-height: 1.5; }
  .kopf { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid #d5dde5; padding-bottom: 4mm; margin-bottom: 8mm; }
  .marke { font-size: 11pt; font-weight: 700; letter-spacing: .02em; }
  .marke span { color: #0092cc; }
  .wer { font-size: 8.5pt; color: #6b7a89; text-align: right; }
  h1 { font-size: 21pt; line-height: 1.2; margin: 0 0 1mm; }
  .unter { color: #4a5a69; margin: 0 0 9mm; }
  .projekt { break-inside: avoid-page; margin-bottom: 10mm; padding-bottom: 6mm; border-bottom: 1px solid #e3e9ef; }
  .projekt:last-of-type { border-bottom: 0; }
  h2 { font-size: 14pt; margin: 0 0 1mm; }
  .vermerk { font-size: 8.5pt; color: #0a7a52; margin: 0 0 4mm; }
  .werkzeuge { font-size: 9pt; color: #4a5a69; margin: 0 0 4mm; }
  h3 { font-size: 8.5pt; text-transform: uppercase; letter-spacing: .08em; color: #6b7a89; margin: 4mm 0 1mm; }
  p { margin: 0; }
  .link { font-size: 9pt; color: #0092cc; margin-top: 3mm; word-break: break-all; }
</style></head><body>
<div class="kopf">
  <div class="marke">OKUN <span>Academy</span></div>
  <div class="wer">${esc(name)}<br>${esc(tag(datum))}</div>
</div>
<h1>KI-Portfolio</h1>
<p class="unter">${projekte.length === 1 ? "Ein Projekt" : `${projekte.length} Projekte`} aus der eigenen Praxis.</p>
${projekte
  .map(
    (p) => `<article class="projekt">
  <h2>${esc(p.titel)}</h2>
  ${p.status === "angenommen" && p.bewertetAm ? `<p class="vermerk">Von OKUN angesehen und angenommen am ${esc(tag(p.bewertetAm))}</p>` : ""}
  ${p.werkzeuge ? `<p class="werkzeuge">Eingesetzt: ${esc(p.werkzeuge)}</p>` : ""}
  <h3>Ausgangslage</h3><p>${absatz(p.ausgangslage) || "—"}</p>
  <h3>Vorgehen</h3><p>${absatz(p.vorgehen) || "—"}</p>
  <h3>Ergebnis</h3><p>${absatz(p.ergebnis) || "—"}</p>
  ${p.link ? `<p class="link">${esc(p.link)}</p>` : ""}
</article>`
  )
  .join("\n")}
</body></html>`;
}
