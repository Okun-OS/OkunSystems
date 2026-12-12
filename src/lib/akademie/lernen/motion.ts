/**
 * Die Bühne der animierten Lektionen — die Rechnung.
 *
 * Jedes Bild ist eine reine Funktion der Zeit: Aus „Sekunde 73,4" folgt
 * genau ein Bild, egal ob jemand zuschaut, zurückspult oder ein Programm
 * Bild für Bild ein Video daraus rendert. Deshalb gibt es hier keine
 * Timer und keinen Zustand — nur Zeitpläne und Kurven.
 */

export const MOTION_ENGINE = 1;

export type Sprecherzeile = { at: number; text: string };
export type Szenenkopf = { id: string; dauer: number; kapitel?: string; sprecher?: Sprecherzeile[] };

export type Planeintrag = { id: string; index: number; start: number; ende: number; kapitel?: string };

export function zeitplan(szenen: readonly Szenenkopf[]): { eintraege: Planeintrag[]; gesamt: number } {
  let t = 0;
  const eintraege = szenen.map((s, index) => {
    const e = { id: s.id, index, start: t, ende: t + s.dauer, kapitel: s.kapitel };
    t += s.dauer;
    return e;
  });
  return { eintraege, gesamt: t };
}

/** Welche Szene zu einer Zeit läuft, und wie weit sie ist. */
export function szeneBei(eintraege: readonly Planeintrag[], t: number): { index: number; lokal: number } {
  if (eintraege.length === 0) return { index: 0, lokal: 0 };
  const zeit = Math.max(0, t);
  for (const e of eintraege) {
    if (zeit < e.ende) return { index: e.index, lokal: zeit - e.start };
  }
  const letzte = eintraege[eintraege.length - 1];
  return { index: letzte.index, lokal: letzte.ende - letzte.start };
}

// ——— Kurven ———

export const kurve = {
  linear: (x: number) => x,
  aus: (x: number) => 1 - Math.pow(1 - x, 3),
  einAus: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  federnd: (x: number) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2),
};

const klemme = (x: number) => Math.max(0, Math.min(1, x));

/** Von 0 nach 1 ab `ab`, über `dauer` Sekunden. */
export function ein(t: number, ab: number, dauer = 0.45, k: (x: number) => number = kurve.aus): number {
  if (dauer <= 0) return t >= ab ? 1 : 0;
  // Eine Kurve darf über 1 hinausschwingen, aber nie unter 0 fallen — auch nicht um einen Rundungsrest:
  // Aus dem Wert werden Radien und Breiten, und die dürfen nicht negativ sein.
  return Math.max(0, k(klemme((t - ab) / dauer)));
}

/** Einblenden ab `ab`, ausblenden vor `bis`. */
export function sichtbar(t: number, ab: number, bis: number, dauer = 0.4): number {
  return Math.min(ein(t, ab, dauer), 1 - ein(t, bis - dauer, dauer, kurve.linear));
}

/** Einen Wert zwischen zwei Zeitpunkten überführen. */
export function zwischen(t: number, zeit: [number, number], wert: [number, number], k: (x: number) => number = kurve.einAus): number {
  const x = zeit[1] <= zeit[0] ? (t >= zeit[1] ? 1 : 0) : k(klemme((t - zeit[0]) / (zeit[1] - zeit[0])));
  return wert[0] + (wert[1] - wert[0]) * x;
}

/** So viel von einem Text, wie bis jetzt „getippt" ist. */
export function getippt(text: string, t: number, ab: number, zeichenJeSekunde = 28): string {
  if (t <= ab) return "";
  return Array.from(text).slice(0, Math.floor((t - ab) * zeichenJeSekunde)).join("");
}

// ——— Sprechertext, Untertitel, Kapitel ———

export type Untertitel = { von: number; bis: number; text: string };

/**
 * Der Sprechertext als Untertitel auf der Zeitachse.
 *
 * Eine Zeile steht, bis die nächste beginnt — höchstens bis zum Ende ihrer
 * Szene. So gibt es keine Lücken, in denen das Bild stumm ist, und keine
 * Zeile hängt in die nächste Szene.
 */
export function untertitel(szenen: readonly Szenenkopf[]): Untertitel[] {
  const { eintraege } = zeitplan(szenen);
  const alle: Untertitel[] = [];
  szenen.forEach((s, i) => {
    const zeilen = [...(s.sprecher ?? [])].sort((a, b) => a.at - b.at);
    zeilen.forEach((z, j) => {
      const von = eintraege[i].start + Math.min(z.at, s.dauer);
      const bis = eintraege[i].start + Math.min(zeilen[j + 1]?.at ?? s.dauer, s.dauer);
      if (bis > von) alle.push({ von, bis, text: z.text });
    });
  });
  return alle;
}

export function untertitelBei(zeilen: readonly Untertitel[], t: number): string | null {
  return zeilen.find((z) => t >= z.von && t < z.bis)?.text ?? null;
}

/** Zeilen, für die zu wenig Zeit bleibt, um sie zu lesen oder zu sprechen. */
export function zuSchnell(zeilen: readonly Untertitel[], woerterJeSekunde = 3.4): Untertitel[] {
  return zeilen.filter((z) => z.text.trim().split(/\s+/u).length / (z.bis - z.von) > woerterJeSekunde);
}

export function zeitmarke(sekunden: number): string {
  const s = Math.max(0, Math.floor(sekunden));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function vttZeit(sekunden: number): string {
  const ms = Math.round(sekunden * 1000);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(ms % 1000).padStart(3, "0")}`;
}

export function alsVtt(zeilen: readonly Untertitel[]): string {
  return ["WEBVTT", "", ...zeilen.flatMap((z, i) => [String(i + 1), `${vttZeit(z.von)} --> ${vttZeit(z.bis)}`, z.text, ""])].join("\n");
}

export type Kapitel = { zeit: number; titel: string };

export function kapitelliste(szenen: readonly Szenenkopf[]): Kapitel[] {
  return zeitplan(szenen)
    .eintraege.filter((e) => e.kapitel)
    .map((e) => ({ zeit: e.start, titel: e.kapitel as string }));
}

export type Absatz = { zeit: number; kapitel: string | null; text: string };

/** Das Transkript: je Szene ein Absatz, mit der Stelle, an die er gehört. */
export function transkript(szenen: readonly Szenenkopf[]): Absatz[] {
  const { eintraege } = zeitplan(szenen);
  return szenen
    .map((s, i) => ({
      zeit: eintraege[i].start,
      kapitel: s.kapitel ?? null,
      text: [...(s.sprecher ?? [])].sort((a, b) => a.at - b.at).map((z) => z.text).join(" "),
    }))
    .filter((a) => a.text.trim() !== "");
}

export function alsTranskripttext(szenen: readonly Szenenkopf[]): string {
  return transkript(szenen)
    .map((a) => `[${zeitmarke(a.zeit)}]${a.kapitel ? ` ${a.kapitel}` : ""}\n${a.text}`)
    .join("\n\n");
}

/** Der ganze Sprechertext in Wörtern — für die Planung einer Aufnahme. */
export function sprechwoerter(szenen: readonly Szenenkopf[]): number {
  return szenen.reduce((n, s) => n + (s.sprecher ?? []).reduce((m, z) => m + z.text.trim().split(/\s+/u).length, 0), 0);
}
