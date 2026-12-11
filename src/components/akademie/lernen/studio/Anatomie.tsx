"use client";

import { useState } from "react";
import { Check, CircleHelp, Copy, RotateCcw, Sparkles } from "lucide-react";

import { setzeZusammen, woerter, type Bausteinstand } from "@/lib/akademie/lernen/prompt";
import type { PromptStudioInhalt } from "@/lib/akademie/lernen/schema";

import { Auftragstext, farbeVon, kopiere } from "./teile";

/**
 * Die Anatomie: sechs Bausteine, einzeln eingesetzt.
 *
 * Links die Bausteine, in der Mitte der Auftrag, rechts, was ein Modell
 * noch raten müsste. Jeder Baustein, der dazukommt, nimmt Fragen von der
 * Liste — das ist der ganze Gedanke der Lektion, einmal zum Anfassen.
 */
export function Anatomie({
  inhalt,
  an,
  variablen,
  onAn,
  onVariable,
}: {
  inhalt: PromptStudioInhalt;
  an: string[];
  variablen: Record<string, string>;
  onAn: (keys: string[]) => void;
  onVariable: (name: string, wert: string) => void;
}) {
  const [zuletzt, setZuletzt] = useState<string | null>(null);
  const [kopiert, setKopiert] = useState(false);
  const { bausteine, fall } = inhalt;

  const stand: Bausteinstand = Object.fromEntries(bausteine.map((b) => [b.key, { an: an.includes(b.key), text: fall.texte[b.key] ?? "" }]));
  const gesetzt = setzeZusammen(bausteine, stand, variablen);
  const offen = fall.offeneFragen.filter((f) => !an.includes(f.geklaertDurch));
  const erklaert = bausteine.find((b) => b.key === zuletzt);
  const sichtbareVariablen = fall.variablen.filter((v) => bausteine.some((b) => an.includes(b.key) && (fall.texte[b.key] ?? "").includes(`{{${v.name}}}`)));

  function schalte(key: string) {
    onAn(an.includes(key) ? an.filter((k) => k !== key) : [...an, key]);
    setZuletzt(key);
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[0.95fr_1.35fr_1fr]">
      {/* ——— Bausteine ——— */}
      <section aria-label="Bausteine">
        <div className="mb-3 rounded-xl border border-[#1a2840] bg-[#0c1520] p-4">
          <p className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.22em] text-[#5b6b7f]">Die Lage</p>
          <p className="text-[13px] leading-relaxed text-[#c9d4e4]">{fall.lage}</p>
        </div>
        <ul className="space-y-1.5">
          {bausteine.map((b, i) => {
            const aktiv = an.includes(b.key);
            const farbe = farbeVon(bausteine, b.key);
            return (
              <li key={b.key}>
                <button
                  type="button"
                  onClick={() => schalte(b.key)}
                  aria-pressed={aktiv}
                  className="group flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors motion-reduce:transition-none"
                  style={{ borderColor: aktiv ? `${farbe}88` : "#1a2840", background: aktiv ? `${farbe}10` : "#0c1520" }}
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-[11px] font-semibold transition-colors motion-reduce:transition-none"
                    style={{ background: aktiv ? farbe : "transparent", color: aktiv ? "#06101c" : farbe, border: `1px solid ${farbe}77` }}
                  >
                    {aktiv ? <Check size={14} /> : i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13.5px] font-semibold text-[#f0f0f0]">{b.label}</span>
                    <span className="block text-[11.5px] leading-snug text-[#8a9bb0]">{b.leitfrage}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              onAn(bausteine.map((b) => b.key));
              setZuletzt(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3 py-1.5 text-[12px] text-[#c9d4e4] hover:border-[#00b8ff]/60"
          >
            <Sparkles size={12} /> Alle einsetzen
          </button>
          <button
            type="button"
            onClick={() => {
              onAn([]);
              setZuletzt(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3 py-1.5 text-[12px] text-[#c9d4e4] hover:border-[#00b8ff]/60"
          >
            <RotateCcw size={12} /> Von vorn
          </button>
        </div>
        {erklaert && (
          <p key={erklaert.key} className="ak-auf mt-3 rounded-xl border border-[#12203a] p-3.5 text-[12.5px] leading-relaxed text-[#8a9bb0]">
            <strong className="text-[#c9d4e4]">{erklaert.label}.</strong> {erklaert.erklaerung}
          </p>
        )}
      </section>

      {/* ——— Der Auftrag ——— */}
      <section aria-label="Der Auftrag" className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#5b6b7f]">Der Auftrag an das Modell</p>
          <p className="font-mono text-[10px] text-[#5b6b7f]">
            {an.length} von {bausteine.length} Bausteinen
          </p>
        </div>
        <Auftragstext
          bausteine={bausteine}
          stand={stand}
          variablen={variablen}
          leer={
            <div className="rounded-lg border border-dashed border-[#33496b] px-4 py-6">
              <p className="mb-1 font-mono text-[8.5px] uppercase tracking-[0.2em] text-[#5b6b7f]">So schreibt man ohne Übung</p>
              <p className="text-[17px] italic text-[#8a9bb0]">{fall.naiv}</p>
              <p className="mt-3 text-[12px] leading-relaxed text-[#5b6b7f]">Setze links einen Baustein ein — und sieh rechts zu, welche Frage er dem Modell abnimmt.</p>
            </div>
          }
        />
        {sichtbareVariablen.length > 0 && (
          <div className="mt-4 border-t border-[#12203a] pt-3.5">
            <p className="mb-2 text-[11.5px] leading-relaxed text-[#8a9bb0]">
              Die blau hinterlegten Stellen sind Platzhalter. Ändere einen — der Auftrag bleibt derselbe, nur der Fall ist ein anderer.
            </p>
            <div className="flex flex-wrap gap-2.5">
              {sichtbareVariablen.map((v) => (
                <label key={v.name} className="flex items-center gap-2 text-[11.5px] text-[#8a9bb0]">
                  {v.label}
                  <input
                    value={variablen[v.name] ?? ""}
                    maxLength={40}
                    onChange={(e) => onVariable(v.name, e.target.value)}
                    className="w-[92px] rounded-md border border-[#1a2840] bg-[#080c14] px-2 py-1 text-[12.5px] text-[#8ad8ff] focus:border-[#00b8ff] focus:outline-none"
                  />
                </label>
              ))}
            </div>
          </div>
        )}
        {an.length > 0 && (
          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={async () => {
                setKopiert(await kopiere(gesetzt.text));
                setTimeout(() => setKopiert(false), 1800);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3 py-1.5 text-[12px] text-[#c9d4e4] hover:border-[#00b8ff]/60"
            >
              {kopiert ? <Check size={12} className="text-[#3ddc97]" /> : <Copy size={12} />} {kopiert ? "Kopiert" : "Auftrag kopieren"}
            </button>
            <span className="font-mono text-[10px] text-[#5b6b7f]">{woerter(gesetzt.text)} Wörter</span>
          </div>
        )}
      </section>

      {/* ——— Was das Modell raten muss ——— */}
      <section aria-label="Was das Modell raten muss" className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
        <div className="mb-3 flex items-end justify-between gap-3">
          <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#5b6b7f]">Was das Modell raten muss</p>
          <p className="font-mono text-[22px] leading-none" style={{ color: offen.length === 0 ? "#3ddc97" : "#f5a524" }} aria-live="polite">
            {offen.length}
            <span className="text-[11px] text-[#5b6b7f]"> / {fall.offeneFragen.length}</span>
          </p>
        </div>
        <div className="mb-4 h-1 overflow-hidden rounded-full bg-[#12203a]">
          <div
            className="h-full rounded-full transition-[width,background-color] duration-500 motion-reduce:transition-none"
            style={{ width: `${(1 - offen.length / fall.offeneFragen.length) * 100}%`, background: offen.length === 0 ? "#3ddc97" : "#00b8ff" }}
          />
        </div>
        <ul className="space-y-2">
          {fall.offeneFragen.map((f) => {
            const geklaert = an.includes(f.geklaertDurch);
            const b = bausteine.find((x) => x.key === f.geklaertDurch);
            return (
              <li key={f.id} className={`flex items-start gap-2.5 rounded-lg px-2.5 py-2 transition-colors motion-reduce:transition-none ${geklaert ? "" : "bg-[#f5a524]/[0.05]"}`}>
                {geklaert ? <Check size={14} className="mt-0.5 shrink-0 text-[#3ddc97]" /> : <CircleHelp size={14} className="mt-0.5 shrink-0 text-[#f5a524]" />}
                <span className="min-w-0">
                  <span className={`block text-[13px] leading-snug ${geklaert ? "text-[#5b6b7f] line-through decoration-[#33496b]" : "text-[#f0f0f0]"}`}>{f.text}</span>
                  <span className="block text-[11.5px] leading-snug text-[#8a9bb0]">
                    {geklaert ? (
                      <>
                        geklärt durch <span style={{ color: farbeVon(bausteine, f.geklaertDurch) }}>{b?.label}</span>
                      </>
                    ) : (
                      <>Geraten wird: {f.geraten}</>
                    )}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
        {offen.length === 0 && (
          <p className="ak-auf mt-4 rounded-lg border border-[#3ddc97]/30 bg-[#3ddc97]/[0.05] px-3 py-2.5 text-[12.5px] leading-relaxed text-[#9be8c6]">
            Nichts mehr zu raten. Das heißt nicht, dass die Antwort stimmt — aber sie hat jetzt alles, was sie dafür braucht.
          </p>
        )}
      </section>
    </div>
  );
}
