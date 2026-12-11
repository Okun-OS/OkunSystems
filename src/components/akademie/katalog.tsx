"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Bookmark, BookmarkCheck, Scale, Search, X } from "lucide-react";

import { filtere, kategorienVon, zweckeVon, type Karte } from "@/lib/akademie/bibliothek";

const TON: Record<Karte["marken"][number]["ton"], string> = {
  ruhig: "border-[#1a2840] text-[#8a9bb0]",
  betont: "border-[#00b8ff]/40 text-[#00b8ff] bg-[#00b8ff]/[0.06]",
  warn: "border-[#f5a524]/40 text-[#f5a524]",
};

/**
 * Eine Liste der Bibliothek: suchen, eingrenzen, merken.
 *
 * Für Prompts, Werkzeuge und Abläufe dieselbe Komponente. Was eine Art
 * zusätzlich kann — Werkzeuge nach Zweck finden und nebeneinanderlegen —,
 * schaltet sich über die Eigenschaften zu.
 */
export function Katalog({
  karten,
  basis,
  einheit,
  merken,
  finderFrage,
  vergleichPfad,
}: {
  karten: Karte[];
  /** Adresse der Einzelseite ohne die Kennung. */
  basis: string;
  /** „Prompts", „Werkzeuge" — für die Zeile mit der Trefferzahl. */
  einheit: string;
  merken: (id: string) => Promise<boolean | null>;
  /** Wenn gesetzt: Auswahl nach Zweck über der Liste. */
  finderFrage?: string;
  /** Wenn gesetzt: Einträge lassen sich zum Vergleich auswählen. */
  vergleichPfad?: string;
}) {
  const [suche, setSuche] = useState("");
  const [kategorie, setKategorie] = useState<string | null>(null);
  const [zweck, setZweck] = useState<string | null>(null);
  const [nurGemerkte, setNurGemerkte] = useState(false);
  const [gemerkt, setGemerkt] = useState<Set<string>>(
    () => new Set(karten.filter((k) => k.gemerkt).map((k) => k.id))
  );
  const [auswahl, setAuswahl] = useState<string[]>([]);
  const [, starte] = useTransition();

  const mitStand = useMemo(
    () => karten.map((k) => ({ ...k, gemerkt: gemerkt.has(k.id) })),
    [karten, gemerkt]
  );
  const kategorien = useMemo(() => kategorienVon(karten), [karten]);
  const zwecke = useMemo(() => (finderFrage ? zweckeVon(karten).slice(0, 14) : []), [karten, finderFrage]);
  const treffer = useMemo(
    () => filtere(mitStand, { suche, kategorie, nurGemerkte, zweck }),
    [mitStand, suche, kategorie, nurGemerkte, zweck]
  );

  function schalteMerker(id: string) {
    // Erst zeigen, dann speichern — und zurücknehmen, wenn es nicht geklappt hat.
    const vorher = gemerkt.has(id);
    setGemerkt((alt) => {
      const neu = new Set(alt);
      if (vorher) neu.delete(id);
      else neu.add(id);
      return neu;
    });
    starte(async () => {
      const stand = await merken(id);
      if (stand === null || stand === vorher) {
        setGemerkt((alt) => {
          const neu = new Set(alt);
          if (stand ?? vorher) neu.add(id);
          else neu.delete(id);
          return neu;
        });
      }
    });
  }

  function schalteAuswahl(id: string) {
    setAuswahl((alt) => (alt.includes(id) ? alt.filter((x) => x !== id) : alt.length >= 3 ? alt : [...alt, id]));
  }

  const chip = (aktiv: boolean) =>
    `rounded-full border px-3 py-1.5 text-xs transition-colors ${
      aktiv
        ? "border-[#00b8ff] bg-[#00b8ff]/10 text-[#00b8ff]"
        : "border-[#1a2840] text-[#8a9bb0] hover:border-[#2a3d5c] hover:text-[#c9d4e4]"
    }`;

  return (
    <div>
      {finderFrage && zwecke.length > 0 && (
        <div className="mb-6 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
          <p className="mb-3 text-sm font-semibold text-[#f0f0f0]">{finderFrage}</p>
          <div className="flex flex-wrap gap-2">
            {zwecke.map((z) => (
              <button
                key={z}
                type="button"
                aria-pressed={zweck === z}
                onClick={() => setZweck(zweck === z ? null : z)}
                className={chip(zweck === z)}
              >
                {z}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Suchen</span>
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#7b8da5]" />
          <input
            type="search"
            value={suche}
            onChange={(e) => setSuche(e.target.value)}
            placeholder={`${einheit} durchsuchen`}
            className="w-full rounded-lg border border-[#1a2840] bg-[#0c1520] py-2.5 pl-9 pr-3 text-sm text-[#f0f0f0] placeholder-[#7b8da5] focus:border-[#00b8ff] focus:outline-none"
          />
        </label>
        <button
          type="button"
          aria-pressed={nurGemerkte}
          onClick={() => setNurGemerkte(!nurGemerkte)}
          className={`${chip(nurGemerkte)} inline-flex items-center gap-1.5 self-start sm:self-auto`}
        >
          <BookmarkCheck size={13} /> Nur gemerkte
        </button>
      </div>

      {kategorien.length > 1 && (
        <div className="mb-5 flex flex-wrap gap-2">
          <button type="button" aria-pressed={kategorie === null} onClick={() => setKategorie(null)} className={chip(kategorie === null)}>
            Alle
          </button>
          {kategorien.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kategorie === k}
              onClick={() => setKategorie(kategorie === k ? null : k)}
              className={chip(kategorie === k)}
            >
              {k}
            </button>
          ))}
        </div>
      )}

      <p className="mb-3 text-[11px] text-[#7b8da5]" aria-live="polite">
        {treffer.length} von {karten.length} {einheit}
      </p>

      {treffer.length === 0 ? (
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-6 text-sm text-[#888]">
          Dazu gibt es nichts.{" "}
          <button
            type="button"
            onClick={() => {
              setSuche("");
              setKategorie(null);
              setZweck(null);
              setNurGemerkte(false);
            }}
            className="text-[#00b8ff] hover:underline"
          >
            Filter zurücksetzen
          </button>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {treffer.map((k) => {
            const gewaehlt = auswahl.includes(k.id);
            return (
              <li
                key={k.id}
                className={`group relative flex flex-col rounded-xl border bg-[#0c1520] p-5 transition-colors ${
                  gewaehlt ? "border-[#00b8ff]/70" : "border-[#1a2840] hover:border-[#2a3d5c]"
                }`}
              >
                <div className="mb-2 flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    {k.kategorie && <p className="mb-1 text-[11px] text-[#7b8da5]">{k.kategorie}</p>}
                    <h2 className="text-[15px] font-semibold leading-snug text-[#f0f0f0]">
                      {/* Kein Vorabladen: Das Öffnen eines Eintrags wird gezählt. */}
                      <Link href={`${basis}/${k.id}`} prefetch={false} className="after:absolute after:inset-0 hover:text-[#00b8ff]">
                        {k.titel}
                      </Link>
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => schalteMerker(k.id)}
                    aria-pressed={k.gemerkt}
                    aria-label={k.gemerkt ? `${k.titel} nicht mehr merken` : `${k.titel} merken`}
                    className={`relative z-10 -mr-1 -mt-1 rounded-md p-1.5 transition-colors ${
                      k.gemerkt ? "text-[#00b8ff]" : "text-[#7b8da5] hover:text-[#c9d4e4]"
                    }`}
                  >
                    {k.gemerkt ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
                  </button>
                </div>

                {k.kurz && <p className="mb-3 text-[13px] leading-relaxed text-[#8a9bb0]">{k.kurz}</p>}

                <div className="mt-auto flex flex-wrap items-center gap-1.5">
                  {k.istTest && (
                    <span className="rounded border border-[#f5a524]/40 px-1.5 py-0.5 text-[10px] text-[#f5a524]">Testinhalt</span>
                  )}
                  {k.marken.map((m) => (
                    <span key={m.text} className={`rounded border px-1.5 py-0.5 text-[10px] ${TON[m.ton]}`}>
                      {m.text}
                    </span>
                  ))}
                  {k.tags.slice(0, 3).map((t) => (
                    <span key={t} className="text-[10px] text-[#7b8da5]">
                      #{t}
                    </span>
                  ))}
                  {vergleichPfad && (
                    <button
                      type="button"
                      onClick={() => schalteAuswahl(k.id)}
                      aria-pressed={gewaehlt}
                      disabled={!gewaehlt && auswahl.length >= 3}
                      className={`relative z-10 ml-auto inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] transition-colors disabled:opacity-40 ${
                        gewaehlt
                          ? "border-[#00b8ff] text-[#00b8ff]"
                          : "border-[#1a2840] text-[#8a9bb0] hover:text-[#c9d4e4]"
                      }`}
                    >
                      <Scale size={12} /> {gewaehlt ? "Ausgewählt" : "Vergleichen"}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {vergleichPfad && auswahl.length > 0 && (
        <div className="sticky bottom-4 z-20 mt-5 flex items-center gap-3 rounded-xl border border-[#00b8ff]/40 bg-[#0c1520]/95 px-4 py-3 backdrop-blur">
          <p className="flex-1 text-xs text-[#c9d4e4]">
            {auswahl.length} von 3 ausgewählt
            {auswahl.length < 2 && " — für einen Vergleich braucht es mindestens zwei"}
          </p>
          <button
            type="button"
            onClick={() => setAuswahl([])}
            aria-label="Auswahl leeren"
            className="rounded-md p-1.5 text-[#7b8da5] hover:text-[#c9d4e4]"
          >
            <X size={15} />
          </button>
          {auswahl.length >= 2 && (
            <Link
              href={`${vergleichPfad}?ids=${auswahl.join(",")}`}
              prefetch={false}
              className="rounded-lg bg-[#00b8ff] px-3.5 py-2 text-xs font-semibold text-black hover:bg-[#33c7ff]"
            >
              Nebeneinanderlegen
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
