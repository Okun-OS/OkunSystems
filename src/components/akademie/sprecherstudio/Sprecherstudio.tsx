"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AudioLines, CircleAlert, CircleCheck, Download, Eye, Maximize, Mic, MicOff, Minus, Play, Plus, Save, Square, Undo2, Upload } from "lucide-react";

import { KLANG_ENGINE, PEGELSCHRITT, STUFEN, STUFENNAME, ZIEL_LUFS, ausWav, grundrauschen, pegelverlauf, setzeEin, sprachschwelle, zeilenbefund, type Klangbericht, type Stufe, type Zeilenbefund } from "@/lib/akademie/lernen/klang";
import { zeitmarke } from "@/lib/akademie/lernen/motion";
import type { MotionInhalt } from "@/lib/akademie/lernen/schema";
import { ENG_AB, sprechtempo, sprechzeilen, type Aufnahmeangaben, type Sprechzeile } from "@/lib/akademie/lernen/sprecher";
import { Buehne } from "@/components/akademie/lernen/buehne/Buehne";

import type { Antwort, Auftrag } from "./klang.worker";

/** Mit dieser Abtastrate wird aufgenommen, gerechnet und gespeichert. */
const RATE = 48000;
/** Sekunden zwischen „Aufnehmen“ und dem ersten Wort. In dieser Zeit wird der Raum gemessen. */
const VORLAUF = 3;
/** So schnell liest jemand, der ruhig spricht — danach richtet sich das Mitlaufen der Wörter. */
const RUHIG = 2.3;
const SCHRIFT = [26, 34, 44] as const;

export type GespeicherteAufnahme = { id: string; aktiv: boolean; passt: boolean; hatArbeitskopie: boolean; stufe: Stufe | null };

type Lauf = { erste: number; letzte: number; von: number; ende: number; teile: Float32Array[]; gezaehlt: number; takt: number };
type Bild = { befunde: Zeilenbefund[]; wellen: string[]; rauschenDb: number; gesprochen: number };
type Phase = "bereit" | "vorlauf" | "aufnahme" | "spielt";
/** Ein Auftrag an den Rechenfaden, noch ohne seine Nummer — je Art einzeln, damit die Felder der Art erhalten bleiben. */
type Rechenauftrag = Auftrag extends infer A ? (A extends { nr: number } ? Omit<A, "nr"> : never) : never;
type Tonkette = { ctx: AudioContext; knoten: AudioWorkletNode; quelle: MediaStreamAudioSourceNode | null; strom: MediaStream | null };

const zahl = (x: number, stellen = 1) => x.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
const knopf = "inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3 py-1.5 text-xs text-[#c9d4e4] transition-colors hover:border-[#00b8ff]/60 hover:text-white disabled:cursor-not-allowed disabled:opacity-45";
const karte = "rounded-xl border border-[#1a2840] bg-[#0c1520] p-5";

function mikrofonfehler(f: unknown): string {
  const name = f instanceof DOMException ? f.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "Der Browser hat das Mikrofon nicht freigegeben. Die Freigabe lässt sich in der Adresszeile ändern.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "Es wurde kein Mikrofon gefunden.";
  if (name === "NotReadableError") return "Das Mikrofon ist von einem anderen Programm belegt.";
  return f instanceof Error ? f.message : "Das Mikrofon ließ sich nicht öffnen.";
}

function verbinde(teile: Float32Array[]): Float32Array {
  const alles = new Float32Array(teile.reduce((n, t) => n + t.length, 0));
  let stelle = 0;
  for (const t of teile) {
    alles.set(t, stelle);
    stelle += t.length;
  }
  return alles;
}

/** Die Fläche unter dem Pegel einer Zeile — 60 Spalten, von −60 dB bis 0. */
function welle(verlauf: Float32Array, von: number, bis: number): string {
  const spalten = 60;
  const a = Math.floor(von / PEGELSCHRITT);
  const b = Math.max(a + 1, Math.ceil(bis / PEGELSCHRITT));
  let d = "M0,1";
  for (let s = 0; s < spalten; s++) {
    const i0 = a + Math.floor(((b - a) * s) / spalten);
    const i1 = Math.max(i0 + 1, a + Math.floor(((b - a) * (s + 1)) / spalten));
    let laut = -120;
    for (let i = i0; i < i1 && i < verlauf.length; i++) if (verlauf[i] > laut) laut = verlauf[i];
    d += ` L${s},${(1 - Math.max(0, Math.min(1, (laut + 60) / 60))).toFixed(3)}`;
  }
  return `${d} L${spalten - 1},1 Z`;
}

function indexBei(zeilen: Sprechzeile[], t: number): number {
  let i = -1;
  for (let k = 0; k < zeilen.length; k++) if (zeilen[k].von <= t + 1e-6) i = k;
  return i;
}

// ——— Der Teleprompter ———

function Teleprompter({ zeilen, index, uhr, phase, schrift, gesamt }: { zeilen: Sprechzeile[]; index: number; uhr: number; phase: Phase; schrift: number; gesamt: number }) {
  const z = zeilen[index];
  const naechste = zeilen[index + 1] ?? null;
  const laeuft = phase === "aufnahme" || phase === "spielt";
  const fenster = z.bis - z.von;
  // Die Wörter laufen in ruhigem Tempo mit — oder so, dass sie knapp vor dem Ende des Fensters durch sind.
  const lesezeit = Math.max(0.6, Math.min(fenster - 0.3, z.woerter / RUHIG));
  const drin = laeuft ? uhr - z.von : 0;
  const woerter = z.text.split(/\s+/u);
  const hell = laeuft ? Math.min(woerter.length, Math.floor((Math.max(0, drin) / lesezeit) * woerter.length) + (drin >= 0 ? 1 : 0)) : 0;
  const pause = laeuft && drin > lesezeit ? Math.max(0, z.bis - uhr) : null;
  const countdown = phase === "vorlauf" ? Math.max(1, Math.ceil(z.von - uhr)) : null;
  return (
    <div className="flex min-h-[19rem] flex-col" data-zeile={z.nr} data-phase={phase}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] uppercase tracking-[0.16em] text-[#7b8da5]">
        <span>
          Zeile {z.nr} von {zeilen.length}
        </span>
        {z.kapitel && <span>{z.kapitel}</span>}
        <span className="ml-auto normal-case tracking-normal">
          {zeitmarke(Math.max(0, laeuft ? uhr : z.von))} / {zeitmarke(gesamt)}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-center py-5">
        {countdown !== null ? (
          <div className="text-center" data-countdown={countdown}>
            <p className="font-mono text-[72px] font-semibold leading-none text-[#00b8ff]">{countdown}</p>
            <p className="mt-3 text-[13px] text-[#a8b6c8]">Bitte noch nicht sprechen — der Raum wird gemessen.</p>
          </div>
        ) : (
          <p className="font-medium leading-[1.35] text-[#f0f0f0]" style={{ fontSize: SCHRIFT[schrift] }} data-prompter-text>
            {woerter.map((w, i) => (
              <span key={i} className={laeuft && i >= hell ? "text-[#8a9bb0]" : undefined} data-hell={!laeuft || i < hell ? 1 : 0}>
                {w}
                {i < woerter.length - 1 ? " " : ""}
              </span>
            ))}
          </p>
        )}
      </div>

      <div>
        <div className="h-1.5 overflow-hidden rounded-full bg-[#12203a]" role="presentation">
          <div className={`h-full rounded-full ${pause !== null ? "bg-[#3ddc97]" : "bg-[#00b8ff]"}`} style={{ width: `${laeuft ? Math.max(0, Math.min(100, (drin / fenster) * 100)) : 0}%` }} />
        </div>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[12px] text-[#8a9bb0]">
          <span>
            Fenster {zahl(fenster)} s · {z.woerter} {z.woerter === 1 ? "Wort" : "Wörter"}
            {sprechtempo(z) > ENG_AB && <span className="ml-2 text-[#f5c46b]">knapp — zügig sprechen</span>}
          </span>
          {pause !== null && (
            <span className="text-[#3ddc97]" data-pause>
              Pause · noch {zahl(pause)} s
            </span>
          )}
        </div>
        {naechste && (
          <p className="mt-4 border-t border-[#12203a] pt-3 text-[14px] leading-snug text-[#7b8da5]">
            <span className="mr-2 font-mono text-[10.5px] uppercase tracking-[0.16em]">Danach{laeuft ? ` · in ${zahl(Math.max(0, naechste.von - uhr))} s` : ""}</span>
            {naechste.text}
          </p>
        )}
      </div>
    </div>
  );
}

// ——— Das Skript mit dem Befund je Zeile ———

const Skript = memo(function Skript({ zeilen, bild, gewaehlt, gesperrt, onWahl, onHoeren }: { zeilen: Sprechzeile[]; bild: Bild | null; gewaehlt: number; gesperrt: boolean; onWahl: (i: number) => void; onHoeren: (i: number) => void }) {
  return (
    <ol className="space-y-1.5" data-skript>
      {zeilen.map((z, i) => {
        const b = bild?.befunde[i] ?? null;
        const an = i === gewaehlt;
        const stand = !b || !b.gesprochen ? "fehlt" : b.ueberlauf ? "ueberlauf" : "da";
        return (
          <li key={z.nr} data-zeile={z.nr} data-stand={stand} className={`rounded-lg border px-3 py-2 ${an ? "border-[#00b8ff]/60 bg-[#0e1b2e]" : "border-[#12203a] bg-[#080c14]"}`}>
            <div className="flex items-start gap-3">
              <button type="button" disabled={gesperrt} onClick={() => onWahl(i)} aria-current={an ? "true" : undefined} className="min-w-0 flex-1 text-left disabled:cursor-not-allowed">
                <span className="flex flex-wrap items-baseline gap-x-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#7b8da5]">
                  <span>Zeile {z.nr}</span>
                  <span className="normal-case tracking-normal">
                    {zeitmarke(z.von)} · {zahl(z.bis - z.von)} s
                  </span>
                  {sprechtempo(z) > ENG_AB && <span className="normal-case tracking-normal text-[#f5c46b]">knapp</span>}
                </span>
                <span className={`mt-0.5 block text-[13px] leading-snug ${an ? "text-[#f0f0f0]" : "text-[#c9d4e4]"}`}>{z.text}</span>
              </button>
              {b?.gesprochen && (
                <button type="button" disabled={gesperrt} onClick={() => onHoeren(i)} className={`${knopf} shrink-0 px-2`} aria-label={`Zeile ${z.nr} anhören`} title="Diese Zeile anhören">
                  <Play size={12} />
                </button>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px]">
              {stand === "fehlt" && <span className="text-[#8a9bb0]">noch nicht gesprochen</span>}
              {stand === "da" && b && (
                <span className="inline-flex items-center gap-1 text-[#3ddc97]">
                  <CircleCheck size={12} /> gesprochen · {zahl((b.ende ?? 0) - (b.einsatz ?? 0))} s · {zahl(b.reserve ?? 0)} s Luft
                </span>
              )}
              {stand === "ueberlauf" && (
                <span className="inline-flex items-center gap-1 text-[#ff9c9c]">
                  <CircleAlert size={12} /> läuft in die nächste Zeile — das letzte Wort wäre angeschnitten
                </span>
              )}
              {b?.gesprochen && (b.einsatz ?? 0) > 1.2 && <span className="text-[#f5c46b]">setzt {zahl(b.einsatz ?? 0)} s nach dem Bild ein</span>}
              {b?.gesprochen && b.spitzeDb > -1 && <span className="text-[#ff9c9c]">übersteuert</span>}
              {bild && b?.gesprochen && (
                <svg viewBox="0 0 59 1" preserveAspectRatio="none" className="ml-auto h-4 w-28 text-[#2a6f95]" aria-hidden="true">
                  <path d={bild.wellen[i]} fill="currentColor" />
                </svg>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
});

// ——— Das Studio ———

export function Sprecherstudio({
  lektionId,
  fassung,
  titel,
  kennung,
  inhalt,
  stand,
  tonAdresse,
  gespeicherte,
}: {
  lektionId: string;
  fassung: number;
  titel: string;
  kennung: string;
  inhalt: MotionInhalt;
  /** Kennung des Sprechertexts dieser Fassung. */
  stand: string;
  /** Adresse der Tonspur dieser Fassung, ohne Anhang. */
  tonAdresse: string;
  gespeicherte: GespeicherteAufnahme[];
}) {
  const router = useRouter();
  const { zeilen, gesamt } = useMemo(() => sprechzeilen(inhalt.szenen), [inhalt.szenen]);
  const laenge = Math.ceil(gesamt * RATE);

  const [mikro, setMikro] = useState<"aus" | "fragt" | "an">("aus");
  const [fehler, setFehler] = useState<string | null>(null);
  const [geraete, setGeraete] = useState<{ id: string; name: string }[]>([]);
  const [geraet, setGeraet] = useState("");
  const [anzeige, setAnzeige] = useState({ pegel: -120, uebersteuert: false });
  const [phase, setPhase] = useState<Phase>("bereit");
  const [uhr, setUhr] = useState(0);
  const [gewaehlt, setGewaehlt] = useState(0);
  const [art, setArt] = useState<"zeile" | "stueck">("zeile");
  const [bild, setBild] = useState<Bild | null>(null);
  const [ungesichert, setUngesichert] = useState(false);
  const [zurueck, setZurueck] = useState(false);
  const [stufe, setStufe] = useState<Stufe>("sanft");
  const [bericht, setBericht] = useState<Klangbericht | null>(null);
  const [arbeit, setArbeit] = useState<{ was: string; anteil: number } | null>(null);
  const [meldung, setMeldung] = useState("");
  const [schrift, setSchrift] = useState(1);
  const [vorschau, setVorschau] = useState<string | null>(null);
  const [gesichert, setGesichert] = useState<string | null>(null);

  const ton = useRef<Tonkette | null>(null);
  const spur = useRef<Float32Array | null>(null);
  const raum = useRef<Float32Array | null>(null);
  const lauf = useRef<Lauf | null>(null);
  const rueck = useRef<{ ab: number; vorher: Float32Array } | null>(null);
  const klar = useRef(new Map<Stufe, { stand: number; ton: Float32Array; bericht: Klangbericht }>());
  const standNr = useRef(0);
  const wiedergabe = useRef<{ quelle: AudioBufferSourceNode; bild: number } | null>(null);
  const faden = useRef<Worker | null>(null);
  const offen = useRef(new Map<number, { fertig: (a: Antwort) => void; fortschritt?: (anteil: number) => void }>());
  const auftragNr = useRef(0);
  const pegel = useRef({ jetzt: 0, uebersteuertBis: 0 });
  const vorschauAdresse = useRef<string | null>(null);
  const flaeche = useRef<HTMLDivElement | null>(null);

  // ——— Rechnen abseits der Seite ———

  const sende = useCallback((auftrag: Rechenauftrag, uebergabe: Transferable[], fortschritt?: (anteil: number) => void): Promise<Antwort> => {
    if (!faden.current) {
      const w = new Worker(new URL("./klang.worker.ts", import.meta.url), { type: "module" });
      w.onmessage = (e: MessageEvent<Antwort>) => {
        const wartet = offen.current.get(e.data.nr);
        if (!wartet) return;
        if (e.data.art === "fortschritt") wartet.fortschritt?.(e.data.anteil);
        else {
          offen.current.delete(e.data.nr);
          wartet.fertig(e.data);
        }
      };
      w.onerror = (e) => {
        for (const [nr, wartet] of offen.current) wartet.fertig({ nr, art: "fehler", text: e.message || "Die Rechnung ist abgebrochen." });
        offen.current.clear();
      };
      faden.current = w;
    }
    const nr = ++auftragNr.current;
    return new Promise((fertig) => {
      offen.current.set(nr, { fertig, fortschritt });
      faden.current?.postMessage({ ...auftrag, nr }, uebergabe);
    });
  }, []);

  /** Liest die Spur aus: Befund je Zeile, Wellenformen, Grundrauschen. */
  const werteAus = useCallback(() => {
    const s = spur.current;
    if (!s) {
      setBild(null);
      return;
    }
    const verlauf = pegelverlauf(s, RATE);
    const rauschenDb = grundrauschen(verlauf);
    const schwelle = sprachschwelle(rauschenDb);
    const befunde = zeilen.map((z) => zeilenbefund(s, RATE, verlauf, schwelle, z.von, z.bis));
    setBild({ befunde, wellen: zeilen.map((z) => welle(verlauf, z.von, z.bis)), rauschenDb, gesprochen: befunde.filter((b) => b.gesprochen).length });
  }, [zeilen]);

  const spurGeaendert = useCallback(() => {
    standNr.current += 1;
    klar.current.clear();
    setBericht(null);
    setGesichert(null);
    if (vorschauAdresse.current) URL.revokeObjectURL(vorschauAdresse.current);
    vorschauAdresse.current = null;
    setVorschau(null);
    werteAus();
  }, [werteAus]);

  // ——— Wiedergabe ———

  const halteAn = useCallback(() => {
    const w = wiedergabe.current;
    wiedergabe.current = null;
    if (!w) return;
    cancelAnimationFrame(w.bild);
    w.quelle.onended = null;
    try {
      w.quelle.stop();
    } catch {
      /* lief nicht mehr */
    }
    setPhase("bereit");
  }, []);

  // ——— Aufnahme ———

  const beende = useCallback(
    (vonHand: boolean) => {
      const l = lauf.current;
      const s = spur.current;
      lauf.current = null;
      setPhase("bereit");
      if (!l || !s) return;
      const alles = verbinde(l.teile);
      const vor = Math.min(VORLAUF * RATE, alles.length);
      // Der Vorlauf ist der Raumton — ohne den Klick am Anfang und das Luftholen am Ende.
      if (vor >= VORLAUF * RATE) raum.current = alles.slice(Math.round(0.5 * RATE), vor - Math.round(0.3 * RATE));
      let stueck = alles.subarray(vor, Math.min(alles.length, vor + Math.round((l.ende - l.von) * RATE)));
      setUhr(l.von);
      if (stueck.length < RATE * 0.2) {
        setMeldung("Abgebrochen, bevor etwas aufgenommen war. Die Spur ist unverändert.");
        return;
      }
      let letzte = l.letzte;
      if (vonHand) {
        // Mitten in einer späteren Zeile angehalten: Für sie bleibt stehen, was vorher dort lag.
        const bis = l.von + stueck.length / RATE;
        const i = indexBei(zeilen, bis - 0.001);
        if (i > l.erste && bis < zeilen[i].bis - 0.05) {
          stueck = stueck.subarray(0, Math.round((zeilen[i].von - l.von) * RATE));
          letzte = i - 1;
        } else letzte = Math.max(l.erste, i);
      }
      const ab = Math.round(l.von * RATE);
      rueck.current = { ab, vorher: setzeEin(s, stueck, ab, RATE) };
      setZurueck(true);
      setUngesichert(true);
      spurGeaendert();
      if (letzte + 1 < zeilen.length) setGewaehlt(letzte + 1);
      setMeldung(l.erste === letzte ? `Zeile ${zeilen[l.erste].nr} ist aufgenommen.` : `Zeile ${zeilen[l.erste].nr} bis ${zeilen[letzte].nr} sind aufgenommen.`);
    },
    [spurGeaendert, zeilen]
  );

  /** Jedes Stück vom Mikrofon kommt hier an — 1024 Abtastwerte, gut 21 ms. Die Zeit ist die Zahl der Abtastwerte. */
  const aufStueck = useCallback(
    (stueck: Float32Array) => {
      let laut = 0;
      for (let i = 0; i < stueck.length; i++) {
        const a = Math.abs(stueck[i]);
        if (a > laut) laut = a;
      }
      pegel.current.jetzt = Math.max(laut, pegel.current.jetzt * 0.86);
      if (laut >= 0.985) pegel.current.uebersteuertBis = Date.now() + 2500;
      const l = lauf.current;
      if (!l) return;
      l.teile.push(stueck);
      l.gezaehlt += stueck.length;
      const t = l.von + l.gezaehlt / RATE - VORLAUF;
      if (t >= l.ende) {
        beende(false);
        return;
      }
      l.takt = (l.takt + 1) % 2;
      if (l.takt === 0) {
        setUhr(t);
        setPhase(t < l.von ? "vorlauf" : "aufnahme");
      }
    },
    [beende]
  );

  /** Der Tonkontext mit dem Aufnahmeknoten — entsteht beim ersten Gebrauch, zum Aufnehmen wie zum Anhören. */
  const kontext = useCallback(async (): Promise<Tonkette> => {
    if (ton.current) return ton.current;
    const ctx = new AudioContext({ sampleRate: RATE });
    if (ctx.sampleRate !== RATE) {
      void ctx.close();
      throw new Error("Dieser Browser öffnet den Ton nicht mit 48 kHz. Bitte einen anderen Browser verwenden.");
    }
    await ctx.audioWorklet.addModule("/akademie/klang/aufnahme.js");
    const knoten = new AudioWorkletNode(ctx, "okun-aufnahme", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: "explicit" });
    // Stumm an den Ausgang: So läuft der Knoten, ohne dass das Mikrofon aus den Lautsprechern kommt.
    const stumm = ctx.createGain();
    stumm.gain.value = 0;
    knoten.connect(stumm).connect(ctx.destination);
    knoten.port.onmessage = (e: MessageEvent<Float32Array>) => aufStueck(e.data);
    ton.current = { ctx, knoten, quelle: null, strom: null };
    return ton.current;
  }, [aufStueck]);

  const mikrofonAn = useCallback(
    async (wunsch?: string): Promise<boolean> => {
      setFehler(null);
      setMikro("fragt");
      try {
        if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === "undefined") throw new Error("Dieser Browser kann hier nicht aufnehmen. Aktuelle Fassungen von Chrome, Edge, Firefox und Safari können es.");
        // Unbearbeitet: Echo-, Rausch- und Pegelautomatik des Browsers bleiben aus — den Klang rechnet das Studio.
        const strom = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: wunsch ? { exact: wunsch } : undefined, channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        let t: Tonkette;
        try {
          t = await kontext();
        } catch (f) {
          strom.getTracks().forEach((s) => s.stop());
          throw f;
        }
        t.quelle?.disconnect();
        t.strom?.getTracks().forEach((s) => s.stop());
        t.strom = strom;
        t.quelle = t.ctx.createMediaStreamSource(strom);
        t.quelle.connect(t.knoten);
        await t.ctx.resume();
        const alle = await navigator.mediaDevices.enumerateDevices();
        setGeraete(alle.filter((d) => d.kind === "audioinput" && d.deviceId).map((d, i) => ({ id: d.deviceId, name: d.label || `Mikrofon ${i + 1}` })));
        setGeraet(strom.getAudioTracks()[0]?.getSettings().deviceId ?? "");
        setMikro("an");
        return true;
      } catch (f) {
        setMikro("aus");
        setFehler(mikrofonfehler(f));
        return false;
      }
    },
    [kontext]
  );

  const mikrofonAus = useCallback(() => {
    const t = ton.current;
    if (!t) return;
    t.quelle?.disconnect();
    t.strom?.getTracks().forEach((s) => s.stop());
    t.quelle = null;
    t.strom = null;
    setMikro("aus");
  }, []);

  const starte = useCallback(
    async (erste: number, letzte: number) => {
      halteAn();
      if (!ton.current?.strom && !(await mikrofonAn(geraet || undefined))) return;
      if (!spur.current) spur.current = new Float32Array(laenge);
      lauf.current = { erste, letzte, von: zeilen[erste].von, ende: zeilen[letzte].bis, teile: [], gezaehlt: 0, takt: 0 };
      setGewaehlt(erste);
      setUhr(zeilen[erste].von - VORLAUF);
      setPhase("vorlauf");
      setMeldung(erste === letzte ? `Aufnahme von Zeile ${zeilen[erste].nr} beginnt in ${VORLAUF} Sekunden.` : `Aufnahme ab Zeile ${zeilen[erste].nr} beginnt in ${VORLAUF} Sekunden.`);
      flaeche.current?.focus();
    },
    [geraet, halteAn, laenge, mikrofonAn, zeilen]
  );

  const nimmZurueck = useCallback(() => {
    const r = rueck.current;
    const s = spur.current;
    if (!r || !s) return;
    s.set(r.vorher, r.ab);
    rueck.current = null;
    setZurueck(false);
    spurGeaendert();
    setMeldung("Die letzte Aufnahme ist zurückgenommen.");
  }, [spurGeaendert]);

  // ——— Klang ———

  const klarerTon = useCallback(
    async (s: Stufe) => {
      const basis = spur.current;
      if (!basis) return null;
      const nr = standNr.current;
      const da = klar.current.get(s);
      if (da && da.stand === nr) {
        setBericht(da.bericht);
        return da;
      }
      setArbeit({ was: "Der Klang wird gerechnet", anteil: 0 });
      const kopie = basis.slice();
      const raumton = raum.current ? raum.current.slice() : null;
      const antwort = await sende({ art: "klar", ton: kopie, rate: RATE, stufe: s, raumton }, raumton ? [kopie.buffer, raumton.buffer] : [kopie.buffer], (anteil) => setArbeit({ was: "Der Klang wird gerechnet", anteil }));
      setArbeit(null);
      if (antwort.art !== "klar") {
        setFehler(antwort.art === "fehler" ? `Der Klang ließ sich nicht rechnen: ${antwort.text}` : "Der Klang ließ sich nicht rechnen.");
        return null;
      }
      const ergebnis = { stand: nr, ton: antwort.ton, bericht: antwort.bericht };
      if (nr === standNr.current) {
        klar.current.set(s, ergebnis);
        setBericht(antwort.bericht);
      }
      return ergebnis;
    },
    [sende]
  );

  const hoere = useCallback(
    async (welche: "roh" | "klar", von: number, bis: number) => {
      halteAn();
      if (lauf.current) return;
      const quelle = welche === "roh" ? spur.current : (await klarerTon(stufe))?.ton;
      if (!quelle) return;
      const t = await kontext();
      await t.ctx.resume();
      const puffer = t.ctx.createBuffer(1, quelle.length, RATE);
      puffer.copyToChannel(quelle as Float32Array<ArrayBuffer>, 0);
      const q = t.ctx.createBufferSource();
      q.buffer = puffer;
      q.connect(t.ctx.destination);
      const ctx = t.ctx;
      const t0 = ctx.currentTime + 0.06;
      const eintrag = { quelle: q, bild: 0 };
      const tick = () => {
        if (wiedergabe.current !== eintrag) return;
        setUhr(Math.min(bis, von + Math.max(0, ctx.currentTime - t0)));
        eintrag.bild = requestAnimationFrame(tick);
      };
      q.onended = () => {
        if (wiedergabe.current !== eintrag) return;
        cancelAnimationFrame(eintrag.bild);
        wiedergabe.current = null;
        setPhase("bereit");
        setUhr(von);
      };
      wiedergabe.current = eintrag;
      q.start(t0, von, Math.max(0.05, bis - von));
      setUhr(von);
      setPhase("spielt");
      eintrag.bild = requestAnimationFrame(tick);
    },
    [halteAn, klarerTon, kontext, stufe]
  );

  const alsDatei = useCallback(
    async (welche: "mp3" | "wav", quelle: Float32Array, was: string): Promise<Uint8Array | null> => {
      setArbeit({ was, anteil: 0 });
      const kopie = quelle.slice();
      const antwort = await sende(welche === "mp3" ? { art: "mp3", ton: kopie, rate: RATE, encoder: new URL("/akademie/klang/mp3.wasm", window.location.origin).href } : { art: "wav", ton: kopie, rate: RATE }, [kopie.buffer], (anteil) => setArbeit({ was, anteil }));
      setArbeit(null);
      if (antwort.art !== "datei") {
        setFehler(antwort.art === "fehler" ? `${was} ist fehlgeschlagen: ${antwort.text}` : `${was} ist fehlgeschlagen.`);
        return null;
      }
      return antwort.daten;
    },
    [sende]
  );

  const zeigeVorschau = useCallback(async () => {
    halteAn();
    const k = await klarerTon(stufe);
    if (!k) return;
    const wav = await alsDatei("wav", k.ton, "Die Vorschau wird vorbereitet");
    if (!wav) return;
    if (vorschauAdresse.current) URL.revokeObjectURL(vorschauAdresse.current);
    vorschauAdresse.current = URL.createObjectURL(new Blob([wav as Uint8Array<ArrayBuffer>], { type: "audio/wav" }));
    setVorschau(vorschauAdresse.current);
  }, [alsDatei, halteAn, klarerTon, stufe]);

  const ladeHerunter = useCallback(async () => {
    const s = spur.current;
    if (!s) return;
    const wav = await alsDatei("wav", s, "Die Arbeitskopie wird geschrieben");
    if (!wav) return;
    const adresse = URL.createObjectURL(new Blob([wav as Uint8Array<ArrayBuffer>], { type: "audio/wav" }));
    const a = document.createElement("a");
    a.href = adresse;
    a.download = `sprecher-${kennung}-arbeitskopie.wav`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(adresse), 4000);
  }, [alsDatei, kennung]);

  const speichere = useCallback(async () => {
    halteAn();
    const s = spur.current;
    if (!s || !bild) return;
    setFehler(null);
    const k = await klarerTon(stufe);
    if (!k) return;
    const mp3 = await alsDatei("mp3", k.ton, "Die Tonspur wird kodiert");
    if (!mp3) return;
    const wav = await alsDatei("wav", s, "Die Arbeitskopie wird geschrieben");
    if (!wav) return;
    const angaben: Aufnahmeangaben = {
      engine: KLANG_ENGINE,
      stufe,
      rate: RATE,
      lufs: Number.isFinite(k.bericht.nachherLufs) ? k.bericht.nachherLufs : null,
      spitzeDb: Number.isFinite(k.bericht.spitzeDb) ? k.bericht.spitzeDb : null,
      rauschenVorherDb: k.bericht.rauschenVorherDb,
      rauschenNachherDb: k.bericht.rauschenNachherDb,
      entrauscht: k.bericht.entrauscht,
      zeilen: zeilen.map((z, i) => ({ nr: z.nr, gesprochen: bild.befunde[i].gesprochen, ueberlauf: bild.befunde[i].ueberlauf, reserve: bild.befunde[i].reserve })),
    };
    const formular = new FormData();
    formular.set("lektionId", lektionId);
    formular.set("fassung", String(fassung));
    formular.set("textstand", stand);
    formular.set("angaben", JSON.stringify(angaben));
    formular.set("ton", new Blob([mp3 as Uint8Array<ArrayBuffer>], { type: "audio/mpeg" }), "sprecher.mp3");
    formular.set("arbeitskopie", new Blob([wav as Uint8Array<ArrayBuffer>], { type: "audio/wav" }), "arbeitskopie.wav");
    setArbeit({ was: "Die Aufnahme wird gespeichert", anteil: 1 });
    try {
      const antwort = await fetch("/api/akademie/admin/sprecher", { method: "POST", body: formular });
      const daten = (await antwort.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!antwort.ok || !daten.id) throw new Error(daten.error ?? `Der Server hat mit ${antwort.status} geantwortet.`);
      setUngesichert(false);
      setGesichert(daten.id);
      setMeldung("Die Aufnahme ist gespeichert. Lernende hören sie erst, wenn sie eingeschaltet wird.");
      router.refresh();
    } catch (f) {
      setFehler(`Speichern ist fehlgeschlagen: ${f instanceof Error ? f.message : String(f)} Die Aufnahme ist hier noch da.`);
    } finally {
      setArbeit(null);
    }
  }, [alsDatei, bild, fassung, halteAn, klarerTon, lektionId, router, stand, stufe, zeilen]);

  const ladeArbeitskopie = useCallback(
    async (id: string) => {
      halteAn();
      setFehler(null);
      setArbeit({ was: "Die Arbeitskopie wird geladen", anteil: 0 });
      try {
        const antwort = await fetch(`${tonAdresse}?fassung=${fassung}&aufnahme=${encodeURIComponent(id)}&art=arbeitskopie`);
        if (!antwort.ok) throw new Error(`Der Server hat mit ${antwort.status} geantwortet.`);
        const gelesen = ausWav(new Uint8Array(await antwort.arrayBuffer()));
        if (!gelesen || gelesen.rate !== RATE) throw new Error("Die Datei ist keine Arbeitskopie dieses Studios.");
        const neu = new Float32Array(laenge);
        neu.set(gelesen.ton.subarray(0, Math.min(laenge, gelesen.ton.length)));
        spur.current = neu;
        raum.current = null;
        rueck.current = null;
        setZurueck(false);
        setUngesichert(false);
        spurGeaendert();
        setMeldung("Die Arbeitskopie ist geladen. Einzelne Zeilen lassen sich jetzt neu aufnehmen.");
      } catch (f) {
        setFehler(`Die Arbeitskopie ließ sich nicht laden: ${f instanceof Error ? f.message : String(f)}`);
      } finally {
        setArbeit(null);
      }
    },
    [fassung, halteAn, laenge, spurGeaendert, tonAdresse]
  );

  // ——— Rahmen ———

  // Die Pegelanzeige liest zehnmal je Sekunde, was das Mikrofon zuletzt gebracht hat.
  useEffect(() => {
    if (mikro !== "an") return;
    const takt = setInterval(() => {
      const p = pegel.current;
      setAnzeige({ pegel: 20 * Math.log10(Math.max(p.jetzt, 1e-6)), uebersteuert: Date.now() < p.uebersteuertBis });
    }, 100);
    return () => clearInterval(takt);
  }, [mikro]);

  // Wer geht, ohne zu speichern, wird gefragt — eine Aufnahme ist schnell verloren.
  useEffect(() => {
    if (!ungesichert) return;
    const frage = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", frage);
    return () => window.removeEventListener("beforeunload", frage);
  }, [ungesichert]);

  useEffect(
    () => () => {
      const t = ton.current;
      t?.strom?.getTracks().forEach((s) => s.stop());
      void t?.ctx.close();
      faden.current?.terminate();
      if (vorschauAdresse.current) URL.revokeObjectURL(vorschauAdresse.current);
    },
    []
  );

  const laeuft = phase === "vorlauf" || phase === "aufnahme";
  const gesperrt = phase !== "bereit" || arbeit !== null;
  const stelle = phase === "aufnahme" || phase === "spielt" ? Math.max(0, indexBei(zeilen, uhr)) : gewaehlt;
  const hatSpur = bild !== null && bild.gesprochen > 0;
  const fehlen = bild ? zeilen.length - bild.gesprochen : zeilen.length;
  const angeschnitten = bild ? bild.befunde.filter((b) => b.ueberlauf).length : 0;

  const aufTaste = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (laeuft) beende(true);
      else if (phase === "spielt") halteAn();
      else if (!arbeit) void starte(gewaehlt, art === "zeile" ? gewaehlt : zeilen.length - 1);
    } else if (e.key === "Escape" && phase !== "bereit") {
      e.preventDefault();
      if (laeuft) beende(true);
      else halteAn();
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && phase === "bereit") {
      e.preventDefault();
      setGewaehlt((g) => Math.max(0, Math.min(zeilen.length - 1, g + (e.key === "ArrowDown" ? 1 : -1))));
    }
  };

  const waehle = useCallback((i: number) => setGewaehlt(i), []);
  const hoereZeile = useCallback((i: number) => void hoere("roh", zeilen[i].von, zeilen[i].bis), [hoere, zeilen]);
  const balken = Math.max(0, Math.min(100, ((anzeige.pegel + 60) / 60) * 100));

  return (
    <div className="space-y-5" aria-label={`Sprecherstudio: ${titel}`} data-studio data-phase={phase} data-mikro={mikro}>
      <p className="sr-only" role="status" aria-live="polite" data-meldung>
        {meldung}
      </p>

      {/* ——— Mikrofon ——— */}
      <section className={karte} aria-label="Mikrofon">
        <div className="flex flex-wrap items-center gap-3">
          {mikro === "an" ? (
            <button type="button" className={knopf} onClick={mikrofonAus} disabled={laeuft}>
              <MicOff size={13} /> Mikrofon schließen
            </button>
          ) : (
            <button type="button" className="inline-flex items-center gap-1.5 rounded-lg bg-[#00b8ff] px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-[#33c7ff] disabled:opacity-60" onClick={() => void mikrofonAn(geraet || undefined)} disabled={mikro === "fragt"}>
              <Mic size={13} /> {mikro === "fragt" ? "Wartet auf die Freigabe …" : "Mikrofon freigeben"}
            </button>
          )}
          {mikro === "an" && geraete.length > 1 && (
            <label className="flex items-center gap-2 text-xs text-[#a8b6c8]">
              <span>Gerät</span>
              <select value={geraet} disabled={laeuft} onChange={(e) => void mikrofonAn(e.target.value)} className="max-w-[16rem] rounded-lg border border-[#1a2840] bg-[#080c14] px-2 py-1.5 text-xs text-[#f0f0f0] focus:border-[#00b8ff] focus:outline-none">
                {geraete.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {mikro === "an" && (
            <div className="flex min-w-[14rem] flex-1 items-center gap-3" data-pegel={Math.round(anzeige.pegel)}>
              <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-[#12203a]" role="meter" aria-label="Pegel des Mikrofons" aria-valuemin={-60} aria-valuemax={0} aria-valuenow={Math.round(Math.max(-60, Math.min(0, anzeige.pegel)))} aria-valuetext={`${Math.round(anzeige.pegel)} Dezibel`}>
                <div className={`h-full rounded-full ${anzeige.uebersteuert ? "bg-[#ff6b6b]" : anzeige.pegel > -6 ? "bg-[#f5a524]" : "bg-[#3ddc97]"}`} style={{ width: `${balken}%` }} />
                <span className="absolute inset-y-0 w-px bg-[#7b8da5]" style={{ left: "70%" }} aria-hidden="true" />
                <span className="absolute inset-y-0 w-px bg-[#7b8da5]" style={{ left: "90%" }} aria-hidden="true" />
              </div>
              <span className={`w-28 shrink-0 font-mono text-[11px] ${anzeige.uebersteuert ? "text-[#ff9c9c]" : "text-[#8a9bb0]"}`}>{anzeige.uebersteuert ? "übersteuert" : `${Math.round(Math.max(-60, anzeige.pegel))} dB`}</span>
            </div>
          )}
        </div>
        <p className="mt-3 text-[12px] leading-relaxed text-[#8a9bb0]">
          Beim Sprechen sollte der Balken zwischen den beiden Marken ausschlagen (−18 bis −6 dB). Ein ruhiger Raum und eine Handbreit Abstand zum Mikrofon bringen mehr als jede Nachbearbeitung. Der Ton bleibt in diesem Browser, bis er gespeichert wird; ein
          KI-Dienst ist nicht beteiligt.
        </p>
        {fehler && (
          <p className="mt-3 flex items-start gap-2 rounded-lg border border-[#ff6b6b]/40 bg-[#ff6b6b]/[0.06] px-3 py-2 text-[12.5px] leading-snug text-[#ffb4b4]" role="alert" data-fehler>
            <CircleAlert size={14} className="mt-0.5 shrink-0" /> {fehler}
          </p>
        )}
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[1.25fr_1fr]">
        {/* ——— Teleprompter ——— */}
        <section className="min-w-0" aria-label="Teleprompter">
          <div
            ref={flaeche}
            tabIndex={0}
            role="group"
            aria-label="Teleprompter. Leertaste startet und beendet die Aufnahme, Pfeiltasten wählen die Zeile."
            onKeyDown={aufTaste}
            className={`rounded-xl border bg-[#060a11] p-6 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00b8ff] ${phase === "aufnahme" ? "border-[#ff6b6b]/70" : phase === "vorlauf" ? "border-[#f5a524]/60" : "border-[#1a2840]"}`}
          >
            <Teleprompter zeilen={zeilen} index={stelle} uhr={uhr} phase={phase} schrift={schrift} gesamt={gesamt} />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {laeuft ? (
              <button type="button" onClick={() => beende(true)} className="inline-flex items-center gap-2 rounded-lg bg-[#ff6b6b] px-4 py-2 text-[13px] font-semibold text-black hover:bg-[#ff8585]" data-stopp>
                <Square size={13} fill="currentColor" /> Aufnahme beenden
              </button>
            ) : (
              <>
                <button type="button" disabled={gesperrt} onClick={() => void starte(gewaehlt, gewaehlt)} className="inline-flex items-center gap-2 rounded-lg bg-[#00b8ff] px-4 py-2 text-[13px] font-semibold text-black hover:bg-[#33c7ff] disabled:cursor-not-allowed disabled:opacity-50" data-aufnehmen="zeile">
                  <Mic size={14} /> Zeile {zeilen[gewaehlt].nr} aufnehmen
                </button>
                <button type="button" disabled={gesperrt} onClick={() => void starte(gewaehlt, zeilen.length - 1)} className={`${knopf} px-4 py-2 text-[13px]`} data-aufnehmen="stueck">
                  <AudioLines size={14} /> Ab Zeile {zeilen[gewaehlt].nr} am Stück
                </button>
              </>
            )}
            {phase === "spielt" && (
              <button type="button" onClick={halteAn} className={`${knopf} px-4 py-2 text-[13px]`}>
                <Square size={12} /> Anhalten
              </button>
            )}
            <button type="button" disabled={!zurueck || gesperrt} onClick={nimmZurueck} className={knopf} data-zurueck>
              <Undo2 size={12} /> Letzte Aufnahme zurücknehmen
            </button>
            <span className="ml-auto flex items-center gap-1">
              <button type="button" className={`${knopf} px-2`} disabled={schrift === 0} onClick={() => setSchrift((x) => Math.max(0, x - 1))} aria-label="Schrift kleiner">
                <Minus size={12} />
              </button>
              <button type="button" className={`${knopf} px-2`} disabled={schrift === SCHRIFT.length - 1} onClick={() => setSchrift((x) => Math.min(SCHRIFT.length - 1, x + 1))} aria-label="Schrift größer">
                <Plus size={12} />
              </button>
              <button type="button" className={`${knopf} px-2`} onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : flaeche.current?.requestFullscreen())} aria-label="Teleprompter im Vollbild">
                <Maximize size={12} />
              </button>
            </span>
          </div>
          <fieldset className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#a8b6c8]">
            <legend className="sr-only">Was die Leertaste aufnimmt</legend>
            <span className="text-[#8a9bb0]">Die Leertaste nimmt auf:</span>
            {(["zeile", "stueck"] as const).map((a) => (
              <label key={a} className="inline-flex items-center gap-1.5">
                <input type="radio" name="aufnahmeart" value={a} checked={art === a} onChange={() => setArt(a)} className="accent-[#00b8ff]" />
                {a === "zeile" ? "die gewählte Zeile" : "ab der gewählten Zeile am Stück"}
              </label>
            ))}
          </fieldset>
          <p className="mt-3 text-[12px] leading-relaxed text-[#8a9bb0]">
            Der Teleprompter läuft im Takt der Animation: Jede Zeile hat ihr Fenster, die Wörter laufen in ruhigem Tempo mit. Wer am Stück aufnimmt und sich verspricht, beendet die Aufnahme — für die angefangene Zeile bleibt stehen, was vorher dort lag — und macht ab
            dieser Zeile weiter.
          </p>
        </section>

        {/* ——— Skript ——— */}
        <section className={`${karte} min-w-0`} aria-label="Sprechertext">
          <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="text-[13px] font-semibold text-[#f0f0f0]">Sprechertext</h3>
            <span className="text-[12px] text-[#8a9bb0]" data-bilanz data-gesprochen={bild?.gesprochen ?? 0} data-fehlen={fehlen} data-angeschnitten={angeschnitten}>
              {bild ? `${bild.gesprochen} von ${zeilen.length} Zeilen gesprochen${angeschnitten ? ` · ${angeschnitten} angeschnitten` : ""}` : `${zeilen.length} Zeilen · ${zeitmarke(gesamt)} Minuten`}
            </span>
          </div>
          <div className="max-h-[34rem] overflow-y-auto pr-1" tabIndex={0} role="region" aria-label="Alle Zeilen des Sprechertexts">
            <Skript zeilen={zeilen} bild={bild} gewaehlt={gewaehlt} gesperrt={gesperrt} onWahl={waehle} onHoeren={hoereZeile} />
          </div>
        </section>
      </div>

      {/* ——— Klang und Speichern ——— */}
      <section className={karte} aria-label="Klang">
        <h3 className="text-[13px] font-semibold text-[#f0f0f0]">Klang</h3>
        <p className="mt-1 text-[12px] leading-relaxed text-[#8a9bb0]">
          Jede Stufe bringt die Aufnahme auf die Lautheit der anderen Lektionen ({ZIEL_LUFS} LUFS). „Klar“ nimmt zusätzlich Rumpeln weg, mindert gleichmäßiges Rauschen, gleicht den Pegel aus und hebt die Verständlichkeit leicht. Gerechnet wird in diesem Browser. Hall,
          Tastaturklappern oder ein Hund bleiben in der Aufnahme.
        </p>
        <fieldset className="mt-3 flex flex-wrap gap-2" disabled={gesperrt}>
          <legend className="sr-only">Klangstufe</legend>
          {STUFEN.map((s) => (
            <label key={s} className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs ${stufe === s ? "border-[#00b8ff]/70 bg-[#0e1b2e] text-[#f0f0f0]" : "border-[#1a2840] text-[#c9d4e4]"}`}>
              <input type="radio" name="klangstufe" value={s} checked={stufe === s} onChange={() => setStufe(s)} className="accent-[#00b8ff]" />
              {STUFENNAME[s]}
            </label>
          ))}
        </fieldset>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className={knopf} disabled={!hatSpur || gesperrt} onClick={() => void hoere("klar", zeilen[gewaehlt].von, gesamt)} data-hoeren="klar">
            <Play size={12} /> Ab Zeile {zeilen[gewaehlt].nr} anhören — {STUFENNAME[stufe]}
          </button>
          <button type="button" className={knopf} disabled={!hatSpur || gesperrt} onClick={() => void hoere("roh", zeilen[gewaehlt].von, gesamt)} data-hoeren="roh">
            <Play size={12} /> Unbearbeitet anhören
          </button>
          <button type="button" className={knopf} disabled={!hatSpur || gesperrt} onClick={() => void zeigeVorschau()} data-vorschau>
            <Eye size={12} /> Mit der Animation ansehen
          </button>
        </div>
        {arbeit && (
          <div className="mt-3" role="status" data-arbeit>
            <p className="text-[12px] text-[#a8b6c8]">
              {arbeit.was} … {Math.round(arbeit.anteil * 100)} %
            </p>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#12203a]">
              <div className="h-full rounded-full bg-[#00b8ff]" style={{ width: `${Math.round(arbeit.anteil * 100)}%` }} />
            </div>
          </div>
        )}
        {bericht && (
          <p className="mt-3 text-[12px] leading-relaxed text-[#a8b6c8]" data-bericht data-lufs={Number.isFinite(bericht.nachherLufs) ? bericht.nachherLufs.toFixed(1) : ""} data-entrauscht={bericht.entrauscht ? 1 : 0}>
            {STUFENNAME[bericht.stufe]}: Lautheit {Number.isFinite(bericht.vorherLufs) ? zahl(bericht.vorherLufs) : "—"} → {Number.isFinite(bericht.nachherLufs) ? zahl(bericht.nachherLufs) : "—"} LUFS · Grundrauschen, auf dieselbe Sprachlautstärke bezogen:{" "}
            {zahl(bericht.rauschenVorherDb, 0)} → {zahl(bericht.rauschenNachherDb, 0)} dB · höchster Ausschlag {zahl(bericht.spitzeDb)} dBFS
            {bericht.stufe !== "aus" && !bericht.entrauscht && " · nicht entrauscht: In der Aufnahme fand sich keine Stelle ohne Sprache."}
          </p>
        )}
        {bild && bild.gesprochen > 0 && bild.rauschenDb > -45 && (
          <p className="mt-2 text-[12px] leading-snug text-[#f5c46b]">Der Raum ist recht laut (Grundrauschen {zahl(bild.rauschenDb, 0)} dBFS). „Klar, kräftig“ mindert das am stärksten; ein ruhigerer Raum oder weniger Abstand zum Mikrofon hilft mehr.</p>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#12203a] pt-4">
          <button type="button" disabled={!hatSpur || gesperrt} onClick={() => void speichere()} className="inline-flex items-center gap-2 rounded-lg bg-[#00b8ff] px-4 py-2 text-[13px] font-semibold text-black hover:bg-[#33c7ff] disabled:cursor-not-allowed disabled:opacity-50" data-speichern>
            <Save size={14} /> Aufnahme speichern
          </button>
          <button type="button" disabled={!hatSpur || gesperrt} onClick={() => void ladeHerunter()} className={knopf}>
            <Download size={12} /> Arbeitskopie herunterladen (WAV)
          </button>
          <span className="text-[12px] text-[#8a9bb0]" data-sicherung={ungesichert ? "offen" : gesichert ? "gespeichert" : "leer"}>
            {ungesichert ? `Noch nicht gespeichert${fehlen > 0 ? ` · ${fehlen} ${fehlen === 1 ? "Zeile fehlt" : "Zeilen fehlen"}` : ""}` : gesichert ? "Gespeichert — unten lässt sie sich einschalten." : ""}
          </span>
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-[#8a9bb0]">
          Gespeichert werden die fertige Tonspur (MP3) und die unbearbeitete Arbeitskopie (WAV) — mit ihr lassen sich später einzelne Zeilen neu aufnehmen. Speichern ändert nichts für Lernende; dafür wird die Aufnahme unten eingeschaltet.
        </p>
        {gespeicherte.some((g) => g.hatArbeitskopie && g.passt) && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px] text-[#a8b6c8]">
            <span>Weiterarbeiten an einer gespeicherten Aufnahme:</span>
            {gespeicherte
              .filter((g) => g.hatArbeitskopie && g.passt)
              .slice(0, 3)
              .map((g, i) => (
                <button key={g.id} type="button" className={knopf} disabled={gesperrt} data-laden={g.id} onClick={() => (ungesichert && !window.confirm("Die Aufnahme im Studio ist noch nicht gespeichert. Trotzdem ersetzen?") ? undefined : void ladeArbeitskopie(g.id))}>
                  <Upload size={12} /> {g.aktiv ? "die eingeschaltete" : i === 0 ? "die jüngste" : `Aufnahme ${i + 1}`} laden
                </button>
              ))}
          </div>
        )}
      </section>

      {vorschau && (
        <section className={karte} aria-label="Vorschau mit Animation" data-vorschaubild>
          <h3 className="mb-1 text-[13px] font-semibold text-[#f0f0f0]">So sähen Lernende die Lektion — mit dieser Aufnahme</h3>
          <p className="mb-4 text-[12px] text-[#8a9bb0]">Die Vorschau spielt die Aufnahme aus dem Studio, Klangstufe „{STUFENNAME[stufe]}“. Nach jeder neuen Aufnahme wird sie neu erzeugt.</p>
          <Buehne key={vorschau} inhalt={inhalt} titel={titel} kennung={kennung} wasserzeichen={null} ton={vorschau} />
        </section>
      )}
    </div>
  );
}
