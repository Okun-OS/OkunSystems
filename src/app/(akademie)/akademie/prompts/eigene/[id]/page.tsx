import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FlaskConical, History, RotateCcw, Trash2 } from "lucide-react";

import { meinPrompt } from "@/lib/akademie/bibliothek-dienst";
import { alsMitglied } from "@/lib/akademie/mitglied";
import { istFreigegeben } from "@/lib/akademie/zugriff";
import { Prompteditor } from "@/components/akademie/prompteditor";

import { promptAnlegen, promptLoeschen, promptSpeichern, promptWiederherstellen } from "../../../bibliothek-aktionen";

export const dynamic = "force-dynamic";

const datum = (iso: string) =>
  new Date(iso).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/**
 * Ein eigener Prompt — oder, unter „neu", ein leerer.
 *
 * Darunter die Stände: Jede Änderung am Wortlaut bleibt erhalten und lässt
 * sich zurückholen. Zurückholen heißt hier: der alte Wortlaut wird der
 * neueste Stand. Gelöscht wird dabei nichts.
 */
export default async function EigenerPromptSeite({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ stand?: string }>;
}) {
  const { id } = await params;
  const { stand } = await searchParams;
  const kreis = await alsMitglied(`/akademie/prompts/eigene/${id}`);
  const neu = id === "neu";
  const prompt = neu ? null : await meinPrompt(kreis.userId, id);
  if (!neu && !prompt) notFound();

  const aktuell = prompt?.versionen[0];
  const mitPlayground = await istFreigegeben("playground");

  return (
    <div className="max-w-[920px]">
      <Link
        href="/akademie/prompts?ansicht=eigene"
        className="mb-5 inline-flex items-center gap-1 text-xs text-[#5b6b7f] hover:text-[#c9d4e4]"
      >
        <ArrowLeft size={14} /> Meine Prompts
      </Link>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-2xl font-bold text-[#f0f0f0]">{neu ? "Neuer Prompt" : prompt?.titel}</h1>
        {prompt && mitPlayground && (
          <Link
            href={`/akademie/playground?prompt=${prompt.id}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3.5 py-2 text-xs text-[#c9d4e4] hover:border-[#00b8ff]/60 hover:text-[#f0f0f0]"
          >
            <FlaskConical size={14} /> Im Playground ausprobieren
          </Link>
        )}
      </div>

      <Prompteditor
        // Nach dem Zurückholen eines Standes soll der Editor den neuen Wortlaut zeigen —
        // beim gewöhnlichen Speichern aber stehen bleiben, samt seiner Meldung.
        key={`${id}-${stand ?? ""}`}
        id={neu ? null : id}
        anfang={{ titel: prompt?.titel ?? "", kategorie: prompt?.kategorie ?? "", text: aktuell?.text ?? "" }}
        anlegen={promptAnlegen}
        speichern={promptSpeichern}
      />

      {prompt && (
        <>
          <section className="mt-8">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#f0f0f0]">
              <History size={15} className="text-[#00b8ff]" /> Stände
            </h2>
            <ol className="space-y-1.5">
              {prompt.versionen.map((v, i) => (
                <li key={v.nummer} className="rounded-lg border border-[#1a2840] bg-[#0c1520]">
                  <details>
                    <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm text-[#c9d4e4]">
                      <span className="font-mono text-[11px] text-[#5b6b7f]">Stand {v.nummer}</span>
                      <span className="text-[11px] text-[#5b6b7f]">{datum(v.am)}</span>
                      {v.notiz && <span className="text-[12px] text-[#8a9bb0]">{v.notiz}</span>}
                      {i === 0 && (
                        <span className="ml-auto rounded border border-[#00b8ff]/40 px-1.5 py-0.5 text-[10px] text-[#00b8ff]">
                          aktuell
                        </span>
                      )}
                    </summary>
                    <div className="border-t border-[#12203a] px-4 py-3">
                      <pre className="mb-3 max-h-[320px] overflow-auto whitespace-pre-wrap break-words font-mono text-[12px] leading-relaxed text-[#8a9bb0]">
                        {v.text}
                      </pre>
                      {i > 0 && (
                        <form action={promptWiederherstellen}>
                          <input type="hidden" name="id" value={prompt.id} />
                          <input type="hidden" name="nummer" value={v.nummer} />
                          <button className="inline-flex items-center gap-1.5 rounded-md border border-[#1a2840] px-2.5 py-1.5 text-[11px] text-[#c9d4e4] hover:border-[#00b8ff]/60">
                            <RotateCcw size={12} /> Diesen Stand zurückholen
                          </button>
                        </form>
                      )}
                    </div>
                  </details>
                </li>
              ))}
            </ol>
          </section>

          <details className="mt-8 rounded-lg border border-[#1a2840] bg-[#0c1520]">
            <summary className="flex cursor-pointer items-center gap-2 px-4 py-3 text-xs text-[#8a9bb0] hover:text-[#ff6b6b]">
              <Trash2 size={13} /> Prompt löschen
            </summary>
            <form action={promptLoeschen} className="border-t border-[#12203a] px-4 py-3">
              <input type="hidden" name="id" value={prompt.id} />
              <p className="mb-3 text-xs leading-relaxed text-[#8a9bb0]">
                Der Prompt und alle seine Stände werden gelöscht. Das lässt sich nicht zurücknehmen.
              </p>
              <button className="rounded-md border border-[#ff6b6b]/50 px-3 py-1.5 text-[11px] text-[#ff6b6b] hover:bg-[#ff6b6b]/10">
                Endgültig löschen
              </button>
            </form>
          </details>
        </>
      )}
    </div>
  );
}
