"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Bot, Loader2, PlayCircle, SendHorizontal, Trash2 } from "lucide-react";

import type { Tutorantwort, Tutorverlauf } from "@/lib/akademie/tutor-dienst";
import { FRAGE_MAX } from "@/lib/akademie/tutor";

/**
 * Das Gespräch mit dem Tutor.
 *
 * Unter jeder Antwort stehen die Stellen, auf die sie sich stützt — als
 * Links in die Lektion, bei Videos an die Sekunde. Eine Antwort ohne Beleg
 * wäre eine Behauptung; mit Beleg ist sie ein Wegweiser.
 */
export function Tutor({
  verlauf,
  restAmAnfang,
  grenze,
  lektion,
  fragen,
  loeschen,
}: {
  verlauf: Tutorverlauf;
  restAmAnfang: number;
  grenze: number;
  /** Aus welcher Lektion heraus gefragt wird, falls aus einer. */
  lektion: { id: string; titel: string } | null;
  fragen: (frage: string, lektionId: string | null) => Promise<Tutorantwort>;
  loeschen: () => Promise<void>;
}) {
  const [eintraege, setEintraege] = useState(verlauf);
  const [frage, setFrage] = useState("");
  const [rest, setRest] = useState(restAmAnfang);
  const [hinweis, setHinweis] = useState<string | null>(null);
  const [laeuft, starte] = useTransition();
  const ende = useRef<HTMLDivElement | null>(null);

  function sende(e: React.FormEvent) {
    e.preventDefault();
    const text = frage.trim();
    if (!text || laeuft) return;
    setHinweis(null);
    starte(async () => {
      const a = await fragen(text, lektion?.id ?? null);
      if (a.art === "antwort") {
        setEintraege((alt) => [...alt, { id: a.id, frage: text, antwort: a.antwort, quellen: a.quellen, am: new Date().toISOString() }]);
        setRest(a.rest);
        setFrage("");
        // Zur neuen Antwort — aber erst, wenn sie gezeichnet ist.
        requestAnimationFrame(() => ende.current?.scrollIntoView({ block: "end", behavior: "smooth" }));
      } else if (a.art === "grenze") {
        setRest(0);
        setHinweis(`Für heute sind ${a.grenze} Fragen erreicht. Morgen geht es weiter — bis dahin hilft die Suche.`);
      } else if (a.art === "zu_schnell") {
        setHinweis("Einen Moment noch — die letzte Frage ist gerade erst beantwortet.");
      } else if (a.art === "aus") {
        setHinweis("Der Tutor ist gerade abgeschaltet.");
      } else if (a.art === "kein_zugang") {
        setHinweis("Bitte melden Sie sich neu an. Ihre Frage steht noch im Feld.");
      } else {
        setHinweis(a.text);
      }
    });
  }

  return (
    <div>
      {eintraege.length === 0 ? (
        <div className="mb-6 rounded-xl border border-[#1a2840] bg-[#0c1520] p-6">
          <Bot size={20} className="mb-3 text-[#00b8ff]" />
          <p className="text-sm leading-relaxed text-[#8a9bb0]">
            Stellen Sie eine Frage zum Kurs. Der Tutor sucht die passenden Stellen in den Lektionen und im Lexikon,
            antwortet daraus und zeigt Ihnen, wo es steht.
          </p>
        </div>
      ) : (
        <ol className="mb-6 space-y-5" aria-label="Verlauf">
          {eintraege.map((e) => (
            <li key={e.id}>
              <p className="mb-2 ml-auto w-fit max-w-[85%] rounded-xl rounded-br-sm border border-[#00b8ff]/30 bg-[#00b8ff]/[0.07] px-4 py-2.5 text-sm leading-relaxed text-[#eaf6ff]">
                {e.frage}
              </p>
              <div className="rounded-xl rounded-tl-sm border border-[#1a2840] bg-[#0c1520] p-4 sm:p-5">
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#c9d4e4]">{e.antwort}</p>
                {e.quellen.length > 0 && (
                  <ul className="mt-4 space-y-1.5 border-t border-[#12203a] pt-3" aria-label="Stellen im Kurs">
                    {e.quellen.map((q) => (
                      <li key={q.nummer}>
                        <Link
                          href={q.href}
                          prefetch={false}
                          className="group flex items-center gap-2.5 rounded-md px-1 py-1 text-[12.5px] text-[#8a9bb0] hover:text-[#f0f0f0]"
                        >
                          <span className="font-mono text-[11px] text-[#7b8da5]">[{q.nummer}]</span>
                          {q.marke && <PlayCircle size={13} className="shrink-0 text-[#00b8ff]" aria-hidden />}
                          <span className="min-w-0 flex-1 truncate group-hover:underline">{q.titel}</span>
                          {q.marke && <span className="shrink-0 font-mono text-[11px] text-[#00b8ff]">{q.marke}</span>}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
      <div ref={ende} />

      <form onSubmit={sende} className="sticky bottom-4 rounded-xl border border-[#1f3049] bg-[#0a121d]/95 p-3 shadow-[0_12px_40px_rgba(0,0,0,.5)] backdrop-blur">
        {lektion && (
          <p className="mb-2 px-1 text-[11px] text-[#7b8da5]">
            Sie fragen aus der Lektion „{lektion.titel}“ — Stellen daraus haben Vorrang.
          </p>
        )}
        <div className="flex items-end gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Ihre Frage</span>
            <textarea
              value={frage}
              onChange={(e) => setFrage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) sende(e);
              }}
              rows={2}
              maxLength={FRAGE_MAX}
              disabled={laeuft || rest <= 0}
              placeholder={rest <= 0 ? "Für heute sind alle Fragen gestellt." : "Ihre Frage zum Kurs …"}
              className="w-full resize-none bg-transparent px-2 py-1.5 text-sm text-[#f0f0f0] placeholder-[#7b8da5] focus:outline-none disabled:opacity-60"
            />
          </label>
          <button
            type="submit"
            disabled={laeuft || !frage.trim() || rest <= 0}
            aria-label="Frage stellen"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#00b8ff] text-black transition-colors hover:bg-[#33c7ff] disabled:opacity-40"
          >
            {laeuft ? <Loader2 size={17} className="animate-spin motion-reduce:animate-none" /> : <SendHorizontal size={17} />}
          </button>
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 px-1 text-[11px] text-[#7b8da5]" aria-live="polite">
          <span>
            Noch {rest} von {grenze} Fragen heute
          </span>
          {laeuft && <span className="text-[#8a9bb0]">Der Tutor sucht und antwortet …</span>}
          {hinweis && <span className="text-[#f5a524]">{hinweis}</span>}
        </p>
      </form>

      {eintraege.length > 0 && (
        <form
          action={async () => {
            await loeschen();
            setEintraege([]);
          }}
          className="mt-6"
        >
          <button className="inline-flex items-center gap-1.5 text-[11px] text-[#7b8da5] hover:text-[#ff6b6b]">
            <Trash2 size={12} /> Verlauf löschen
          </button>
        </form>
      )}
    </div>
  );
}
