"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";

import { fuerSuche } from "@/lib/akademie/bibliothek";

import { Textinhalt } from "./textinhalt";

export type Begriff = {
  id: string;
  titel: string;
  kurz: string | null;
  inhalt: string | null;
  beispiel: string;
  verwandt: string[];
  istTest: boolean;
};

/** Der Buchstabe, unter dem ein Begriff einsortiert wird. */
function buchstabe(titel: string): string {
  const b = fuerSuche(titel.trim()).charAt(0).toUpperCase();
  return /[A-Z]/.test(b) ? b : "#";
}

/**
 * Das Lexikon: alle Begriffe auf einer Seite, nach Buchstaben geordnet.
 *
 * Eine Seite und keine Einzelseiten, weil man im Lexikon selten einen
 * Begriff allein braucht — der nächste steht einen Verweis weiter.
 */
export function Lexikon({ begriffe }: { begriffe: Begriff[] }) {
  const [suche, setSuche] = useState("");

  const sortiert = useMemo(
    () => [...begriffe].sort((a, b) => fuerSuche(a.titel).localeCompare(fuerSuche(b.titel), "de")),
    [begriffe]
  );
  const anker = useMemo(() => new Map(begriffe.map((b) => [fuerSuche(b.titel), b.id])), [begriffe]);

  const treffer = useMemo(() => {
    const worte = fuerSuche(suche).split(/\s+/).filter(Boolean);
    if (worte.length === 0) return sortiert;
    return sortiert.filter((b) => {
      const text = fuerSuche([b.titel, b.kurz ?? "", b.inhalt ?? "", b.beispiel].join(" "));
      return worte.every((w) => text.includes(w));
    });
  }, [sortiert, suche]);

  const gruppen = useMemo(() => {
    const g = new Map<string, Begriff[]>();
    for (const b of treffer) {
      const k = buchstabe(b.titel);
      g.set(k, [...(g.get(k) ?? []), b]);
    }
    return [...g.entries()];
  }, [treffer]);

  return (
    <div>
      <label className="relative mb-4 block max-w-[440px]">
        <span className="sr-only">Begriff suchen</span>
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#7b8da5]" />
        <input
          type="search"
          value={suche}
          onChange={(e) => setSuche(e.target.value)}
          placeholder="Begriff suchen"
          className="w-full rounded-lg border border-[#1a2840] bg-[#0c1520] py-2.5 pl-9 pr-3 text-sm text-[#f0f0f0] placeholder-[#7b8da5] focus:border-[#00b8ff] focus:outline-none"
        />
      </label>

      {gruppen.length > 1 && (
        <nav aria-label="Buchstaben" className="mb-6 flex flex-wrap gap-1">
          {gruppen.map(([b]) => (
            <a
              key={b}
              href={`#buchstabe-${b}`}
              className="flex h-8 w-8 items-center justify-center rounded-md border border-[#1a2840] font-mono text-xs text-[#8a9bb0] hover:border-[#00b8ff]/60 hover:text-[#00b8ff]"
            >
              {b}
            </a>
          ))}
        </nav>
      )}

      <p className="mb-4 text-[11px] text-[#7b8da5]" aria-live="polite">
        {treffer.length} von {begriffe.length} Begriffen
      </p>

      {gruppen.length === 0 ? (
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-6 text-sm text-[#888]">
          Diesen Begriff gibt es im Lexikon nicht.
        </div>
      ) : (
        gruppen.map(([b, liste]) => (
          <section key={b} id={`buchstabe-${b}`} className="mb-8 scroll-mt-6">
            <h2 className="mb-3 font-mono text-sm text-[#00b8ff]">{b}</h2>
            <dl className="space-y-2.5">
              {liste.map((x) => (
                <div key={x.id} id={x.id} className="scroll-mt-6 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5 target:border-[#00b8ff]/60">
                  <dt className="mb-1.5 flex items-center gap-2 text-[15px] font-semibold text-[#f0f0f0]">
                    {x.titel}
                    {x.istTest && (
                      <span className="rounded border border-[#f5a524]/40 px-1.5 py-0.5 text-[10px] font-normal text-[#f5a524]">
                        Testinhalt
                      </span>
                    )}
                  </dt>
                  <dd>
                    {x.kurz && <p className="text-[13px] leading-relaxed text-[#c9d4e4]">{x.kurz}</p>}
                    {x.inhalt && (
                      <div className="mt-3 text-[13px]">
                        <Textinhalt text={x.inhalt} />
                      </div>
                    )}
                    {x.beispiel && (
                      <p className="mt-3 border-l-2 border-[#1a2840] pl-3 text-[13px] leading-relaxed text-[#8a9bb0]">
                        <span className="text-[#7b8da5]">Beispiel: </span>
                        {x.beispiel}
                      </p>
                    )}
                    {x.verwandt.length > 0 && (
                      <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[#7b8da5]">
                        Siehe auch:
                        {x.verwandt.map((v) => {
                          const ziel = anker.get(fuerSuche(v));
                          // Ein Verweis auf einen Begriff, den es nicht gibt, bleibt Text.
                          return ziel ? (
                            <a key={v} href={`#${ziel}`} onClick={() => setSuche("")} className="text-[#00b8ff] hover:underline">
                              {v}
                            </a>
                          ) : (
                            <span key={v} className="text-[#8a9bb0]">
                              {v}
                            </span>
                          );
                        })}
                      </p>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))
      )}
    </div>
  );
}
