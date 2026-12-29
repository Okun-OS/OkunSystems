"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, ListChecks, Loader2, Sparkles } from "lucide-react";

import { schliesseAnalyseAb, sichereAblaeufe, sichereAntwort, sichereProfil, type Rueckmeldung } from "@/app/(radar)/radar/aktionen";
import { Fragekarte } from "@/components/radar/pieces";
import { LiveDashboard } from "@/components/radar/live-dashboard";
import type { SelbstAnsicht, SelbstProfil, SelbstProfilFeld, SelbstSchritt } from "@/lib/radar/selbst";

/**
 * Der Weg durch die Selbstanalyse.
 *
 * Ein Schritt auf einmal, daneben das Bild, das dabei entsteht — dieselbe
 * Fragekarte und dasselbe Diagramm wie im Gespräch, nur ohne jemanden, der
 * weiterschaltet. Jede Angabe wird sofort gespeichert: Wer das Fenster
 * schließt, macht später an derselben Stelle weiter.
 *
 * Die Seite rechnet nichts. Welche Frage als Nächste kommt und was im
 * Diagramm steht, kommt nach jeder Angabe vom Server zurück.
 */

type Frageschritt = Extract<SelbstSchritt, { art: "frage" }>;

const ABSCHNITTE = [
  { key: "profil", label: "Ihr Betrieb" },
  { key: "check", label: "Potenzialcheck" },
  { key: "ablaeufe", label: "Abläufe im Detail" },
  { key: "abschluss", label: "Auswertung" },
] as const;

function abschnittVon(s: SelbstSchritt): (typeof ABSCHNITTE)[number]["key"] {
  if (s.art === "profil") return "profil";
  if (s.art === "abschluss") return "abschluss";
  if (s.art === "ablaufwahl") return "ablaeufe";
  return s.ablauf ? "ablaeufe" : "check";
}

const feld =
  "w-full rounded-lg border border-[#1a2840] bg-[#080c14] px-3.5 py-2.5 text-sm text-[#f0f0f0] placeholder-[#7b8da5] focus:border-[#00b8ff] focus:outline-none";
const knopf =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#00b8ff] px-5 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-[#33c7ff] disabled:opacity-50";
const nebenknopf =
  "inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-4 py-2.5 text-sm text-[#c9d4e4] transition-colors hover:border-[#2a4059] hover:text-[#f4f8fd] disabled:opacity-40";

export function Selbstanalyse({ id, start }: { id: string; start: SelbstAnsicht }) {
  const [ansicht, setAnsicht] = useState(start);
  const [ort, setOrt] = useState(start.offen);
  /** Noch nicht gespeicherte Auswahl je Schritt — bei Mehrfachauswahl. */
  const [entwurf, setEntwurf] = useState<Record<string, string[]>>({});
  const [meldung, setMeldung] = useState<string | null>(null);
  const [wartet, starte] = useTransition();
  const kopf = useRef<HTMLHeadingElement>(null);

  const index = Math.max(0, ansicht.schritte.findIndex((s) => s.id === ort));
  const schritt = ansicht.schritte[index];

  // Nach einem Schrittwechsel steht der Lesefokus auf der neuen Überschrift —
  // sonst liest ein Vorleseprogramm an der alten Stelle weiter.
  const ersterLauf = useRef(true);
  useEffect(() => {
    if (ersterLauf.current) {
      ersterLauf.current = false;
      return;
    }
    kopf.current?.focus();
    window.scrollTo({ top: 0 });
  }, [ort]);

  /** Speichern und zum nächsten Schritt — im frischen Weg, nicht im alten. */
  const sichere = useCallback(
    (aufruf: () => Promise<Rueckmeldung>, von: string) => {
      setMeldung(null);
      starte(async () => {
        const r = await aufruf();
        if (!r.ok) {
          setMeldung(r.grund);
          return;
        }
        setAnsicht(r.ansicht);
        setEntwurf((e) => {
          const { [von]: _weg, ...rest } = e;
          void _weg;
          return rest;
        });
        const i = r.ansicht.schritte.findIndex((s) => s.id === von);
        setOrt(r.ansicht.schritte[Math.min(i + 1, r.ansicht.schritte.length - 1)].id);
      });
    },
    []
  );

  const zurueck = index > 0 ? () => setOrt(ansicht.schritte[index - 1].id) : null;

  const aktiverAbschnitt = abschnittVon(schritt);
  const erreicht = new Set(
    ansicht.schritte
      .filter((s, i) => i <= ansicht.schritte.findIndex((x) => x.id === ansicht.offen))
      .map(abschnittVon)
  );

  return (
    <div data-selbstanalyse data-schritt={schritt.id}>
      {/* Stand */}
      <div className="mb-8">
        <ol className="flex flex-wrap items-center gap-x-1 gap-y-2" aria-label="Abschnitte der Analyse">
          {ABSCHNITTE.map((a, i) => {
            const aktiv = a.key === aktiverAbschnitt;
            const offen = erreicht.has(a.key);
            const ziel = ansicht.schritte.find((s) => abschnittVon(s) === a.key);
            return (
              <li key={a.key} className="flex items-center">
                {i > 0 && <span aria-hidden className="mx-1.5 h-px w-4 bg-[#1a2840] sm:w-7" />}
                <button
                  type="button"
                  disabled={!offen || !ziel || wartet}
                  aria-current={aktiv ? "step" : undefined}
                  onClick={() => ziel && setOrt(ziel.id)}
                  className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11.5px] transition-colors ${
                    aktiv
                      ? "border-[#00b8ff]/50 bg-[rgba(0,184,255,0.1)] text-[#5fd4ff]"
                      : offen
                        ? "border-[#1a2840] text-[#c9d4e4] hover:border-[#2a4059]"
                        : "border-[#101b2c] text-[#5b6b7f]"
                  }`}
                >
                  <span className="font-mono text-[10px] tabular-nums">{i + 1}</span>
                  {a.label}
                </button>
              </li>
            );
          })}
        </ol>
        <div className="mt-4 flex items-center gap-3">
          <div
            className="h-1 flex-1 overflow-hidden rounded-full bg-[#0d1b2c]"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={ansicht.fortschritt.prozent}
            aria-label="Fortschritt der Analyse"
          >
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,#00b8ff,#2ee6c5)] transition-[width] duration-500 ease-out"
              style={{ width: `${ansicht.fortschritt.prozent}%` }}
            />
          </div>
          <span className="font-mono text-[10.5px] tabular-nums text-[#8b9bb0]" data-stand>
            {ansicht.fortschritt.beantwortet} / {ansicht.fortschritt.gesamt} Fragen
          </span>
        </div>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0">
          {schritt.art === "profil" && (
            <Profil
              key="profil"
              felder={ansicht.profilFelder}
              profil={ansicht.profil}
              kopf={kopf}
              wartet={wartet}
              onSichern={(werte, fehler) =>
                starte(async () => {
                  setMeldung(null);
                  const r = await sichereProfil(id, werte);
                  if (!r.ok) {
                    fehler(r.fehler ?? {});
                    setMeldung(r.grund);
                    return;
                  }
                  setAnsicht(r.ansicht);
                  // Dorthin, wo es weitergeht — beim ersten Mal die erste Frage,
                  // nach einer späteren Korrektur die Stelle, an der man war.
                  setOrt(r.ansicht.offen);
                })
              }
            />
          )}

          {schritt.art === "frage" && (
            <Frage
              key={schritt.id}
              schritt={schritt}
              gewaehlt={entwurf[schritt.id] ?? schritt.gewaehlt}
              kopf={kopf}
              wartet={wartet}
              onWaehlen={(keys) => {
                if (schritt.frage.modus === "einfach") {
                  // Eine Antwort, ein Klick: Sie ist gespeichert, und es geht weiter.
                  setEntwurf((e) => ({ ...e, [schritt.id]: keys }));
                  sichere(() => sichereAntwort(id, schritt.id, keys), schritt.id);
                  return;
                }
                // Mehrfachauswahl: „Nichts davon“ räumt die anderen ab — und
                // eine Sachantwort räumt „nichts davon“ ab.
                const allein = schritt.frage.optionen.filter((o) => o.rolle !== "sache").map((o) => o.key);
                const bisher = entwurf[schritt.id] ?? schritt.gewaehlt;
                const neu = keys.find((k) => !bisher.includes(k));
                const bereinigt = neu && allein.includes(neu) ? [neu] : keys.filter((k) => !allein.includes(k));
                setEntwurf((e) => ({ ...e, [schritt.id]: bereinigt }));
              }}
              onWeiter={(keys) => sichere(() => sichereAntwort(id, schritt.id, keys), schritt.id)}
              onUeberspringen={() => sichere(() => sichereAntwort(id, schritt.id, []), schritt.id)}
            />
          )}

          {schritt.art === "ablaufwahl" && (
            <Ablaufwahl
              key={`wahl-${ansicht.gewaehlteAblaeufe.join(",")}`}
              auswahl={ansicht.ablaufAuswahl}
              gewaehlt={ansicht.gewaehlteAblaeufe}
              max={ansicht.maxAblaeufe}
              kopf={kopf}
              wartet={wartet}
              onSichern={(keys) => sichere(() => sichereAblaeufe(id, keys), "ablaufwahl")}
            />
          )}

          {schritt.art === "abschluss" && (
            <Abschluss
              ansicht={ansicht}
              kopf={kopf}
              wartet={wartet}
              onSpringen={setOrt}
              onAbschliessen={() =>
                starte(async () => {
                  setMeldung(null);
                  const r = await schliesseAnalyseAb(id);
                  if (r && !r.ok) setMeldung(r.grund);
                })
              }
            />
          )}

          {meldung && (
            <p role="alert" className="mt-5 rounded-lg border border-[#5c2330] bg-[#1a0d12] px-4 py-3 text-sm text-[#ff9aa8]">
              {meldung}
            </p>
          )}

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#12203a] pt-5">
            <button type="button" onClick={zurueck ?? undefined} disabled={!zurueck || wartet} className={nebenknopf} data-zurueck>
              <ArrowLeft size={15} /> Zurück
            </button>
            <Link href="/radar/analysen" className="text-[12.5px] text-[#8b9bb0] hover:text-[#f4f8fd]">
              Später weitermachen — Ihr Stand ist gespeichert
            </Link>
          </div>
        </section>

        <aside aria-label="Ihr Bild bisher" className="lg:sticky lg:top-24">
          <LiveDashboard profil={ansicht.live} kompakt maxKarten={3} />
        </aside>
      </div>
    </div>
  );
}

// ─── Ihr Betrieb ─────────────────────────────────────────────────────────────

function Profil({
  felder,
  profil,
  kopf,
  wartet,
  onSichern,
}: {
  felder: SelbstProfilFeld[];
  profil: SelbstProfil;
  kopf: React.RefObject<HTMLHeadingElement | null>;
  wartet: boolean;
  onSichern: (werte: Record<string, unknown>, fehler: (f: Record<string, string>) => void) => void;
}) {
  const [werte, setWerte] = useState<Record<string, string | string[]>>(() => {
    const w: Record<string, string | string[]> = {};
    for (const f of felder) w[f.key] = f.art === "mehrfach" ? (profil.bereiche ?? []) : (profil[f.key] ?? "");
    return w;
  });
  const [fehler, setFehler] = useState<Record<string, string>>({});

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setFehler({});
        onSichern(werte, setFehler);
      }}
      className="space-y-7"
      data-profil
    >
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#5d82ad]">Schritt 1 von 4</p>
        <h1 ref={kopf} tabIndex={-1} className="mt-2 text-[26px] font-bold leading-tight tracking-tight text-[#f4f8fd] outline-none sm:text-[32px]">
          Zuerst ein paar Eckdaten zu Ihrem Betrieb
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#9fb2c9]">
          Zwei Angaben brauchen wir, der Rest hilft beim Einordnen. Danach folgen die Fragen zum Ankreuzen — rechnen Sie
          insgesamt mit etwa 15 bis 20 Minuten.
        </p>
      </div>

      {felder.map((f) => {
        const fid = `profil-${f.key}`;
        const fehlt = fehler[f.key];
        const beschreibung = [f.hinweis ? `${fid}-hinweis` : null, fehlt ? `${fid}-fehler` : null].filter(Boolean).join(" ") || undefined;
        return (
          <div key={f.key}>
            {f.art === "mehrfach" ? (
              <fieldset aria-describedby={beschreibung}>
                <legend className="mb-2 text-sm font-medium text-[#eef2f7]">{f.label}</legend>
                <div className="flex flex-wrap gap-2">
                  {f.optionen.map((o) => {
                    const an = (werte[f.key] as string[]).includes(o.key);
                    return (
                      <label
                        key={o.key}
                        className={`flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-[13px] transition-colors ${
                          an ? "border-[#00b8ff]/60 bg-[rgba(0,184,255,0.1)] text-[#eaf8ff]" : "border-[#1a2840] text-[#c9d4e4] hover:border-[#2a4059]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={an}
                          onChange={() =>
                            setWerte((w) => {
                              const liste = w[f.key] as string[];
                              return { ...w, [f.key]: an ? liste.filter((k) => k !== o.key) : [...liste, o.key] };
                            })
                          }
                        />
                        {an && <Check size={13} className="text-[#00b8ff]" />}
                        {o.label}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ) : (
              <>
                <label htmlFor={fid} className="mb-2 block text-sm font-medium text-[#eef2f7]">
                  {f.label}
                  {f.pflicht && <span className="ml-1.5 text-[11px] font-normal text-[#8b9bb0]">(erforderlich)</span>}
                </label>
                {f.art === "auswahl" ? (
                  <select
                    id={fid}
                    value={werte[f.key] as string}
                    onChange={(e) => setWerte((w) => ({ ...w, [f.key]: e.target.value }))}
                    aria-invalid={fehlt ? true : undefined}
                    aria-describedby={beschreibung}
                    className={feld}
                  >
                    <option value="">Bitte wählen</option>
                    {f.optionen.map((o) => (
                      <option key={o.key} value={o.key}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : f.art === "absatz" ? (
                  <textarea
                    id={fid}
                    rows={3}
                    maxLength={f.max}
                    value={werte[f.key] as string}
                    onChange={(e) => setWerte((w) => ({ ...w, [f.key]: e.target.value }))}
                    placeholder={f.platzhalter}
                    aria-invalid={fehlt ? true : undefined}
                    aria-describedby={beschreibung}
                    className={feld}
                  />
                ) : (
                  <input
                    id={fid}
                    type="text"
                    maxLength={f.max}
                    value={werte[f.key] as string}
                    onChange={(e) => setWerte((w) => ({ ...w, [f.key]: e.target.value }))}
                    placeholder={f.platzhalter}
                    autoComplete={f.key === "firma" ? "organization" : "off"}
                    aria-invalid={fehlt ? true : undefined}
                    aria-describedby={beschreibung}
                    className={feld}
                  />
                )}
              </>
            )}
            {f.hinweis && (
              <p id={`${fid}-hinweis`} className="mt-1.5 text-[12px] leading-snug text-[#8b9bb0]">
                {f.hinweis}
              </p>
            )}
            {fehlt && (
              <p id={`${fid}-fehler`} className="mt-1.5 text-[12px] text-[#ff9aa8]">
                {fehlt}
              </p>
            )}
          </div>
        );
      })}

      <button type="submit" disabled={wartet} className={knopf} data-weiter>
        {wartet ? <Loader2 size={15} className="animate-spin" /> : null}
        Weiter zu den Fragen <ArrowRight size={15} />
      </button>
    </form>
  );
}

// ─── Eine Frage ──────────────────────────────────────────────────────────────

function Frage({
  schritt,
  gewaehlt,
  kopf,
  wartet,
  onWaehlen,
  onWeiter,
  onUeberspringen,
}: {
  schritt: Frageschritt;
  gewaehlt: string[];
  kopf: React.RefObject<HTMLHeadingElement | null>;
  wartet: boolean;
  onWaehlen: (keys: string[]) => void;
  onWeiter: (keys: string[]) => void;
  onUeberspringen: () => void;
}) {
  const mehrfach = schritt.frage.modus === "mehrfach";

  // Eingabetaste führt weiter, sobald etwas gewählt ist.
  useEffect(() => {
    if (wartet || gewaehlt.length === 0) return;
    function auf(e: KeyboardEvent) {
      const ziel = e.target as HTMLElement | null;
      if (e.key !== "Enter" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (ziel && (ziel.tagName === "BUTTON" || ziel.tagName === "A" || ziel.tagName === "INPUT" || ziel.tagName === "TEXTAREA")) return;
      e.preventDefault();
      onWeiter(gewaehlt);
    }
    window.addEventListener("keydown", auf);
    return () => window.removeEventListener("keydown", auf);
  }, [wartet, gewaehlt, onWeiter]);

  return (
    <div data-frage={schritt.frage.key}>
      {/* Für Vorleseprogramme: wo man steht, bevor die Frage kommt. */}
      <h1 ref={kopf} tabIndex={-1} className="sr-only">
        Frage {schritt.frage.nummer} von {schritt.frage.gesamt}
        {schritt.ablauf ? ` — ${schritt.ablauf.label}` : ""}
      </h1>
      <Fragekarte frage={schritt.frage} gewaehlt={gewaehlt} onWaehlen={onWaehlen} disabled={wartet} />

      <div className="mt-7 flex flex-wrap items-center gap-4">
        {(mehrfach || schritt.erledigt) && (
          <button type="button" disabled={wartet || gewaehlt.length === 0} onClick={() => onWeiter(gewaehlt)} className={knopf} data-weiter>
            {wartet ? <Loader2 size={15} className="animate-spin" /> : null}
            Weiter <ArrowRight size={15} />
          </button>
        )}
        <button type="button" disabled={wartet} onClick={onUeberspringen} className="text-[12.5px] text-[#8b9bb0] underline-offset-4 hover:text-[#f4f8fd] hover:underline" data-ueberspringen>
          Frage überspringen
        </button>
        {wartet && !mehrfach && (
          <span className="flex items-center gap-2 text-[12px] text-[#8b9bb0]">
            <Loader2 size={13} className="animate-spin" /> gespeichert, weiter …
          </span>
        )}
      </div>
      {schritt.uebersprungen && (
        <p className="mt-4 text-[12px] text-[#c9a25a]">
          Diese Frage haben Sie übersprungen. Übersprungene Fragen senken die Aussagekraft des Berichts.
        </p>
      )}
    </div>
  );
}

// ─── Abläufe wählen ──────────────────────────────────────────────────────────

function Ablaufwahl({
  auswahl,
  gewaehlt,
  max,
  kopf,
  wartet,
  onSichern,
}: {
  auswahl: SelbstAnsicht["ablaufAuswahl"];
  gewaehlt: string[];
  max: number;
  kopf: React.RefObject<HTMLHeadingElement | null>;
  wartet: boolean;
  onSichern: (keys: string[]) => void;
}) {
  const [wahl, setWahl] = useState<string[]>(gewaehlt);
  const voll = wahl.length >= max;

  return (
    <div data-ablaufwahl>
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#5d82ad]">Schritt 3 von 4</p>
      <h1 ref={kopf} tabIndex={-1} className="mt-2 text-[26px] font-bold leading-tight tracking-tight text-[#f4f8fd] outline-none sm:text-[32px]">
        Welche Abläufe sehen wir uns genauer an?
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#9fb2c9]">
        Wählen Sie einen bis {max === 3 ? "drei" : max} Abläufe. Zu jedem folgen fünf kurze Fragen. Der zuerst gewählte ist Ihr
        Hauptablauf — er geht in die Gesamtwerte ein, die weiteren stehen mit eigenem Befund im Bericht.
      </p>

      <ul className="mt-7 grid gap-2.5 sm:grid-cols-2">
        {auswahl.map((a) => {
          const platz = wahl.indexOf(a.key);
          const an = platz >= 0;
          return (
            <li key={a.key}>
              <button
                type="button"
                aria-pressed={an}
                disabled={wartet || (!an && voll)}
                onClick={() => setWahl((w) => (an ? w.filter((k) => k !== a.key) : [...w, a.key]))}
                data-ablauf={a.key}
                className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3.5 text-left transition-colors disabled:opacity-40 ${
                  an ? "border-[#00b8ff]/60 bg-[rgba(0,184,255,0.09)]" : "border-[#16283d] bg-[#0b1424] hover:border-[#2a4059]"
                }`}
              >
                <span
                  aria-hidden
                  className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border font-mono text-[12px] font-bold ${
                    an ? "border-[#00b8ff] bg-[#00b8ff] text-black" : "border-[#2a4059] text-[#5b6b7f]"
                  }`}
                >
                  {an ? platz + 1 : ""}
                </span>
                <span className="min-w-0">
                  <span className="block text-[14px] font-medium text-[#eef2f7]">{a.label}</span>
                  <span className="block text-[11.5px] text-[#8b9bb0]">
                    {an ? (platz === 0 ? "Hauptablauf" : `Ablauf ${platz + 1}`) : a.empfohlen ? "passt zu Ihren Bereichen" : " "}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-7 flex flex-wrap items-center gap-4">
        <button type="button" disabled={wartet || wahl.length === 0} onClick={() => onSichern(wahl)} className={knopf} data-weiter>
          {wartet ? <Loader2 size={15} className="animate-spin" /> : null}
          Weiter <ArrowRight size={15} />
        </button>
        <span className="text-[12.5px] text-[#8b9bb0]" aria-live="polite">
          {wahl.length} von {max} gewählt
        </span>
      </div>
    </div>
  );
}

// ─── Abschluss ───────────────────────────────────────────────────────────────

function Abschluss({
  ansicht,
  kopf,
  wartet,
  onSpringen,
  onAbschliessen,
}: {
  ansicht: SelbstAnsicht;
  kopf: React.RefObject<HTMLHeadingElement | null>;
  wartet: boolean;
  onSpringen: (id: string) => void;
  onAbschliessen: () => void;
}) {
  const fragen = ansicht.schritte.filter((s): s is Frageschritt => s.art === "frage");
  const uebersprungen = fragen.filter((s) => s.uebersprungen);
  const offen = ansicht.schritte.find((s) => s.art !== "abschluss" && !s.erledigt);

  return (
    <div data-abschluss>
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#5d82ad]">Schritt 4 von 4</p>
      <h1 ref={kopf} tabIndex={-1} className="mt-2 text-[26px] font-bold leading-tight tracking-tight text-[#f4f8fd] outline-none sm:text-[32px]">
        {ansicht.kannAbschliessen ? "Alles beisammen — bereit für die Auswertung" : "Es fehlt noch etwas"}
      </h1>

      {offen ? (
        <div className="mt-6 rounded-xl border border-[#3d2a0a] bg-[#1a1208] px-5 py-4">
          <p className="text-sm leading-relaxed text-[#f5c26b]">
            Bevor wir auswerten können, fehlt noch mindestens ein Schritt.
          </p>
          <button type="button" onClick={() => onSpringen(offen.id)} className={`${nebenknopf} mt-4`}>
            Zum offenen Schritt <ArrowRight size={15} />
          </button>
        </div>
      ) : (
        <>
          <ul className="mt-6 space-y-2.5 text-sm text-[#c9d4e4]">
            <li className="flex items-start gap-2.5">
              <ListChecks size={16} className="mt-0.5 flex-shrink-0 text-[#00b8ff]" />
              <span>
                {fragen.length - uebersprungen.length} von {fragen.length} Fragen beantwortet
                {ansicht.gewaehlteAblaeufe.length > 0 &&
                  `, ${ansicht.gewaehlteAblaeufe.length === 1 ? "ein Ablauf" : `${ansicht.gewaehlteAblaeufe.length} Abläufe`} im Detail`}
                .
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Sparkles size={16} className="mt-0.5 flex-shrink-0 text-[#00b8ff]" />
              <span>
                Der Bericht entsteht ausschließlich aus Ihren Angaben — ohne Schätzwerte, ohne Einsparzusagen. Sie können
                ihn später jederzeit öffnen, ausdrucken und als PDF speichern.
              </span>
            </li>
          </ul>

          {uebersprungen.length > 0 && (
            <div className="mt-6 rounded-xl border border-[#3d2a0a] bg-[#1a1208] px-5 py-4" data-uebersprungen={uebersprungen.length}>
              <p className="text-sm leading-relaxed text-[#f5c26b]">
                {uebersprungen.length === 1 ? "Eine Frage haben" : `${uebersprungen.length} Fragen haben`} Sie übersprungen. Das
                ist erlaubt, senkt aber die Aussagekraft des Berichts.
              </p>
              <button type="button" onClick={() => onSpringen(uebersprungen[0].id)} className={`${nebenknopf} mt-4`}>
                Übersprungene Fragen ansehen
              </button>
            </div>
          )}

          <button type="button" disabled={wartet} onClick={onAbschliessen} className={`${knopf} mt-8`} data-abschliessen>
            {wartet ? <Loader2 size={15} className="animate-spin" /> : null}
            Auswertung erstellen <ArrowRight size={15} />
          </button>
          <p className="mt-3 text-[12px] text-[#8b9bb0]">
            Ihre Angaben lassen sich auch danach noch ändern — der Bericht wird dann neu erstellt.
          </p>
        </>
      )}
    </div>
  );
}
