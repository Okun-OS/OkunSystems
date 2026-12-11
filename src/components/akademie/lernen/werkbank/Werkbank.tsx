"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronRight,
  CircleAlert,
  Download,
  Eye,
  EyeOff,
  FileText,
  LayoutList,
  Lightbulb,
  ListChecks,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Upload,
  Waypoints,
} from "lucide-react";

import type { WorkflowLabInhalt } from "@/lib/akademie/lernen/schema";
import {
  KNOTENNAME,
  alsDauer,
  alsExport,
  alsProzesskarte,
  ergebnisVon,
  fuehreAlleAus,
  fuehreAus,
  gleicheAb,
  leseImport,
  mitKante,
  mitKnoten,
  neueKennung,
  ohneKante,
  ohneKnoten,
  pruefeWorkflow,
  trifftZeitziel,
  zeitVon,
  type Knoten,
  type Knotenart,
  type Lauf,
  type Szenario,
  type Workflow,
} from "@/lib/akademie/lernen/workflow";

import { Flaeche, type Laufbild } from "./Flaeche";
import { Knotenformular } from "./Knotenformular";
import { Liste } from "./Liste";
import { Protokoll } from "./Protokoll";
import { Zeitbild, zieltext } from "./Zeitbild";
import { FARBE, SYMBOL, bewegungErlaubt } from "./optik";

type Ansicht = "auto" | "flaeche" | "liste";
type Stand = { v: 1; stufe: string; ablaeufe: Record<string, Workflow>; ansicht: Ansicht };

/** Einen gespeicherten Stand lesen — nur, was sich als Ablauf dieses Editors ausweist. */
function leseStand(roh: unknown, inhalt: WorkflowLabInhalt): Stand {
  const leer: Stand = { v: 1, stufe: inhalt.stufen[0].id, ablaeufe: {}, ansicht: "auto" };
  if (!roh || typeof roh !== "object") return leer;
  const o = roh as { stufe?: unknown; ablaeufe?: unknown; ansicht?: unknown };
  const ablaeufe: Record<string, Workflow> = {};
  if (o.ablaeufe && typeof o.ablaeufe === "object") {
    for (const s of inhalt.stufen) {
      const w = (o.ablaeufe as Record<string, unknown>)[s.id];
      if (!w || typeof w !== "object") continue;
      const gelesen = leseImport(JSON.stringify({ art: "okun-workflow", ...(w as object) }));
      if ("workflow" in gelesen) ablaeufe[s.id] = gelesen.workflow;
    }
  }
  return {
    v: 1,
    stufe: inhalt.stufen.some((s) => s.id === o.stufe) ? (o.stufe as string) : leer.stufe,
    ablaeufe,
    // Fläche oder Liste ist eine Frage des Geräts, nicht des Ablaufs: Wer am Rechner die Fläche
    // gewählt hat, soll am Handy nicht vor einer winzigen Fläche stehen.
    ansicht: "auto",
  };
}

const NEU: Record<Knotenart, Partial<Knoten>> = {
  trigger: {},
  transform: { titel: "Daten zuordnen", zuordnungen: [] },
  klassifikation: { titel: "Einordnen", zielfeld: "kategorie" },
  ki: { titel: "Neuer KI-Schritt" },
  bedingung: { titel: "Neue Bedingung" },
  aktion: { titel: "Neue Aktion" },
  freigabe: { titel: "Freigabe", wer: "" },
  fehler: { titel: "Fehler abfangen" },
};

type Wiedergabe = { lauf: Lauf; schritt: number; u: number; laeuft: boolean; schrittweise: boolean };

const T_KNOTEN = 430;
const T_KANTE = 540;

const knopf =
  "inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3 py-1.5 text-[12px] text-[#c9d4e4] transition-colors hover:border-[#00b8ff]/60 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none";

/**
 * Die Werkbank: ein Ablauf zum Bauen, Durchlaufen und Lesen.
 *
 * Stufe für Stufe kommt ein Gedanke dazu. Jede Stufe hat ihren eigenen
 * Ablauf; nichts, was jemand in einer Stufe baut, geht beim Wechsel
 * verloren. Alles läuft im Browser — kein Schritt verlässt die Seite.
 */
export function Werkbank({
  inhalt,
  gespeichert,
  onStand,
  selbstkontrolle,
  titel,
}: {
  inhalt: WorkflowLabInhalt;
  gespeichert: unknown;
  onStand: (daten: unknown) => void;
  selbstkontrolle: boolean;
  titel: string;
}) {
  const szenario: Szenario = useMemo(() => ({ felder: inhalt.felder, aktionen: inhalt.aktionen, schritte: inhalt.schritte }), [inhalt]);
  const [stand, setStand] = useState<Stand>(() => leseStand(gespeichert, inhalt));
  const [zeigtLoesung, setZeigtLoesung] = useState(false);
  const [auswahl, setAuswahl] = useState<{ art: "knoten" | "kante"; id: string } | null>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [fallId, setFallId] = useState<string | null>(null);
  const [wiedergabe, setWiedergabe] = useState<Wiedergabe | null>(null);
  const [matrix, setMatrix] = useState<{ laeufe: Lauf[]; schluessel: string } | null>(null);
  const [tippOffen, setTippOffen] = useState(false);
  const wurzel = useRef<HTMLDivElement | null>(null);
  const datei = useRef<HTMLInputElement | null>(null);
  const erster = useRef(true);

  const stufe = inhalt.stufen.find((s) => s.id === stand.stufe) ?? inhalt.stufen[0];
  const stufenindex = inhalt.stufen.indexOf(stufe);
  const eigener = stand.ablaeufe[stufe.id] ?? stufe.start;
  const workflow = zeigtLoesung ? stufe.aufloesung.workflow : eigener;
  // In der Reihenfolge der Stufe: Der erste Testfall ist der, mit dem ihr Auftrag beginnt.
  const faelle = stufe.testfaelle.map((id) => inhalt.testfaelle.find((t) => t.id === id)).filter((t): t is (typeof inhalt.testfaelle)[number] => Boolean(t));
  const fall = faelle.find((t) => t.id === fallId) ?? faelle[0];
  const frei = stufe.erweitert ?? stufe.palette.length >= 5;
  const befunde = useMemo(() => pruefeWorkflow(workflow, szenario), [workflow, szenario]);
  const fehler = befunde.filter((b) => b.art === "fehler");
  const schluessel = JSON.stringify(workflow);
  const matrixFrisch = matrix?.schluessel === schluessel;
  const abgleich = matrix && selbstkontrolle && stufe.erwartet.length > 0 ? gleicheAb(matrix.laeufe, stufe.erwartet) : null;
  const zeitziel = selbstkontrolle ? stufe.zeitziel : undefined;
  const zeitTrifft = matrix && zeitziel ? matrix.laeufe.every((l) => trifftZeitziel(l, zeitziel)) : null;
  const erreicht =
    Boolean(matrix && matrixFrisch && (abgleich !== null || zeitTrifft !== null) && (abgleich?.every((a) => a.trifft) ?? true) && (zeitTrifft ?? true)) && !zeigtLoesung;
  // Prozesskarte: Die Zeit des gewählten Testfalls steht immer da — sie ändert sich mit jeder Eingabe.
  const zeitlauf = stufe.zeiten && fall && fehler.length === 0 ? fuehreAus(workflow, fall, szenario) : null;

  // Speichern: nicht beim ersten Zeichnen, sondern wenn sich etwas geändert hat.
  useEffect(() => {
    if (erster.current) {
      erster.current = false;
      return;
    }
    onStand(stand);
  }, [stand, onStand]);

  const lauf = wiedergabe?.lauf;
  const laeuft = wiedergabe?.laeuft ?? false;
  useEffect(() => {
    if (!lauf || !laeuft) return;
    let bild = 0;
    let start: number | null = null;
    const n = lauf.schritte.length;
    const tick = (jetzt: number) => {
      if (start === null) start = jetzt;
      const vergangen = jetzt - start;
      const index = Math.min(n - 1, Math.floor(vergangen / (T_KNOTEN + T_KANTE)));
      const rest = vergangen - index * (T_KNOTEN + T_KANTE);
      const letzter = index >= n - 1;
      if (letzter && rest >= T_KNOTEN) {
        setWiedergabe((w) => (w ? { ...w, schritt: n - 1, u: 0, laeuft: false } : w));
        return;
      }
      const u = letzter || rest <= T_KNOTEN ? 0 : Math.min(1, (rest - T_KNOTEN) / T_KANTE);
      setWiedergabe((w) => (w ? { ...w, schritt: index, u } : w));
      bild = requestAnimationFrame(tick);
    };
    bild = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(bild);
  }, [lauf, laeuft]);

  const laufbild: Laufbild | null = useMemo(() => {
    if (!wiedergabe) return null;
    const { lauf: l, schritt, u } = wiedergabe;
    const bisher = l.schritte.slice(0, schritt + 1);
    const jetzt = l.schritte[schritt];
    const amEnde = !wiedergabe.laeuft && schritt === l.schritte.length - 1 && !wiedergabe.schrittweise;
    return {
      besucht: Object.fromEntries(bisher.map((s) => [s.knotenId, s.status])),
      aktiv: amEnde ? null : (jetzt?.knotenId ?? null),
      kanten: [...l.schritte.slice(0, schritt).map((s) => s.kanteId), u >= 1 ? jetzt?.kanteId : null].filter((k): k is string => Boolean(k)),
      paket: u > 0 && u < 1 && jetzt?.kanteId ? { kanteId: jetzt.kanteId, u } : null,
    };
  }, [wiedergabe]);

  function aendere(fn: (w: Workflow) => Workflow) {
    if (zeigtLoesung) return;
    setStand((s) => ({ ...s, ablaeufe: { ...s.ablaeufe, [stufe.id]: fn(s.ablaeufe[stufe.id] ?? stufe.start) } }));
    setWiedergabe(null);
  }

  function wechsle(id: string) {
    setStand((s) => ({ ...s, stufe: id }));
    setZeigtLoesung(false);
    setAuswahl(null);
    setMeldung(null);
    setFallId(null);
    setWiedergabe(null);
    setMatrix(null);
    setTippOffen(false);
  }

  function starte(schrittweise: boolean) {
    if (fehler.length > 0) {
      setMeldung(`So läuft der Ablauf noch nicht: ${fehler[0].text}`);
      return;
    }
    if (!fall) return;
    setMeldung(null);
    const neu = fuehreAus(workflow, fall, szenario);
    const film = !schrittweise && bewegungErlaubt(wurzel.current);
    // Was jetzt passiert, passiert auf der Fläche — sie soll zu sehen sein.
    wurzel.current?.querySelector("[data-ablauf]")?.scrollIntoView({ block: "nearest", behavior: film ? "smooth" : "auto" });
    setWiedergabe({ lauf: neu, schritt: film || schrittweise ? 0 : neu.schritte.length - 1, u: 0, laeuft: film, schrittweise });
  }

  function pruefeAlle() {
    if (fehler.length > 0) {
      setMeldung(`So läuft der Ablauf noch nicht: ${fehler[0].text}`);
      return;
    }
    setMeldung(null);
    setMatrix({ laeufe: fuehreAlleAus(workflow, faelle, szenario), schluessel });
  }

  function fuegeHinzu(art: Knotenart) {
    const id = neueKennung(eigener, art);
    const unten = Math.max(0, ...eigener.knoten.map((k) => k.y));
    const neben = eigener.knoten.filter((k) => k.y === unten).length;
    aendere((w) => ({ ...w, knoten: [...w.knoten, { id, art, titel: KNOTENNAME[art], x: 60 + ((neben * 30) % 240), y: Math.min(1300, unten + 120), ...NEU[art] }] }));
    setAuswahl({ art: "knoten", id });
  }

  function exportiere() {
    const blob = new Blob([alsExport(workflow, `${titel} · ${stufe.titel}`)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ablauf-${stufe.id}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function exportiereKarte() {
    if (!zeitlauf) {
      setMeldung("Die Prozesskarte entsteht aus einem Lauf — der Ablauf ist noch nicht lauffähig.");
      return;
    }
    const blob = new Blob([alsProzesskarte(zeitlauf, `${titel} · ${stufe.titel}`, stufe.vergleich)], { type: "text/markdown;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `prozesskarte-${stufe.id}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function importiere(f: File | undefined) {
    if (!f) return;
    if (f.size > 200_000) {
      setMeldung("Die Datei ist zu groß für einen Ablauf.");
      return;
    }
    const gelesen = leseImport(await f.text());
    if ("fehler" in gelesen) setMeldung(`Import nicht möglich: ${gelesen.fehler}`);
    else {
      aendere(() => gelesen.workflow);
      setMeldung(null);
      setAuswahl(null);
    }
  }

  const gewaehlt = auswahl?.art === "knoten" ? workflow.knoten.find((k) => k.id === auswahl.id) : undefined;
  const flaecheKlasse = stand.ansicht === "liste" ? "hidden" : stand.ansicht === "flaeche" ? "block" : "hidden md:block";
  const listeKlasse = stand.ansicht === "flaeche" ? "hidden" : stand.ansicht === "liste" ? "block" : "block md:hidden";
  const aktionsname = (key: string) =>
    ({ fehler: "Fehler", abgefangen: "Fehler abgefangen", wartet: "wartet auf Freigabe", nichts: "nichts ausgelöst", schon_erledigt: "schon erledigt", doppelt: "doppelt ausgeführt" })[key] ??
    szenario.aktionen.find((a) => a.key === key)?.label ??
    key;

  return (
    <div ref={wurzel}>
      {/* ——— Stufen ——— */}
      <nav aria-label="Stufen der Werkbank" className="mb-5 flex gap-1.5 overflow-x-auto pb-1">
        {inhalt.stufen.map((s, i) => {
          const aktiv = s.id === stufe.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => wechsle(s.id)}
              aria-current={aktiv ? "step" : undefined}
              className={`flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-left transition-colors motion-reduce:transition-none ${
                aktiv ? "border-[#00b8ff]/60 bg-[#00b8ff]/[0.07]" : "border-[#1a2840] hover:border-[#33496b]"
              }`}
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] ${aktiv ? "bg-[#00b8ff] text-black" : "border border-[#33496b] text-[#8a9bb0]"}`}
              >
                {aktiv && erreicht ? <Check size={11} /> : i + 1}
              </span>
              <span className={`text-[12.5px] ${aktiv ? "font-semibold text-[#f0f0f0]" : "text-[#8a9bb0]"}`}>{s.titel}</span>
            </button>
          );
        })}
      </nav>

      {/* ——— Worum es in dieser Stufe geht ——— */}
      <div key={stufe.id} className="ak-auf mb-5 grid gap-3 lg:grid-cols-[1.15fr_1fr]">
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
          <p className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.22em] text-[#7b8da5]">
            Stufe {stufenindex + 1} von {inhalt.stufen.length}
          </p>
          <h3 className="mb-2 text-[17px] font-semibold text-[#f0f0f0]">{stufe.titel}</h3>
          <p className="text-[13.5px] leading-relaxed text-[#c9d4e4]">{stufe.einfuehrung}</p>
        </div>
        <div className="rounded-xl border border-[#00b8ff]/30 bg-[#00b8ff]/[0.04] p-5">
          <p className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.22em] text-[#00b8ff]">Dein Auftrag</p>
          <p className="text-[13.5px] leading-relaxed text-[#e6eef8]">{stufe.auftrag}</p>
          {stufe.tipp && (
            <div className="mt-3">
              <button type="button" onClick={() => setTippOffen((o) => !o)} aria-expanded={tippOffen} className="inline-flex items-center gap-1.5 text-[12px] text-[#8a9bb0] hover:text-[#c9d4e4]">
                <Lightbulb size={12} /> {tippOffen ? "Tipp ausblenden" : "Ein Tipp"}
              </button>
              {tippOffen && <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8a9bb0]">{stufe.tipp}</p>}
            </div>
          )}
        </div>
      </div>

      {/* ——— Werkzeugleiste ——— */}
      <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
        {!zeigtLoesung &&
          stufe.palette.map((art) => {
            const Symbol = SYMBOL[art];
            return (
              <button key={art} type="button" onClick={() => fuegeHinzu(art)} className={knopf}>
                <Plus size={12} />
                <Symbol size={12} style={{ color: FARBE[art] }} aria-hidden />
                {KNOTENNAME[art]}
              </button>
            );
          })}
        <span className="flex-1" />
        <div className="flex rounded-lg border border-[#1a2840] p-0.5" role="group" aria-label="Ansicht">
          {(
            [
              ["flaeche", "Fläche", Waypoints],
              ["liste", "Liste", LayoutList],
            ] as const
          ).map(([wert, name, Symbol]) => {
            const an = stand.ansicht === wert;
            return (
              <button
                key={wert}
                type="button"
                aria-pressed={an}
                onClick={() => setStand((s) => ({ ...s, ansicht: s.ansicht === wert ? "auto" : wert }))}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] ${an ? "bg-[#12203a] text-[#f0f0f0]" : "text-[#8a9bb0] hover:text-[#c9d4e4]"}`}
              >
                <Symbol size={12} /> {name}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={exportiere} className={knopf} title="Den Ablauf als Datei sichern">
          <Download size={12} /> Export
        </button>
        {stufe.zeiten && (
          <button type="button" onClick={exportiereKarte} className={knopf} title="Schritte und Zeiten als Text sichern (Markdown)">
            <FileText size={12} /> Prozesskarte
          </button>
        )}
        {!zeigtLoesung && (
          <>
            <button type="button" onClick={() => datei.current?.click()} className={knopf} title="Einen exportierten Ablauf laden">
              <Upload size={12} /> Import
            </button>
            <input ref={datei} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { void importiere(e.target.files?.[0]); e.target.value = ""; }} />
            <button
              type="button"
              onClick={() => {
                aendere(() => stufe.start);
                setAuswahl(null);
                setMatrix(null);
                setMeldung(null);
              }}
              className={knopf}
              title="Diese Stufe auf den Anfang zurücksetzen"
            >
              <RotateCcw size={12} /> Zurücksetzen
            </button>
          </>
        )}
      </div>

      {zeigtLoesung && (
        <p className="mb-2.5 flex flex-wrap items-center gap-2 rounded-lg border border-[#f5a524]/40 bg-[#f5a524]/[0.06] px-3 py-2 text-[12.5px] text-[#f5c46b]">
          <Eye size={13} /> Du siehst die Auflösung. Dein eigener Ablauf ist unverändert.
          <button type="button" onClick={() => { setZeigtLoesung(false); setWiedergabe(null); setMatrix(null); }} className="ml-auto underline underline-offset-2 hover:text-[#ffd98f]">
            Zurück zu meinem Ablauf
          </button>
        </p>
      )}

      {meldung && (
        <p role="alert" className="mb-2.5 flex items-start gap-2 rounded-lg border border-[#ff6b6b]/40 bg-[#ff6b6b]/[0.06] px-3 py-2 text-[12.5px] leading-relaxed text-[#ff9c9c]">
          <CircleAlert size={14} className="mt-0.5 shrink-0" /> {meldung}
        </p>
      )}

      {/* ——— Laufen lassen: über der Fläche, damit man sieht, was passiert ——— */}
      <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-[#1a2840] bg-[#0c1520] px-3.5 py-2.5">
        <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#7b8da5]" id="wb-testfall">
          Testfall
        </span>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-labelledby="wb-testfall">
          {faelle.map((t) => {
            const an = t.id === fall?.id;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={an}
                title={t.beschreibung}
                onClick={() => {
                  setFallId(t.id);
                  setWiedergabe(null);
                }}
                className={`rounded-full border px-3 py-1 text-[12px] transition-colors motion-reduce:transition-none ${an ? "border-[#00b8ff] bg-[#00b8ff]/10 text-[#f0f0f0]" : "border-[#1a2840] text-[#8a9bb0] hover:border-[#33496b]"}`}
              >
                {t.titel}
              </button>
            );
          })}
        </div>
        <span className="flex-1" />
        {wiedergabe && !laeuft && (
          <button type="button" onClick={() => setWiedergabe(null)} className="text-[12px] text-[#8a9bb0] hover:text-[#c9d4e4]">
            Lauf ausblenden
          </button>
        )}
        {wiedergabe?.schrittweise && wiedergabe.schritt < wiedergabe.lauf.schritte.length - 1 ? (
          <button type="button" onClick={() => setWiedergabe((w) => (w ? { ...w, schritt: w.schritt + 1 } : w))} className={knopf}>
            <ChevronRight size={13} /> Nächster Schritt
          </button>
        ) : (
          <button type="button" onClick={() => starte(true)} disabled={laeuft} className={knopf}>
            <SkipForward size={13} /> Schritt für Schritt
          </button>
        )}
        <button type="button" onClick={() => starte(false)} disabled={laeuft} className="inline-flex items-center gap-2 rounded-lg bg-[#00b8ff] px-4 py-1.5 text-[13px] font-semibold text-black hover:bg-[#33c7ff] disabled:opacity-60">
          <Play size={14} /> Ausführen
        </button>
      </div>

      {/* ——— Fläche oder Liste ——— */}
      <div className={flaecheKlasse} data-ablauf>
        <Flaeche
          workflow={workflow}
          szenario={szenario}
          auswahl={auswahl}
          nurLesen={zeigtLoesung}
          zeiten={stufe.zeiten}
          laufbild={laufbild}
          onAuswahl={setAuswahl}
          onBewege={(id, x, y) => aendere((w) => mitKnoten(w, id, { x, y }))}
          onVerbinde={(von, ausgang, nach) => aendere((w) => mitKante(w, von, ausgang, nach))}
          onLoeseKante={(id) => {
            aendere((w) => ohneKante(w, id));
            setAuswahl(null);
          }}
          onMeldung={setMeldung}
        />
      </div>
      <div className={listeKlasse}>
        <Liste
          workflow={workflow}
          szenario={szenario}
          nurLesen={zeigtLoesung}
          erweitert={frei}
          zeiten={stufe.zeiten}
          laufbild={laufbild}
          onAendere={(id, teil) => aendere((w) => mitKnoten(w, id, teil))}
          onEntferne={(id) => aendere((w) => ohneKnoten(w, id))}
          onVerbinde={(von, ausgang, nach) => aendere((w) => mitKante(w, von, ausgang, nach))}
          onLoese={(von, ausgang) => aendere((w) => ({ ...w, kanten: w.kanten.filter((k) => !(k.von === von && k.ausgang === ausgang)) }))}
          onMeldung={setMeldung}
        />
      </div>

      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#7b8da5]">
        {fehler.length === 0 ? (
          <span className="inline-flex items-center gap-1 text-[#3ddc97]/80">
            <Check size={11} /> Der Ablauf ist lauffähig
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[#f5a524]">
            <CircleAlert size={11} /> {fehler[0].text}
          </span>
        )}
        {befunde.filter((b) => b.art === "hinweis").slice(0, 1).map((b) => (
          <span key={b.text}>{b.text}</span>
        ))}
        <span className={`ml-auto ${flaecheKlasse === "hidden" ? "hidden" : "hidden md:inline"}`}>Ausgang anklicken, dann Ziel · Alt + Pfeiltasten verschieben · Entf löst eine Verbindung</span>
      </p>

      {/* ——— Einstellen und Laufen lassen ——— */}
      <div className="mt-5 grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <section className={`rounded-xl border border-[#1a2840] bg-[#0c1520] p-5 ${flaecheKlasse === "hidden" ? "hidden" : stand.ansicht === "auto" ? "hidden md:block" : ""}`} aria-label="Schritt einstellen">
          <h4 className="mb-3 text-[13px] font-semibold text-[#f0f0f0]">Schritt einstellen</h4>
          {gewaehlt ? (
            <Knotenformular
              key={gewaehlt.id}
              knoten={gewaehlt}
              szenario={szenario}
              erweitert={frei}
              zeiten={stufe.zeiten}
              nurLesen={zeigtLoesung}
              onAendere={(teil) => aendere((w) => mitKnoten(w, gewaehlt.id, teil))}
              onEntferne={
                gewaehlt.art === "trigger" || zeigtLoesung
                  ? null
                  : () => {
                      aendere((w) => ohneKnoten(w, gewaehlt.id));
                      setAuswahl(null);
                    }
              }
            />
          ) : (
            <p className="text-[12.5px] leading-relaxed text-[#8a9bb0]">Wähle auf der Fläche einen Schritt aus. Hier erscheint, was er tut und was sich daran einstellen lässt.</p>
          )}
        </section>

        <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Protokoll des Laufs">
          <h4 className="mb-1 text-[13px] font-semibold text-[#f0f0f0]">Protokoll</h4>
          {fall?.beschreibung && (
            <p className="mb-3 text-[12.5px] leading-relaxed text-[#8a9bb0]">
              <span className="text-[#c9d4e4]">{fall.titel}:</span> {fall.beschreibung}
            </p>
          )}
          {wiedergabe ? (
            <Protokoll
              lauf={wiedergabe.lauf}
              bis={wiedergabe.schritt}
              szenario={szenario}
              fertig={!wiedergabe.laeuft && wiedergabe.schritt === wiedergabe.lauf.schritte.length - 1}
              zeiten={stufe.zeiten}
            />
          ) : (
            <p className="text-[12.5px] leading-relaxed text-[#8a9bb0]">
              Nach „Ausführen“ steht hier je Schritt, was er getan hat, warum — und was danach im Datenpaket steht.
            </p>
          )}
        </section>
      </div>

      {stufe.zeiten && (
        <Zeitbild
          eigene={zeitlauf ? zeitVon(zeitlauf) : null}
          name={zeigtLoesung ? "Auflösung" : "Dein Ablauf"}
          vergleich={stufe.vergleich}
          ziel={zeitziel}
          zielErreicht={Boolean(zeitziel && zeitlauf && trifftZeitziel(zeitlauf, zeitziel)) && !zeigtLoesung}
        />
      )}

      {/* ——— Alle Testfälle und die Auflösung ——— */}
      <section className="mt-4 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Alle Testfälle">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h4 className="text-[13px] font-semibold text-[#f0f0f0]">Alle Testfälle dieser Stufe</h4>
          <button type="button" onClick={pruefeAlle} className={knopf}>
            <ListChecks size={13} /> {matrix ? "Neu prüfen" : "Alle prüfen"}
          </button>
          <button
            type="button"
            onClick={() => {
              setZeigtLoesung((z) => !z);
              setWiedergabe(null);
              setMatrix(null);
              setAuswahl(null);
            }}
            className={`${knopf} ml-auto`}
            aria-pressed={zeigtLoesung}
          >
            {zeigtLoesung ? <EyeOff size={13} /> : <Eye size={13} />} {zeigtLoesung ? "Auflösung ausblenden" : "Mit der Auflösung vergleichen"}
          </button>
        </div>

        {matrix ? (
          <div className={`overflow-x-auto ${matrixFrisch ? "" : "opacity-50"}`}>
            <table className="w-full min-w-[460px] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-[#12203a] font-mono text-[9px] uppercase tracking-[0.18em] text-[#7b8da5]">
                  <th className="py-1.5 pr-3 font-normal">Testfall</th>
                  <th className="py-1.5 pr-3 font-normal">Ergebnis</th>
                  <th className="py-1.5 pr-3 font-normal">{stufe.zeiten ? "Zeit" : "Weg"}</th>
                  {abgleich && <th className="py-1.5 font-normal">Auftrag</th>}
                </tr>
              </thead>
              <tbody>
                {matrix.laeufe.map((l) => {
                  const t = faelle.find((x) => x.id === l.testfallId);
                  const erg = ergebnisVon(l);
                  const ab = abgleich?.find((a) => a.testfall === l.testfallId);
                  const schlecht = erg === "fehler" || erg === "doppelt";
                  const zeit = zeitVon(l);
                  return (
                    <tr key={l.testfallId} className="border-b border-[#12203a] last:border-0">
                      <td className="py-2 pr-3 text-[#c9d4e4]">
                        <button
                          type="button"
                          className="text-left underline decoration-[#33496b] underline-offset-2 hover:decoration-[#00b8ff]"
                          onClick={() => {
                            setFallId(l.testfallId);
                            setWiedergabe({ lauf: l, schritt: l.schritte.length - 1, u: 0, laeuft: false, schrittweise: false });
                          }}
                        >
                          {t?.titel ?? l.testfallId}
                        </button>
                      </td>
                      <td className={`py-2 pr-3 ${schlecht ? "text-[#ff9c9c]" : "text-[#f0f0f0]"}`}>
                        {aktionsname(erg)}
                        {schlecht && (
                          <span className="block text-[11.5px] text-[#ff9c9c]/80">
                            {erg === "doppelt" ? "Jeder Versuch ohne Bestätigung hat trotzdem angelegt." : l.schritte.at(-1)?.meldung}
                          </span>
                        )}
                      </td>
                      <td className="py-2 pr-3 font-mono text-[10.5px] text-[#8a9bb0]">
                        {stufe.zeiten ? (
                          <>
                            {alsDauer(zeit.gesamt)} · davon {alsDauer(zeit.aktiv)} Arbeit
                            {zeitziel && (
                              <span className={`block ${trifftZeitziel(l, zeitziel) ? "text-[#3ddc97]" : "text-[#f5a524]"}`}>
                                {trifftZeitziel(l, zeitziel) ? "Zeitziel erreicht" : `Ziel: ${zieltext(zeitziel)}`}
                              </span>
                            )}
                          </>
                        ) : (
                          <>
                            {l.schritte.length} Schritte · {l.dauerMs} ms
                          </>
                        )}
                      </td>
                      {abgleich && (
                        <td className="py-2">
                          {ab ? (
                            ab.trifft ? (
                              <span className="inline-flex items-center gap-1 text-[#3ddc97]">
                                <Check size={13} /> erreicht
                              </span>
                            ) : (
                              <span className="text-[#f5a524]">
                                erwartet: {aktionsname(ab.erwartet)}
                                {ab.daten ? ` · ${szenario.felder.find((f) => f.key === ab.daten?.feld)?.label ?? ab.daten.feld}: ${ab.daten.wert}` : ""}
                              </span>
                            )
                          ) : (
                            <span className="text-[#7b8da5]">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!matrixFrisch && <p className="mt-2 text-[11.5px] text-[#8a9bb0]">Der Ablauf hat sich seitdem geändert — „Neu prüfen“ zeigt den aktuellen Stand.</p>}
            {matrixFrisch && <p className="mt-2 text-[11px] text-[#7b8da5]">Ein Klick auf einen Testfall zeigt seinen Weg auf der Fläche und im Protokoll.</p>}
          </div>
        ) : (
          <p className="text-[12.5px] leading-relaxed text-[#8a9bb0]">
            „Alle prüfen“ schickt jeden Testfall dieser Stufe nacheinander durch den Ablauf und zeigt, wo er landet. Eine Dublette fällt nur auf, wenn ihr Original vorher durchgelaufen ist.
          </p>
        )}

        {zeigtLoesung && (
          <div className="ak-auf mt-4 border-t border-[#12203a] pt-4">
            <p className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.22em] text-[#f5a524]">Auflösung</p>
            <p className="max-w-[72ch] whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#c9d4e4]">{stufe.aufloesung.text}</p>
          </div>
        )}
      </section>

      {stufenindex < inhalt.stufen.length - 1 && (
        <div className="mt-4 flex justify-end">
          <button type="button" onClick={() => wechsle(inhalt.stufen[stufenindex + 1].id)} className="inline-flex items-center gap-1.5 rounded-lg border border-[#00b8ff]/40 px-4 py-2 text-[13px] text-[#00b8ff] hover:bg-[#00b8ff]/[0.07]">
            Weiter: {inhalt.stufen[stufenindex + 1].titel} <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
