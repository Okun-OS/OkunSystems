/**
 * Vorlagen mit Platzhaltern.
 *
 * Ein Prompt der Bibliothek ist selten fertig: „Schreibe eine E-Mail an
 * {{empfaenger}} über {{thema}}". Hier wird daraus der Text, den jemand
 * kopiert — ohne Modell, ohne Netz, im Browser.
 *
 * Zwei Formen:
 *   {{name}}                 setzt den Wert ein
 *   {{#name}}…{{/name}}      der Abschnitt erscheint nur, wenn `name` ausgefüllt ist
 *
 * Bewusst nicht mehr. Eine Vorlagensprache mit Schleifen und Ausdrücken
 * wäre eine Programmiersprache in der Verwaltung — und die Stelle, an der
 * später jemand etwas ausführt, das er nicht ausführen sollte.
 */

export type Teil = {
  /** `wert` und `luecke` sind Platzhalter — ausgefüllt oder noch offen. */
  art: "text" | "wert" | "luecke";
  text: string;
  name?: string;
};

const NAME = "[\\p{L}\\p{N}_-]+";
const PLATZHALTER = new RegExp(`\\{\\{\\s*(${NAME})\\s*\\}\\}`, "gu");
const ABSCHNITT = new RegExp(`\\{\\{#\\s*(${NAME})\\s*\\}\\}([\\s\\S]*?)\\{\\{/\\s*\\1\\s*\\}\\}`, "gu");

/** Welche Platzhalter eine Vorlage kennt — in der Reihenfolge, in der sie auftauchen. */
export function platzhalterIn(vorlage: string): string[] {
  const namen: string[] = [];
  const merke = (n: string) => {
    if (!namen.includes(n)) namen.push(n);
  };
  // Erst die Abschnitte in ihrer Reihenfolge, dann der Rest — über eine
  // Fassung, in der beide Formen gleich aussehen.
  const flach = vorlage.replace(/\{\{[#/]\s*/gu, "{{");
  for (const t of flach.matchAll(PLATZHALTER)) merke(t[1]);
  return namen;
}

function gefuellt(werte: Record<string, string | undefined>, name: string): boolean {
  return Boolean(werte[name]?.trim());
}

/**
 * Werte in eine Vorlage setzen.
 *
 * Was noch fehlt, bleibt als Lücke stehen und trägt seine Beschriftung —
 * so sieht man beim Ausfüllen, was der Prompt noch braucht, statt am Ende
 * einen Text mit Löchern zu kopieren.
 */
export function setzeEin(
  vorlage: string,
  werte: Record<string, string | undefined>,
  beschriftung: Record<string, string | undefined> = {}
): Teil[] {
  // Abschnitte zuerst: Ein leerer fällt samt seinem Rahmentext weg.
  const ohneAbschnitte = vorlage
    .replace(/\r/g, "")
    .replace(ABSCHNITT, (_, name: string, innen: string) => (gefuellt(werte, name) ? innen : ""))
    // Wo ein Abschnitt wegfiel, bleiben sonst Leerzeilen in Stapeln zurück.
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const teile: Teil[] = [];
  let letzte = 0;
  for (const t of ohneAbschnitte.matchAll(PLATZHALTER)) {
    const i = t.index ?? 0;
    if (i > letzte) teile.push({ art: "text", text: ohneAbschnitte.slice(letzte, i) });
    const name = t[1];
    if (gefuellt(werte, name)) {
      teile.push({ art: "wert", text: (werte[name] as string).trim(), name });
    } else {
      teile.push({ art: "luecke", text: `[${beschriftung[name]?.trim() || name}]`, name });
    }
    letzte = i + t[0].length;
  }
  if (letzte < ohneAbschnitte.length) teile.push({ art: "text", text: ohneAbschnitte.slice(letzte) });
  return teile;
}

export function alsText(teile: Teil[]): string {
  return teile.map((t) => t.text).join("");
}

/** Welche Platzhalter im fertigen Text noch offen sind. */
export function offene(teile: Teil[]): string[] {
  return [...new Set(teile.filter((t) => t.art === "luecke").map((t) => t.name as string))];
}

/** Ein Platzhalter, wie ihn das Formular zeigt. */
export type Platzhalter = { name: string; label: string; beispiel: string; lang: boolean };

/** Platzhalter aus dem Text, ergänzt um das, was die Verwaltung dazu erklärt hat. */
export function platzhalterMitErklaerung(
  text: string,
  erklaert: { name: string; label?: string; beispiel?: string; lang?: boolean }[]
): Platzhalter[] {
  return platzhalterIn(text).map((name) => {
    const e = erklaert.find((x) => x.name === name);
    return { name, label: e?.label?.trim() || name, beispiel: e?.beispiel?.trim() ?? "", lang: e?.lang === true };
  });
}
