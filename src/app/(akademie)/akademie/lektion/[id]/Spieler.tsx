"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";

const PULS_MS = 30_000;

type Zustand =
  | { art: "startet" }
  | { art: "laeuft"; wiedergabeId: string }
  | { art: "besetzt"; seit: string }
  | { art: "fehler"; text: string };

/**
 * Der Abspieler.
 *
 * Zwei Dinge macht er außer abspielen: Er hält den Platz (Puls) und zeigt,
 * wem der Zugang gehört. Das Wasserzeichen wandert, damit es sich nicht
 * wegschneiden lässt, und es kommt aus dem Server — nicht aus dem Browser,
 * wo man es ändern könnte.
 */
export function Spieler({
  lektionId,
  quelle,
  wasserzeichen,
  startBei,
}: {
  lektionId: string;
  quelle: string;
  wasserzeichen: string;
  startBei: number;
}) {
  const [zustand, setZustand] = useState<Zustand>({ art: "startet" });
  const [ecke, setEcke] = useState(0);
  const video = useRef<HTMLVideoElement | null>(null);
  const platz = useRef<string | null>(null);
  const letzterProzent = useRef(0);

  const melde = useCallback(
    async (nutzlast: Record<string, unknown>) => {
      const antwort = await fetch("/api/akademie/wiedergabe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nutzlast),
        keepalive: true,
      });
      return antwort;
    },
    []
  );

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
    const takt = setInterval(() => setEcke((e) => (e + 1) % 4), 25_000);
    return () => clearInterval(takt);
  }, []);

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

  const ecken = [
    "top-4 left-4",
    "top-4 right-4",
    "bottom-16 right-4",
    "bottom-16 left-4",
  ];

  return (
    <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-black border border-[#1a2840]">
      {zustand.art === "startet" && (
        <div className="absolute inset-0 flex items-center justify-center z-10">
          <Loader2 size={20} className="text-[#00b8ff] animate-spin" />
        </div>
      )}
      <video
        ref={video}
        src={quelle}
        controls
        controlsList="nodownload"
        onContextMenu={(e) => e.preventDefault()}
        playsInline
        className="h-full w-full"
        onLoadedMetadata={(e) => {
          // Dort weitermachen, wo zuletzt aufgehört wurde.
          const v = e.currentTarget;
          if (startBei > 0 && startBei < 97 && v.duration > 0) {
            v.currentTime = (startBei / 100) * v.duration;
          }
        }}
      />
      <div
        className={`pointer-events-none absolute ${ecken[ecke]} transition-all duration-1000 select-none`}
      >
        <span className="text-[10px] font-medium text-white/35 bg-black/20 rounded px-1.5 py-0.5 backdrop-blur-[1px]">
          {wasserzeichen}
        </span>
      </div>
    </div>
  );
}
