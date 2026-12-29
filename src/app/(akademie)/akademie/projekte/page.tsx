import Link from "next/link";
import { redirect } from "next/navigation";
import { FileDown, FolderKanban, Plus } from "lucide-react";

import { alsMitglied } from "@/lib/akademie/mitglied";
import { PROJEKTE_MAX, STATUS_LABEL } from "@/lib/akademie/projekte";
import { meineProjekte } from "@/lib/akademie/projekte-dienst";
import { istFreigegeben } from "@/lib/akademie/zugriff";

import { projektAnlegen } from "./aktionen";

export const dynamic = "force-dynamic";

const FARBE = {
  entwurf: "border-[#1a2840] text-[#8a9bb0]",
  eingereicht: "border-[#00b8ff]/40 text-[#00b8ff]",
  zurueck: "border-[#f5a524]/40 text-[#f5a524]",
  angenommen: "border-[#3ddc97]/40 text-[#3ddc97]",
} as const;

/**
 * Das Portfolio.
 *
 * Was jemand mit dem Gelernten im eigenen Betrieb gemacht hat — in drei
 * Teilen: Ausgangslage, Vorgehen, Ergebnis. Daraus entsteht ein PDF, das
 * man vorzeigen kann.
 */
export default async function ProjekteSeite({ searchParams }: { searchParams: Promise<{ hinweis?: string }> }) {
  const kreis = await alsMitglied("/akademie/projekte");
  if (!(await istFreigegeben("projekte_privat"))) redirect("/akademie");
  const [projekte, mitReview, { hinweis }] = await Promise.all([
    meineProjekte(kreis.userId),
    istFreigegeben("projekt_review"),
    searchParams,
  ]);

  return (
    <div className="max-w-[820px]">
      <div className="mb-2 flex flex-wrap items-center gap-3">
        <FolderKanban size={18} className="text-[#00b8ff]" />
        <h1 className="mr-auto text-2xl font-bold text-[#f0f0f0]">Meine Projekte</h1>
        {projekte.length > 0 && (
          <a
            href="/api/akademie/portfolio"
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3.5 py-2 text-xs text-[#c9d4e4] hover:border-[#00b8ff]/60 hover:text-[#f0f0f0]"
          >
            <FileDown size={14} /> Portfolio als PDF
          </a>
        )}
      </div>
      <p className="mb-7 max-w-[640px] text-sm leading-relaxed text-[#8a9bb0]">
        Halten Sie fest, was Sie mit dem Gelernten gemacht haben: wo Sie standen, was Sie getan haben, was dabei
        herauskam. Die Projekte gehören Ihnen und sind nur für Sie sichtbar
        {mitReview ? " — bis Sie eines zur Rückmeldung einreichen." : "."}
      </p>

      {hinweis && (
        <div role="alert" className="mb-6 rounded-lg border border-[#f5a524]/40 bg-[#f5a524]/[0.06] px-4 py-3 text-sm text-[#f5a524]">
          {hinweis}
        </div>
      )}

      {projekte.length > 0 && (
        <ul className="mb-8 space-y-2">
          {projekte.map((p) => (
            <li key={p.id} className="relative rounded-xl border border-[#1a2840] bg-[#0c1520] p-5 hover:border-[#2a3d5c]">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <h2 className="mr-auto text-[15px] font-semibold text-[#f0f0f0]">
                  <Link href={`/akademie/projekte/${p.id}`} className="after:absolute after:inset-0 hover:text-[#00b8ff]">
                    {p.titel}
                  </Link>
                </h2>
                <span className={`rounded border px-1.5 py-0.5 text-[10px] ${FARBE[p.status]}`}>{STATUS_LABEL[p.status]}</span>
              </div>
              {p.ausgangslage && <p className="line-clamp-2 text-[13px] leading-relaxed text-[#8a9bb0]">{p.ausgangslage}</p>}
              <p className="mt-2 text-[11px] text-[#5b6b7f]">zuletzt geändert am {p.geaendert.toLocaleDateString("de-DE")}</p>
            </li>
          ))}
        </ul>
      )}

      {projekte.length < PROJEKTE_MAX && (
        <form action={projektAnlegen} className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
          <label className="block">
            <span className="mb-1.5 block text-xs text-[#c9d4e4]">Neues Projekt</span>
            <span className="flex flex-col gap-2 sm:flex-row">
              <input
                name="titel"
                required
                maxLength={160}
                placeholder="z. B. Angebote in der halben Zeit schreiben"
                className="flex-1 rounded-lg border border-[#1a2840] bg-[#080c14] px-3 py-2.5 text-sm text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none"
              />
              <button className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#00b8ff] px-4 py-2.5 text-xs font-semibold text-black hover:bg-[#33c7ff]">
                <Plus size={14} /> Anlegen
              </button>
            </span>
          </label>
        </form>
      )}
    </div>
  );
}
