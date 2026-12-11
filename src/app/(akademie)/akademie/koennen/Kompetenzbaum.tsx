"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, CheckCircle2, Circle, Hourglass } from "lucide-react";

import type { Anordnung, Zustand } from "@/lib/akademie/kompetenzbaum";

export type Baumknoten = {
  id: string;
  titel: string;
  beschreibung: string | null;
  zustand: Zustand;
  bestanden: number;
  von: number;
  wartetAuf: string[];
  aufgaben: { id: string; titel: string; bestanden: boolean; href: string | null }[];
};

const RADIUS = 30;
/** Platz für den Titel unter einem Knoten: zwei Zeilen und etwas Luft. */
const TITEL = 46;
const UMFANG = 2 * Math.PI * (RADIUS - 3);

const FARBE: Record<Zustand, { ring: string; kern: string; text: string; label: string }> = {
  gemeistert: { ring: "#3ddc97", kern: "bg-[#0e2a20] border-[#3ddc97]/60", text: "text-[#3ddc97]", label: "gemeistert" },
  in_arbeit: { ring: "#00b8ff", kern: "bg-[#0a1c2c] border-[#00b8ff]/60", text: "text-[#00b8ff]", label: "in Arbeit" },
  offen: { ring: "#00b8ff", kern: "bg-[#0c1520] border-[#2a3d5c]", text: "text-[#c9d4e4]", label: "offen" },
  wartet: { ring: "#3a4b63", kern: "bg-[#0a0f18] border-[#1a2840]", text: "text-[#7b8da5]", label: "kommt später" },
};

/**
 * Der Kompetenzbaum.
 *
 * Die Linien liegen als Zeichnung unter den Knoten; die Knoten selbst sind
 * Knöpfe. So lässt sich der Baum mit der Tastatur durchgehen und von einem
 * Vorleseprogramm lesen — eine reine Zeichnung könnte beides nicht.
 */
export function Kompetenzbaum({ knoten, anordnung }: { knoten: Baumknoten[]; anordnung: Anordnung }) {
  const [gewaehlt, setGewaehlt] = useState<string | null>(
    () => knoten.find((k) => k.zustand === "in_arbeit")?.id ?? knoten.find((k) => k.zustand === "offen")?.id ?? knoten[0]?.id ?? null
  );
  const nach = new Map(knoten.map((k) => [k.id, k]));
  const aktiv = gewaehlt ? nach.get(gewaehlt) : undefined;

  return (
    <div>
      <div className="overflow-x-auto rounded-xl border border-[#1a2840] bg-[#090e17]">
        <div className="relative mx-auto" style={{ width: anordnung.breite, height: anordnung.hoehe }}>
          <svg
            width={anordnung.breite}
            height={anordnung.hoehe}
            viewBox={`0 0 ${anordnung.breite} ${anordnung.hoehe}`}
            className="absolute inset-0"
            aria-hidden
          >
            {anordnung.kanten.map((k) => {
              // Eine Linie leuchtet, sobald ihre Voraussetzung sitzt.
              const frei = nach.get(k.von)?.zustand === "gemeistert";
              // Die Linie beginnt unter dem Titel des oberen Knotens, nicht unter
              // seinem Kreis — sonst liefe sie durch die Schrift.
              const oben = k.y1 + RADIUS + TITEL;
              const unten = k.y2 - RADIUS - 6;
              const mitte = (oben + unten) / 2;
              return (
                <path
                  key={`${k.von}-${k.nach}`}
                  d={`M ${k.x1} ${oben} C ${k.x1} ${mitte}, ${k.x2} ${mitte}, ${k.x2} ${unten}`}
                  fill="none"
                  stroke={frei ? "#3ddc97" : "#1f3049"}
                  strokeOpacity={frei ? 0.55 : 1}
                  strokeWidth={frei ? 2 : 1.5}
                  strokeDasharray={frei ? undefined : "4 5"}
                  pathLength={frei ? 1 : undefined}
                  className={frei ? "ak-zeichnen" : undefined}
                />
              );
            })}
          </svg>

          {anordnung.plaetze.map((p) => {
            const k = nach.get(p.id);
            if (!k) return null;
            const f = FARBE[k.zustand];
            const anteil = k.von === 0 ? 0 : k.bestanden / k.von;
            return (
              <div
                key={p.id}
                className="ak-knoten absolute flex w-[160px] -translate-x-1/2 flex-col items-center"
                style={{ left: p.x, top: p.y - RADIUS, animationDelay: `${p.ebene * 120}ms` }}
              >
                <button
                  type="button"
                  onClick={() => setGewaehlt(p.id)}
                  aria-pressed={gewaehlt === p.id}
                  aria-label={`${k.titel}: ${f.label}, ${k.bestanden} von ${k.von} Übungen bestanden`}
                  className={`relative flex items-center justify-center rounded-full border transition-shadow ${f.kern} ${
                    gewaehlt === p.id ? "shadow-[0_0_0_3px_rgba(0,184,255,.35)]" : "hover:shadow-[0_0_0_3px_rgba(0,184,255,.15)]"
                  }`}
                  style={{ width: RADIUS * 2, height: RADIUS * 2 }}
                >
                  {k.zustand === "gemeistert" && (
                    <span className="ak-glimmen absolute inset-1 rounded-full bg-[#3ddc97]/25 blur-md" aria-hidden />
                  )}
                  <svg viewBox={`0 0 ${RADIUS * 2} ${RADIUS * 2}`} className="absolute inset-0 -rotate-90" aria-hidden>
                    <circle
                      cx={RADIUS}
                      cy={RADIUS}
                      r={RADIUS - 3}
                      fill="none"
                      stroke={f.ring}
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray={`${UMFANG * anteil} ${UMFANG}`}
                    />
                  </svg>
                  {k.zustand === "gemeistert" ? (
                    <Check size={22} className="relative text-[#3ddc97]" aria-hidden />
                  ) : k.zustand === "wartet" ? (
                    <Hourglass size={18} className="relative text-[#3a4b63]" aria-hidden />
                  ) : (
                    <span className={`relative font-mono text-[12px] ${f.text}`} aria-hidden>
                      {k.bestanden}/{k.von}
                    </span>
                  )}
                </button>
                <span className={`mt-2 line-clamp-2 text-center text-[12px] leading-tight ${gewaehlt === p.id ? "text-[#f0f0f0]" : f.text}`}>
                  {k.titel}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-[#7b8da5]" aria-label="Legende">
        <li className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#3ddc97]" /> gemeistert
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#00b8ff]" /> offen oder in Arbeit
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#3a4b63]" /> kommt später
        </li>
      </ul>

      {aktiv && (
        <section className="mt-5 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-live="polite">
          <p className={`mb-1 font-mono text-[10px] uppercase tracking-[0.2em] ${FARBE[aktiv.zustand].text}`}>
            {FARBE[aktiv.zustand].label}
          </p>
          <h3 className="text-[17px] font-semibold text-[#f0f0f0]">{aktiv.titel}</h3>
          {aktiv.beschreibung && <p className="mt-1.5 max-w-[640px] text-[13px] leading-relaxed text-[#8a9bb0]">{aktiv.beschreibung}</p>}
          {aktiv.wartetAuf.length > 0 && (
            <p className="mt-3 text-[12.5px] leading-relaxed text-[#8a9bb0]">
              Empfohlen danach: {aktiv.wartetAuf.join(", ")}. Die Übungen unten lassen sich trotzdem schon machen.
            </p>
          )}
          <ul className="mt-4 space-y-1.5">
            {aktiv.aufgaben.map((a) => {
              const inhalt = (
                <>
                  {a.bestanden ? (
                    <CheckCircle2 size={15} className="shrink-0 text-[#3ddc97]" aria-label="bestanden" />
                  ) : (
                    <Circle size={15} className="shrink-0 text-[#3a4b63]" aria-label="offen" />
                  )}
                  <span className="min-w-0 flex-1 truncate text-[13px] text-[#c9d4e4]">{a.titel}</span>
                </>
              );
              const klasse = "flex items-center gap-3 rounded-lg border border-[#1a2840] px-3.5 py-2.5";
              return (
                <li key={a.id}>
                  {a.href ? (
                    <Link href={a.href} className={`${klasse} transition-colors hover:border-[#00b8ff]/50`}>
                      {inhalt}
                    </Link>
                  ) : (
                    <div className={klasse}>{inhalt}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
