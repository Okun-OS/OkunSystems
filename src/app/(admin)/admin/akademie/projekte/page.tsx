import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, FolderKanban } from "lucide-react";

import { auth } from "@/auth";
import { eingereichteProjekte, zuletztBewertet } from "@/lib/akademie/projekte-dienst";
import { sichereAdresse } from "@/lib/akademie/lektion";
import { istFreigegeben } from "@/lib/akademie/zugriff";

import { bewerte } from "./actions";

export const dynamic = "force-dynamic";

const feld =
  "w-full bg-[#080c14] border border-[#1a2840] rounded-lg px-3 py-2 text-sm text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none";

/**
 * Eingereichte Projekte bewerten.
 *
 * Hier steht nur, was jemand eingereicht hat. Entwürfe gehören den
 * Lernenden und erscheinen auf keiner Seite der Verwaltung.
 */
export default async function ProjektVerwaltung({ searchParams }: { searchParams: Promise<{ hinweis?: string }> }) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");

  const [offen, bewertet, mitReview, { hinweis }] = await Promise.all([
    eingereichteProjekte(),
    zuletztBewertet(),
    istFreigegeben("projekt_review"),
    searchParams,
  ]);

  return (
    <div className="max-w-[820px] mx-auto">
      <Link href="/admin/akademie" className="text-[#5b6b7f] hover:text-[#c9d4e4] text-xs flex items-center gap-1 mb-6">
        <ArrowLeft size={14} /> Academy
      </Link>
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <FolderKanban size={18} className="text-[#00b8ff]" />
          <h1 className="text-2xl font-bold text-[#f0f0f0]">Projekte</h1>
        </div>
        <p className="text-[#888] text-sm">
          {offen.length === 0
            ? "Kein Projekt wartet auf Rückmeldung."
            : offen.length === 1
              ? "Ein Projekt wartet auf Rückmeldung."
              : `${offen.length} Projekte warten auf Rückmeldung — das älteste zuerst.`}
          {!mitReview && " Die Bewertung ist derzeit abgeschaltet: Lernende können nichts einreichen."}
        </p>
      </div>

      {hinweis && (
        <div role="alert" className="mb-6 rounded-lg border border-[#f5a524]/40 bg-[#f5a524]/[0.06] px-4 py-3 text-sm text-[#f5a524]">
          {hinweis}
        </div>
      )}

      <div className="space-y-5 mb-10">
        {offen.map((p) => {
          const link = sichereAdresse(p.link);
          return (
            <article key={p.id} id={p.id} className="scroll-mt-6 bg-[#0c1520] border border-[#1a2840] rounded-xl p-6">
              <p className="text-[11px] text-[#5b6b7f] mb-1">
                {p.user.name ?? p.user.email} · {p.user.email} · eingereicht am{" "}
                {p.eingereichtAm?.toLocaleDateString("de-DE") ?? "—"}
              </p>
              <h2 className="text-lg font-semibold text-[#f0f0f0] mb-1">{p.titel}</h2>
              {p.werkzeuge && <p className="text-xs text-[#8a9bb0] mb-4">Eingesetzt: {p.werkzeuge}</p>}
              {[
                ["Ausgangslage", p.ausgangslage],
                ["Vorgehen", p.vorgehen],
                ["Ergebnis", p.ergebnis],
              ].map(([titel, text]) => (
                <div key={titel} className="mb-4">
                  <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#5b6b7f] mb-1">{titel}</h3>
                  <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[#c9d4e4]">{text}</p>
                </div>
              ))}
              {link && (
                <a href={link} target="_blank" rel="noopener noreferrer" className="mb-4 inline-block break-all text-xs text-[#00b8ff] hover:underline">
                  {link}
                </a>
              )}

              <form action={bewerte} className="border-t border-[#12203a] pt-4">
                <input type="hidden" name="id" value={p.id} />
                <label className="block mb-3">
                  <span className="mb-1 block text-xs text-[#c9d4e4]">Rückmeldung</span>
                  <textarea
                    name="rueckmeldung"
                    rows={4}
                    maxLength={4000}
                    className={feld}
                    placeholder="Was gelungen ist, was fehlt, was der nächste Schritt wäre. Beim Zurückgeben Pflicht."
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    name="urteil"
                    value="annehmen"
                    className="bg-[#00b8ff] text-black font-semibold text-xs rounded-lg px-4 py-2 hover:bg-[#33c7ff] transition-colors"
                  >
                    Annehmen
                  </button>
                  <button
                    name="urteil"
                    value="zurueck"
                    className="rounded-lg border border-[#1a2840] px-4 py-2 text-xs text-[#c9d4e4] hover:border-[#f5a524]/60"
                  >
                    Zur Überarbeitung zurückgeben
                  </button>
                </div>
              </form>
            </article>
          );
        })}
      </div>

      {bewertet.length > 0 && (
        <section>
          <h2 className="text-[#f0f0f0] font-semibold text-sm mb-3">Zuletzt bewertet</h2>
          <ul className="space-y-1.5">
            {bewertet.map((p) => (
              <li key={p.id} className="flex items-center gap-3 bg-[#0c1520] border border-[#1a2840] rounded-lg px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-[#c9d4e4]">{p.titel}</span>
                  <span className="block truncate text-[11px] text-[#5b6b7f]">
                    {p.user.name ?? p.user.email} · {p.bewertetAm?.toLocaleDateString("de-DE")}
                  </span>
                </span>
                <span
                  className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] ${
                    p.status === "angenommen" ? "border-[#3ddc97]/40 text-[#3ddc97]" : "border-[#f5a524]/40 text-[#f5a524]"
                  }`}
                >
                  {p.status === "angenommen" ? "angenommen" : "zurückgegeben"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
