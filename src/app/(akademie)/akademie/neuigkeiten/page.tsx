import { ExternalLink, Newspaper } from "lucide-react";

import { db } from "@/lib/db";
import { zeichen } from "@/lib/akademie/bibliothek";
import { eintraegeFuer } from "@/lib/akademie/bibliothek-dienst";
import { alsMitglied } from "@/lib/akademie/mitglied";
import { Gesehen } from "@/components/akademie/gesehen";
import { Textinhalt } from "@/components/akademie/textinhalt";

import { neuigkeitenGesehen } from "../bibliothek-aktionen";

export const dynamic = "force-dynamic";

const BEDEUTUNG: Record<string, { label: string; farbe: string }> = {
  hoch: { label: "Betrifft die meisten", farbe: "border-[#00b8ff]/40 text-[#00b8ff] bg-[#00b8ff]/[0.06]" },
  mittel: { label: "Gut zu wissen", farbe: "border-[#1a2840] text-[#8a9bb0]" },
  niedrig: { label: "Am Rand", farbe: "border-[#1a2840] text-[#7b8da5]" },
};

/**
 * Das AI Update Center.
 *
 * Keine Nachrichtenseite: Hier steht, was sich geändert hat und was das für
 * die eigene Arbeit heißt. Geschrieben von Menschen, nicht automatisch
 * eingesammelt — darum weniger Einträge und jeder mit Einordnung.
 */
export default async function NeuigkeitenSeite() {
  const kreis = await alsMitglied("/akademie/neuigkeiten");
  const [eintraege, einstellung] = await Promise.all([
    eintraegeFuer(kreis, "neuigkeit"),
    db.akademieEinstellung.findUnique({
      where: { userId: kreis.userId },
      select: { neuigkeitenGesehenAm: true },
    }),
  ]);
  const zuletzt = einstellung?.neuigkeitenGesehenAm ?? null;
  // Neu ist, was seit dem letzten Besuch dazugekommen ist. Beim ersten Besuch nichts —
  // sonst trüge jeder Eintrag das Kennzeichen, und es sagte nichts mehr.
  const istNeu = (geaendert: Date, datum: Date | null) =>
    zuletzt !== null && (datum ?? geaendert).getTime() > zuletzt.getTime();

  return (
    <div className="max-w-[760px]">
      <Gesehen melde={neuigkeitenGesehen} />
      <div className="mb-2 flex items-center gap-2.5">
        <Newspaper size={18} className="text-[#00b8ff]" />
        <h1 className="text-2xl font-bold text-[#f0f0f0]">AI Updates</h1>
      </div>
      <p className="mb-7 text-sm leading-relaxed text-[#8a9bb0]">
        Was sich bei KI-Werkzeugen und ihren Regeln geändert hat — und was das für Ihre Arbeit heißt.
      </p>

      {eintraege.length === 0 ? (
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-6 text-sm text-[#888]">
          Noch keine Neuigkeiten.
        </div>
      ) : (
        <ol className="space-y-4">
          {eintraege.map((e) => {
            const bedeutung = BEDEUTUNG[zeichen(e.daten, "bedeutung")];
            const wasTun = zeichen(e.daten, "wasTun");
            const quelle = zeichen(e.daten, "quelle");
            return (
              <li key={e.id} id={e.id} className="scroll-mt-6 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5 target:border-[#00b8ff]/60">
                <p className="mb-2 flex flex-wrap items-center gap-2 text-[11px] text-[#7b8da5]">
                  {e.datum && (
                    <time dateTime={e.datum.toISOString().slice(0, 10)}>
                      {e.datum.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" })}
                    </time>
                  )}
                  {e.kategorie && <span>· {e.kategorie}</span>}
                  {bedeutung && <span className={`rounded border px-1.5 py-0.5 text-[10px] ${bedeutung.farbe}`}>{bedeutung.label}</span>}
                  {istNeu(e.geaendert, e.datum) && (
                    <span className="rounded border border-[#3ddc97]/40 px-1.5 py-0.5 text-[10px] text-[#3ddc97]">Neu</span>
                  )}
                  {e.istTest && (
                    <span className="rounded border border-[#f5a524]/40 px-1.5 py-0.5 text-[10px] text-[#f5a524]">Testinhalt</span>
                  )}
                </p>
                <h2 className="mb-2 text-[17px] font-semibold leading-snug text-[#f0f0f0]">{e.titel}</h2>
                {e.kurz && <p className="text-sm leading-relaxed text-[#c9d4e4]">{e.kurz}</p>}
                {e.inhalt && (
                  <div className="mt-3 text-[13px]">
                    <Textinhalt text={e.inhalt} />
                  </div>
                )}
                {wasTun && (
                  <div className="mt-4 rounded-lg border border-[#12203a] bg-[#080c14] p-4">
                    <p className="mb-1 text-[11px] text-[#7b8da5]">Was das für Ihre Arbeit heißt</p>
                    <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[#c9d4e4]">{wasTun}</p>
                  </div>
                )}
                {quelle && (
                  <a
                    href={quelle}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1 text-xs text-[#00b8ff] hover:underline"
                  >
                    Quelle <ExternalLink size={12} />
                  </a>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
