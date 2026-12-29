"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Loader2, Search } from "lucide-react";

import { WORT_MIN, hebeHervor, type Treffer } from "@/lib/akademie/suche";

type Ergebnis = { worte: string[]; treffer: Treffer[] };

/** Wie lange nach dem letzten Tastendruck gewartet wird, bevor gefragt wird. */
const PAUSE_MS = 180;

/**
 * Die Suche über alles.
 *
 * Eine Palette statt einer Seite: Wer sucht, will irgendwohin und nicht auf
 * eine Trefferliste. Sie geht mit Strg oder ⌘ und K auf, von überall, und
 * lässt sich ganz mit der Tastatur bedienen.
 */
export function Suche({ offen, schliesse }: { offen: boolean; schliesse: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [ergebnis, setErgebnis] = useState<Ergebnis | null>(null);
  const [laedt, setLaedt] = useState(false);
  const [aktiv, setAktiv] = useState(0);
  const zeit = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abbruch = useRef<AbortController | null>(null);
  const liste = useRef<HTMLUListElement | null>(null);

  const frage = useCallback((anfrage: string) => {
    abbruch.current?.abort();
    if (anfrage.trim().length < WORT_MIN) {
      setErgebnis(null);
      setLaedt(false);
      return;
    }
    const steuerung = new AbortController();
    abbruch.current = steuerung;
    setLaedt(true);
    fetch(`/api/akademie/suche?q=${encodeURIComponent(anfrage)}`, { signal: steuerung.signal })
      .then((r) => (r.ok ? (r.json() as Promise<Ergebnis>) : Promise.reject(new Error(String(r.status)))))
      .then((daten) => {
        setErgebnis(daten);
        setAktiv(0);
        setLaedt(false);
      })
      .catch((fehler: unknown) => {
        // Eine überholte Anfrage ist kein Fehler.
        if (fehler instanceof DOMException && fehler.name === "AbortError") return;
        setErgebnis({ worte: [], treffer: [] });
        setLaedt(false);
      });
  }, []);

  function tippe(wert: string) {
    setQ(wert);
    if (zeit.current) clearTimeout(zeit.current);
    zeit.current = setTimeout(() => frage(wert), PAUSE_MS);
  }

  function zu() {
    abbruch.current?.abort();
    if (zeit.current) clearTimeout(zeit.current);
    setQ("");
    setErgebnis(null);
    setLaedt(false);
    schliesse();
  }

  function gehe(t: Treffer) {
    zu();
    router.push(t.href);
  }

  const treffer = ergebnis?.treffer ?? [];

  function taste(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      zu();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (treffer.length === 0) return;
      e.preventDefault();
      const neu = (aktiv + (e.key === "ArrowDown" ? 1 : -1) + treffer.length) % treffer.length;
      setAktiv(neu);
      liste.current?.querySelector(`[data-nr="${neu}"]`)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && treffer[aktiv]) {
      e.preventDefault();
      gehe(treffer[aktiv]);
    }
  }

  // Solange die Palette offen ist, soll die Seite dahinter nicht mitscrollen.
  useEffect(() => {
    if (!offen) return;
    const vorher = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = vorher;
    };
  }, [offen]);

  if (!offen) return null;

  let nummer = -1;
  const gruppen: { name: string; treffer: { t: Treffer; nr: number }[] }[] = [];
  for (const t of treffer) {
    nummer++;
    const letzte = gruppen[gruppen.length - 1];
    if (letzte && letzte.name === t.gruppe) letzte.treffer.push({ t, nr: nummer });
    else gruppen.push({ name: t.gruppe, treffer: [{ t, nr: nummer }] });
  }
  const zuKurz = q.trim().length < WORT_MIN;

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[10vh]" role="dialog" aria-modal="true" aria-label="Suche">
      <button type="button" aria-label="Suche schließen" onClick={zu} className="absolute inset-0 cursor-default bg-[#04070c]/75 backdrop-blur-sm" />
      <div className="ak-auf relative flex max-h-[72vh] w-full max-w-[640px] flex-col overflow-hidden rounded-xl border border-[#1f3049] bg-[#0a121d] shadow-[0_24px_70px_rgba(0,0,0,.6)]">
        <div className="flex items-center gap-3 border-b border-[#12203a] px-4">
          {laedt ? (
            <Loader2 size={17} className="shrink-0 animate-spin text-[#00b8ff] motion-reduce:animate-none" />
          ) : (
            <Search size={17} className="shrink-0 text-[#5b6b7f]" />
          )}
          <input
            autoFocus
            type="text"
            role="combobox"
            aria-expanded={treffer.length > 0}
            aria-controls="suchtreffer"
            aria-activedescendant={treffer[aktiv] ? `treffer-${aktiv}` : undefined}
            aria-autocomplete="list"
            value={q}
            onChange={(e) => tippe(e.target.value)}
            onKeyDown={taste}
            maxLength={80}
            placeholder="Lektionen, Prompts, Begriffe, eigene Notizen …"
            className="h-14 min-w-0 flex-1 bg-transparent text-[15px] text-[#f0f0f0] placeholder-[#4a5568] focus:outline-none"
          />
          <kbd className="hidden shrink-0 rounded border border-[#1a2840] px-1.5 py-0.5 font-mono text-[10px] text-[#5b6b7f] sm:block">Esc</kbd>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {zuKurz ? (
            <p className="px-5 py-6 text-[13px] leading-relaxed text-[#5b6b7f]">
              Gesucht wird in Lektionen und dem, was in den Videos gesagt wird, in Materialien, Übungen und der
              Bibliothek — und in Ihren eigenen Notizen, Prompts und Projekten.
            </p>
          ) : ergebnis && treffer.length === 0 && !laedt ? (
            <p className="px-5 py-6 text-[13px] text-[#8a9bb0]" role="status">
              Nichts gefunden zu „{q.trim()}“.
            </p>
          ) : (
            <ul id="suchtreffer" ref={liste} role="listbox" aria-label="Treffer" className="py-2">
              {gruppen.map((g) => (
                <li key={g.name} role="presentation">
                  <p className="px-5 pb-1 pt-3 font-mono text-[9px] uppercase tracking-[0.22em] text-[#4d6078]">{g.name}</p>
                  <ul role="group" aria-label={g.name}>
                    {g.treffer.map(({ t, nr }) => (
                      <li
                        key={`${t.href}-${nr}`}
                        id={`treffer-${nr}`}
                        data-nr={nr}
                        role="option"
                        aria-selected={nr === aktiv}
                        onMouseMove={() => nr !== aktiv && setAktiv(nr)}
                        onClick={() => gehe(t)}
                        className={`mx-2 flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 ${
                          nr === aktiv ? "bg-[#00b8ff]/10" : ""
                        }`}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] text-[#f0f0f0]">
                            {hebeHervor(t.titel, ergebnis?.worte ?? []).map((s, i) =>
                              s.treffer ? (
                                <mark key={i} className="rounded-sm bg-[#00b8ff]/20 text-[#8ad8ff]">
                                  {s.text}
                                </mark>
                              ) : (
                                <span key={i}>{s.text}</span>
                              )
                            )}
                          </span>
                          {t.text && (
                            <span className="block truncate text-[12px] text-[#8a9bb0]">
                              {hebeHervor(t.text, ergebnis?.worte ?? []).map((s, i) =>
                                s.treffer ? (
                                  <mark key={i} className="bg-transparent font-medium text-[#c9d4e4]">
                                    {s.text}
                                  </mark>
                                ) : (
                                  <span key={i}>{s.text}</span>
                                )
                              )}
                            </span>
                          )}
                        </span>
                        {t.marke && <span className="shrink-0 font-mono text-[11px] text-[#00b8ff]">{t.marke}</span>}
                        {nr === aktiv && <CornerDownLeft size={13} className="shrink-0 text-[#5b6b7f]" aria-hidden />}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="hidden border-t border-[#12203a] px-5 py-2.5 text-[10.5px] text-[#5b6b7f] sm:block" aria-hidden>
          ↑ ↓ wählen · Enter öffnen · Esc schließen
        </p>
        <p className="sr-only" role="status" aria-live="polite">
          {zuKurz ? "" : laedt ? "Suche läuft" : `${treffer.length} Treffer`}
        </p>
      </div>
    </div>
  );
}
