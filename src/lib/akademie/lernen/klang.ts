/**
 * Klang — die Rechnung des Sprecherstudios.
 *
 * Reine Funktionen auf Abtastwerten (mono, −1 bis 1). Hier entsteht aus einer
 * Aufnahme am Schreibtisch eine Tonspur, die neben den anderen Lektionen
 * bestehen kann: Rumpeln weg, Rauschen leiser, Pegel ausgeglichen, Lautheit
 * wie überall. Kein Netz, kein Modell, kein Dienst — Filter und Mathematik.
 *
 * Was das nicht ist: keine Stimmtrennung und kein „Studio aus dem Nichts“.
 * Gleichmäßiges Rauschen (Lüfter, Raum) wird leiser; ein Hund, eine Tür oder
 * Hall bleiben in der Aufnahme.
 */

export const KLANG_ENGINE = 1;

/** Wie stark verbessert wird. „aus“ gleicht nur die Lautstärke an. */
export const STUFEN = ["aus", "sanft", "kraeftig"] as const;
export type Stufe = (typeof STUFEN)[number];
export const STUFENNAME: Record<Stufe, string> = { aus: "Nur Lautstärke", sanft: "Klar", kraeftig: "Klar, kräftig" };

/** Die Lautheit aller Tonspuren der Academy (LUFS) und der höchste Ausschlag (dBFS) — wie bei der Arbeitsstimme. */
export const ZIEL_LUFS = -18;
export const DECKEL_DB = -2;

export const alsDb = (x: number): number => 20 * Math.log10(Math.max(x, 1e-10));
export const ausDb = (db: number): number => Math.pow(10, db / 20);

// ——— Filter zweiter Ordnung ———

export type Filter = { b0: number; b1: number; b2: number; a1: number; a2: number };

const normiert = (b0: number, b1: number, b2: number, a0: number, a1: number, a2: number): Filter => ({ b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 });

/** Lässt durch, was über der Frequenz liegt — gegen Rumpeln und Trittschall. */
export function hochpass(rate: number, frequenz: number, guete = Math.SQRT1_2): Filter {
  const w = (2 * Math.PI * frequenz) / rate;
  const c = Math.cos(w);
  const alpha = Math.sin(w) / (2 * guete);
  return normiert((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + alpha, -2 * c, 1 - alpha);
}

/** Hebt oder senkt einen Bereich um die Frequenz. */
export function glocke(rate: number, frequenz: number, guete: number, db: number): Filter {
  const A = Math.pow(10, db / 40);
  const w = (2 * Math.PI * frequenz) / rate;
  const c = Math.cos(w);
  const alpha = Math.sin(w) / (2 * guete);
  return normiert(1 + alpha * A, -2 * c, 1 - alpha * A, 1 + alpha / A, -2 * c, 1 - alpha / A);
}

/** Hebt oder senkt alles über der Frequenz. */
export function hoehen(rate: number, frequenz: number, db: number, guete = Math.SQRT1_2): Filter {
  const A = Math.pow(10, db / 40);
  const w = (2 * Math.PI * frequenz) / rate;
  const c = Math.cos(w);
  const alpha = Math.sin(w) / (2 * guete);
  const k = 2 * Math.sqrt(A) * alpha;
  return normiert(A * (A + 1 + (A - 1) * c + k), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - k), A + 1 - (A - 1) * c + k, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - k);
}

export function filtere(x: Float32Array, f: Filter): Float32Array {
  const y = new Float32Array(x.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const o = f.b0 * v + f.b1 * x1 + f.b2 * x2 - f.a1 * y1 - f.a2 * y2;
    x2 = x1;
    x1 = v;
    y2 = y1;
    y1 = o;
    y[i] = o;
  }
  return y;
}

/** Wie stark ein Filter eine Frequenz hebt oder senkt, in dB — für Tests und Anzeigen. */
export function wirkung(f: Filter, rate: number, frequenz: number): number {
  const w = (2 * Math.PI * frequenz) / rate;
  const zr = Math.cos(w);
  const zi = -Math.sin(w);
  const z2r = Math.cos(2 * w);
  const z2i = -Math.sin(2 * w);
  const nr = f.b0 + f.b1 * zr + f.b2 * z2r;
  const ni = f.b1 * zi + f.b2 * z2i;
  const dr = 1 + f.a1 * zr + f.a2 * z2r;
  const di = f.a1 * zi + f.a2 * z2i;
  return alsDb(Math.hypot(nr, ni) / Math.hypot(dr, di));
}

// ——— Lautheit nach ITU-R BS.1770 ———

/**
 * Die beiden Filter der Norm („K-Gewichtung“), für jede Abtastrate berechnet:
 * ein Regal, das die Höhen um 4 dB hebt, und ein Hochpass bei 38 Hz. Bei
 * 48 kHz sind es genau die Zahlen aus der Norm.
 */
export function ohrgewichtung(rate: number): [Filter, Filter] {
  const q1 = 0.7071752369554196;
  const k1 = Math.tan((Math.PI * 1681.974450955533) / rate);
  const vh = Math.pow(10, 3.999843853973347 / 20);
  const vb = Math.pow(vh, 0.4996667741545416);
  const a0 = 1 + k1 / q1 + k1 * k1;
  const regal: Filter = { b0: (vh + (vb * k1) / q1 + k1 * k1) / a0, b1: (2 * (k1 * k1 - vh)) / a0, b2: (vh - (vb * k1) / q1 + k1 * k1) / a0, a1: (2 * (k1 * k1 - 1)) / a0, a2: (1 - k1 / q1 + k1 * k1) / a0 };
  const q2 = 0.5003270373238773;
  const k2 = Math.tan((Math.PI * 38.13547087602444) / rate);
  const c0 = 1 + k2 / q2 + k2 * k2;
  const tiefen: Filter = { b0: 1, b1: -2, b2: 1, a1: (2 * (k2 * k2 - 1)) / c0, a2: (1 - k2 / q2 + k2 * k2) / c0 };
  return [regal, tiefen];
}

/**
 * Die Lautheit über die ganze Aufnahme, in LUFS.
 *
 * Gewichtet wie das Ohr (zwei Filter), gemessen in Blöcken von 400 ms, die
 * sich zu drei Vierteln überlappen; Pausen zählen nicht mit (Tor bei −70 LUFS
 * und zehn Einheiten unter dem Mittel). Ohne hörbares Signal: −∞.
 */
export function lautheit(x: Float32Array, rate: number): number {
  const [regal, tiefen] = ohrgewichtung(rate);
  const gewichtet = filtere(filtere(x, regal), tiefen);
  const block = Math.round(0.4 * rate);
  const schritt = Math.round(0.1 * rate);
  if (gewichtet.length < block) return -Infinity;
  const z: number[] = [];
  for (let ab = 0; ab + block <= gewichtet.length; ab += schritt) {
    let s = 0;
    for (let i = ab; i < ab + block; i++) s += gewichtet[i] * gewichtet[i];
    z.push(s / block);
  }
  const lufs = (m: number) => -0.691 + 10 * Math.log10(Math.max(m, 1e-20));
  const laut = z.filter((m) => lufs(m) > -70);
  if (laut.length === 0) return -Infinity;
  const schwelle = lufs(laut.reduce((a, b) => a + b, 0) / laut.length) - 10;
  const drin = laut.filter((m) => lufs(m) > schwelle);
  if (drin.length === 0) return -Infinity;
  return lufs(drin.reduce((a, b) => a + b, 0) / drin.length);
}

export function spitze(x: Float32Array): number {
  let m = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]);
    if (a > m) m = a;
  }
  return m;
}

export function verstaerke(x: Float32Array, faktor: number): Float32Array {
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i] * faktor;
  return y;
}

// ——— Begrenzer ———

/**
 * Hält jeden Ausschlag unter dem Deckel — vorausschauend, damit nichts abgeschnitten klingt.
 *
 * Für jeden Abtastwert steht fest, wie weit er höchstens verstärkt werden
 * darf. Der Begrenzer sieht ein paar Millisekunden voraus, nimmt dort den
 * kleinsten Wert und glättet ihn. Kein Abtastwert liegt danach über dem Deckel.
 */
export function begrenze(x: Float32Array, rate: number, deckelDb = DECKEL_DB, vorausMs = 5): Float32Array {
  const deckel = ausDb(deckelDb);
  const n = x.length;
  const L = Math.max(1, Math.round((vorausMs / 1000) * rate));
  if (spitze(x) <= deckel) return new Float32Array(x);
  const darf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.abs(x[i]);
    darf[i] = a > deckel ? deckel / a : 1;
  }
  // Kleinster Wert im Fenster [i, i + L] — mit einer Schlange, in einem Durchgang.
  const kleinster = new Float32Array(n);
  const schlange = new Int32Array(n);
  let kopf = 0;
  let ende = 0;
  let rechts = 0;
  for (let i = 0; i < n; i++) {
    while (rechts < n && rechts <= i + L) {
      while (ende > kopf && darf[schlange[ende - 1]] >= darf[rechts]) ende--;
      schlange[ende++] = rechts++;
    }
    while (schlange[kopf] < i) kopf++;
    kleinster[i] = darf[schlange[kopf]];
  }
  // Geglättet über dieselbe Länge: Jeder Mittelwert enthält nur Fenster, in denen die Spitze liegt.
  const y = new Float32Array(n);
  let summe = 0;
  for (let i = 0; i < n; i++) {
    summe += kleinster[i];
    if (i >= L) summe -= kleinster[i - L];
    const faktor = summe / Math.min(i + 1, L);
    y[i] = x[i] * Math.min(1, faktor);
  }
  return y;
}

/** Bringt die Aufnahme auf die Lautheit der Academy und hält den Deckel ein. Stille bleibt Stille. */
export function gleicheAn(x: Float32Array, rate: number, ziel = ZIEL_LUFS, deckelDb = DECKEL_DB): Float32Array {
  let y = x;
  for (let runde = 0; runde < 2; runde++) {
    const l = lautheit(y, rate);
    if (!Number.isFinite(l)) return new Float32Array(x);
    // Mehr als 40 dB wird nicht aufgeholt: Dann ist es keine leise Aufnahme, sondern Rauschen.
    const db = Math.max(-40, Math.min(40, ziel - l));
    y = begrenze(verstaerke(y, ausDb(db)), rate, deckelDb);
  }
  return y;
}

// ——— Kompressor ———

export type Kompression = { schwelleDb: number; verhaeltnis: number; knieDb: number; anstiegMs: number; abfallMs: number };

/**
 * Macht Lautes leiser, damit Leises daneben verständlich bleibt.
 *
 * Über der Schwelle wächst der Pegel nur noch um einen Bruchteil; das Knie
 * macht den Übergang weich. Aufgeholt wird die Lautstärke danach beim Angleichen.
 */
export function komprimiere(x: Float32Array, rate: number, k: Kompression): Float32Array {
  const y = new Float32Array(x.length);
  const an = Math.exp(-1 / ((k.anstiegMs / 1000) * rate));
  const ab = Math.exp(-1 / ((k.abfallMs / 1000) * rate));
  const steigung = 1 / k.verhaeltnis - 1;
  let huelle = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]);
    huelle = a > huelle ? an * huelle + (1 - an) * a : ab * huelle + (1 - ab) * a;
    const ueber = alsDb(huelle) - k.schwelleDb;
    let minderung = 0;
    if (2 * ueber >= k.knieDb) minderung = steigung * ueber;
    else if (2 * Math.abs(ueber) < k.knieDb) minderung = (steigung * (ueber + k.knieDb / 2) * (ueber + k.knieDb / 2)) / (2 * k.knieDb);
    y[i] = x[i] * ausDb(minderung);
  }
  return y;
}

// ——— Rauschminderung ———

/** Schnelle Fourier-Transformation an Ort und Stelle; die Länge ist eine Zweierpotenz. */
export function fft(re: Float64Array, im: Float64Array, rueck = false): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }
  for (let laenge = 2; laenge <= n; laenge <<= 1) {
    const winkel = ((rueck ? 2 : -2) * Math.PI) / laenge;
    const wr = Math.cos(winkel);
    const wi = Math.sin(winkel);
    for (let i = 0; i < n; i += laenge) {
      let cr = 1;
      let ci = 0;
      for (let j = 0; j < laenge / 2; j++) {
        const a = i + j;
        const b = a + laenge / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nr;
      }
    }
  }
  if (rueck) {
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
  }
}

const fensterlaenge = (rate: number) => (rate >= 32000 ? 2048 : 1024);

function fenster(n: number): Float64Array {
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) w[i] = Math.sqrt(0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  return w;
}

/** Unter diesem Pegel ist ein Stück nicht „leise aufgenommen“, sondern leer — etwa eine Zeile, die noch fehlt. */
const LEER_DB = -90;

/**
 * Das Rauschprofil: wie laut der Raum je Frequenz ist, wenn niemand spricht.
 *
 * Aus einem Stück Raumton — oder, wenn keines da ist, aus den leisesten
 * Stellen der Aufnahme selbst (die Pausen zwischen den Zeilen). Leere Stellen
 * zählen nicht. Ohne brauchbare Stelle: kein Profil.
 */
export function rauschprofil(x: Float32Array, rate: number, anteil = 0.1): Float64Array | null {
  const n = fensterlaenge(rate);
  const sprung = n / 4;
  const w = fenster(n);
  if (x.length < n) return null;
  const pegel: { ab: number; db: number }[] = [];
  for (let ab = 0; ab + n <= x.length; ab += sprung) {
    let s = 0;
    for (let i = ab; i < ab + n; i++) s += x[i] * x[i];
    const db = 10 * Math.log10(Math.max(s / n, 1e-20));
    if (db > LEER_DB) pegel.push({ ab, db });
  }
  if (pegel.length === 0) return null;
  pegel.sort((a, b) => a.db - b.db);
  const ruhig = pegel.slice(0, Math.max(1, Math.min(400, Math.ceil(pegel.length * anteil))));
  const profil = new Float64Array(n / 2 + 1);
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (const r of ruhig) {
    for (let i = 0; i < n; i++) {
      re[i] = x[r.ab + i] * w[i];
      im[i] = 0;
    }
    fft(re, im);
    for (let k = 0; k < profil.length; k++) profil[k] += re[k] * re[k] + im[k] * im[k];
  }
  for (let k = 0; k < profil.length; k++) profil[k] /= ruhig.length;
  return profil;
}

export type Minderung = { /** Wie vorsichtig gemindert wird: 1 ist die übliche Rechnung, mehr drückt stärker. */ abzug: number; /** Tiefer als so wird nichts gedrückt, in dB. */ bodenDb: number };

/**
 * Macht gleichmäßiges Rauschen leiser.
 *
 * Die Aufnahme wird in kurze, überlappende Stücke zerlegt. Je Frequenz wird
 * geschätzt, wie viel Sprache über dem Rauschen des Profils liegt — nicht aus
 * dem einen Augenblick, sondern mit Blick auf das Stück davor: So zwitschert
 * das Restrauschen nicht, und Wortenden klingen nicht abgehackt. Wo nur
 * Rauschen ist, wird bis zum Boden gedrückt; nie ganz weg.
 */
export function entrausche(x: Float32Array, rate: number, profil: Float64Array, m: Minderung, fortschritt?: (anteil: number) => void): Float32Array {
  const n = fensterlaenge(rate);
  const sprung = n / 4;
  const w = fenster(n);
  const bins = n / 2 + 1;
  if (profil.length !== bins || x.length < n) return new Float32Array(x);
  const boden = ausDb(m.bodenDb);
  /** Wie viel das Stück davor zählt. */
  const traege = 0.96;
  const aus = new Float64Array(x.length + n);
  const gewicht = new Float64Array(x.length + n);
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  const roh = new Float64Array(bins);
  // Je Frequenz: das Verhältnis von Signal zu Rauschen im Stück davor, nach dessen Minderung.
  const davor = new Float64Array(bins);
  // Auch hinter dem Ende noch Stücke (mit Nullen aufgefüllt), damit die letzten Abtastwerte so oft überlappen wie alle anderen.
  const stuecke = Math.ceil((x.length + n - sprung) / sprung);
  for (let s = 0; s < stuecke; s++) {
    const ab = s * sprung - (n - sprung);
    for (let i = 0; i < n; i++) {
      const j = ab + i;
      re[i] = j >= 0 && j < x.length ? x[j] * w[i] : 0;
      im[i] = 0;
    }
    fft(re, im);
    for (let k = 0; k < bins; k++) {
      const rauschen = Math.max(profil[k], 1e-20);
      const jetzt = (re[k] * re[k] + im[k] * im[k]) / rauschen;
      const sprache = traege * davor[k] + (1 - traege) * Math.max(jetzt - 1, 0);
      const faktor = Math.max(boden, sprache / (sprache + m.abzug));
      roh[k] = faktor;
      davor[k] = faktor * faktor * jetzt;
    }
    for (let k = 0; k < bins; k++) {
      // Über drei Nachbarn geglättet: Eine einzelne Frequenz springt nicht heraus.
      const faktor = (roh[Math.max(0, k - 1)] + roh[k] + roh[Math.min(bins - 1, k + 1)]) / 3;
      re[k] *= faktor;
      im[k] *= faktor;
      if (k > 0 && k < bins - 1) {
        re[n - k] *= faktor;
        im[n - k] *= faktor;
      }
    }
    fft(re, im, true);
    for (let i = 0; i < n; i++) {
      const j = ab + i;
      if (j < 0 || j >= aus.length) continue;
      aus[j] += re[i] * w[i];
      gewicht[j] += w[i] * w[i];
    }
    if (fortschritt && s % 256 === 0) fortschritt(s / stuecke);
  }
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = gewicht[i] > 1e-9 ? aus[i] / gewicht[i] : 0;
  return y;
}

// ——— Pegelverlauf und Sprache ———

/** Der Pegel in Schritten von 10 ms (dBFS, über 20 ms gemittelt) — für die Wellenform und um Sprache zu finden. */
export const PEGELSCHRITT = 0.01;

export function pegelverlauf(x: Float32Array, rate: number): Float32Array {
  const sprung = Math.round(PEGELSCHRITT * rate);
  const breite = sprung * 2;
  const n = Math.max(0, Math.ceil(x.length / sprung));
  const y = new Float32Array(n);
  for (let s = 0; s < n; s++) {
    const ab = s * sprung;
    const bis = Math.min(x.length, ab + breite);
    let q = 0;
    for (let i = ab; i < bis; i++) q += x[i] * x[i];
    y[s] = bis > ab ? 10 * Math.log10(Math.max(q / (bis - ab), 1e-12)) : -120;
  }
  return y;
}

/** Wie laut der Raum ist, wenn niemand spricht: das untere Zehntel der nicht leeren Stellen. */
export function grundrauschen(verlauf: Float32Array): number {
  const da = Array.from(verlauf).filter((d) => d > LEER_DB);
  if (da.length === 0) return -120;
  da.sort((a, b) => a - b);
  return da[Math.floor(da.length * 0.1)];
}

/** Ab wann ein Pegel als Sprache gilt: deutlich über dem Raum, mindestens −50 dBFS. */
export const sprachschwelle = (rauschenDb: number): number => Math.max(rauschenDb + 12, -50);

export type Zeilenbefund = {
  /** Ist in ihrem Fenster etwas gesprochen? */
  gesprochen: boolean;
  /** Sekunden vom Beginn des Fensters bis zum ersten Wort. */
  einsatz: number | null;
  /** Sekunden vom Beginn des Fensters bis zum letzten Laut. */
  ende: number | null;
  /** Sekunden Luft zwischen dem letzten Laut und dem Ende des Fensters. */
  reserve: number | null;
  /** Wird an der Grenze zur nächsten Zeile noch gesprochen? Dann ist dort ein Wort angeschnitten. */
  ueberlauf: boolean;
  /** Der lauteste Ausschlag im Fenster, dBFS. */
  spitzeDb: number;
};

/**
 * Was in einem Fenster der Tonspur liegt — für jede Zeile des Sprechertexts.
 *
 * Sprache ist, was mindestens 60 ms lang über der Schwelle liegt. „Überlauf“
 * heißt: In den letzten 60 ms des Fensters und in den ersten 60 ms danach
 * wird gesprochen.
 */
export function zeilenbefund(x: Float32Array, rate: number, verlauf: Float32Array, schwelleDb: number, von: number, bis: number): Zeilenbefund {
  const a = Math.max(0, Math.floor(von / PEGELSCHRITT));
  const b = Math.min(verlauf.length, Math.ceil(bis / PEGELSCHRITT));
  const halten = 6;
  let erstes = -1;
  let letztes = -1;
  let lauf = 0;
  for (let i = a; i < b; i++) {
    if (verlauf[i] >= schwelleDb) {
      lauf++;
      if (lauf >= halten) {
        if (erstes < 0) erstes = i - halten + 1;
        letztes = i;
      }
    } else lauf = 0;
  }
  let laut = 0;
  const sa = Math.max(0, Math.floor(von * rate));
  const sb = Math.min(x.length, Math.ceil(bis * rate));
  for (let i = sa; i < sb; i++) {
    const v = Math.abs(x[i]);
    if (v > laut) laut = v;
  }
  const aktiv = (i0: number, i1: number) => {
    for (let i = Math.max(0, i0); i < Math.min(verlauf.length, i1); i++) if (verlauf[i] < schwelleDb) return false;
    return i1 > i0 && i0 >= 0 && i1 <= verlauf.length;
  };
  const gesprochen = erstes >= 0;
  return {
    gesprochen,
    einsatz: gesprochen ? Math.max(0, erstes * PEGELSCHRITT - von) : null,
    ende: gesprochen ? Math.min(bis - von, (letztes + 1) * PEGELSCHRITT - von) : null,
    reserve: gesprochen ? Math.max(0, bis - (letztes + 1) * PEGELSCHRITT) : null,
    ueberlauf: gesprochen && aktiv(b - 6, b) && aktiv(b, b + 6),
    spitzeDb: alsDb(laut),
  };
}

// ——— Schneiden ———

/**
 * Legt ein Stück in die Spur — an seine Stelle, mit kurzer Blende an beiden
 * Rändern, damit kein Knacken entsteht. Was über das Ende der Spur hinausragt,
 * fällt weg. Gibt zurück, was vorher dort lag (für „Zurücknehmen“).
 */
export function setzeEin(spur: Float32Array, stueck: Float32Array, ab: number, rate: number, blendeMs = 10): Float32Array {
  const von = Math.max(0, ab);
  const bis = Math.min(spur.length, ab + stueck.length);
  if (bis <= von) return new Float32Array(0);
  const vorher = spur.slice(von, bis);
  const blende = Math.min(Math.round((blendeMs / 1000) * rate), Math.floor((bis - von) / 2));
  for (let i = von; i < bis; i++) {
    const neu = stueck[i - ab];
    const rein = blende > 0 ? Math.min(1, (i - von + 1) / blende, (bis - i) / blende) : 1;
    spur[i] = neu * rein + spur[i] * (1 - rein);
  }
  return vorher;
}

// ——— Die Kette ———

export type Klangbericht = {
  stufe: Stufe;
  /** Lautheit vor und nach der Bearbeitung, LUFS. */
  vorherLufs: number;
  nachherLufs: number;
  /** Grundrauschen vor und nach der Bearbeitung, dBFS — bezogen auf dieselbe Sprachlautstärke. */
  rauschenVorherDb: number;
  rauschenNachherDb: number;
  spitzeDb: number;
  /** Gab es ein Rauschprofil? Ohne wird nicht entrauscht. */
  entrauscht: boolean;
};

const KETTE: Record<Exclude<Stufe, "aus">, { minderung: Minderung; tiefen: number; praesenz: number; luft: number; kompression: Kompression }> = {
  sanft: { minderung: { abzug: 1, bodenDb: -12 }, tiefen: -1.5, praesenz: 1.5, luft: 1, kompression: { schwelleDb: -26, verhaeltnis: 2, knieDb: 8, anstiegMs: 8, abfallMs: 150 } },
  kraeftig: { minderung: { abzug: 2, bodenDb: -20 }, tiefen: -2.5, praesenz: 2.5, luft: 2, kompression: { schwelleDb: -28, verhaeltnis: 3, knieDb: 8, anstiegMs: 8, abfallMs: 150 } },
};

/**
 * Die Klangverbesserung in einem Stück.
 *
 * „aus“: nur die Lautheit angleichen. Sonst: Rumpeln weg (Hochpass 75 Hz),
 * Rauschen mindern, dumpfe Tiefen leicht senken, Verständlichkeit und Luft
 * leicht heben, Pegel ausgleichen, Lautheit angleichen, Deckel einhalten.
 *
 * `raumton` ist ein Stück Aufnahme ohne Sprache (der Vorlauf vor dem ersten
 * Wort). Fehlt es, dienen die Pausen der Aufnahme selbst.
 */
export function klareStimme(x: Float32Array, rate: number, stufe: Stufe, raumton?: Float32Array | null, fortschritt?: (anteil: number) => void): { ton: Float32Array; bericht: Klangbericht } {
  const vorherLufs = lautheit(x, rate);
  const bezug = (ton: Float32Array, l: number) => {
    const r = grundrauschen(pegelverlauf(ton, rate));
    // Auf die Ziel-Lautheit bezogen, damit vorher und nachher vergleichbar sind.
    return Number.isFinite(l) ? r + (ZIEL_LUFS - l) : r;
  };
  const rauschenVorherDb = bezug(x, vorherLufs);
  let y = x;
  let entrauscht = false;
  if (stufe !== "aus") {
    const k = KETTE[stufe];
    y = filtere(y, hochpass(rate, 75));
    const profil = (raumton && raumton.length >= rate * 0.5 ? rauschprofil(filtere(raumton, hochpass(rate, 75)), rate, 1) : null) ?? rauschprofil(y, rate);
    fortschritt?.(0.05);
    if (profil) {
      y = entrausche(y, rate, profil, k.minderung, (a) => fortschritt?.(0.05 + a * 0.75));
      entrauscht = true;
    }
    fortschritt?.(0.8);
    // Auf einen festen Arbeitspegel, damit die Schwelle des Kompressors für jede Aufnahme dasselbe bedeutet.
    const l = lautheit(y, rate);
    if (Number.isFinite(l)) y = verstaerke(y, ausDb(Math.max(-40, Math.min(40, -22 - l))));
    y = filtere(y, glocke(rate, 250, 1, k.tiefen));
    y = filtere(y, glocke(rate, 3800, 0.9, k.praesenz));
    if (rate >= 32000) y = filtere(y, hoehen(rate, 10000, k.luft));
    y = komprimiere(y, rate, k.kompression);
    fortschritt?.(0.9);
  }
  const ton = gleicheAn(y, rate);
  fortschritt?.(1);
  const nachherLufs = lautheit(ton, rate);
  return { ton, bericht: { stufe, vorherLufs, nachherLufs, rauschenVorherDb, rauschenNachherDb: bezug(ton, nachherLufs), spitzeDb: alsDb(spitze(ton)), entrauscht } };
}

// ——— WAV ———

/** Die Spur als WAV-Datei: mono, 16 Bit, unkomprimiert — die verlustfreie Arbeitskopie. */
export function alsWav(x: Float32Array, rate: number): Uint8Array {
  const daten = new Uint8Array(44 + x.length * 2);
  const v = new DataView(daten.buffer);
  const text = (ab: number, s: string) => {
    for (let i = 0; i < s.length; i++) daten[ab + i] = s.charCodeAt(i);
  };
  text(0, "RIFF");
  v.setUint32(4, 36 + x.length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  text(36, "data");
  v.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) {
    const s = Math.max(-1, Math.min(1, x[i]));
    v.setInt16(44 + i * 2, Math.round(s < 0 ? s * 32768 : s * 32767), true);
  }
  return daten;
}

/** Liest eine WAV-Datei, wie `alsWav` sie schreibt (mono oder der erste Kanal, 16 Bit). Alles andere: nichts. */
export function ausWav(daten: Uint8Array): { ton: Float32Array; rate: number } | null {
  if (daten.length < 44) return null;
  const v = new DataView(daten.buffer, daten.byteOffset, daten.byteLength);
  const marke = (ab: number) => String.fromCharCode(daten[ab], daten[ab + 1], daten[ab + 2], daten[ab + 3]);
  if (marke(0) !== "RIFF" || marke(8) !== "WAVE") return null;
  let ab = 12;
  let rate = 0;
  let kanaele = 0;
  let bits = 0;
  let format = 0;
  while (ab + 8 <= daten.length) {
    const name = marke(ab);
    const laenge = v.getUint32(ab + 4, true);
    if (name === "fmt ") {
      format = v.getUint16(ab + 8, true);
      kanaele = v.getUint16(ab + 10, true);
      rate = v.getUint32(ab + 12, true);
      bits = v.getUint16(ab + 22, true);
    } else if (name === "data") {
      if (format !== 1 || bits !== 16 || kanaele < 1 || rate <= 0) return null;
      const n = Math.floor(Math.min(laenge, daten.length - ab - 8) / (2 * kanaele));
      const ton = new Float32Array(n);
      for (let i = 0; i < n; i++) ton[i] = v.getInt16(ab + 8 + i * 2 * kanaele, true) / 32768;
      return { ton, rate };
    }
    ab += 8 + laenge + (laenge % 2);
  }
  return null;
}
