import { notFound } from "next/navigation";

import { stufenLabel, zeichen, zeilen } from "@/lib/akademie/bibliothek";
import { oeffneEintrag } from "@/lib/akademie/bibliothek-dienst";
import { alsMitglied } from "@/lib/akademie/mitglied";
import { Eintragskopf, Gebremst } from "@/components/akademie/eintragskopf";
import { platzhalterMitErklaerung } from "@/lib/akademie/vorlage";
import { Promptwerkstatt } from "@/components/akademie/promptwerkstatt";

import { eintragMerken, promptAnlegen } from "../../bibliothek-aktionen";

export const dynamic = "force-dynamic";

/** Ein Prompt der Bibliothek: ausfüllen, kopieren, für sich übernehmen. */
export default async function PromptEinzelseite({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const kreis = await alsMitglied(`/akademie/prompts/${id}`);
  const oeffnung = await oeffneEintrag(kreis, "prompt", id);
  if (oeffnung.status === "fehlt") notFound();
  if (oeffnung.status === "gebremst") return <Gebremst grenze={oeffnung.grenze} zurueck="/akademie/prompts" />;

  const e = oeffnung.eintrag;
  const text = zeichen(e.daten, "text");
  const platzhalter = platzhalterMitErklaerung(
    text,
    zeilen(e.daten, "variablen").map((v) => ({
      name: String(v.name ?? ""),
      label: String(v.label ?? ""),
      beispiel: String(v.beispiel ?? ""),
      lang: v.lang === true,
    }))
  );
  const stufe = stufenLabel(zeichen(e.daten, "stufe"));
  const modell = zeichen(e.daten, "modell");
  const ergebnis = zeichen(e.daten, "ergebnis");
  const hinweis = zeichen(e.daten, "hinweis");

  return (
    <div>
      <Eintragskopf
        zurueck="/akademie/prompts"
        zurueckLabel="Prompt Library"
        id={e.id}
        titel={e.titel}
        kurz={e.kurz}
        kategorie={e.kategorie}
        istTest={e.istTest}
        gemerkt={e.gemerkt}
        merken={eintragMerken}
      >
        {(stufe || modell) && (
          <p className="mt-3 text-[11px] text-[#7b8da5]">
            {[stufe, modell && `Gedacht für: ${modell}`].filter(Boolean).join(" · ")}
          </p>
        )}
      </Eintragskopf>

      <Promptwerkstatt
        text={text}
        platzhalter={platzhalter}
        speichern={promptAnlegen.bind(null, {
          titel: e.titel,
          kategorie: e.kategorie,
          text,
          vorlageId: e.id,
        })}
      />

      {(ergebnis || hinweis) && (
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          {ergebnis && (
            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
              <h2 className="mb-2 text-sm font-semibold text-[#f0f0f0]">So sieht ein gutes Ergebnis aus</h2>
              <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[#8a9bb0]">{ergebnis}</p>
            </section>
          )}
          {hinweis && (
            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
              <h2 className="mb-2 text-sm font-semibold text-[#f0f0f0]">Worauf achten</h2>
              <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[#8a9bb0]">{hinweis}</p>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
