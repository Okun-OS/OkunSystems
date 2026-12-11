"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowLeft, ArrowRight, BookOpenText, Check, CircleSlash, Clock, Loader2, RotateCcw, Target } from "lucide-react";

import { Textinhalt } from "@/components/akademie/textinhalt";
import type { Lektionsinhalt } from "@/lib/akademie/lernen/schema";
import { ENGINEVERSION } from "@/lib/akademie/lernen/versionen";

const laedt = () => (
  <div className="flex h-[320px] items-center justify-center rounded-xl border border-[#1a2840] bg-[#0c1520]">
    <Loader2 size={20} className="animate-spin text-[#00b8ff] motion-reduce:animate-none" />
  </div>
);

// Jede Vorlage lädt ihren Code erst, wenn eine Lektion sie braucht.
const Werkbank = dynamic(() => import("./werkbank/Werkbank").then((m) => m.Werkbank), { loading: laedt });
const Studio = dynamic(() => import("./studio/Studio").then((m) => m.Studio), { loading: laedt });
const Buehne = dynamic(() => import("./buehne/Buehne").then((m) => m.Buehne), { loading: laedt });

const FORMAT: Record<Lektionsinhalt["template"], string> = {
  motion: "Animiertes Erklärvideo",
  "prompt-studio": "Interaktive Lernumgebung",
  "workflow-lab": "Interaktive Lernumgebung",
};

type Gespeichert = { buehne?: unknown; transfer?: string; abschnitt?: number };

/**
 * Der jüngste Stand je Lektion, solange die Seite offen ist.
 *
 * Wer mit „Zurück“ zu einer Lektion kommt, bekommt vom Browser die Seite, wie
 * sie beim ersten Laden war — mit dem Stand von damals. Ohne dieses Gedächtnis
 * stünde dort die alte Arbeit, und der nächste Handgriff würde die neuere
 * überschreiben. Es lebt nur im Arbeitsspeicher dieses Fensters.
 */
const juengster = new Map<string, Gespeichert>();

/**
 * Der Rahmen einer programmierten Lektion.
 *
 * Immer derselbe Weg: wozu, woran es hängt, wie es geht, selbst machen,
 * übertragen. Die Bühne in der Mitte ist je nach Vorlage eine Animation
 * oder eine Lernumgebung; alles darum ist für jede Lektion gleich.
 *
 * Nichts hier prüft oder benotet. Wer abschließt, sagt es selbst.
 */
export function Lernraum({
  lektion,
  fassung,
  gespeichert,
  selbstkontrolle,
  vorschau,
  speichere,
  loesche,
  inBibliothek,
  wasserzeichen,
  merkschluessel,
  assetBasis,
  assetAnhang = "",
}: {
  lektion: Lektionsinhalt;
  fassung: number;
  gespeichert: unknown;
  selbstkontrolle: boolean;
  /** Vorschau der Verwaltung: Es wird nichts gespeichert. */
  vorschau: boolean;
  speichere?: (inhaltFassung: number, engineVersion: number, daten: unknown) => Promise<boolean>;
  loesche?: () => Promise<boolean>;
  inBibliothek?: (titel: string, text: string) => Promise<{ ok: boolean; hinweis: string }>;
  wasserzeichen: string | null;
  /** Konto, Lektion und Fassung in einem — unter diesem Namen merkt sich das Fenster den jüngsten Stand. */
  merkschluessel?: string;
  /** Wo die Dateien dieser Lektion ausgeliefert werden — dahinter folgt die Kennung des Assets. */
  assetBasis?: string;
  /** Was an die Adresse eines Assets angehängt wird, zum Beispiel die Fassung in der Vorschau. */
  assetAnhang?: string;
}) {
  const [start] = useState<Gespeichert>(
    () => (merkschluessel ? juengster.get(merkschluessel) : undefined) ?? ((gespeichert && typeof gespeichert === "object" ? gespeichert : {}) as Gespeichert)
  );
  const buehnenindex = lektion.sections.findIndex((s) => s.type === "stage");
  const [abschnitt, setAbschnitt] = useState(() =>
    typeof start.abschnitt === "number" && start.abschnitt >= 0 && start.abschnitt < lektion.sections.length ? start.abschnitt : 0
  );
  const [transfer, setTransfer] = useState(typeof start.transfer === "string" ? start.transfer : "");
  const [status, setStatus] = useState<"ruhe" | "speichert" | "gespeichert" | "fehler">("ruhe");
  const [fragtNach, setFragtNach] = useState(false);
  // Nach dem Zurücksetzen beginnt die Bühne neu — ein neuer Schlüssel baut sie frisch auf.
  const [runde, setRunde] = useState(0);
  const buehnenstand = useRef<unknown>(start.buehne ?? null);
  // Womit die Bühne beginnt, wenn sie (wieder) aufgebaut wird.
  const [buehnenanfang, setBuehnenanfang] = useState<unknown>(start.buehne ?? null);
  const uhr = useRef<ReturnType<typeof setTimeout> | null>(null);
  const kopf = useRef<HTMLDivElement | null>(null);

  // Was als Nächstes gespeichert wird — damit es beim Verlassen der Seite noch hinausgeht.
  const ausstehend = useRef<Gespeichert | null>(null);
  const sende = useRef<(daten: Gespeichert) => Promise<boolean>>(async () => false);
  useEffect(() => {
    sende.current = (daten) => (speichere ? speichere(fassung, ENGINEVERSION[lektion.template], daten).catch(() => false) : Promise.resolve(false));
  }, [speichere, fassung, lektion.template]);

  const sichere = useCallback(
    (teil: Gespeichert) => {
      if (vorschau || !speichere) return;
      const daten: Gespeichert = { buehne: buehnenstand.current, ...teil };
      if (merkschluessel) juengster.set(merkschluessel, daten);
      ausstehend.current = daten;
      if (uhr.current) clearTimeout(uhr.current);
      setStatus("speichert");
      uhr.current = setTimeout(async () => {
        uhr.current = null;
        ausstehend.current = null;
        const ok = await sende.current(daten);
        setStatus(ok ? "gespeichert" : "fehler");
      }, 1200);
    },
    [vorschau, speichere, merkschluessel]
  );

  // Wer die Lektion verlässt, bevor die Wartezeit um ist, soll nichts verlieren: Der letzte Stand geht
  // sofort hinaus — beim Wechsel auf eine andere Seite der Academy und wenn das Fenster in den Hintergrund geht.
  useEffect(() => {
    const sofort = () => {
      if (uhr.current) clearTimeout(uhr.current);
      uhr.current = null;
      if (ausstehend.current) void sende.current(ausstehend.current);
      ausstehend.current = null;
    };
    const verborgen = () => {
      if (document.visibilityState === "hidden") sofort();
    };
    document.addEventListener("visibilitychange", verborgen);
    window.addEventListener("pagehide", sofort);
    return () => {
      document.removeEventListener("visibilitychange", verborgen);
      window.removeEventListener("pagehide", sofort);
      sofort();
    };
  }, []);

  const aufBuehnenstand = useCallback(
    (daten: unknown) => {
      buehnenstand.current = daten;
      sichere({ transfer, abschnitt });
    },
    [sichere, transfer, abschnitt]
  );

  function gehe(i: number) {
    // Die Bühne wird beim Wechsel abgebaut. Kommt jemand zurück, beginnt sie dort, wo sie jetzt steht —
    // nicht dort, wo sie beim Laden der Seite stand.
    setBuehnenanfang(buehnenstand.current);
    setAbschnitt(i);
    sichere({ transfer, abschnitt: i });
    kopf.current?.scrollIntoView({ block: "start", behavior: "auto" });
  }

  const aktuell = lektion.sections[abschnitt];

  return (
    <div ref={kopf} className="scroll-mt-6">
      {/* ——— Kopf: was das ist und wozu ——— */}
      <header className="relative mb-6 overflow-hidden rounded-2xl border border-[#1a2840] bg-[#0c1520]">
        <div className="pointer-events-none absolute -right-24 -top-28 h-64 w-64 rounded-full bg-[#00b8ff]/[0.07] blur-3xl" aria-hidden />
        <div className="relative grid gap-5 p-6 sm:p-7 lg:grid-cols-[1fr_1.05fr]">
          <div>
            <p className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.2em] text-[#7b8da5]">
              <span className="rounded border border-[#00b8ff]/40 px-1.5 py-0.5 text-[#00b8ff]">{lektion.id}</span>
              <span>{FORMAT[lektion.template]}</span>
              <span className="inline-flex items-center gap-1">
                <Clock size={10} /> ca. {lektion.minutes} Min.
              </span>
            </p>
            {lektion.practiceCase && (
              <>
                <p className="text-[11px] text-[#8a9bb0]">Der Praxisfall</p>
                <h2 className="text-[19px] font-semibold leading-snug text-[#f0f0f0]">{lektion.practiceCase}</h2>
              </>
            )}
            <p className="mt-3 flex items-start gap-1.5 text-[11.5px] leading-relaxed text-[#7b8da5]">
              <CircleSlash size={12} className="mt-0.5 shrink-0" />
              In dieser Lektion rechnet kein KI-Modell. Beispiele und Daten sind vorbereitet, erfunden und als solche gekennzeichnet.
            </p>
          </div>
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-[11px] text-[#8a9bb0]">
              <Target size={12} className="text-[#00b8ff]" /> Nach dieser Lektion
            </p>
            <ul className="space-y-1.5">
              {lektion.learningObjectives.map((z) => (
                <li key={z} className="flex items-start gap-2 text-[13.5px] leading-snug text-[#c9d4e4]">
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-[#00b8ff]" aria-hidden />
                  {z}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* ——— Der Weg durch die Lektion ——— */}
        <nav aria-label="Abschnitte der Lektion" className="relative flex gap-1 overflow-x-auto border-t border-[#12203a] px-3 py-2 sm:px-5">
          {lektion.sections.map((s, i) => {
            const an = i === abschnitt;
            return (
              <button
                key={`${s.type}-${i}`}
                type="button"
                onClick={() => gehe(i)}
                aria-current={an ? "step" : undefined}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-[12.5px] transition-colors motion-reduce:transition-none ${
                  an ? "bg-[#12203a] font-semibold text-[#f0f0f0]" : "text-[#8a9bb0] hover:text-[#c9d4e4]"
                }`}
              >
                <span className={`font-mono text-[10px] ${an ? "text-[#00b8ff]" : "text-[#7b8da5]"}`}>{String(i + 1).padStart(2, "0")}</span>
                {s.title}
              </button>
            );
          })}
          <span className="ml-auto flex shrink-0 items-center pl-3 font-mono text-[10px] text-[#7b8da5]" aria-live="polite">
            {vorschau ? "Vorschau · nichts wird gespeichert" : status === "speichert" ? "speichert …" : status === "gespeichert" ? "gespeichert" : status === "fehler" ? "nicht gespeichert" : ""}
          </span>
        </nav>
      </header>

      {/* ——— Der Abschnitt ——— */}
      <div key={abschnitt} className={aktuell.type === "stage" ? "" : "ak-auf"}>
        {/* Für alle, die mit Überschriften durch die Seite gehen: Jeder Abschnitt hat eine. */}
        <h2 className="sr-only">{aktuell.title}</h2>
        {aktuell.type === "intro" && (
          <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
            <figure className="relative self-start overflow-hidden rounded-2xl border border-[#00b8ff]/30 bg-[#00b8ff]/[0.04] p-6 sm:p-7">
              <figcaption className="mb-3 font-mono text-[9px] uppercase tracking-[0.22em] text-[#00b8ff]">Die Ausgangslage</figcaption>
              <blockquote className="text-[20px] font-semibold leading-snug text-[#f0f0f0]">{aktuell.problem}</blockquote>
            </figure>
            <div className="rounded-2xl border border-[#1a2840] bg-[#0c1520] p-6 sm:p-7">
              <Textinhalt text={aktuell.body} />
            </div>
          </div>
        )}

        {aktuell.type === "explain" && (
          <div className="rounded-2xl border border-[#1a2840] bg-[#0c1520] p-6 sm:p-8">
            <Textinhalt text={aktuell.body} />
          </div>
        )}

        {aktuell.type === "stage" && (
          <div>
            {aktuell.instruction && <p className="mb-4 max-w-[78ch] text-[13.5px] leading-relaxed text-[#8a9bb0]">{aktuell.instruction}</p>}
            {lektion.template === "workflow-lab" && (
              <Werkbank key={runde} inhalt={lektion.content} gespeichert={buehnenanfang} onStand={aufBuehnenstand} selbstkontrolle={selbstkontrolle} titel={lektion.title} />
            )}
            {lektion.template === "prompt-studio" && (
              <Studio key={runde} inhalt={lektion.content} gespeichert={buehnenanfang} onStand={aufBuehnenstand} titel={lektion.title} inBibliothek={vorschau ? undefined : inBibliothek} />
            )}
            {lektion.template === "motion" && (
              <Buehne
                key={runde}
                inhalt={lektion.content}
                titel={lektion.title}
                kennung={lektion.id}
                wasserzeichen={wasserzeichen}
                ton={assetBasis && lektion.content.ton ? `${assetBasis}/${encodeURIComponent(lektion.content.ton)}${assetAnhang}` : null}
              />
            )}
          </div>
        )}

        {aktuell.type === "transfer" && (
          <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
            <div className="rounded-2xl border border-[#00b8ff]/30 bg-[#00b8ff]/[0.04] p-6 sm:p-7">
              <p className="mb-3 font-mono text-[9px] uppercase tracking-[0.22em] text-[#00b8ff]">Jetzt dein Fall</p>
              <p className="text-[17px] font-semibold leading-snug text-[#f0f0f0]">{aktuell.question}</p>
              {aktuell.hint && <p className="mt-3 text-[13px] leading-relaxed text-[#8a9bb0]">{aktuell.hint}</p>}
            </div>
            <div className="rounded-2xl border border-[#1a2840] bg-[#0c1520] p-6 sm:p-7">
              <label htmlFor="lr-transfer" className="mb-2 block text-[12px] text-[#8a9bb0]">
                Deine Antwort — nur für dich, in deinem Konto
              </label>
              <textarea
                id="lr-transfer"
                value={transfer}
                maxLength={4000}
                rows={8}
                onChange={(e) => {
                  setTransfer(e.target.value);
                  sichere({ transfer: e.target.value, abschnitt });
                }}
                placeholder="Schreib auf, was du übertragen würdest. Ohne echte Namen und Angaben."
                className="w-full resize-y rounded-lg border border-[#1a2840] bg-[#080c14] px-3 py-2.5 text-[13.5px] leading-relaxed text-[#f0f0f0] placeholder-[#7b8da5] focus:border-[#00b8ff] focus:outline-none"
              />
              <p className="mt-2 text-[11.5px] leading-relaxed text-[#7b8da5]">Niemand liest oder bewertet diese Antwort. Sie wird gespeichert, damit du sie wiederfindest.</p>
            </div>
          </div>
        )}
      </div>

      {/* ——— Weiter und zurück ——— */}
      <div className="mt-6 flex items-center justify-between gap-3">
        {abschnitt > 0 ? (
          <button type="button" onClick={() => gehe(abschnitt - 1)} className="inline-flex items-center gap-1.5 text-[12.5px] text-[#8a9bb0] hover:text-[#f0f0f0]">
            <ArrowLeft size={13} /> {lektion.sections[abschnitt - 1].title}
          </button>
        ) : (
          <span />
        )}
        {abschnitt < lektion.sections.length - 1 && (
          <button
            type="button"
            onClick={() => gehe(abschnitt + 1)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[13px] font-semibold ${
              abschnitt + 1 === buehnenindex ? "bg-[#00b8ff] text-black hover:bg-[#33c7ff]" : "border border-[#1a2840] text-[#c9d4e4] hover:border-[#00b8ff]/60"
            }`}
          >
            {lektion.sections[abschnitt + 1].title} <ArrowRight size={14} />
          </button>
        )}
      </div>

      {/* ——— Quellen, Hinweise, Zurücksetzen ——— */}
      <footer className="mt-8 grid gap-3 border-t border-[#12203a] pt-5 sm:grid-cols-[1fr_auto]">
        <details className="text-[12px] text-[#8a9bb0]">
          <summary className="inline-flex cursor-pointer items-center gap-1.5 hover:text-[#c9d4e4]">
            <BookOpenText size={13} /> Quellen und Vertiefung ({lektion.sources.length})
          </summary>
          <ul className="mt-2 space-y-1.5 pl-5">
            {lektion.sources.map((q) => (
              <li key={q.title} className="list-disc leading-relaxed">
                {q.url ? (
                  <a href={q.url} target="_blank" rel="noopener noreferrer" className="text-[#00b8ff] underline decoration-[#00b8ff]/40 underline-offset-2">
                    {q.title}
                  </a>
                ) : (
                  <span className="text-[#c9d4e4]">{q.title}</span>
                )}
                {q.note && <span className="text-[#7b8da5]"> — {q.note}</span>}
              </li>
            ))}
          </ul>
        </details>
        {!vorschau && loesche && lektion.template !== "motion" && (
          <div className="text-[12px]">
            {fragtNach ? (
              <span className="flex flex-wrap items-center gap-2 text-[#c9d4e4]">
                Alles, was du hier gebaut hast, wird gelöscht.
                <button
                  type="button"
                  className="rounded-md border border-[#ff6b6b]/50 px-2.5 py-1 text-[#ff6b6b] hover:bg-[#ff6b6b]/10"
                  onClick={async () => {
                    if (uhr.current) clearTimeout(uhr.current);
                    uhr.current = null;
                    ausstehend.current = null;
                    if (merkschluessel) juengster.delete(merkschluessel);
                    await loesche();
                    buehnenstand.current = null;
                    setTransfer("");
                    setBuehnenanfang(null);
                    setAbschnitt(0);
                    setRunde((r) => r + 1);
                    setFragtNach(false);
                    setStatus("ruhe");
                  }}
                >
                  Ja, löschen
                </button>
                <button type="button" className="text-[#8a9bb0] hover:text-[#c9d4e4]" onClick={() => setFragtNach(false)}>
                  Abbrechen
                </button>
              </span>
            ) : (
              <button type="button" onClick={() => setFragtNach(true)} className="inline-flex items-center gap-1.5 text-[#8a9bb0] hover:text-[#c9d4e4]">
                <RotateCcw size={12} /> Lektion zurücksetzen
              </button>
            )}
          </div>
        )}
      </footer>
      {status === "gespeichert" && <span className="sr-only" role="status"><Check size={1} /> Gespeichert</span>}
    </div>
  );
}
