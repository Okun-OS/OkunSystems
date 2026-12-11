"use client";

import { CircleAlert, CircleCheck, CircleDashed, CirclePause } from "lucide-react";

import { AUSGANGSNAME, KNOTENNAME, alsDauer, doppelteAktionen, istLeer, zeitVon, type Daten, type Lauf, type Szenario } from "@/lib/akademie/lernen/workflow";

import { FARBE } from "./optik";

function Paket({ vorher, nachher, szenario }: { vorher: Daten; nachher: Daten; szenario: Szenario }) {
  // In der Reihenfolge des Szenarios — die Datenbank gibt Felder in ihrer eigenen zurück.
  const rang = (s: string) => {
    const i = szenario.felder.findIndex((f) => f.key === s);
    return i < 0 ? 999 : i;
  };
  const schluessel = [...new Set([...Object.keys(vorher), ...Object.keys(nachher)])].sort((a, b) => rang(a) - rang(b));
  if (schluessel.length === 0) return <p className="text-[11.5px] text-[#7b8da5]">Noch leer.</p>;
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
      {schluessel.map((s) => {
        const neu = !(s in vorher) || vorher[s] !== nachher[s];
        const w = nachher[s];
        return (
          <div key={s} className="contents">
            <dt className="font-mono text-[10.5px] text-[#8a9bb0]">{szenario.felder.find((f) => f.key === s)?.label ?? s}</dt>
            <dd className={`font-mono text-[11px] ${istLeer(w) ? "text-[#7b8da5]" : neu ? "text-[#3ddc97]" : "text-[#c9d4e4]"}`}>
              {istLeer(w) ? "— leer" : String(w)}
              {neu && !istLeer(w) && <span className="ml-1.5 text-[9.5px] text-[#3ddc97]/80">neu</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/**
 * Das Protokoll eines Laufs.
 *
 * Je Schritt: was er getan hat, warum, und was im Datenpaket danach steht.
 * Was ein Schritt geändert hat, ist grün — so sieht man den Datenfluss,
 * statt ihn sich vorzustellen.
 */
export function Protokoll({ lauf, bis, szenario, fertig, zeiten = false }: { lauf: Lauf; bis: number; szenario: Szenario; fertig: boolean; zeiten?: boolean }) {
  const sichtbar = lauf.schritte.slice(0, bis + 1);
  const zeit = zeitVon(lauf);
  const doppelt = doppelteAktionen(lauf) > 0;
  const unbemerkt = lauf.aktionen.some((a) => a.unbestaetigt);
  return (
    <div aria-live="polite">
      <ol className="space-y-1.5">
        {sichtbar.map((s, i) => {
          const Zeichen = s.status === "fehler" ? CircleAlert : s.status === "uebersprungen" ? CircleDashed : s.status === "wartet" ? CirclePause : CircleCheck;
          const ton = s.status === "fehler" ? "text-[#ff6b6b]" : s.status === "uebersprungen" ? "text-[#8a9bb0]" : s.status === "wartet" ? "text-[#f5a524]" : "text-[#3ddc97]";
          return (
            <li key={s.nr}>
              <details open={i === sichtbar.length - 1} className="group rounded-lg border border-[#12203a] bg-[#080c14] open:border-[#1a2840]">
                <summary className="flex cursor-pointer list-none items-start gap-2.5 px-3 py-2 [&::-webkit-details-marker]:hidden">
                  <Zeichen size={14} className={`mt-0.5 shrink-0 ${ton}`} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-mono text-[9px] uppercase tracking-[0.18em]" style={{ color: FARBE[s.art] }}>
                        {s.nr} · {KNOTENNAME[s.art]}
                      </span>
                      <span className="text-[12.5px] font-semibold text-[#f0f0f0]">{s.titel}</span>
                    </span>
                    <span className={`block text-[12px] leading-snug ${s.status === "fehler" ? "text-[#ff9c9c]" : "text-[#c9d4e4]"}`}>{s.meldung}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-[#7b8da5]">
                    {s.ausgangsport ? `→ ${AUSGANGSNAME[s.ausgangsport] ?? s.ausgangsport}` : "Ende"}
                  </span>
                </summary>
                <div className="space-y-2.5 border-t border-[#12203a] px-3 py-2.5">
                  {s.verlauf && (
                    <ol className="space-y-1" aria-label="Verlauf der Versuche">
                      {s.verlauf.map((v, j) => {
                        const schlecht = /keine (Antwort|Bestätigung)/.test(v);
                        return (
                          <li key={j} className={`rounded-md border px-2.5 py-1.5 text-[12px] leading-snug ${schlecht ? "border-[#f5a524]/30 bg-[#f5a524]/[0.05] text-[#f5c46b]" : "border-[#3ddc97]/25 bg-[#3ddc97]/[0.04] text-[#9be8c6]"}`}>
                            {v}
                          </li>
                        );
                      })}
                    </ol>
                  )}
                  {s.begruendung && <p className="text-[12px] leading-relaxed text-[#8a9bb0]">{s.begruendung}</p>}
                  <div>
                    <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.18em] text-[#7b8da5]">Datenpaket nach diesem Schritt</p>
                    <Paket vorher={s.eingang} nachher={s.ausgang} szenario={szenario} />
                  </div>
                  <p className="font-mono text-[10px] text-[#7b8da5]">
                    {zeiten
                      ? `Wartezeit davor: ${alsDauer(s.minuten?.warten ?? 0)} · Bearbeitung: ${alsDauer(s.minuten?.aktiv ?? 0)}`
                      : `Dauer (simuliert): ${s.dauerMs} ms${s.versuche && s.versuche > 1 ? ` · ${s.versuche} Versuche` : ""}`}
                  </p>
                </div>
              </details>
            </li>
          );
        })}
      </ol>
      {fertig && (
        <p
          className={`mt-3 rounded-lg border px-3 py-2 text-[12.5px] leading-relaxed ${
            lauf.ende === "fehler" || lauf.ende === "schrittlimit" || doppelt
              ? "border-[#ff6b6b]/40 bg-[#ff6b6b]/[0.06] text-[#ff9c9c]"
              : lauf.ende === "fertig" && !unbemerkt
                ? "border-[#3ddc97]/30 bg-[#3ddc97]/[0.05] text-[#9be8c6]"
                : "border-[#f5a524]/30 bg-[#f5a524]/[0.05] text-[#f5c46b]"
          }`}
        >
          {lauf.endeText}
          <span className="ml-2 font-mono text-[10.5px] opacity-80">
            {lauf.schritte.length} {lauf.schritte.length === 1 ? "Schritt" : "Schritte"} ·{" "}
            {zeiten ? `${alsDauer(zeit.gesamt)} Durchlaufzeit, davon ${alsDauer(zeit.aktiv)} Bearbeitung` : `${lauf.dauerMs} ms simuliert`}
          </span>
        </p>
      )}
    </div>
  );
}
