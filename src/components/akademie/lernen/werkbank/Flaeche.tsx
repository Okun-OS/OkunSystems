"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2, Minus, Plus, X } from "lucide-react";

import { AUSGAENGE, AUSGANGSNAME, KNOTENNAME, alsDauer, kanteErlaubt, type Knoten, type Szenario, type Workflow } from "@/lib/akademie/lernen/workflow";

import { FARBE, KB, KH, SYMBOL, ausgangspunkt, bahn, eingangspunkt, kurzfassung, type Punkt } from "./optik";

export type Laufbild = {
  /** Schritte, die schon durchlaufen sind. */
  besucht: Record<string, "ok" | "fehler" | "uebersprungen" | "wartet">;
  aktiv: string | null;
  /** Verbindungen, über die das Datenpaket schon gewandert ist. */
  kanten: string[];
  /** Das Datenpaket unterwegs: auf welcher Verbindung, wie weit. */
  paket: { kanteId: string; u: number } | null;
};

/**
 * Die Fläche: Schritte als Karten, Verbindungen als Kurven.
 *
 * Verbinden geht auf zwei Wegen — einen Ausgang anklicken und dann das Ziel,
 * oder vom Ausgang zum Ziel ziehen. Mit der Tastatur: Ausgang mit Enter
 * wählen, zum Zielschritt wandern, Enter.
 */
export function Flaeche({
  workflow,
  szenario,
  auswahl,
  nurLesen,
  zeiten = false,
  laufbild,
  onAuswahl,
  onBewege,
  onVerbinde,
  onLoeseKante,
  onMeldung,
}: {
  workflow: Workflow;
  szenario: Szenario;
  auswahl: { art: "knoten" | "kante"; id: string } | null;
  nurLesen: boolean;
  /** Prozesskarte: Wartezeit und Bearbeitung stehen an jedem Schritt. */
  zeiten?: boolean;
  laufbild: Laufbild | null;
  onAuswahl: (a: { art: "knoten" | "kante"; id: string } | null) => void;
  onBewege: (id: string, x: number, y: number) => void;
  onVerbinde: (von: string, ausgang: string, nach: string) => void;
  onLoeseKante: (id: string) => void;
  onMeldung: (text: string | null) => void;
}) {
  const flaeche = useRef<HTMLDivElement | null>(null);
  const rahmen = useRef<HTMLDivElement | null>(null);
  // Wie viel Platz da ist — danach richtet sich, wie groß die Fläche gezeichnet wird.
  const [platz, setPlatz] = useState(0);
  // Eigene Vergrößerung, sobald jemand sie wählt; sonst passt sich die Fläche ein.
  const [vergroesserung, setVergroesserung] = useState<number | null>(null);
  const [verbinde, setVerbinde] = useState<{ von: string; ausgang: string } | null>(null);
  const [zeiger, setZeiger] = useState<Punkt | null>(null);
  const zug = useRef<{ id: string; dx: number; dy: number; bewegt: boolean } | null>(null);

  const breite = Math.max(860, ...workflow.knoten.map((k) => k.x + KB + 64));
  const hoehe = Math.max(360, ...workflow.knoten.map((k) => k.y + KH + 56));
  const nachId = new Map(workflow.knoten.map((k) => [k.id, k]));
  // Eingepasst: so groß, dass der ganze Ablauf zu sehen ist — aber nie so klein, dass man nichts mehr liest.
  const eingepasst = platz > 0 ? Math.max(0.5, Math.min(1, platz / breite)) : 1;
  const massstab = vergroesserung ?? eingepasst;

  useEffect(() => {
    const el = rahmen.current;
    if (!el) return;
    const beobachter = new ResizeObserver((eintraege) => setPlatz(Math.floor(eintraege[0].contentRect.width)));
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, []);

  const ort = (e: { clientX: number; clientY: number }): Punkt => {
    const r = flaeche.current?.getBoundingClientRect();
    return r ? { x: (e.clientX - r.left) / massstab, y: (e.clientY - r.top) / massstab } : { x: 0, y: 0 };
  };

  function schliesseAn(nach: string) {
    if (!verbinde) return;
    const pruefung = kanteErlaubt(workflow, verbinde.von, verbinde.ausgang, nach);
    if (pruefung.ok) {
      onVerbinde(verbinde.von, verbinde.ausgang, nach);
      onMeldung(null);
    } else {
      onMeldung(pruefung.grund);
    }
    setVerbinde(null);
    setZeiger(null);
  }

  function aufLoslassen(e: React.PointerEvent) {
    zug.current = null;
    if (!verbinde) return;
    const unter = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-knoten]")?.getAttribute("data-knoten");
    if (unter && unter !== verbinde.von) schliesseAn(unter);
  }

  function aufBewegung(e: React.PointerEvent) {
    const p = ort(e);
    if (verbinde) setZeiger(p);
    const z = zug.current;
    if (z && !nurLesen) {
      z.bewegt = true;
      const x = Math.max(8, Math.round((p.x - z.dx) / 10) * 10);
      const y = Math.max(8, Math.round((p.y - z.dy) / 10) * 10);
      onBewege(z.id, x, y);
    }
  }

  function aufTaste(e: React.KeyboardEvent, k: Knoten) {
    if (nurLesen) return;
    const schritt = e.shiftKey ? 40 : 10;
    const d = { ArrowLeft: [-schritt, 0], ArrowRight: [schritt, 0], ArrowUp: [0, -schritt], ArrowDown: [0, schritt] }[e.key];
    if (d && e.altKey) {
      e.preventDefault();
      onBewege(k.id, Math.max(8, k.x + d[0]), Math.max(8, k.y + d[1]));
    }
  }

  const quelle = verbinde ? nachId.get(verbinde.von) : undefined;

  return (
    <div>
    <div className="mb-1.5 ml-auto flex w-fit items-center gap-0.5 rounded-lg border border-[#1a2840] bg-[#0c1520] p-0.5" role="group" aria-label="Größe der Fläche">
      <button type="button" onClick={() => setVergroesserung(Math.max(0.5, Math.round((massstab - 0.1) * 10) / 10))} className="rounded-md p-1.5 text-[#8a9bb0] hover:text-[#f0f0f0]" aria-label="Kleiner">
        <Minus size={12} />
      </button>
      <span className="w-[38px] text-center font-mono text-[10px] text-[#8a9bb0]" aria-live="polite">
        {Math.round(massstab * 100)} %
      </span>
      <button type="button" onClick={() => setVergroesserung(Math.min(1.4, Math.round((massstab + 0.1) * 10) / 10))} className="rounded-md p-1.5 text-[#8a9bb0] hover:text-[#f0f0f0]" aria-label="Größer">
        <Plus size={12} />
      </button>
      <button type="button" onClick={() => setVergroesserung(null)} aria-pressed={vergroesserung === null} className={`rounded-md p-1.5 ${vergroesserung === null ? "text-[#00b8ff]" : "text-[#8a9bb0] hover:text-[#f0f0f0]"}`} aria-label="Ganzen Ablauf einpassen" title="Ganzen Ablauf einpassen">
        <Maximize2 size={12} />
      </button>
    </div>
    <div
      ref={rahmen}
      className="relative overflow-auto rounded-xl border border-[#1a2840] bg-[#070b12]"
      style={{ maxHeight: "min(66vh, 640px)" }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && verbinde) {
          setVerbinde(null);
          setZeiger(null);
        }
        if ((e.key === "Delete" || e.key === "Backspace") && auswahl?.art === "kante" && !nurLesen) {
          e.preventDefault();
          onLoeseKante(auswahl.id);
        }
      }}
    >
      <div style={{ width: breite * massstab, height: hoehe * massstab }}>
      <div
        ref={flaeche}
        className="relative touch-none select-none"
        style={{
          width: breite,
          height: hoehe,
          transform: `scale(${massstab})`,
          transformOrigin: "0 0",
          backgroundImage: "radial-gradient(circle, #14233a 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
        onPointerMove={aufBewegung}
        onPointerUp={aufLoslassen}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) {
            onAuswahl(null);
            setVerbinde(null);
            setZeiger(null);
          }
        }}
      >
        <svg width={breite} height={hoehe} className="pointer-events-none absolute inset-0" aria-hidden>
          <defs>
            <filter id="wb-glimmen" x="-200%" y="-200%" width="500%" height="500%">
              <feGaussianBlur stdDeviation="5" result="weich" />
              <feMerge>
                <feMergeNode in="weich" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {workflow.kanten.map((kante) => {
            const a = nachId.get(kante.von);
            const b = nachId.get(kante.nach);
            if (!a || !b) return null;
            const linie = bahn(ausgangspunkt(a, kante.ausgang), eingangspunkt(b));
            const gewaehlt = auswahl?.art === "kante" && auswahl.id === kante.id;
            const gegangen = laufbild?.kanten.includes(kante.id) ?? false;
            const farbe = gewaehlt ? "#f0f0f0" : gegangen ? "#00b8ff" : laufbild ? "#1c2c46" : "#33496b";
            return (
              <g key={kante.id}>
                {gegangen && <path d={linie.d} fill="none" stroke="#00b8ff" strokeOpacity={0.22} strokeWidth={7} strokeLinecap="round" />}
                <path d={linie.d} fill="none" stroke={farbe} strokeWidth={gewaehlt || gegangen ? 2.2 : 1.6} strokeLinecap="round" />
                <circle cx={eingangspunkt(b).x} cy={eingangspunkt(b).y} r={3.2} fill={farbe} />
                {/* Die Trefferfläche: breiter als die Linie, sonst trifft sie niemand. */}
                <path
                  d={linie.d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={16}
                  className={nurLesen ? "" : "pointer-events-auto cursor-pointer"}
                  onPointerDown={(e) => {
                    if (nurLesen) return;
                    e.stopPropagation();
                    onAuswahl({ art: "kante", id: kante.id });
                  }}
                />
              </g>
            );
          })}
          {verbinde && quelle && zeiger && (
            <path d={bahn(ausgangspunkt(quelle, verbinde.ausgang), zeiger).d} fill="none" stroke="#00b8ff" strokeWidth={1.6} strokeDasharray="5 5" />
          )}
          {laufbild?.paket &&
            (() => {
              const kante = workflow.kanten.find((x) => x.id === laufbild.paket?.kanteId);
              const a = kante && nachId.get(kante.von);
              const b = kante && nachId.get(kante.nach);
              if (!kante || !a || !b) return null;
              const p = bahn(ausgangspunkt(a, kante.ausgang), eingangspunkt(b)).punkt(laufbild.paket.u);
              return (
                <g filter="url(#wb-glimmen)">
                  <circle cx={p.x} cy={p.y} r={6.5} fill="#00b8ff" />
                  <circle cx={p.x} cy={p.y} r={2.6} fill="#e8f8ff" />
                </g>
              );
            })()}
        </svg>

        {/* Der Knopf zum Lösen sitzt auf der Mitte der gewählten Verbindung. */}
        {auswahl?.art === "kante" &&
          !nurLesen &&
          (() => {
            const kante = workflow.kanten.find((x) => x.id === auswahl.id);
            const a = kante && nachId.get(kante.von);
            const b = kante && nachId.get(kante.nach);
            if (!kante || !a || !b) return null;
            const m = bahn(ausgangspunkt(a, kante.ausgang), eingangspunkt(b)).punkt(0.5);
            return (
              <button
                type="button"
                onClick={() => onLoeseKante(kante.id)}
                style={{ left: m.x - 13, top: m.y - 13 }}
                className="absolute z-20 flex h-[26px] w-[26px] items-center justify-center rounded-full border border-[#ff6b6b]/60 bg-[#1a0f12] text-[#ff6b6b] hover:bg-[#2a1216] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ff6b6b]"
                aria-label="Verbindung lösen"
                title="Verbindung lösen (Entf)"
              >
                <X size={13} />
              </button>
            );
          })()}

        {workflow.knoten.map((k) => {
          const Symbol = SYMBOL[k.art];
          const farbe = FARBE[k.art];
          const gewaehlt = auswahl?.art === "knoten" && auswahl.id === k.id;
          const zustand = laufbild?.besucht[k.id];
          const aktiv = laufbild?.aktiv === k.id;
          const ziel = Boolean(verbinde) && verbinde?.von !== k.id && k.art !== "trigger";
          const matt = Boolean(laufbild) && !zustand && !aktiv;
          const rand = zustand === "fehler" ? "#ff6b6b" : aktiv ? "#00b8ff" : gewaehlt ? "#f0f0f0" : zustand ? "#2c6f8f" : "#1f3252";
          return (
            <div
              key={k.id}
              data-knoten={k.id}
              role="group"
              aria-label={`${KNOTENNAME[k.art]}: ${k.titel}. ${kurzfassung(k, szenario)}${zeiten && k.art !== "trigger" ? `. Wartezeit davor ${alsDauer(k.minutenWarten ?? 0)}, Bearbeitung ${alsDauer(k.minutenAktiv ?? 0)}` : ""}`}
              style={{
                left: k.x,
                top: k.y,
                width: KB,
                height: KH,
                borderColor: rand,
                boxShadow: aktiv ? "0 0 0 3px rgba(0,184,255,0.16), 0 0 26px rgba(0,184,255,0.28)" : zustand === "fehler" ? "0 0 0 3px rgba(255,107,107,0.13)" : "0 6px 18px rgba(0,0,0,0.35)",
                opacity: matt ? 0.5 : 1,
              }}
              className="absolute rounded-xl border bg-[#0c1520] transition-[opacity,box-shadow,border-color] duration-200 motion-reduce:transition-none"
            >
              <span className="absolute left-0 top-3 h-[calc(100%-24px)] w-[3px] rounded-r" style={{ background: farbe }} aria-hidden />
              <button
                type="button"
                className={`flex h-full w-full flex-col justify-center rounded-xl pl-4 pr-6 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00b8ff] ${nurLesen ? "cursor-default" : ziel ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing"}`}
                onPointerDown={(e) => {
                  if (verbinde) return;
                  onAuswahl({ art: "knoten", id: k.id });
                  if (nurLesen) return;
                  const p = ort(e);
                  zug.current = { id: k.id, dx: p.x - k.x, dy: p.y - k.y, bewegt: false };
                }}
                onClick={() => {
                  if (verbinde && verbinde.von !== k.id) schliesseAn(k.id);
                  else onAuswahl({ art: "knoten", id: k.id });
                }}
                onKeyDown={(e) => aufTaste(e, k)}
              >
                <span className="flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.2em]" style={{ color: farbe }}>
                  <Symbol size={11} aria-hidden /> {KNOTENNAME[k.art]}
                </span>
                <span className="mt-0.5 line-clamp-2 text-[13px] font-semibold leading-[1.2] text-[#f0f0f0]">{k.titel}</span>
                <span className="mt-0.5 line-clamp-1 text-[10.5px] leading-tight text-[#8a9bb0]">{kurzfassung(k, szenario)}</span>
              </button>

              {zeiten && k.art !== "trigger" && (
                <span aria-hidden className="pointer-events-none absolute -bottom-[19px] left-2 flex gap-1 whitespace-nowrap font-mono text-[9.5px]">
                  <span className={`rounded border px-1.5 py-px ${k.minutenWarten ? "border-[#f5a524]/40 bg-[#1a1408] text-[#f5c46b]" : "border-[#1a2840] bg-[#0c1520] text-[#7b8da5]"}`}>wartet {alsDauer(k.minutenWarten ?? 0)}</span>
                  <span className={`rounded border px-1.5 py-px ${k.minutenAktiv ? "border-[#3ddc97]/40 bg-[#08160f] text-[#9be8c6]" : "border-[#1a2840] bg-[#0c1520] text-[#7b8da5]"}`}>Arbeit {alsDauer(k.minutenAktiv ?? 0)}</span>
                </span>
              )}

              {k.art !== "trigger" && (
                <span
                  aria-hidden
                  className={`absolute -left-[5px] top-1/2 h-[10px] w-[10px] -translate-y-1/2 rounded-full border-2 bg-[#070b12] ${ziel ? "border-[#00b8ff] ak-glimmen" : "border-[#33496b]"}`}
                />
              )}

              {AUSGAENGE[k.art].map((port) => {
                const p = ausgangspunkt(k, port);
                const belegt = workflow.kanten.some((x) => x.von === k.id && x.ausgang === port);
                const offen = verbinde?.von === k.id && verbinde.ausgang === port;
                const mehrere = AUSGAENGE[k.art].length > 1;
                return (
                  <span key={port} className="absolute flex items-center" style={{ left: KB - 11, top: p.y - k.y - 11 }}>
                    <button
                      type="button"
                      disabled={nurLesen}
                      aria-label={`Ausgang „${AUSGANGSNAME[port] ?? port}“ von ${k.titel}${belegt ? " — verbunden; neu verbinden ersetzt die Verbindung" : " — noch offen"}`}
                      title={nurLesen ? undefined : "Anklicken oder ziehen, dann den Zielschritt wählen"}
                      onPointerDown={(e) => {
                        if (nurLesen) return;
                        e.stopPropagation();
                        setVerbinde({ von: k.id, ausgang: port });
                        setZeiger(ort(e));
                        onMeldung(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setVerbinde(offen ? null : { von: k.id, ausgang: port });
                        }
                      }}
                      className={`flex h-[22px] w-[22px] items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00b8ff] ${nurLesen ? "" : "cursor-crosshair"}`}
                    >
                      <span
                        className="block h-[11px] w-[11px] rounded-full border-2 transition-transform hover:scale-125 motion-reduce:transition-none"
                        style={{ borderColor: offen ? "#00b8ff" : belegt ? farbe : "#5b6b7f", background: belegt || offen ? (offen ? "#00b8ff" : farbe) : "#070b12" }}
                      />
                    </button>
                    {mehrere && (
                      <span className="pointer-events-none ml-0.5 whitespace-nowrap font-mono text-[9px] text-[#8a9bb0]" aria-hidden>
                        {AUSGANGSNAME[port] ?? port}
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
      </div>

      {verbinde && quelle && (
        <p className="pointer-events-none sticky bottom-2 left-2 z-30 ml-2 inline-block rounded-md bg-[#00b8ff] px-2.5 py-1 text-[11px] font-semibold text-black" role="status">
          Wohin führt „{AUSGANGSNAME[verbinde.ausgang] ?? verbinde.ausgang}“ von {quelle.titel}? Zielschritt anklicken · Esc bricht ab
        </p>
      )}
    </div>
    </div>
  );
}
