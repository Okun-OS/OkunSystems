"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { ArrowLeft, ArrowRight, BookOpenText, Check, CircleSlash, Clock, Loader2, RotateCcw, Target } from "lucide-react";

import { Textinhalt } from "@/components/akademie/textinhalt";
import type { Lektionsinhalt } from "@/lib/akademie/lernen/schema";
import { ENGINEVERSION } from "@/lib/akademie/lernen/versionen";

const laedt = () => (
  <div data-laedt className="flex h-[320px] items-center justify-center rounded-xl border border-[#1a2840] bg-[#0c1520]">
    <Loader2 size={20} className="animate-spin text-[#00b8ff] motion-reduce:animate-none" />
  </div>
);

// Jede Vorlage lädt ihren Code erst, wenn eine Lektion sie braucht.
const Werkbank = dynamic(() => import("./werkbank/Werkbank").then((m) => m.Werkbank), { loading: laedt });
const Studio = dynamic(() => import("./studio/Studio").then((m) => m.Studio), { loading: laedt });
const Buehne = dynamic(() => import("./buehne/Buehne").then((m) => m.Buehne), { loading: laedt });
const Pruefstand = dynamic(() => import("./pruefstand/Pruefstand").then((m) => m.Pruefstand), { loading: laedt });
const Explorer = dynamic(() => import("./explorer/Explorer").then((m) => m.Explorer), { loading: laedt });
const Vorlagenwerk = dynamic(() => import("./bibliothek/Vorlagenwerk").then((m) => m.Vorlagenwerk), { loading: laedt });
const Rechner = dynamic(() => import("./rechner/Rechner").then((m) => m.Rechner), { loading: laedt });
const Bewertungsmatrix = dynamic(() => import("./matrix/Bewertungsmatrix").then((m) => m.Bewertungsmatrix), { loading: laedt });
const Arbeitsmappe = dynamic(() => import("./mappe/Arbeitsmappe").then((m) => m.Arbeitsmappe), { loading: laedt });
const Szenario = dynamic(() => import("./szenario/Szenario").then((m) => m.Szenario), { loading: laedt });
const Datenlabor = dynamic(() => import("./datenlabor/Datenlabor").then((m) => m.Datenlabor), { loading: laedt });
const Testlabor = dynamic(() => import("./testlabor/Testlabor").then((m) => m.Testlabor), { loading: laedt });
const Datenbank = dynamic(() => import("./datenbank/Datenbank").then((m) => m.Datenbank), { loading: laedt });
const Vergleich = dynamic(() => import("./vergleich/Vergleich").then((m) => m.Vergleich), { loading: laedt });

const FORMAT: Record<Lektionsinhalt["template"], string> = {
  motion: "Animiertes Erklärvideo",
  "prompt-studio": "Interaktive Lernumgebung",
  "workflow-lab": "Interaktive Lernumgebung",
  "prompt-test": "Interaktive Lernumgebung",
  "llm-explorer": "Interaktive Lernumgebung",
  vorlagen: "Interaktive Lernumgebung",
  rechner: "Interaktive Lernumgebung",
  matrix: "Interaktive Lernumgebung",
  workspace: "Interaktive Lernumgebung",
  szenario: "Interaktive Lernumgebung",
  datenlabor: "Interaktive Lernumgebung",
  testlabor: "Interaktive Lernumgebung",
  datenbank: "Interaktive Lernumgebung",
  vergleich: "Interaktive Lernumgebung",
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
 * Der Stand, den der Server noch nicht bestätigt hat — im Speicher dieses Tabs.
 *
 * Gespeichert wird mit kurzer Wartezeit. Wer in dieser Zeit neu lädt, bekäme
 * vom Server die Seite mit dem Stand von vorher: Der Server hat sie schon
 * ausgeliefert, bevor die alte Seite sich verabschieden konnte. Deshalb liegt
 * der jüngste, noch unbestätigte Stand zusätzlich hier. Er wird beim Laden
 * einmal gelesen, hat Vorrang vor dem Stand des Servers und wird gelöscht,
 * sobald der Server ihn hat. Er verlässt den Tab nicht und endet mit ihm.
 */
const TABSPEICHER = "okun-lektion:";
const beimLaden = new Map<string, Gespeichert | null>();

function unbestaetigt(schluessel: string | undefined, engine: number): Gespeichert | null {
  if (!schluessel || typeof window === "undefined") return null;
  if (!beimLaden.has(schluessel)) {
    let wert: Gespeichert | null = null;
    try {
      const o = JSON.parse(window.sessionStorage.getItem(TABSPEICHER + schluessel) ?? "null") as { e?: unknown; d?: unknown } | null;
      // Nur, was dieselbe Engine geschrieben hat — ein Stand aus einer älteren Fassung der Seite wird nicht gedeutet.
      if (o && o.e === engine && o.d && typeof o.d === "object") wert = o.d as Gespeichert;
    } catch {
      wert = null;
    }
    beimLaden.set(schluessel, wert);
  }
  return beimLaden.get(schluessel) ?? null;
}

function merkeImTab(schluessel: string | undefined, engine: number, daten: Gespeichert) {
  if (!schluessel) return;
  try {
    window.sessionStorage.setItem(TABSPEICHER + schluessel, JSON.stringify({ e: engine, d: daten }));
  } catch {
    // Voll oder gesperrt: Dann bleibt es beim Speichern auf dem Server.
  }
}

function vergissImTab(schluessel: string | undefined) {
  if (!schluessel) return;
  beimLaden.set(schluessel, null);
  try {
    window.sessionStorage.removeItem(TABSPEICHER + schluessel);
  } catch {
    // nichts zu tun
  }
}

const keinAbo = () => () => {};

/**
 * Der Rahmen einer programmierten Lektion.
 *
 * Immer derselbe Weg: wozu, woran es hängt, wie es geht, selbst machen,
 * übertragen. Die Bühne in der Mitte ist je nach Vorlage eine Animation
 * oder eine Lernumgebung; alles darum ist für jede Lektion gleich.
 *
 * Nichts hier prüft oder benotet. Wer abschließt, sagt es selbst.
 */
export function Lernraum(eigenschaften: Eigenschaften) {
  const { merkschluessel, vorschau, lektion } = eigenschaften;
  // Auf dem Server und beim ersten Zeichnen gibt es keinen Tabspeicher; danach meldet React, was dort lag,
  // und der Rahmen beginnt mit diesem Stand neu.
  const entwurf = useSyncExternalStore(
    keinAbo,
    () => (vorschau ? null : unbestaetigt(merkschluessel, ENGINEVERSION[lektion.template])),
    () => null
  );
  return <Rahmen key={entwurf ? "tab" : "server"} {...eigenschaften} entwurf={entwurf} />;
}

type Eigenschaften = {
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
  /**
   * Wohin der letzte Stand geht, wenn die Seite verlassen wird — eine Adresse dieser Academy.
   * Ohne sie (Vorschau der Verwaltung) wird beim Verlassen über den gewöhnlichen Weg gespeichert.
   */
  sofortAdresse?: string;
};

function Rahmen({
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
  sofortAdresse,
  entwurf,
}: Eigenschaften & { entwurf: Gespeichert | null }) {
  const [start] = useState<Gespeichert>(
    () => (merkschluessel ? juengster.get(merkschluessel) : undefined) ?? entwurf ?? ((gespeichert && typeof gespeichert === "object" ? gespeichert : {}) as Gespeichert)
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
  // Beim Verlassen der Seite bricht der Browser gewöhnliche Anfragen ab. Ein „Beacon“ stellt er noch zu.
  const sendeBeimGehen = useRef<(daten: Gespeichert) => boolean>(() => false);
  useEffect(() => {
    sende.current = (daten) => (speichere ? speichere(fassung, ENGINEVERSION[lektion.template], daten).catch(() => false) : Promise.resolve(false));
    sendeBeimGehen.current = (daten) => {
      // Nur an die eigene Speicheradresse dieser Lektion — nie an etwas, das von außen hereingereicht wird.
      if (!speichere || !sofortAdresse || !sofortAdresse.startsWith("/api/akademie/lektionsstand/") || typeof navigator === "undefined" || !navigator.sendBeacon) return false;
      try {
        const koerper = JSON.stringify({ vorlage: lektion.template, fassung, engine: ENGINEVERSION[lektion.template], daten });
        return navigator.sendBeacon(sofortAdresse, new Blob([koerper], { type: "application/json" }));
      } catch {
        return false;
      }
    };
  }, [speichere, fassung, lektion.template, sofortAdresse]);

  const sichere = useCallback(
    (teil: Gespeichert) => {
      if (vorschau || !speichere) return;
      const daten: Gespeichert = { buehne: buehnenstand.current, ...teil };
      if (merkschluessel) juengster.set(merkschluessel, daten);
      merkeImTab(merkschluessel, ENGINEVERSION[lektion.template], daten);
      ausstehend.current = daten;
      if (uhr.current) clearTimeout(uhr.current);
      setStatus("speichert");
      uhr.current = setTimeout(async () => {
        uhr.current = null;
        const ok = await sende.current(daten);
        // Erst mit der Antwort gilt der Stand als angekommen. Wird die Seite vorher verlassen, bricht der
        // Browser die Anfrage ab — dann steht der Stand noch aus und geht beim Verlassen noch einmal hinaus.
        if (ok && ausstehend.current === daten) {
          ausstehend.current = null;
          vergissImTab(merkschluessel);
        }
        setStatus(ok ? "gespeichert" : "fehler");
      }, 1200);
    },
    [vorschau, speichere, merkschluessel, lektion.template]
  );

  // Begann der Rahmen mit einem Stand aus dem Tab, kennt der Server ihn womöglich noch nicht: nachreichen.
  useEffect(() => {
    if (!entwurf || vorschau) return;
    let aktuell = true;
    void sende.current(entwurf).then((ok) => {
      if (ok && aktuell && ausstehend.current === null) vergissImTab(merkschluessel);
    });
    return () => {
      aktuell = false;
    };
  }, [entwurf, vorschau, merkschluessel]);

  // Wer die Lektion verlässt, bevor die Wartezeit um ist, soll nichts verlieren: Der letzte Stand geht
  // sofort hinaus. Beim Wechsel auf eine andere Seite der Academy lebt die Seite weiter — da genügt der
  // gewöhnliche Weg. Wird der Tab geschlossen, neu geladen oder in den Hintergrund gelegt, geht der Stand
  // als Beacon hinaus; gelingt das nicht, bleibt der gewöhnliche Weg als Versuch.
  useEffect(() => {
    const sofort = (seiteGeht: boolean) => {
      if (uhr.current) clearTimeout(uhr.current);
      uhr.current = null;
      const daten = ausstehend.current;
      ausstehend.current = null;
      if (!daten) return;
      if (seiteGeht && sendeBeimGehen.current(daten)) return;
      void sende.current(daten);
    };
    const verborgen = () => {
      if (document.visibilityState === "hidden") sofort(true);
    };
    const geht = () => sofort(true);
    document.addEventListener("visibilitychange", verborgen);
    window.addEventListener("pagehide", geht);
    return () => {
      document.removeEventListener("visibilitychange", verborgen);
      window.removeEventListener("pagehide", geht);
      sofort(false);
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
    <div ref={kopf} className="scroll-mt-6" data-lektion={lektion.id} data-vorlage={lektion.template} data-speicherstand={status}>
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
            {lektion.template === "prompt-test" && (
              <Pruefstand key={runde} inhalt={lektion.content} gespeichert={buehnenanfang} onStand={aufBuehnenstand} selbstkontrolle={selbstkontrolle} titel={lektion.title} />
            )}
            {lektion.template === "llm-explorer" && <Explorer key={runde} inhalt={lektion.content} gespeichert={buehnenanfang} onStand={aufBuehnenstand} titel={lektion.title} />}
            {lektion.template === "vorlagen" && (
              <Vorlagenwerk key={runde} inhalt={lektion.content} gespeichert={buehnenanfang} onStand={aufBuehnenstand} titel={lektion.title} inBibliothek={vorschau ? undefined : inBibliothek} />
            )}
            {lektion.template === "rechner" && <Rechner key={runde} inhalt={lektion.content} gespeichert={buehnenanfang} onStand={aufBuehnenstand} titel={lektion.title} />}
            {lektion.template === "matrix" && <Bewertungsmatrix key={runde} inhalt={lektion.content} gespeichert={buehnenanfang} onStand={aufBuehnenstand} titel={lektion.title} />}
            {lektion.template === "workspace" && <Arbeitsmappe key={runde} inhalt={lektion.content} gespeichert={buehnenanfang} onStand={aufBuehnenstand} titel={lektion.title} />}
            {lektion.template === "szenario" && <Szenario key={runde} inhalt={lektion.content} gespeichert={buehnenanfang} onStand={aufBuehnenstand} titel={lektion.title} />}
            {lektion.template === "datenlabor" && <Datenlabor key={runde} inhalt={lektion.content} gespeichert={buehnenanfang} onStand={aufBuehnenstand} titel={lektion.title} />}
            {lektion.template === "testlabor" && <Testlabor key={runde} inhalt={lektion.content} gespeichert={buehnenanfang} onStand={aufBuehnenstand} titel={lektion.title} />}
            {lektion.template === "datenbank" && <Datenbank key={runde} inhalt={lektion.content} gespeichert={buehnenanfang} onStand={aufBuehnenstand} titel={lektion.title} />}
            {lektion.template === "vergleich" && <Vergleich key={runde} inhalt={lektion.content} gespeichert={buehnenanfang} onStand={aufBuehnenstand} titel={lektion.title} />}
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
                    vergissImTab(merkschluessel);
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
