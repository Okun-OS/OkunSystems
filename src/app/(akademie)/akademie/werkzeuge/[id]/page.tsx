import { notFound } from "next/navigation";
import { ExternalLink, Minus, Plus, ShieldCheck, Star } from "lucide-react";

import { oeffneEintrag } from "@/lib/akademie/bibliothek-dienst";
import { alsMitglied } from "@/lib/akademie/mitglied";
import { alsWerkzeug, dreiwertLabel } from "@/lib/akademie/werkzeug";
import { istFreigegeben } from "@/lib/akademie/zugriff";
import { Eintragskopf, Gebremst } from "@/components/akademie/eintragskopf";
import { Kopierknopf } from "@/components/akademie/kopierknopf";
import { Textinhalt } from "@/components/akademie/textinhalt";

import { eintragMerken } from "../../bibliothek-aktionen";

export const dynamic = "force-dynamic";

const karte = "rounded-xl border border-[#1a2840] bg-[#0c1520] p-5";

/** Ein Werkzeug: was es kann, was es kostet, was zum Datenschutz bekannt ist. */
export default async function WerkzeugEinzelseite({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const kreis = await alsMitglied(`/akademie/werkzeuge/${id}`);
  const oeffnung = await oeffneEintrag(kreis, "werkzeug", id);
  if (oeffnung.status === "fehlt") notFound();
  if (oeffnung.status === "gebremst") return <Gebremst grenze={oeffnung.grenze} zurueck="/akademie/werkzeuge" />;

  const e = oeffnung.eintrag;
  const w = alsWerkzeug(e.daten, await istFreigegeben("partnerangebote"));

  return (
    <div className="max-w-[920px]">
      <Eintragskopf
        zurueck="/akademie/werkzeuge"
        zurueckLabel="AI Tool Directory"
        id={e.id}
        titel={e.titel}
        kurz={e.kurz}
        kategorie={e.kategorie}
        istTest={e.istTest}
        gemerkt={e.gemerkt}
        merken={eintragMerken}
      >
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#8a9bb0]">
          {w.empfohlen && (
            <span className="inline-flex items-center gap-1 rounded border border-[#00b8ff]/40 bg-[#00b8ff]/[0.06] px-2 py-1 text-[#00b8ff]">
              <Star size={12} /> Empfehlung von OKUN
            </span>
          )}
          {w.anbieter && <span>{w.anbieter}</span>}
          {(w.preisLabel || w.preisHinweis) && <span>{[w.preisLabel, w.preisHinweis].filter(Boolean).join(" · ")}</span>}
          {w.url && (
            <a
              href={w.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#00b8ff] hover:underline"
            >
              Zur Website <ExternalLink size={12} />
            </a>
          )}
        </div>
      </Eintragskopf>

      {w.einsatz.length > 0 && (
        <section className={`${karte} mb-5`}>
          <h2 className="mb-3 text-sm font-semibold text-[#f0f0f0]">Wofür es taugt</h2>
          <ul className="flex flex-wrap gap-2">
            {w.einsatz.map((x) => (
              <li key={x} className="rounded-full border border-[#1a2840] px-3 py-1.5 text-xs text-[#c9d4e4]">
                {x}
              </li>
            ))}
          </ul>
        </section>
      )}

      {(w.staerken.length > 0 || w.schwaechen.length > 0) && (
        <div className="mb-5 grid gap-5 md:grid-cols-2">
          {w.staerken.length > 0 && (
            <section className={karte}>
              <h2 className="mb-3 text-sm font-semibold text-[#f0f0f0]">Stärken</h2>
              <ul className="space-y-2">
                {w.staerken.map((x) => (
                  <li key={x} className="flex gap-2 text-[13px] leading-relaxed text-[#c9d4e4]">
                    <Plus size={14} className="mt-0.5 shrink-0 text-[#3ddc97]" /> {x}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {w.schwaechen.length > 0 && (
            <section className={karte}>
              <h2 className="mb-3 text-sm font-semibold text-[#f0f0f0]">Schwächen</h2>
              <ul className="space-y-2">
                {w.schwaechen.map((x) => (
                  <li key={x} className="flex gap-2 text-[13px] leading-relaxed text-[#c9d4e4]">
                    <Minus size={14} className="mt-0.5 shrink-0 text-[#f5a524]" /> {x}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {e.inhalt && (
        <section className={`${karte} mb-5`}>
          <h2 className="mb-3 text-sm font-semibold text-[#f0f0f0]">Einschätzung</h2>
          <Textinhalt text={e.inhalt} />
        </section>
      )}

      <section className={`${karte} mb-5`}>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#f0f0f0]">
          <ShieldCheck size={15} className="text-[#00b8ff]" /> Datenschutz
        </h2>
        <dl className="grid gap-x-6 gap-y-3 text-[13px] sm:grid-cols-3">
          <div>
            <dt className="text-[11px] text-[#5b6b7f]">Sitz des Anbieters</dt>
            <dd className="text-[#c9d4e4]">{w.sitz || "Nicht bekannt"}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-[#5b6b7f]">Verarbeitung in der EU möglich</dt>
            <dd className="text-[#c9d4e4]">{dreiwertLabel(w.euHosting)}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-[#5b6b7f]">Auftragsverarbeitungsvertrag</dt>
            <dd className="text-[#c9d4e4]">{dreiwertLabel(w.avv)}</dd>
          </div>
        </dl>
        {w.datenschutzHinweis && (
          <p className="mt-4 whitespace-pre-wrap text-[13px] leading-relaxed text-[#8a9bb0]">{w.datenschutzHinweis}</p>
        )}
        <p className="mt-4 text-[11px] leading-relaxed text-[#5b6b7f]">
          {w.stand ? `Stand der Angaben: ${w.stand}. ` : ""}
          Anbieter ändern ihre Bedingungen. Vor dem Einsatz mit personenbezogenen oder vertraulichen Daten
          prüfen Sie bitte die aktuellen Unterlagen des Anbieters — diese Angaben ersetzen keine eigene
          Prüfung.
        </p>
      </section>

      {w.partner && (
        <section className="rounded-xl border border-[#f5a524]/30 bg-[#0c1520] p-5">
          <p className="mb-2 text-[10px] uppercase tracking-wider text-[#f5a524]">Werbung · Partnerangebot</p>
          <p className="mb-3 text-sm leading-relaxed text-[#c9d4e4]">{w.partner.text}</p>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={w.partner.url}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3.5 py-2 text-xs text-[#c9d4e4] hover:border-[#00b8ff]/60"
            >
              Zum Angebot <ExternalLink size={12} />
            </a>
            {w.partner.code && (
              <span className="inline-flex items-center gap-2 text-xs text-[#8a9bb0]">
                Code: <code className="rounded bg-[#101c2e] px-2 py-1 font-mono text-[#8ad8ff]">{w.partner.code}</code>
                <Kopierknopf text={w.partner.code} klein />
              </span>
            )}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-[#5b6b7f]">
            OKUN kann für Abschlüsse über diesen Link eine Vergütung erhalten. Auf die Einschätzung oben hat
            das keinen Einfluss.
          </p>
        </section>
      )}
    </div>
  );
}
