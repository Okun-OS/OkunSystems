/**
 * Prüft die Wortlaute, die der Kunde bestätigt.
 *
 * Diese Texte liest er wörtlich — auf dem Bildschirm und später im Protokoll.
 * Steht dort eine interne Notiz oder ein Platzhalter aus der Einrichtung,
 * merkt es niemand von uns: Wer den Text eingetragen hat, sieht ihn nie
 * wieder, und wer das Gespräch führt, liest ihn nicht mit. Der Kunde schon.
 *
 * Deshalb wird hier gewarnt, nicht gesperrt: Was eine Erklärung sagen muss,
 * entscheidet nicht die Software.
 */

export type Befund = {
  art: "platzhalter" | "notiz" | "zu_kurz" | "keine_erklaerung";
  text: string;
};

/** Spuren der Einrichtung, die im Kundentext nichts zu suchen haben. */
const NOTIZEN = [
  "ui-hinweis",
  "hinweis:",
  "todo",
  "tbd",
  "platzhalter",
  "lorem ipsum",
  "beispieltext",
  "intern:",
  "fixme",
];

/** Sieht das nach Tastaturprobe aus? */
function istProbe(wert: string): boolean {
  const roh = wert.trim().toLowerCase();
  if (roh.length === 0) return true;
  // „sss", „asdf", „xxx", „test" — kurz und ohne Sprache.
  if (roh.length <= 8 && !roh.includes(" ")) return true;
  const ohneWiederholung = new Set(roh.replace(/\s/g, "")).size;
  if (ohneWiederholung <= 2) return true;
  return /^(test|probe|asdf|qwertz|abc)\d*$/.test(roh);
}

export function pruefeErklaerung(erklaerung: {
  title: string;
  checkboxText: string;
}): Befund[] {
  const befunde: Befund[] = [];
  const titel = erklaerung.title.trim();
  const text = erklaerung.checkboxText.trim();

  if (istProbe(titel)) {
    befunde.push({
      art: "platzhalter",
      text: `Der Titel „${titel}" sieht nach einer Eingabe aus der Einrichtung aus.`,
    });
  }
  if (istProbe(text)) {
    befunde.push({
      art: "platzhalter",
      text: "Der Wortlaut sieht nach einer Eingabe aus der Einrichtung aus — der Kunde liest ihn wörtlich.",
    });
  } else if (text.length < 25) {
    befunde.push({
      art: "zu_kurz",
      text: "Der Wortlaut ist sehr kurz für eine Erklärung, die rechtlich tragen soll.",
    });
  }

  const klein = `${titel} ${text}`.toLowerCase();
  const gefunden = NOTIZEN.find((n) => klein.includes(n));
  if (gefunden) {
    befunde.push({
      art: "notiz",
      text: `Der Text enthält „${gefunden}" — eine interne Notiz, die beim Kunden ankommt.`,
    });
  }

  // Eine Erklärung spricht in der ersten Person: „Ich bestätige", „Ich willige
  // ein". Fehlt das, ist es meist eine Überschrift, die versehentlich im
  // Bestätigungsfeld gelandet ist.
  if (text.length >= 25 && !/\bich\b|\bwir\b|\bhiermit\b/i.test(text)) {
    befunde.push({
      art: "keine_erklaerung",
      text: 'Der Wortlaut sagt nicht, was der Kunde erklärt — eine Erklärung beginnt meist mit „Ich".',
    });
  }

  return befunde;
}

/** Alle Erklärungen auf einmal, für die Übersicht. */
export function pruefeAlle<T extends { id: string; title: string; checkboxText: string }>(
  erklaerungen: readonly T[]
): Map<string, Befund[]> {
  const ergebnis = new Map<string, Befund[]>();
  for (const e of erklaerungen) {
    const befunde = pruefeErklaerung(e);
    if (befunde.length > 0) ergebnis.set(e.id, befunde);
  }
  return ergebnis;
}
