import { redirect } from "next/navigation";
import { ExternalLink, Gift } from "lucide-react";

import { zeichen } from "@/lib/akademie/bibliothek";
import { eintraegeFuer } from "@/lib/akademie/bibliothek-dienst";
import { alsMitglied } from "@/lib/akademie/mitglied";
import { istFreigegeben } from "@/lib/akademie/zugriff";
import { Kopierknopf } from "@/components/akademie/kopierknopf";
import { Textinhalt } from "@/components/akademie/textinhalt";

export const dynamic = "force-dynamic";

/**
 * Mitgliedervorteile.
 *
 * Angebote Dritter — und darum als Werbung gekennzeichnet, jedes einzelne
 * und die Seite als Ganzes. Wer hier etwas abschließt, soll wissen, dass
 * OKUN daran verdienen kann.
 */
export default async function VorteileSeite() {
  const kreis = await alsMitglied("/akademie/vorteile");
  if (!(await istFreigegeben("partnerangebote"))) redirect("/akademie");
  const eintraege = await eintraegeFuer(kreis, "vorteil");

  return (
    <div className="max-w-[820px]">
      <div className="mb-2 flex items-center gap-2.5">
        <Gift size={18} className="text-[#00b8ff]" />
        <h1 className="text-2xl font-bold text-[#f0f0f0]">Member Benefits</h1>
      </div>
      <p className="mb-7 text-sm leading-relaxed text-[#8a9bb0]">
        Vergünstigungen bei Anbietern, mit denen wir zusammenarbeiten. Es sind Angebote Dritter; OKUN
        kann für Abschlüsse eine Vergütung erhalten.
      </p>

      {eintraege.length === 0 ? (
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-6 text-sm text-[#888]">
          Zurzeit gibt es keine Angebote.
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {eintraege.map((e) => {
            const anbieter = zeichen(e.daten, "anbieter");
            const code = zeichen(e.daten, "code");
            const url = zeichen(e.daten, "url");
            const gueltigBis = zeichen(e.daten, "gueltigBis");
            return (
              <li key={e.id} id={e.id} className="flex scroll-mt-6 flex-col rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
                <p className="mb-2 flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-wider text-[#f5a524]">
                  Werbung · Partnerangebot
                  {e.istTest && (
                    <span className="rounded border border-[#f5a524]/40 px-1.5 py-0.5 normal-case tracking-normal">Testinhalt</span>
                  )}
                </p>
                {anbieter && <p className="mb-1 text-[11px] text-[#5b6b7f]">{anbieter}</p>}
                <h2 className="mb-2 text-[15px] font-semibold text-[#f0f0f0]">{e.titel}</h2>
                {e.kurz && <p className="mb-3 text-[13px] leading-relaxed text-[#c9d4e4]">{e.kurz}</p>}
                {e.inhalt && (
                  <details className="mb-3 text-[12px] text-[#8a9bb0]">
                    <summary className="cursor-pointer text-[#8a9bb0] hover:text-[#c9d4e4]">Bedingungen</summary>
                    <div className="mt-2">
                      <Textinhalt text={e.inhalt} />
                    </div>
                  </details>
                )}
                <div className="mt-auto flex flex-wrap items-center gap-3">
                  {code && (
                    <span className="inline-flex items-center gap-2 text-xs text-[#8a9bb0]">
                      <code className="rounded bg-[#101c2e] px-2 py-1 font-mono text-[#8ad8ff]">{code}</code>
                      <Kopierknopf text={code} klein label="Code kopieren" />
                    </span>
                  )}
                  {url && (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      className="inline-flex items-center gap-1 text-xs text-[#00b8ff] hover:underline"
                    >
                      Zum Angebot <ExternalLink size={12} />
                    </a>
                  )}
                </div>
                {gueltigBis && <p className="mt-3 text-[11px] text-[#5b6b7f]">Gültig bis {gueltigBis}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
