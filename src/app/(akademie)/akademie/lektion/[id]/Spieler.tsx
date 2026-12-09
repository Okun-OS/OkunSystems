"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import {
  AlertCircle,
  Captions,
  CaptionsOff,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";

import { formatZeit, segmente, type Kapitel } from "@/lib/akademie/lektion";

const PULS_MS = 30_000;
const TEMPI = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;

type Zustand =
  | { art: "startet" }
  | { art: "laeuft"; wiedergabeId: string }
  | { art: "besetzt"; seit: string }
  | { art: "fehler"; text: string };

export type SpielerGriff = {
  /** An eine Stelle springen und weiterspielen. */
  springeZu: (sekunde: number) => void;
  /** Wo die Wiedergabe gerade steht. */
  zeit: () => number;
};

/**
 * Der Abspieler.
 *
 * Eigene Bedienelemente statt derer des Browsers, weil die drei Dinge
 * brauchen, die er nicht kann: eine Leiste, die in Kapitel geteilt ist, eine
 * Vorschau beim Überfahren, und eine Stelle, an die andere Teile der Seite —
 * Kapitel, Transkript, Notizen — springen können.
 *
 * Daneben hält er den Platz (Puls) und zeigt, wem der Zugang gehört.
 */
export function Spieler({
  lektionId,
  quelle,
  wasserzeichen,
  startBei,
  startSekunde,
  kapitel,
  mitUntertiteln,
  onZeit,
  ref,
}: {
  lektionId: string;
  quelle: string;
  wasserzeichen: string | null;
  /** Der gespeicherte Fortschritt in Prozent. */
  startBei: number;
  /** Eine bestimmte Stelle in Sekunden — geht dem Fortschritt vor. */
  startSekunde?: number | null;
  kapitel: Kapitel[];
  mitUntertiteln: boolean;
  onZeit?: (sekunde: number) => void;
  ref?: Ref<SpielerGriff>;
}) {
  const [zustand, setZustand] = useState<Zustand>({ art: "startet" });
  const [ecke, setEcke] = useState(0);
  const [spielt, setSpielt] = useState(false);
  const [zeit, setZeit] = useState(0);
  const [dauer, setDauer] = useState(0);
  const [gepuffert, setGepuffert] = useState(0);
  const [tempo, setTempo] = useState(1);
  const [tempoOffen, setTempoOffen] = useState(false);
  const [stumm, setStumm] = useState(false);
  const [untertitelAn, setUntertitelAn] = useState(false);
  const [vollbild, setVollbild] = useState(false);
  const [bedienung, setBedienung] = useState(true);
  const [ueber, setUeber] = useState<{ anteil: number; sekunde: number } | null>(null);
  const [vorschau, setVorschau] = useState(false);

  const rahmen = useRef<HTMLDivElement | null>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const vorschauVideo = useRef<HTMLVideoElement | null>(null);
  const spur = useRef<HTMLTrackElement | null>(null);
  const leiste = useRef<HTMLDivElement | null>(null);
  const platz = useRef<string | null>(null);
  const letzterProzent = useRef(0);
  // Nach einem Ladefehler: wie oft schon neu angesetzt wurde, und wo es weitergehen soll.
  const [anlauf, setAnlauf] = useState(0);
  const anlaeufe = useRef(0);
  const weiterBei = useRef<{ sekunde: number; spielte: boolean } | null>(null);
  // Ob gerade gespielt werden soll — der Browser selbst vergisst es, wenn das Laden scheitert.
  const wollteSpielen = useRef(false);
  const ausblenden = useRef<ReturnType<typeof setTimeout> | null>(null);
  const zieht = useRef(false);

  const melde = useCallback(async (nutzlast: Record<string, unknown>) => {
    return fetch("/api/akademie/wiedergabe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(nutzlast),
      keepalive: true,
    });
  }, []);

  // Platz nehmen.
  useEffect(() => {
    let abgebrochen = false;

    (async () => {
      try {
        const antwort = await melde({ aktion: "start", lektionId });
        const daten = await antwort.json();
        if (abgebrochen) return;
        if (antwort.status === 409) {
          setZustand({ art: "besetzt", seit: daten.seit ?? "" });
          return;
        }
        if (!antwort.ok) {
          setZustand({ art: "fehler", text: daten.error ?? "Start nicht möglich" });
          return;
        }
        platz.current = daten.wiedergabeId;
        setZustand({ art: "laeuft", wiedergabeId: daten.wiedergabeId });
      } catch {
        if (!abgebrochen) setZustand({ art: "fehler", text: "Keine Verbindung" });
      }
    })();

    return () => {
      abgebrochen = true;
      const id = platz.current;
      if (id) {
        platz.current = null;
        void melde({ aktion: "ende", wiedergabeId: id });
      }
    };
  }, [lektionId, melde]);

  // Puls und Fortschritt.
  useEffect(() => {
    if (zustand.art !== "laeuft") return;
    const takt = setInterval(() => {
      const v = video.current;
      const prozent =
        v && v.duration > 0 ? Math.round((v.currentTime / v.duration) * 100) : letzterProzent.current;
      letzterProzent.current = prozent;
      void melde({
        aktion: "puls",
        wiedergabeId: zustand.wiedergabeId,
        lektionId,
        fortschritt: prozent,
      });
    }, PULS_MS);
    return () => clearInterval(takt);
  }, [zustand, lektionId, melde]);

  // Das Wasserzeichen wandert.
  useEffect(() => {
    if (!wasserzeichen) return;
    const takt = setInterval(() => setEcke((e) => (e + 1) % 4), 25_000);
    return () => clearInterval(takt);
  }, [wasserzeichen]);

  // Vollbild kann auch mit Esc enden — der Zustand folgt dem Browser.
  useEffect(() => {
    const folge = () => setVollbild(document.fullscreenElement === rahmen.current);
    document.addEventListener("fullscreenchange", folge);
    return () => document.removeEventListener("fullscreenchange", folge);
  }, []);

  const springe = useCallback((sekunde: number, weiterspielen = false) => {
    const v = video.current;
    if (!v) return;
    const ziel = Math.max(0, Math.min(v.duration > 0 ? v.duration - 0.2 : sekunde, sekunde));
    v.currentTime = ziel;
    setZeit(ziel);
    if (weiterspielen) void v.play().catch(() => {});
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      springeZu: (sekunde: number) => springe(sekunde, true),
      zeit: () => video.current?.currentTime ?? 0,
    }),
    [springe]
  );

  /**
   * Das Video ließ sich nicht laden.
   *
   * Bei der eigenen Auslieferung lässt sich fragen, woran es lag: Spielt
   * inzwischen ein anderes Gerät, ist der Zugang weg — oder war es nur die
   * Verbindung oder eine abgelaufene Adresse? Im letzten Fall setzt der
   * Abspieler an derselben Stelle neu an, statt stehen zu bleiben.
   */
  const aufLadefehler = useCallback(async () => {
    const v = video.current;
    if (!v) return;
    // Sofort festhalten, wo es stand — nach der Rückfrage unten ist es zu spät.
    const stelle = { sekunde: v.currentTime, spielte: wollteSpielen.current };
    const eigene = quelle.startsWith("/api/akademie/video/");
    if (eigene) {
      try {
        const antwort = await fetch(`${quelle}?pruefe=1`, { cache: "no-store" });
        if (antwort.status === 409) {
          const daten = await antwort.json().catch(() => ({}));
          setZustand({ art: "besetzt", seit: daten.seit ?? "" });
          return;
        }
        if (!antwort.ok) {
          const daten = await antwort.json().catch(() => ({}));
          setZustand({ art: "fehler", text: daten.error ?? "Das Video ließ sich nicht laden." });
          return;
        }
      } catch {
        setZustand({ art: "fehler", text: "Keine Verbindung" });
        return;
      }
    }
    if (!eigene || anlaeufe.current >= 3) {
      setZustand({ art: "fehler", text: "Das Video ließ sich nicht laden. Bitte laden Sie die Seite neu." });
      return;
    }
    anlaeufe.current += 1;
    weiterBei.current = stelle;
    setAnlauf((n) => n + 1);
  }, [quelle]);

  const umschalten = useCallback(() => {
    const v = video.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => {});
    else v.pause();
  }, []);

  const zeigeBedienung = useCallback(() => {
    setBedienung(true);
    if (ausblenden.current) clearTimeout(ausblenden.current);
    ausblenden.current = setTimeout(() => {
      // Solange pausiert ist oder ein Menü offen steht, bleibt sie da.
      if (video.current && !video.current.paused) setBedienung(false);
    }, 2600);
  }, []);

  const setzeTempo = useCallback((wert: number) => {
    if (video.current) video.current.playbackRate = wert;
    setTempo(wert);
    setTempoOffen(false);
  }, []);

  const schalteUntertitel = useCallback(() => {
    const t = spur.current?.track;
    if (!t) return;
    const an = t.mode !== "showing";
    t.mode = an ? "showing" : "hidden";
    setUntertitelAn(an);
  }, []);

  const schalteVollbild = useCallback(() => {
    const r = rahmen.current;
    if (!r) return;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void r.requestFullscreen?.().catch(() => {});
  }, []);

  const schalteTon = useCallback(() => {
    const v = video.current;
    if (!v) return;
    v.muted = !v.muted;
    setStumm(v.muted);
  }, []);

  /** Wohin auf der Leiste gezeigt wird, als Anteil und Sekunde. */
  const stelleBei = useCallback(
    (clientX: number) => {
      const el = leiste.current;
      if (!el || !(dauer > 0)) return null;
      const r = el.getBoundingClientRect();
      const anteil = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
      return { anteil, sekunde: anteil * dauer };
    },
    [dauer]
  );

  const aufTaste = useCallback(
    (e: React.KeyboardEvent) => {
      // Tasten gehören dem Abspieler nur, wenn nicht gerade getippt wird.
      const ziel = e.target as HTMLElement;
      if (ziel.tagName === "INPUT" || ziel.tagName === "TEXTAREA") return;
      const v = video.current;
      if (!v) return;
      const k = e.key.toLowerCase();
      if (k === " " || k === "k") {
        e.preventDefault();
        umschalten();
      } else if (k === "arrowleft") {
        e.preventDefault();
        springe(v.currentTime - 5);
      } else if (k === "arrowright") {
        e.preventDefault();
        springe(v.currentTime + 5);
      } else if (k === "j") springe(v.currentTime - 10);
      else if (k === "l") springe(v.currentTime + 10);
      else if (k === "f") schalteVollbild();
      else if (k === "m") schalteTon();
      else if (k === "c" && mitUntertiteln) schalteUntertitel();
      else if (k === ">" || k === "<") {
        const i = TEMPI.indexOf(tempo as (typeof TEMPI)[number]);
        const neu = TEMPI[Math.max(0, Math.min(TEMPI.length - 1, i + (k === ">" ? 1 : -1)))];
        setzeTempo(neu);
      } else return;
      zeigeBedienung();
    },
    [mitUntertiteln, schalteTon, schalteUntertitel, schalteVollbild, setzeTempo, springe, tempo, umschalten, zeigeBedienung]
  );

  if (zustand.art === "besetzt") {
    return (
      <div className="aspect-video w-full rounded-xl bg-[#0c1520] border border-[#3d2a0a] flex items-center justify-center p-8">
        <div className="text-center max-w-[420px]">
          <AlertCircle size={22} className="text-[#f59e0b] mx-auto mb-4" />
          <p className="text-[#f0f0f0] font-semibold text-sm mb-2">
            Auf einem anderen Gerät läuft gerade eine Wiedergabe
          </p>
          <p className="text-[#888] text-xs leading-relaxed">
            Ihr Zugang spielt auf einem Gerät gleichzeitig. Beenden Sie die andere Wiedergabe —
            der Platz wird spätestens anderthalb Minuten danach frei.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-5 bg-[#00b8ff] text-black font-semibold text-xs rounded-lg px-4 py-2 hover:bg-[#33c7ff] transition-colors"
          >
            Nochmal versuchen
          </button>
        </div>
      </div>
    );
  }

  if (zustand.art === "fehler") {
    return (
      <div className="aspect-video w-full rounded-xl bg-[#0c1520] border border-[#1a2840] flex items-center justify-center p-8">
        <div className="text-center">
          <AlertCircle size={22} className="text-[#ff6b6b] mx-auto mb-3" />
          <p className="text-[#c9d4e4] text-sm">{zustand.text}</p>
        </div>
      </div>
    );
  }

  const ecken = ["top-4 left-4", "top-4 right-4", "bottom-20 right-4", "bottom-20 left-4"];
  const abschnitte = segmente(kapitel, dauer);
  const kapitelUeber =
    ueber === null
      ? null
      : (abschnitte.find((a) => ueber.sekunde >= a.von && ueber.sekunde < a.bis)?.titel ?? null);

  return (
    <div
      ref={rahmen}
      tabIndex={0}
      onKeyDown={aufTaste}
      onMouseMove={zeigeBedienung}
      onMouseLeave={() => {
        if (spielt) setBedienung(false);
      }}
      onTouchStart={zeigeBedienung}
      className="group/spieler relative aspect-video w-full overflow-hidden rounded-xl border border-[#1a2840] bg-black outline-none focus-visible:border-[#00b8ff]"
      aria-label="Videoplayer"
    >
      {zustand.art === "startet" && (
        <div className="absolute inset-0 z-10 flex items-center justify-center">
          <Loader2 size={22} className="animate-spin text-[#00b8ff]" />
        </div>
      )}

      <video
        ref={video}
        // Erst mit dem Platz gibt es das Video: Der Abruf wird abgewiesen, solange ein anderes Gerät spielt.
        src={zustand.art === "laeuft" ? (anlauf === 0 ? quelle : `${quelle}${quelle.includes("?") ? "&" : "?"}anlauf=${anlauf}`) : undefined}
        playsInline
        onContextMenu={(e) => e.preventDefault()}
        onClick={umschalten}
        onError={() => void aufLadefehler()}
        onPlaying={() => {
          anlaeufe.current = 0;
        }}
        onPlay={() => {
          wollteSpielen.current = true;
          setSpielt(true);
          zeigeBedienung();
        }}
        onPause={(e) => {
          // Ein Abriss beim Laden pausiert auch — das ist kein Wunsch, anzuhalten.
          if (!e.currentTarget.error) wollteSpielen.current = false;
          setSpielt(false);
          setBedienung(true);
        }}
        onTimeUpdate={(e) => {
          if (zieht.current) return;
          const t = e.currentTarget.currentTime;
          setZeit(t);
          onZeit?.(t);
        }}
        onProgress={(e) => {
          const v = e.currentTarget;
          if (v.buffered.length > 0) setGepuffert(v.buffered.end(v.buffered.length - 1));
        }}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          setDauer(v.duration);
          // Nach einem neuen Anlauf: genau dort weiter, wo es abgerissen ist.
          const weiter = weiterBei.current;
          if (weiter) {
            weiterBei.current = null;
            v.currentTime = Math.min(weiter.sekunde, Math.max(0, v.duration - 0.2));
            setZeit(v.currentTime);
            if (weiter.spielte) void v.play().catch(() => {});
            return;
          }
          // Eine gemerkte Stelle geht vor; sonst dort weitermachen, wo
          // zuletzt aufgehört wurde.
          if (typeof startSekunde === "number" && startSekunde < v.duration) {
            v.currentTime = startSekunde;
            setZeit(v.currentTime);
          } else if (startBei > 0 && startBei < 97 && v.duration > 0) {
            v.currentTime = (startBei / 100) * v.duration;
            setZeit(v.currentTime);
          }
        }}
        className="h-full w-full"
      >
        {mitUntertiteln && (
          <track
            ref={spur}
            kind="subtitles"
            srcLang="de"
            label="Deutsch"
            src={`/api/akademie/untertitel/${lektionId}`}
          />
        )}
      </video>

      {wasserzeichen && (
        <div
          className={`pointer-events-none absolute ${ecken[ecke]} select-none transition-all duration-1000`}
        >
          <span className="rounded bg-black/20 px-1.5 py-0.5 text-[10px] font-medium text-white/35 backdrop-blur-[1px]">
            {wasserzeichen}
          </span>
        </div>
      )}

      {/* Der große Knopf in der Mitte, solange nichts läuft. */}
      {!spielt && zustand.art === "laeuft" && (
        <button
          onClick={umschalten}
          aria-label="Abspielen"
          className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white backdrop-blur-sm transition-transform hover:scale-105"
        >
          <Play size={26} className="ml-1" fill="currentColor" />
        </button>
      )}

      <div
        // Wer mit der Tastatur auf einen Knopf kommt, muss ihn sehen — auch
        // wenn die Leiste gerade ausgeblendet ist.
        className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3 pb-2.5 pt-10 transition-opacity duration-300 has-[:focus-visible]:pointer-events-auto has-[:focus-visible]:opacity-100 sm:px-4 ${
          bedienung || !spielt || tempoOffen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        {/* Die Leiste — ein Abschnitt je Kapitel. */}
        <div
          ref={leiste}
          role="slider"
          tabIndex={0}
          aria-label="Position im Video"
          aria-valuemin={0}
          aria-valuemax={Math.round(dauer)}
          aria-valuenow={Math.round(zeit)}
          aria-valuetext={`${formatZeit(zeit)} von ${formatZeit(dauer)}`}
          className="relative mb-2 flex h-4 cursor-pointer touch-none items-center gap-[3px]"
          onPointerDown={(e) => {
            const s = stelleBei(e.clientX);
            if (!s) return;
            zieht.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            setZeit(s.sekunde);
          }}
          onPointerMove={(e) => {
            const s = stelleBei(e.clientX);
            if (!s) return;
            if (zieht.current) setZeit(s.sekunde);
            if (e.pointerType === "mouse") {
              setUeber(s);
              // Die Vorschau lädt erst, wenn zum ersten Mal jemand hinzeigt.
              if (!vorschau) setVorschau(true);
              const p = vorschauVideo.current;
              if (p && Math.abs(p.currentTime - s.sekunde) > 0.5) p.currentTime = s.sekunde;
            }
          }}
          onPointerUp={(e) => {
            if (!zieht.current) return;
            zieht.current = false;
            const s = stelleBei(e.clientX);
            if (s) springe(s.sekunde);
          }}
          onPointerLeave={() => setUeber(null)}
        >
          {abschnitte.map((a, i) => {
            const breite = ((a.bis - a.von) / dauer) * 100;
            const gefuellt = Math.max(0, Math.min(1, (zeit - a.von) / (a.bis - a.von)));
            const geladen = Math.max(0, Math.min(1, (gepuffert - a.von) / (a.bis - a.von)));
            return (
              <div
                key={i}
                style={{ width: `${breite}%` }}
                className="relative h-[5px] overflow-hidden rounded-full bg-white/20 transition-[height] group-hover/spieler:h-[7px]"
              >
                <div className="absolute inset-y-0 left-0 bg-white/25" style={{ width: `${geladen * 100}%` }} />
                <div className="absolute inset-y-0 left-0 bg-[#00b8ff]" style={{ width: `${gefuellt * 100}%` }} />
              </div>
            );
          })}

          {ueber && (
            <div
              className="pointer-events-none absolute bottom-6 -translate-x-1/2"
              style={{ left: `${Math.max(9, Math.min(91, ueber.anteil * 100))}%` }}
            >
              {vorschau && (
                <video
                  ref={vorschauVideo}
                  src={zustand.art === "laeuft" ? quelle : undefined}
                  muted
                  preload="metadata"
                  playsInline
                  className="mb-1.5 hidden h-[90px] w-[160px] rounded-md border border-white/20 bg-black object-cover shadow-xl sm:block"
                />
              )}
              <div className="mx-auto w-max max-w-[220px] rounded-md bg-black/85 px-2 py-1 text-center">
                {kapitelUeber && (
                  <p className="truncate text-[10.5px] text-white/75">{kapitelUeber}</p>
                )}
                <p className="font-mono text-[11px] text-white">{formatZeit(ueber.sekunde)}</p>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 text-white sm:gap-2">
          <button
            onClick={umschalten}
            aria-label={spielt ? "Pause" : "Abspielen"}
            className="rounded-md p-2 hover:bg-white/10"
          >
            {spielt ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
          </button>
          <button
            onClick={schalteTon}
            aria-label={stumm ? "Ton an" : "Ton aus"}
            className="rounded-md p-2 hover:bg-white/10"
          >
            {stumm ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <span className="ml-1 font-mono text-[11.5px] tabular-nums text-white/85">
            {formatZeit(zeit)} <span className="text-white/45">/ {formatZeit(dauer)}</span>
          </span>

          <span className="flex-1" />

          <div className="relative">
            <button
              onClick={() => setTempoOffen((o) => !o)}
              aria-label="Wiedergabegeschwindigkeit"
              aria-expanded={tempoOffen}
              className="rounded-md px-2 py-1.5 font-mono text-[11.5px] hover:bg-white/10"
            >
              {String(tempo).replace(".", ",")}×
            </button>
            {tempoOffen && (
              <div className="absolute bottom-full right-0 mb-2 w-24 overflow-hidden rounded-lg border border-white/15 bg-[#0a111c]/95 py-1 shadow-xl backdrop-blur">
                {TEMPI.map((t) => (
                  <button
                    key={t}
                    onClick={() => setzeTempo(t)}
                    className={`block w-full px-3 py-1.5 text-left font-mono text-[11.5px] hover:bg-white/10 ${
                      t === tempo ? "text-[#00b8ff]" : "text-white/85"
                    }`}
                  >
                    {String(t).replace(".", ",")}×
                  </button>
                ))}
              </div>
            )}
          </div>

          {mitUntertiteln && (
            <button
              onClick={schalteUntertitel}
              aria-label={untertitelAn ? "Untertitel aus" : "Untertitel an"}
              aria-pressed={untertitelAn}
              className={`rounded-md p-2 hover:bg-white/10 ${untertitelAn ? "text-[#00b8ff]" : ""}`}
            >
              {untertitelAn ? <Captions size={18} /> : <CaptionsOff size={18} />}
            </button>
          )}
          <button
            onClick={schalteVollbild}
            aria-label={vollbild ? "Vollbild verlassen" : "Vollbild"}
            className="rounded-md p-2 hover:bg-white/10"
          >
            {vollbild ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>
        </div>
      </div>
    </div>
  );
}
