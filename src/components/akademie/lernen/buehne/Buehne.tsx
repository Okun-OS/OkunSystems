"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { ChevronLeft, ChevronRight, Film, Images, Maximize, Minimize, Pause, Play, RotateCcw, Subtitles, Volume2, VolumeX } from "lucide-react";

import { kapitelliste, szeneBei, transkript, untertitel, untertitelBei, zeitmarke, zeitplan } from "@/lib/akademie/lernen/motion";
import type { MotionInhalt } from "@/lib/akademie/lernen/schema";

import { BREITE, HOEHE, Szenenbild } from "./szenen";

const TEMPI = [0.75, 1, 1.25, 1.5] as const;

function abonniereBewegung(melde: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", melde);
  return () => mq.removeEventListener("change", melde);
}
const bewegungReduziert = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.querySelector('[data-bewegt="0"]') !== null;

declare global {
  interface Window {
    /** Für den Renderweg zu einem Video: die Bühne Bild für Bild stellen. */
    __okunBuehne?: { gesamt: number; fps: number; setze: (t: number) => void };
  }
}

/**
 * Die Bühne: eine Animation, die sich wie ein Video bedient.
 *
 * Abspielen, anhalten, spulen, Kapitel, Untertitel, Tempo, Vollbild. Dazu
 * zwei Dinge, die ein Video nicht kann: An einer Denkpause hält sie von
 * selbst an, und wer Bewegung reduziert hat, bekommt dieselben Bilder als
 * Standbilder zum Durchblättern.
 *
 * Gibt es eine Tonspur, läuft sie mit — und gibt dann den Takt vor: Das Bild
 * folgt der Stelle, an der der Ton ist. Fehlt sie oder lädt sie nicht, läuft
 * die Animation stumm mit Untertiteln weiter.
 *
 * Mit `nurBild` zeigt sie allein das Bild in voller Größe — so rendert ein
 * Skript daraus Bild für Bild ein Video.
 */
export function Buehne({
  inhalt,
  titel,
  kennung,
  wasserzeichen,
  ton = null,
  nurBild = false,
  mitUntertiteln = true,
}: {
  inhalt: MotionInhalt;
  titel: string;
  kennung: string;
  wasserzeichen: string | null;
  /** Adresse der Sprecheraufnahme — so lang wie die Animation. */
  ton?: string | null;
  nurBild?: boolean;
  mitUntertiteln?: boolean;
}) {
  const { szenen } = inhalt;
  const plan = useMemo(() => zeitplan(szenen), [szenen]);
  const zeilen = useMemo(() => untertitel(szenen), [szenen]);
  const kapitel = useMemo(() => kapitelliste(szenen), [szenen]);
  const absaetze = useMemo(() => transkript(szenen), [szenen]);

  const [zeit, setZeit] = useState(0);
  const [spielt, setSpielt] = useState(false);
  const [tempo, setTempo] = useState<(typeof TEMPI)[number]>(1);
  const [untertitelAn, setUntertitelAn] = useState(true);
  const [vollbild, setVollbild] = useState(false);
  const [haelt, setHaelt] = useState<string | null>(null);
  const [gewaehlt, setGewaehlt] = useState<"film" | "standbild" | null>(null);
  const [massstab, setMassstab] = useState(0.5);
  const [stumm, setStumm] = useState(false);
  const [tonFehlt, setTonFehlt] = useState(false);
  const mitTon = Boolean(ton) && !nurBild && !tonFehlt;

  const reduziert = useSyncExternalStore(abonniereBewegung, bewegungReduziert, () => false);
  const modus = gewaehlt ?? (reduziert ? "standbild" : "film");

  const rahmen = useRef<HTMLDivElement | null>(null);
  const flaeche = useRef<HTMLDivElement | null>(null);
  const uebergangen = useRef(new Set<string>());
  // Die Zeit noch einmal als Ref: Die Uhr rechnet damit, ohne auf das Zeichnen zu warten.
  const uhr = useRef(0);
  const stelle = useCallback((t: number) => {
    uhr.current = t;
    setZeit(t);
  }, []);

  // Der Ton. Gestartet wird er im selben Handgriff wie die Animation — manche Browser lassen ihn sonst nicht anlaufen.
  const audio = useRef<HTMLAudioElement | null>(null);
  const starteTon = useCallback((t: number) => {
    const a = audio.current;
    if (!a) return;
    if (Math.abs(a.currentTime - t) > 0.05) a.currentTime = t;
    void a.play().catch(() => {
      /* ohne Ton läuft die Animation trotzdem */
    });
  }, []);
  const stoppeTon = useCallback(() => audio.current?.pause(), []);
  useEffect(() => {
    if (audio.current) audio.current.playbackRate = tempo;
  }, [tempo, mitTon]);
  useEffect(() => {
    if (audio.current) audio.current.muted = stumm;
  }, [stumm, mitTon]);
  useEffect(() => () => audio.current?.pause(), []);

  // Die Fläche ist immer 1920 × 1080 und wird als Ganzes eingepasst.
  useEffect(() => {
    const el = flaeche.current;
    if (!el || nurBild) return;
    const beobachter = new ResizeObserver((e) => {
      const r = e[0].contentRect;
      setMassstab(Math.min(r.width / BREITE, r.height / HOEHE));
    });
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, [nurBild]);

  useEffect(() => {
    const folge = () => setVollbild(document.fullscreenElement === rahmen.current);
    document.addEventListener("fullscreenchange", folge);
    return () => document.removeEventListener("fullscreenchange", folge);
  }, []);

  // Der Renderweg: ein Skript stellt die Zeit, die Bühne zeichnet sofort.
  useEffect(() => {
    if (!nurBild) return;
    window.__okunBuehne = { gesamt: plan.gesamt, fps: inhalt.fps, setze: (t) => flushSync(() => stelle(Math.max(0, Math.min(plan.gesamt - 0.001, t)))) };
    return () => {
      delete window.__okunBuehne;
    };
  }, [nurBild, plan.gesamt, inhalt.fps, stelle]);

  // Die Uhr. Sie läuft nur beim Abspielen; alles andere ist eine Funktion von `zeit`.
  useEffect(() => {
    if (!spielt) return;
    let bild = 0;
    let vorher: number | null = null;
    const tick = (jetzt: number) => {
      const dt = vorher === null ? 0 : Math.min(0.1, (jetzt - vorher) / 1000) * tempo;
      vorher = jetzt;
      const z = uhr.current;
      // Läuft der Ton, gibt er die Zeit vor; muss er nachladen, wartet das Bild auf ihn.
      const a = audio.current;
      const tonLaeuft = a !== null && !a.paused && !a.ended && a.error === null;
      const neu = tonLaeuft ? (a.readyState >= 3 ? Math.max(z, a.currentTime) : z) : z + dt;
      // Eine Denkpause hält die Animation an — einmal, und nur beim Abspielen.
      for (const e of plan.eintraege) {
        const s = szenen[e.index];
        if (s.art === "frage" && s.haltepunkt && !uebergangen.current.has(s.id) && z < e.ende - 0.5 && neu >= e.ende - 0.5) {
          uebergangen.current.add(s.id);
          stelle(e.ende - 0.5);
          setHaelt(s.id);
          setSpielt(false);
          stoppeTon();
          return;
        }
      }
      if (neu >= plan.gesamt) {
        stelle(plan.gesamt - 0.001);
        setSpielt(false);
        stoppeTon();
        return;
      }
      stelle(neu);
      bild = requestAnimationFrame(tick);
    };
    bild = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(bild);
  }, [spielt, tempo, plan, szenen, stelle, stoppeTon]);

  const { index, lokal } = szeneBei(plan.eintraege, zeit);
  const szene = szenen[index];
  const amEnde = zeit >= plan.gesamt - 0.01;
  const zeile = untertitelBei(zeilen, zeit);

  const springe = useCallback(
    (t: number) => {
      const ziel = Math.max(0, Math.min(plan.gesamt - 0.001, t));
      stelle(ziel);
      if (audio.current) audio.current.currentTime = ziel;
      setHaelt(null);
    },
    [plan.gesamt, stelle]
  );

  const umschalten = useCallback(() => {
    setHaelt(null);
    if (!spielt && amEnde) {
      stelle(0);
      uebergangen.current.clear();
    }
    if (spielt) stoppeTon();
    else starteTon(amEnde ? 0 : uhr.current);
    setSpielt(!spielt);
  }, [amEnde, spielt, stelle, starteTon, stoppeTon]);

  function aufTaste(e: React.KeyboardEvent) {
    if (e.target instanceof HTMLInputElement) return;
    if (e.key === " " || e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (modus === "film") umschalten();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      if (modus === "film") springe(zeit + 5);
      else springe(plan.eintraege[Math.min(szenen.length - 1, index + 1)].start);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (modus === "film") springe(zeit - 5);
      else springe(plan.eintraege[Math.max(0, index - 1)].start);
    } else if (e.key.toLowerCase() === "f") {
      void (document.fullscreenElement ? document.exitFullscreen() : rahmen.current?.requestFullscreen());
    } else if (e.key.toLowerCase() === "u") {
      setUntertitelAn((u) => !u);
    } else if (e.key.toLowerCase() === "m" && mitTon) {
      setStumm((x) => !x);
    }
  }

  const bild = (
    <div style={{ width: BREITE, height: HOEHE, position: "relative", transform: nurBild ? undefined : `scale(${massstab})`, transformOrigin: "0 0" }}>
      <Szenenbild szene={szene} t={lokal} zeit={zeit} ruhig={modus === "standbild" && !nurBild} />
      {(nurBild ? mitUntertiteln : untertitelAn && modus === "film") && zeile && (
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 54, display: "flex", justifyContent: "center", padding: "0 160px" }}>
          <p style={{ background: "rgba(4,8,14,0.86)", borderRadius: 14, padding: "14px 28px", fontSize: 38, lineHeight: 1.3, color: "#f4f7fb", textAlign: "center", maxWidth: 1500, fontFamily: "var(--font-space-grotesk), system-ui, sans-serif" }}>
            {zeile}
          </p>
        </div>
      )}
      {wasserzeichen && !nurBild && (
        <p aria-hidden style={{ position: "absolute", right: 40, top: 34, fontSize: 22, color: "rgba(255,255,255,0.16)", fontFamily: "var(--font-geist-mono), monospace", pointerEvents: "none" }}>
          {wasserzeichen}
        </p>
      )}
    </div>
  );

  if (nurBild) {
    return (
      <div id="okun-buehne" style={{ width: BREITE, height: HOEHE, overflow: "hidden" }}>
        {bild}
      </div>
    );
  }

  const knopf = "flex h-9 w-9 items-center justify-center rounded-lg text-[#c9d4e4] hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00b8ff]";

  return (
    <div>
      {ton && !tonFehlt && <audio ref={audio} src={ton} preload="auto" onError={() => setTonFehlt(true)} className="hidden" />}
      <div
        ref={rahmen}
        tabIndex={0}
        onKeyDown={aufTaste}
        aria-label={`Animation: ${titel}`}
        className={`group/b flex flex-col overflow-hidden rounded-xl border border-[#1a2840] bg-[#060a11] outline-none focus-visible:border-[#00b8ff] ${vollbild ? "h-screen rounded-none border-0" : ""}`}
      >
        <div ref={flaeche} className={`relative w-full ${vollbild ? "min-h-0 flex-1" : "aspect-video"}`}>
          <div
            className="absolute overflow-hidden"
            style={{ left: "50%", top: "50%", width: BREITE * massstab, height: HOEHE * massstab, transform: "translate(-50%, -50%)" }}
            onClick={() => modus === "film" && umschalten()}
          >
            {bild}
          </div>

          {modus === "film" && !spielt && zeit === 0 && (
            <button type="button" onClick={umschalten} className="absolute inset-0 flex items-center justify-center bg-black/30" aria-label="Animation abspielen">
              <span className="flex h-20 w-20 items-center justify-center rounded-full bg-[#00b8ff] text-black shadow-[0_0_60px_rgba(0,184,255,0.5)] transition-transform hover:scale-105 motion-reduce:transition-none">
                <Play size={30} className="ml-1" />
              </span>
            </button>
          )}
          {haelt && !spielt && (
            <div className="absolute inset-x-0 bottom-5 flex justify-center">
              <button type="button" onClick={umschalten} autoFocus className="inline-flex items-center gap-2 rounded-full bg-[#00b8ff] px-6 py-2.5 text-sm font-semibold text-black shadow-[0_0_40px_rgba(0,184,255,0.45)] hover:bg-[#33c7ff]">
                <Play size={15} /> Weiter, wenn du so weit bist
              </button>
            </div>
          )}
        </div>

        {/* ——— Bedienung ——— */}
        {modus === "film" ? (
          <div className="border-t border-[#12203a] bg-[#0a111c] px-3 pb-2 pt-2.5">
            <div className="relative mb-1.5 h-4">
              <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-[#1a2840]">
                <div className="h-full bg-[#00b8ff]" style={{ width: `${(zeit / plan.gesamt) * 100}%` }} />
              </div>
              {kapitel.slice(1).map((k) => (
                <span key={k.zeit} aria-hidden className="absolute top-1/2 h-2.5 w-[2px] -translate-y-1/2 bg-[#060a11]" style={{ left: `${(k.zeit / plan.gesamt) * 100}%` }} />
              ))}
              <input
                type="range"
                min={0}
                max={plan.gesamt}
                step={0.1}
                value={zeit}
                onChange={(e) => springe(Number(e.target.value))}
                aria-label="Stelle in der Animation"
                aria-valuetext={`${zeitmarke(zeit)} von ${zeitmarke(plan.gesamt)}`}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
              <span aria-hidden className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow" style={{ left: `${(zeit / plan.gesamt) * 100}%` }} />
            </div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={umschalten} className={knopf} aria-label={spielt ? "Anhalten" : amEnde ? "Von vorn" : "Abspielen"}>
                {spielt ? <Pause size={17} /> : amEnde ? <RotateCcw size={16} /> : <Play size={17} />}
              </button>
              <span className="ml-1 font-mono text-[11px] text-[#8a9bb0]">
                {zeitmarke(zeit)} <span className="text-[#7b8da5]">/ {zeitmarke(plan.gesamt)}</span>
              </span>
              <span className="ml-3 hidden truncate text-[12px] text-[#8a9bb0] sm:block">{[...kapitel].reverse().find((k) => k.zeit <= zeit)?.titel}</span>
              <span className="flex-1" />
              <button
                type="button"
                onClick={() => setTempo((t) => TEMPI[(TEMPI.indexOf(t) + 1) % TEMPI.length])}
                className="h-9 rounded-lg px-2 font-mono text-[11px] text-[#c9d4e4] hover:bg-white/10"
                aria-label={`Tempo: ${tempo}-fach. Ändern`}
              >
                {String(tempo).replace(".", ",")}×
              </button>
              {mitTon && (
                <button type="button" onClick={() => setStumm((x) => !x)} className={`${knopf} ${stumm ? "" : "text-[#00b8ff]"}`} aria-pressed={!stumm} aria-label="Ton">
                  {stumm ? <VolumeX size={17} /> : <Volume2 size={17} />}
                </button>
              )}
              <button type="button" onClick={() => setUntertitelAn((u) => !u)} className={`${knopf} ${untertitelAn ? "text-[#00b8ff]" : ""}`} aria-pressed={untertitelAn} aria-label="Untertitel">
                <Subtitles size={17} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSpielt(false);
                  stoppeTon();
                  setGewaehlt("standbild");
                }}
                className={knopf}
                aria-label="Als Standbilder ansehen"
                title="Als Standbilder ansehen"
              >
                <Images size={16} />
              </button>
              <button type="button" onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : rahmen.current?.requestFullscreen())} className={knopf} aria-label={vollbild ? "Vollbild verlassen" : "Vollbild"}>
                {vollbild ? <Minimize size={16} /> : <Maximize size={16} />}
              </button>
            </div>
          </div>
        ) : (
          <div className="border-t border-[#12203a] bg-[#0a111c] p-4">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={index === 0} onClick={() => springe(plan.eintraege[index - 1].start)} className="inline-flex items-center gap-1 rounded-lg border border-[#1a2840] px-3 py-1.5 text-[12.5px] text-[#c9d4e4] hover:border-[#00b8ff]/60 disabled:opacity-40">
                <ChevronLeft size={14} /> Zurück
              </button>
              <button
                type="button"
                disabled={index === szenen.length - 1}
                onClick={() => springe(plan.eintraege[index + 1].start)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#00b8ff] px-4 py-1.5 text-[12.5px] font-semibold text-black hover:bg-[#33c7ff] disabled:opacity-40"
              >
                Weiter <ChevronRight size={14} />
              </button>
              <span className="ml-1 font-mono text-[11px] text-[#8a9bb0]" aria-live="polite">
                Bild {index + 1} von {szenen.length}
              </span>
              <span className="flex-1" />
              <button type="button" onClick={() => setGewaehlt("film")} className="inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3 py-1.5 text-[12.5px] text-[#c9d4e4] hover:border-[#00b8ff]/60">
                <Film size={13} /> Als Animation abspielen
              </button>
            </div>
            <p className="mt-3 max-w-[90ch] text-[14px] leading-relaxed text-[#dde6f2]">{(szene.sprecher ?? []).map((z) => z.text).join(" ")}</p>
            {reduziert && gewaehlt === null && <p className="mt-2 text-[11.5px] text-[#7b8da5]">Standbilder, weil Bewegung reduziert ist. Die Animation lässt sich trotzdem abspielen.</p>}
          </div>
        )}
      </div>

      {/* ——— Kapitel und Transkript ——— */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[0.8fr_1.6fr]">
        <nav aria-label="Kapitel" className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-4">
          <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.22em] text-[#7b8da5]">Kapitel · {kennung}</p>
          <ol className="space-y-0.5">
            {kapitel.map((k, i) => {
              const an = zeit >= k.zeit && (i === kapitel.length - 1 || zeit < kapitel[i + 1].zeit);
              return (
                <li key={k.zeit}>
                  <button type="button" onClick={() => springe(k.zeit)} aria-current={an ? "true" : undefined} className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left text-[13px] ${an ? "bg-[#12203a] text-[#f0f0f0]" : "text-[#8a9bb0] hover:text-[#c9d4e4]"}`}>
                    <span className={`font-mono text-[10.5px] ${an ? "text-[#00b8ff]" : "text-[#7b8da5]"}`}>{zeitmarke(k.zeit)}</span>
                    {k.titel}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
        <section aria-label="Transkript" className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-4">
          <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.22em] text-[#7b8da5]">Transkript · Sprechertext</p>
          <ol className="max-h-[300px] space-y-0.5 overflow-y-auto pr-1">
            {absaetze.map((a, i) => {
              const an = zeit >= a.zeit && (i === absaetze.length - 1 || zeit < absaetze[i + 1].zeit);
              return (
                <li key={a.zeit}>
                  <button type="button" onClick={() => springe(a.zeit)} className={`flex w-full items-start gap-3 rounded-lg px-2.5 py-1.5 text-left text-[13px] leading-relaxed ${an ? "bg-[#12203a] text-[#f0f0f0]" : "text-[#8a9bb0] hover:text-[#c9d4e4]"}`}>
                    <span className={`mt-0.5 shrink-0 font-mono text-[10.5px] ${an ? "text-[#00b8ff]" : "text-[#7b8da5]"}`}>{zeitmarke(a.zeit)}</span>
                    <span>{a.text}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </div>
  );
}
