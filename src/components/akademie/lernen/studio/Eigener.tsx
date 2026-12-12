"use client";

import { useState } from "react";
import { Check, CircleAlert, Copy, Download, FileJson, Info, Library, RotateCcw, Save, Trash2 } from "lucide-react";

import {
  FASSUNGEN_MAX,
  alsJson,
  alsMarkdown,
  mitFassung,
  pruefePrompt,
  setzeZusammen,
  unterschied,
  variablenIn,
  woerter,
  type Bausteinstand,
  type Fassung,
} from "@/lib/akademie/lernen/prompt";
import type { PromptStudioInhalt } from "@/lib/akademie/lernen/schema";

import { Auftragstext, farbeVon, kopiere, ladeHerunter } from "./teile";

export type EigenerStand = { titel: string; stand: Bausteinstand; variablen: Record<string, string>; fassungen: Fassung[] };

const knopf =
  "inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3 py-1.5 text-[12px] text-[#c9d4e4] transition-colors hover:border-[#00b8ff]/60 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none";

const UNTERSCHIED = { gleich: "unverändert", neu: "neu", entfernt: "entfernt", geaendert: "geändert" } as const;

/**
 * Der eigene Prompt.
 *
 * Sechs Felder, Platzhalter, Fassungen, Export. Was es hier nicht gibt: eine
 * Antwort. Dieses Studio führt nichts aus — und sagt das, statt eine
 * vorbereitete Ausgabe als Ergebnis des eigenen Prompts auszugeben.
 */
export function Eigener({
  inhalt,
  eigener,
  onAendere,
  inBibliothek,
}: {
  inhalt: PromptStudioInhalt;
  eigener: EigenerStand;
  onAendere: (neu: EigenerStand) => void;
  inBibliothek?: (titel: string, text: string) => Promise<{ ok: boolean; hinweis: string }>;
}) {
  const { bausteine } = inhalt;
  const [meldung, setMeldung] = useState<{ gut: boolean; text: string } | null>(null);
  const [vergleichMit, setVergleichMit] = useState<string | null>(null);
  const [beschaeftigt, setBeschaeftigt] = useState(false);

  const gesetzt = setzeZusammen(bausteine, eigener.stand, eigener.variablen);
  const hinweise = pruefePrompt(bausteine, eigener.stand, eigener.variablen);
  const namen = variablenIn(bausteine, eigener.stand);
  const titel = eigener.titel.trim() || "Mein Prompt";
  const leer = gesetzt.teile.length === 0;
  const andere = eigener.fassungen.find((f) => f.id === vergleichMit);
  const diff = andere ? unterschied(bausteine, andere.stand, eigener.stand) : null;

  const sag = (gut: boolean, text: string) => {
    setMeldung({ gut, text });
    setTimeout(() => setMeldung(null), 4200);
  };
  const setze = (key: string, teil: Partial<{ an: boolean; text: string }>) =>
    onAendere({ ...eigener, stand: { ...eigener.stand, [key]: { ...(eigener.stand[key] ?? { an: false, text: "" }), ...teil } } });

  return (
    <div>
      <div className="mb-4 grid gap-3 lg:grid-cols-2">
        <p className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-4 text-[13px] leading-relaxed text-[#c9d4e4]">{inhalt.eigener.anleitung}</p>
        <p className="flex items-start gap-2.5 rounded-xl border border-[#f5a524]/30 bg-[#f5a524]/[0.05] p-4 text-[13px] leading-relaxed text-[#f5c46b]">
          <Info size={15} className="mt-0.5 shrink-0" /> {inhalt.eigener.grenzen}
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.05fr_1fr]">
        {/* ——— Schreiben ——— */}
        <section aria-label="Bausteine schreiben" className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="ep-titel" className="sr-only">
              Name des Prompts
            </label>
            <input
              id="ep-titel"
              value={eigener.titel}
              maxLength={120}
              placeholder="Name deines Prompts"
              onChange={(e) => onAendere({ ...eigener, titel: e.target.value })}
              className="min-w-0 flex-1 rounded-lg border border-[#1a2840] bg-[#0c1520] px-3 py-2 text-[14px] font-semibold text-[#f0f0f0] placeholder-[#7b8da5] focus:border-[#00b8ff] focus:outline-none"
            />
            <button
              type="button"
              className={knopf}
              onClick={() =>
                onAendere({
                  ...eigener,
                  titel: eigener.titel || inhalt.fall.titel,
                  stand: Object.fromEntries(bausteine.map((b) => [b.key, { an: Boolean(inhalt.fall.texte[b.key]), text: inhalt.fall.texte[b.key] ?? "" }])),
                  variablen: { ...Object.fromEntries(inhalt.fall.variablen.map((v) => [v.name, v.wert])), ...eigener.variablen },
                })
              }
              title="Die Bausteine des Praxisfalls als Ausgangspunkt laden"
            >
              Praxisfall als Vorlage
            </button>
          </div>

          {bausteine.map((b) => {
            const s = eigener.stand[b.key] ?? { an: false, text: "" };
            const farbe = farbeVon(bausteine, b.key);
            const feldId = `ep-${b.key}`;
            return (
              <div key={b.key} className="relative rounded-xl border bg-[#0c1520] p-3.5 pl-5" style={{ borderColor: s.an && s.text.trim() ? `${farbe}55` : "#1a2840" }}>
                <span className="absolute left-0 top-3 h-[calc(100%-24px)] w-[3px] rounded-r" style={{ background: s.an ? farbe : "#1f3252" }} aria-hidden />
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <label htmlFor={feldId} className="min-w-0">
                    <span className="text-[13.5px] font-semibold" style={{ color: farbe }}>
                      {b.label}
                    </span>
                    <span className="ml-2 text-[11.5px] text-[#8a9bb0]">{b.leitfrage}</span>
                  </label>
                  <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-[11px] text-[#8a9bb0]">
                    <input type="checkbox" checked={s.an} onChange={(e) => setze(b.key, { an: e.target.checked })} className="accent-[#00b8ff]" />
                    im Prompt
                  </label>
                </div>
                <textarea
                  id={feldId}
                  value={s.text}
                  rows={2}
                  maxLength={1200}
                  onChange={(e) => setze(b.key, { text: e.target.value, an: e.target.value.trim() ? true : s.an })}
                  placeholder={inhalt.fall.texte[b.key] ? `Zum Beispiel: ${inhalt.fall.texte[b.key]}` : ""}
                  className="w-full resize-y rounded-lg border border-[#12203a] bg-[#080c14] px-3 py-2 text-[13.5px] leading-relaxed text-[#f0f0f0] placeholder-[#7b8da5] focus:border-[#00b8ff] focus:outline-none"
                />
              </div>
            );
          })}

          {namen.length > 0 && (
            <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-4">
              <p className="mb-2.5 text-[12.5px] text-[#c9d4e4]">Platzhalter füllen</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {namen.map((n) => (
                  <label key={n} className="flex items-center gap-2 text-[11.5px] text-[#8a9bb0]">
                    <code className="shrink-0 rounded bg-[#101c2e] px-1.5 py-0.5 font-mono text-[11px] text-[#8ad8ff]">{`{{${n}}}`}</code>
                    <input
                      value={eigener.variablen[n] ?? ""}
                      maxLength={200}
                      onChange={(e) => onAendere({ ...eigener, variablen: { ...eigener.variablen, [n]: e.target.value } })}
                      className="min-w-0 flex-1 rounded-md border border-[#1a2840] bg-[#080c14] px-2 py-1 text-[12.5px] text-[#f0f0f0] focus:border-[#00b8ff] focus:outline-none"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* ——— Ergebnis ——— */}
        <section aria-label="Dein Prompt" className="space-y-3 xl:sticky xl:top-4 xl:self-start">
          <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#7b8da5]">Dein Prompt</p>
              <p className="font-mono text-[10px] text-[#7b8da5]">{woerter(gesetzt.text)} Wörter</p>
            </div>
            <Auftragstext
              bausteine={bausteine}
              stand={eigener.stand}
              variablen={eigener.variablen}
              leer={<p className="rounded-lg border border-dashed border-[#33496b] px-4 py-6 text-[13px] text-[#7b8da5]">Noch leer. Schreib links in einen Baustein — hier setzt sich dein Prompt zusammen.</p>}
            />
            <div className="mt-4 flex flex-wrap gap-1.5">
              <button type="button" disabled={leer} className={knopf} onClick={async () => sag(await kopiere(gesetzt.text), "In der Zwischenablage.")}>
                <Copy size={12} /> Kopieren
              </button>
              <button type="button" disabled={leer} className={knopf} onClick={() => ladeHerunter("prompt.md", alsMarkdown(titel, bausteine, eigener.stand, eigener.variablen), "text/markdown")}>
                <Download size={12} /> Markdown
              </button>
              <button type="button" disabled={leer} className={knopf} onClick={() => ladeHerunter("prompt.json", alsJson(titel, bausteine, eigener.stand, eigener.variablen), "application/json")}>
                <FileJson size={12} /> JSON
              </button>
              {inBibliothek && (
                <button
                  type="button"
                  disabled={leer || beschaeftigt}
                  className={knopf}
                  onClick={async () => {
                    setBeschaeftigt(true);
                    // In die Library geht die Vorlage — mit Platzhaltern, nicht mit den Werten von heute.
                    const vorlage = setzeZusammen(bausteine, eigener.stand, {}).teile.map((t) => eigener.stand[t.key].text.trim()).join("\n");
                    const antwort = await inBibliothek(titel, vorlage).catch(() => ({ ok: false, hinweis: "Keine Verbindung." }));
                    sag(antwort.ok, antwort.hinweis);
                    setBeschaeftigt(false);
                  }}
                >
                  <Library size={12} /> In meine Prompt Library
                </button>
              )}
            </div>
            <p aria-live="polite" className={`mt-2 min-h-[18px] text-[12px] ${meldung?.gut ? "text-[#3ddc97]" : "text-[#f5a524]"}`}>
              {meldung?.text}
            </p>
          </div>

          <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
            <p className="mb-2.5 font-mono text-[9px] uppercase tracking-[0.22em] text-[#7b8da5]">Hinweise aus festen Regeln</p>
            {hinweise.length === 0 ? (
              <p className="flex items-start gap-2 text-[12.5px] leading-relaxed text-[#9be8c6]">
                <Check size={14} className="mt-0.5 shrink-0" /> Alle sechs Bausteine sind gesetzt, kein Platzhalter ist offen. Ob der Prompt trägt, zeigt erst ein Versuch mit einem Modell — und deine Prüfung des Ergebnisses.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {hinweise.map((h, i) => (
                  <li key={i} className="flex items-start gap-2 text-[12.5px] leading-relaxed text-[#c9d4e4]">
                    <CircleAlert size={13} className={`mt-0.5 shrink-0 ${h.art === "fehlt" ? "text-[#7b8da5]" : "text-[#f5a524]"}`} />
                    {h.text}
                  </li>
                ))}
              </ul>
            )}
            <details className="mt-3 text-[11.5px] leading-relaxed text-[#8a9bb0]">
              <summary className="cursor-pointer hover:text-[#c9d4e4]">Wie prüft das Studio?</summary>
              <p className="mt-1.5">
                Mit drei Arten von Regeln, mehr nicht: Ist ein Baustein leer? Ist ein Platzhalter offen? Und je Baustein höchstens eine einfache Textregel — steht im Format eine Zahl, steht in den Grenzen ein Ausschluss
                wie „kein“ oder „nicht“. Das Studio versteht nicht, was du schreibst. Ein Prompt ohne Hinweis kann schlecht sein, einer mit Hinweis gut.
              </p>
            </details>
          </div>

          <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#7b8da5]">
                Fassungen ({eigener.fassungen.length}/{FASSUNGEN_MAX})
              </p>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={leer}
                  className={knopf}
                  onClick={() =>
                    onAendere({
                      ...eigener,
                      fassungen: mitFassung(eigener.fassungen, {
                        id: `f${Date.now()}`,
                        name: `Fassung ${eigener.fassungen.length + 1}`,
                        stand: structuredClone(eigener.stand),
                        variablen: { ...eigener.variablen },
                        am: new Date().toISOString(),
                      }),
                    })
                  }
                >
                  <Save size={12} /> Fassung sichern
                </button>
                <button type="button" className={knopf} onClick={() => onAendere({ ...eigener, stand: Object.fromEntries(bausteine.map((b) => [b.key, { an: false, text: "" }])), variablen: {} })} title="Die Felder leeren — gesicherte Fassungen bleiben">
                  <RotateCcw size={12} /> Leeren
                </button>
              </div>
            </div>
            {eigener.fassungen.length === 0 ? (
              <p className="text-[12.5px] leading-relaxed text-[#8a9bb0]">Sichere eine Fassung, bevor du weiter änderst. Dann kannst du vergleichen, was sich getan hat — und zurück.</p>
            ) : (
              <ul className="space-y-1.5">
                {eigener.fassungen.map((f) => (
                  <li key={f.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-[#12203a] px-3 py-1.5">
                    <span className="min-w-0 flex-1 truncate text-[12.5px] text-[#c9d4e4]">
                      {f.name}
                      <span className="ml-2 font-mono text-[10px] text-[#7b8da5]">{new Date(f.am).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
                    </span>
                    <button type="button" className="text-[11.5px] text-[#00b8ff] hover:underline" onClick={() => setVergleichMit(vergleichMit === f.id ? null : f.id)} aria-pressed={vergleichMit === f.id}>
                      {vergleichMit === f.id ? "Vergleich aus" : "vergleichen"}
                    </button>
                    <button type="button" className="text-[11.5px] text-[#c9d4e4] hover:underline" onClick={() => onAendere({ ...eigener, stand: structuredClone(f.stand), variablen: { ...f.variablen } })}>
                      laden
                    </button>
                    <button
                      type="button"
                      className="text-[#7b8da5] hover:text-[#ff6b6b]"
                      aria-label={`${f.name} löschen`}
                      onClick={() => {
                        onAendere({ ...eigener, fassungen: eigener.fassungen.filter((x) => x.id !== f.id) });
                        if (vergleichMit === f.id) setVergleichMit(null);
                      }}
                    >
                      <Trash2 size={12} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {andere && diff && (
              <div className="ak-auf mt-3 border-t border-[#12203a] pt-3">
                <p className="mb-2 text-[12px] text-[#8a9bb0]">
                  Von „{andere.name}“ zu dem, was jetzt dasteht:
                </p>
                <ul className="flex flex-wrap gap-1.5">
                  {bausteine.map((b) => {
                    const d = diff[b.key];
                    const ton = d === "gleich" ? "border-[#1f3252] text-[#7b8da5]" : d === "entfernt" ? "border-[#ff6b6b]/50 text-[#ff9c9c]" : d === "neu" ? "border-[#3ddc97]/50 text-[#9be8c6]" : "border-[#f5a524]/50 text-[#f5c46b]";
                    return (
                      <li key={b.key} className={`rounded-md border px-2 py-0.5 text-[11px] ${ton}`}>
                        {b.label}: {UNTERSCHIED[d]}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
