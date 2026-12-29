"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  GripVertical,
  Lightbulb,
  Loader2,
  RotateCcw,
  X,
} from "lucide-react";

import type { Spielkarte, Verlaufsschritt } from "@/lib/akademie/spiele";
import type { Musterloesung } from "@/lib/akademie/uebung";

type Marken = Record<string, "richtig" | "falsch">;

type Auswertung = {
  punkte: number | null;
  bestanden: boolean;
  staerken: string[];
  luecken: string[];
  naechsterSchritt: string;
  marken: Marken;
  verlauf: Verlaufsschritt[];
};

const knopf =
  "inline-flex items-center gap-2 rounded-lg bg-[#00b8ff] px-5 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-[#33c7ff] disabled:opacity-50";
const nebenknopf =
  "inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3.5 py-2 text-xs text-[#c9d4e4] transition-colors hover:border-[#00b8ff]/60 hover:text-[#f0f0f0]";

function rand(marke: "richtig" | "falsch" | undefined, gewaehlt = false): string {
  if (marke === "richtig") return "border-[#3ddc97]/60 bg-[#3ddc97]/[0.05]";
  if (marke === "falsch") return "border-[#ff6b6b]/60 bg-[#ff6b6b]/[0.05]";
  return gewaehlt ? "border-[#00b8ff] bg-[#00b8ff]/[0.06]" : "border-[#1a2840] hover:border-[#2a3d5c]";
}

function Markenzeichen({ marke }: { marke: "richtig" | "falsch" | undefined }) {
  if (marke === "richtig") return <Check size={14} className="shrink-0 text-[#3ddc97]" aria-label="richtig" />;
  if (marke === "falsch") return <X size={14} className="shrink-0 text-[#ff6b6b]" aria-label="nicht richtig" />;
  return null;
}

type Teil<K> = {
  karte: K;
  marken: Marken;
  /** Solange ausgewertet wird oder ein Ergebnis steht, lässt sich nichts verändern. */
  fest: boolean;
  laeuft: boolean;
  schicke: (antwort: Record<string, unknown>) => void;
};

// ——— In die richtige Reihenfolge bringen ———

function Reihenfolge({ karte, marken, fest, laeuft, schicke }: Teil<Extract<Spielkarte, { art: "reihenfolge" }>>) {
  const [folge, setFolge] = useState(() => karte.elemente.map((e) => e.id));
  const [gezogen, setGezogen] = useState<string | null>(null);
  const text = (id: string) => karte.elemente.find((e) => e.id === id)?.text ?? "";

  const versetze = (von: number, nach: number) => {
    if (fest || nach < 0 || nach >= folge.length || von === nach) return;
    setFolge((alt) => {
      const neu = [...alt];
      const [x] = neu.splice(von, 1);
      neu.splice(nach, 0, x);
      return neu;
    });
  };

  return (
    <div>
      <p className="mb-3 text-[11px] text-[#5b6b7f]">
        Ziehen Sie die Schritte an ihre Stelle — oder nutzen Sie die Pfeile.
      </p>
      <ol className="space-y-1.5">
        {folge.map((id, i) => (
          <li
            key={id}
            draggable={!fest}
            onDragStart={(e) => {
              setGezogen(id);
              e.dataTransfer.effectAllowed = "move";
            }}
            onDragOver={(e) => {
              if (gezogen === null) return;
              e.preventDefault();
              const von = folge.indexOf(gezogen);
              if (von !== i) versetze(von, i);
            }}
            onDragEnd={() => setGezogen(null)}
            className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors motion-reduce:transition-none ${rand(
              marken[id],
              gezogen === id
            )} ${fest ? "" : "cursor-grab active:cursor-grabbing"}`}
          >
            <span className="w-5 shrink-0 text-center font-mono text-[11px] text-[#5b6b7f]">{i + 1}</span>
            {!fest && <GripVertical size={14} className="shrink-0 text-[#3a4b63]" aria-hidden />}
            <span className="min-w-0 flex-1 text-[13px] leading-snug text-[#c9d4e4]">{text(id)}</span>
            <Markenzeichen marke={marken[id]} />
            {!fest && (
              <span className="flex shrink-0">
                <button
                  type="button"
                  onClick={() => versetze(i, i - 1)}
                  disabled={i === 0}
                  aria-label={`„${text(id)}“ eine Stelle nach oben`}
                  className="rounded p-1.5 text-[#5b6b7f] hover:text-[#c9d4e4] disabled:opacity-30"
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => versetze(i, i + 1)}
                  disabled={i === folge.length - 1}
                  aria-label={`„${text(id)}“ eine Stelle nach unten`}
                  className="rounded p-1.5 text-[#5b6b7f] hover:text-[#c9d4e4] disabled:opacity-30"
                >
                  <ArrowDown size={14} />
                </button>
              </span>
            )}
          </li>
        ))}
      </ol>
      {!fest && (
        <button type="button" disabled={laeuft} onClick={() => schicke({ folge })} className={`${knopf} mt-4`}>
          Reihenfolge prüfen
        </button>
      )}
    </div>
  );
}

// ——— Zuordnen ———

function Zuordnung({ karte, marken, fest, laeuft, schicke }: Teil<Extract<Spielkarte, { art: "zuordnung" }>>) {
  const [zuordnung, setZuordnung] = useState<Record<string, string>>({});
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  const offen = karte.karten.filter((k) => zuordnung[k.id] === undefined);

  const lege = (fachId: string) => {
    if (fest || gewaehlt === null) return;
    setZuordnung((alt) => ({ ...alt, [gewaehlt]: fachId }));
    setGewaehlt(null);
  };
  const nimmZurueck = (kartenId: string) => {
    if (fest) return;
    setZuordnung((alt) => {
      const neu = { ...alt };
      delete neu[kartenId];
      return neu;
    });
  };

  return (
    <div>
      <p className="mb-3 text-[11px] text-[#5b6b7f]" aria-live="polite">
        {gewaehlt !== null
          ? "Jetzt das Fach wählen, in das die Karte gehört."
          : offen.length > 0
            ? "Wählen Sie eine Karte, dann das Fach. Eine abgelegte Karte lässt sich durch Antippen zurückholen."
            : "Alle Karten liegen. Antippen holt eine zurück."}
      </p>

      {offen.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {offen.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => setGewaehlt(gewaehlt === k.id ? null : k.id)}
              aria-pressed={gewaehlt === k.id}
              disabled={fest}
              className={`rounded-lg border px-3 py-2 text-left text-[12.5px] leading-snug text-[#c9d4e4] transition-colors motion-reduce:transition-none ${rand(
                undefined,
                gewaehlt === k.id
              )}`}
            >
              {k.text}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {karte.faecher.map((f) => {
          const drin = karte.karten.filter((k) => zuordnung[k.id] === f.id);
          return (
            <div
              key={f.id}
              className={`rounded-xl border p-3.5 transition-colors motion-reduce:transition-none ${
                gewaehlt !== null ? "border-[#00b8ff]/50" : "border-[#1a2840]"
              }`}
            >
              <button
                type="button"
                onClick={() => lege(f.id)}
                disabled={fest || gewaehlt === null}
                className="mb-2 block w-full rounded-md text-left disabled:cursor-default"
                aria-label={gewaehlt !== null ? `Karte in „${f.name}“ legen` : f.name}
              >
                <span className="block text-[13px] font-semibold text-[#f0f0f0]">{f.name}</span>
                {f.beschreibung && <span className="block text-[11.5px] leading-snug text-[#8a9bb0]">{f.beschreibung}</span>}
              </button>
              {drin.length === 0 ? (
                <p className="rounded-md border border-dashed border-[#1a2840] px-3 py-2.5 text-[11px] text-[#4a5568]">leer</p>
              ) : (
                <ul className="space-y-1.5">
                  {drin.map((k) => (
                    <li key={k.id}>
                      <button
                        type="button"
                        onClick={() => nimmZurueck(k.id)}
                        disabled={fest}
                        aria-label={fest ? k.text : `„${k.text}“ zurückholen`}
                        className={`flex w-full items-center gap-2 rounded-md border px-2.5 py-2 text-left text-[12px] leading-snug text-[#c9d4e4] ${rand(
                          marken[k.id]
                        )}`}
                      >
                        <span className="min-w-0 flex-1">{k.text}</span>
                        <Markenzeichen marke={marken[k.id]} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {!fest && (
        <button
          type="button"
          disabled={laeuft || offen.length > 0}
          onClick={() => schicke({ zuordnung })}
          className={`${knopf} mt-4`}
        >
          Zuordnung prüfen
        </button>
      )}
    </div>
  );
}

// ——— Fehler finden ———

function Fehlersuche({ karte, marken, fest, laeuft, schicke }: Teil<Extract<Spielkarte, { art: "fehlersuche" }>>) {
  const [markiert, setMarkiert] = useState<Set<string>>(new Set());
  const schalte = (id: string) => {
    if (fest) return;
    setMarkiert((alt) => {
      const neu = new Set(alt);
      if (neu.has(id)) neu.delete(id);
      else neu.add(id);
      return neu;
    });
  };

  return (
    <div>
      {karte.einleitung && (
        <p className="mb-3 whitespace-pre-wrap text-[13px] leading-relaxed text-[#8a9bb0]">{karte.einleitung}</p>
      )}
      <p className="mb-3 text-[11px] text-[#5b6b7f]" aria-live="polite">
        {karte.anzahl === 1 ? "Eine Stelle ist zu finden" : `${karte.anzahl} Stellen sind zu finden`} · {markiert.size} markiert
      </p>
      <ul className="space-y-1.5">
        {karte.zeilen.map((z, i) => (
          <li key={z.id}>
            <button
              type="button"
              onClick={() => schalte(z.id)}
              aria-pressed={markiert.has(z.id)}
              disabled={fest}
              className={`flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors motion-reduce:transition-none ${rand(
                marken[z.id],
                markiert.has(z.id)
              )}`}
            >
              <span className="w-5 shrink-0 pt-0.5 text-center font-mono text-[11px] text-[#5b6b7f]">{i + 1}</span>
              <span className="min-w-0 flex-1 whitespace-pre-wrap text-[13px] leading-relaxed text-[#c9d4e4]">{z.text}</span>
              <Markenzeichen marke={marken[z.id]} />
            </button>
          </li>
        ))}
      </ul>
      {!fest && (
        <button
          type="button"
          disabled={laeuft || markiert.size === 0}
          onClick={() => schicke({ markiert: [...markiert] })}
          className={`${knopf} mt-4`}
        >
          Markierung prüfen
        </button>
      )}
    </div>
  );
}

// ——— Entscheiden ———

function zahlText(wert: number, einheit: string): string {
  return `${wert.toLocaleString("de-DE", { maximumFractionDigits: 1 })}${einheit ? ` ${einheit}` : ""}`;
}

function Kennzahlen({
  kennzahlen,
  werte,
}: {
  kennzahlen: { name: string; start: number; einheit: string }[];
  werte: number[];
}) {
  if (kennzahlen.length === 0) return null;
  return (
    <dl className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
      {kennzahlen.map((k, i) => {
        const wert = werte[i] ?? k.start;
        const unterschied = wert - k.start;
        return (
          <div key={k.name} className="rounded-lg border border-[#1a2840] bg-[#080c14] px-3 py-2.5">
            <dt className="text-[10px] uppercase tracking-wider text-[#5b6b7f]">{k.name}</dt>
            <dd className="font-mono text-sm text-[#f0f0f0]">
              {zahlText(wert, k.einheit)}
              {unterschied !== 0 && (
                <span className="ml-2 text-[11px] text-[#8a9bb0]">
                  {unterschied > 0 ? "+" : "−"}
                  {zahlText(Math.abs(unterschied), "")}
                </span>
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function Entscheidung({
  karte,
  fest,
  schicke,
  aufgabeId,
  inPruefung,
  verlauf,
}: Teil<Extract<Spielkarte, { art: "entscheidung" }>> & {
  aufgabeId: string;
  inPruefung: boolean;
  verlauf: Verlaufsschritt[];
}) {
  const [wahl, setWahl] = useState<string[]>([]);
  const [folgen, setFolgen] = useState<{ folge: string; kennzahlen: number[] }[]>([]);
  const [wartet, setWartet] = useState(false);
  const [hinweis, setHinweis] = useState<string | null>(null);

  const runde = wahl.length;
  const letzteFolge = folgen[folgen.length - 1];
  const amEnde = runde >= karte.runden.length;
  // Beim Üben kommt die nächste Runde erst, wenn die Folge der letzten gelesen ist.
  const [gelesen, setGelesen] = useState(0);
  const zeigeFolge = !inPruefung && folgen.length > gelesen;

  async function entscheide(id: string) {
    if (fest || wartet) return;
    const neu = [...wahl, id];
    setHinweis(null);
    if (inPruefung) {
      setWahl(neu);
      return;
    }
    setWartet(true);
    try {
      const antwort = await fetch("/api/akademie/spielschritt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aufgabeId, wahl: neu }),
      });
      if (!antwort.ok) {
        setHinweis("Die Folge ließ sich nicht abrufen. Versuchen Sie es noch einmal.");
        return;
      }
      const daten = (await antwort.json()) as { folge: string; kennzahlen: number[] };
      setWahl(neu);
      setFolgen((alt) => [...alt, daten]);
    } catch {
      setHinweis("Keine Verbindung.");
    } finally {
      setWartet(false);
    }
  }

  // Nach dem Auswerten: der ganze Weg zum Nachlesen.
  if (fest && verlauf.length > 0) {
    return (
      <div>
        <Kennzahlen kennzahlen={karte.kennzahlen} werte={verlauf[verlauf.length - 1].kennzahlen} />
        <ol className="space-y-2.5">
          {verlauf.map((v, i) => (
            <li key={i} className="rounded-lg border border-[#1a2840] bg-[#080c14] p-3.5">
              <p className="mb-1 font-mono text-[10px] uppercase tracking-wider text-[#5b6b7f]">Runde {i + 1}</p>
              <p className="mb-2 text-[12.5px] leading-relaxed text-[#8a9bb0]">{v.lage}</p>
              <p className="mb-1 text-[12.5px] text-[#f0f0f0]">Ihre Wahl: {v.gewaehlt}</p>
              {v.folge && <p className="text-[12.5px] leading-relaxed text-[#c9d4e4]">{v.folge}</p>}
            </li>
          ))}
        </ol>
      </div>
    );
  }

  return (
    <div>
      <Kennzahlen kennzahlen={karte.kennzahlen} werte={letzteFolge?.kennzahlen ?? karte.kennzahlen.map((k) => k.start)} />

      {zeigeFolge && letzteFolge ? (
        <div className="rounded-lg border border-[#00b8ff]/30 bg-[#00b8ff]/[0.04] p-4" aria-live="polite">
          <p className="mb-1 font-mono text-[10px] uppercase tracking-wider text-[#5b6b7f]">Was daraus folgt</p>
          <p className="mb-3 whitespace-pre-wrap text-[13px] leading-relaxed text-[#c9d4e4]">
            {letzteFolge.folge || "Diese Entscheidung bleibt ohne besondere Folgen."}
          </p>
          {amEnde ? (
            <button type="button" disabled={fest} onClick={() => schicke({ wahl })} className={knopf}>
              Auswertung ansehen
            </button>
          ) : (
            <button type="button" onClick={() => setGelesen(folgen.length)} className={knopf}>
              Weiter zu Runde {runde + 1}
            </button>
          )}
        </div>
      ) : amEnde ? (
        <div>
          <p className="mb-3 text-[13px] text-[#8a9bb0]">Alle Runden sind entschieden.</p>
          <button type="button" disabled={fest} onClick={() => schicke({ wahl })} className={knopf}>
            {inPruefung ? "Antwort abgeben" : "Auswertung ansehen"}
          </button>
        </div>
      ) : (
        <div>
          <p className="mb-1 font-mono text-[10px] uppercase tracking-wider text-[#5b6b7f]">
            Runde {runde + 1} von {karte.runden.length}
          </p>
          <p className="mb-3 whitespace-pre-wrap text-[13px] leading-relaxed text-[#c9d4e4]">{karte.runden[runde].lage}</p>
          <ul className="space-y-1.5">
            {karte.runden[runde].optionen.map((o) => (
              <li key={o.id}>
                <button
                  type="button"
                  onClick={() => entscheide(o.id)}
                  disabled={fest || wartet}
                  className={`w-full rounded-lg border px-3.5 py-3 text-left text-[13px] leading-relaxed text-[#c9d4e4] transition-colors motion-reduce:transition-none disabled:opacity-60 ${rand(
                    undefined
                  )}`}
                >
                  {o.text}
                </button>
              </li>
            ))}
          </ul>
          {wartet && (
            <p className="mt-2 flex items-center gap-2 text-[11px] text-[#5b6b7f]">
              <Loader2 size={12} className="animate-spin motion-reduce:animate-none" /> Einen Moment …
            </p>
          )}
        </div>
      )}
      {hinweis && <p className="mt-2 text-xs text-[#ff6b6b]">{hinweis}</p>}
    </div>
  );
}

// ——— Prompt reparieren ———

function Reparatur({ karte, marken, fest, laeuft, schicke }: Teil<Extract<Spielkarte, { art: "prompt_reparatur" }>>) {
  const gruppe = useId();
  const [maengel, setMaengel] = useState<Set<string>>(new Set());
  const [fassung, setFassung] = useState<string | null>(null);
  const schalte = (id: string) =>
    setMaengel((alt) => {
      const neu = new Set(alt);
      if (neu.has(id)) neu.delete(id);
      else neu.add(id);
      return neu;
    });

  return (
    <div>
      <div className="mb-4 rounded-lg border border-[#12203a] bg-[#080c14] p-4">
        <p className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-[#5b6b7f]">Der Prompt</p>
        <p className="whitespace-pre-wrap font-mono text-[13px] leading-relaxed text-[#c9d4e4]">{karte.prompt}</p>
        {karte.ziel && (
          <p className="mt-3 border-t border-[#12203a] pt-3 text-[12.5px] leading-relaxed text-[#8a9bb0]">
            <span className="text-[#5b6b7f]">Gedacht war: </span>
            {karte.ziel}
          </p>
        )}
      </div>

      <fieldset className="mb-5">
        <legend className="mb-2 text-[13px] font-semibold text-[#f0f0f0]">
          1 · Was fehlt ihm?{" "}
          <span className="font-normal text-[#5b6b7f]">
            ({karte.anzahl === 1 ? "eine Schwäche trifft zu" : `${karte.anzahl} treffen zu`})
          </span>
        </legend>
        <div className="space-y-1.5">
          {karte.maengel.map((m) => (
            <label
              key={m.id}
              className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors motion-reduce:transition-none ${rand(
                marken[`m${m.id}`],
                maengel.has(m.id)
              )}`}
            >
              <input
                type="checkbox"
                checked={maengel.has(m.id)}
                onChange={() => schalte(m.id)}
                disabled={fest}
                className="accent-[#00b8ff]"
              />
              <span className="min-w-0 flex-1 text-[13px] leading-snug text-[#c9d4e4]">{m.text}</span>
              <Markenzeichen marke={marken[`m${m.id}`]} />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-[13px] font-semibold text-[#f0f0f0]">2 · Welche Fassung behebt es am besten?</legend>
        <div className="space-y-1.5">
          {karte.fassungen.map((f) => (
            <label
              key={f.id}
              className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-3 transition-colors motion-reduce:transition-none ${rand(
                marken[`f${f.id}`],
                fassung === f.id
              )}`}
            >
              <input
                type="radio"
                name={gruppe}
                checked={fassung === f.id}
                onChange={() => setFassung(f.id)}
                disabled={fest}
                className="mt-1 accent-[#00b8ff]"
              />
              <span className="min-w-0 flex-1 whitespace-pre-wrap font-mono text-[12.5px] leading-relaxed text-[#c9d4e4]">{f.text}</span>
              <Markenzeichen marke={marken[`f${f.id}`]} />
            </label>
          ))}
        </div>
      </fieldset>

      {!fest && (
        <button
          type="button"
          disabled={laeuft || maengel.size === 0 || fassung === null}
          onClick={() => schicke({ maengel: [...maengel], fassung })}
          className={`${knopf} mt-4`}
        >
          Antwort prüfen
        </button>
      )}
    </div>
  );
}

// ——— Der Rahmen ———

/**
 * Ein Spiel.
 *
 * Der Rahmen kümmert sich um das, was allen gemeinsam ist: einreichen,
 * Ergebnis zeigen, Lösung zeigen, noch einmal. Was gelegt, markiert oder
 * gewählt wird, weiß nur das einzelne Spiel.
 */
export function Spiel({
  aufgabeId,
  karte,
  schwelle,
  laufId,
  loesungAmAnfang,
}: {
  aufgabeId: string;
  karte: Spielkarte;
  schwelle: number;
  laufId: string | null;
  loesungAmAnfang: Musterloesung | null;
}) {
  const router = useRouter();
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [ergebnis, setErgebnis] = useState<Auswertung | null>(null);
  const [loesung, setLoesung] = useState<Musterloesung | null>(loesungAmAnfang);
  // Ein neuer Anlauf beginnt mit leeren Händen: Das Spiel wird neu aufgesetzt.
  const [anlauf, setAnlauf] = useState(0);
  const inPruefung = laufId !== null;

  async function schicke(antwort: Record<string, unknown>) {
    setFehler(null);
    setLaeuft(true);
    try {
      const res = await fetch("/api/akademie/uebung", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aufgabeId, antwort, ...(laufId ? { laufId } : {}) }),
      });
      const daten = await res.json();
      if (!res.ok) {
        setFehler(daten.error ?? "Das hat nicht geklappt.");
        return;
      }
      setErgebnis({
        punkte: daten.punkte,
        bestanden: daten.bestanden,
        staerken: daten.rueckmeldung?.staerken ?? [],
        luecken: daten.rueckmeldung?.luecken ?? [],
        naechsterSchritt: daten.rueckmeldung?.naechsterSchritt ?? "",
        marken: daten.marken ?? {},
        verlauf: daten.verlauf ?? [],
      });
      if (daten.loesung) setLoesung(daten.loesung);
      // In der Prüfung zählt die Seite mit; beim Üben stimmen danach Stufe
      // und Erfahrung in der Leiste, und was erreicht wurde, wird gewürdigt.
      if (laufId || daten.bestanden) router.refresh();
    } catch {
      setFehler("Keine Verbindung. Ihre Antwort steht noch da.");
    } finally {
      setLaeuft(false);
    }
  }

  const gemeinsam = {
    marken: ergebnis?.marken ?? {},
    fest: laeuft || ergebnis !== null,
    laeuft,
    schicke,
  };

  return (
    <div>
      <div key={anlauf}>
        {karte.art === "reihenfolge" && <Reihenfolge karte={karte} {...gemeinsam} />}
        {karte.art === "zuordnung" && <Zuordnung karte={karte} {...gemeinsam} />}
        {karte.art === "fehlersuche" && <Fehlersuche karte={karte} {...gemeinsam} />}
        {karte.art === "entscheidung" && (
          <Entscheidung
            karte={karte}
            {...gemeinsam}
            aufgabeId={aufgabeId}
            inPruefung={inPruefung}
            verlauf={ergebnis?.verlauf ?? []}
          />
        )}
        {karte.art === "prompt_reparatur" && <Reparatur karte={karte} {...gemeinsam} />}
      </div>

      {laeuft && (
        <p className="mt-3 flex items-center gap-2 text-xs text-[#5b6b7f]">
          <Loader2 size={13} className="animate-spin motion-reduce:animate-none" /> Wird ausgewertet …
        </p>
      )}
      {fehler && (
        <p role="alert" className="mt-3 text-xs text-[#ff6b6b]">
          {fehler}
        </p>
      )}

      {ergebnis && (
        <div className="mt-5 border-t border-[#12203a] pt-4" aria-live="polite">
          {inPruefung ? (
            <p className="flex items-center gap-2 text-sm text-[#8b9bb0]">
              <CheckCircle2 size={15} className="text-[#00b8ff]" /> Antwort gezählt.
            </p>
          ) : (
            <>
              {ergebnis.punkte !== null && (
                <p className="mb-2 flex items-center gap-2">
                  <span
                    className={`text-sm font-semibold ${
                      ergebnis.bestanden ? "text-[#3ddc97]" : ergebnis.punkte >= 50 ? "text-[#f5a524]" : "text-[#ff6b6b]"
                    }`}
                  >
                    {ergebnis.punkte} Punkte
                  </span>
                  {ergebnis.bestanden ? (
                    <CheckCircle2 size={14} className="text-[#3ddc97]" />
                  ) : (
                    <span className="text-[11px] text-[#5b6b7f]">bestanden ab {schwelle}</span>
                  )}
                </p>
              )}
              {ergebnis.staerken.length > 0 && (
                <ul className="mb-2 space-y-1">
                  {ergebnis.staerken.map((s, i) => (
                    <li key={i} className="text-[12.5px] leading-snug text-[#3ddc97]">
                      + {s}
                    </li>
                  ))}
                </ul>
              )}
              {ergebnis.luecken.length > 0 && (
                <ul className="mb-2 space-y-1">
                  {ergebnis.luecken.map((s, i) => (
                    <li key={i} className="text-[12.5px] leading-snug text-[#f5a524]">
                      − {s}
                    </li>
                  ))}
                </ul>
              )}
              {ergebnis.naechsterSchritt && (
                <p className="mb-3 text-[12.5px] leading-relaxed text-[#8a9bb0]">{ergebnis.naechsterSchritt}</p>
              )}
              <button
                type="button"
                onClick={() => {
                  setErgebnis(null);
                  setAnlauf((n) => n + 1);
                }}
                className={nebenknopf}
              >
                <RotateCcw size={13} /> {ergebnis.bestanden ? "Noch einmal spielen" : "Neuer Anlauf"}
              </button>
            </>
          )}
        </div>
      )}

      {loesung && !inPruefung && (
        <details className="mt-5 rounded-lg border border-[#1a2840] bg-[#080c14]">
          <summary className="flex cursor-pointer items-center gap-2 px-4 py-3 text-xs text-[#c9d4e4] hover:text-[#f0f0f0]">
            <Lightbulb size={14} className="text-[#00b8ff]" /> Musterlösung ansehen
          </summary>
          <div className="space-y-3 border-t border-[#12203a] px-4 py-3.5">
            {loesung.text && <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[#c9d4e4]">{loesung.text}</p>}
            {loesung.punkte.map((p, i) => (
              <div key={i}>
                <p className="text-[13px] font-semibold text-[#f0f0f0]">{p.titel}</p>
                {p.text && <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-[#8a9bb0]">{p.text}</p>}
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
