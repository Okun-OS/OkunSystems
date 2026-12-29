import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowUp, Eye, EyeOff, Pencil, Plus } from "lucide-react";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { ARTEN, BESCHREIBUNG, istEintragsart, type Eintragsart } from "@/lib/akademie/bibliothek";
import { abrufeJeEintrag } from "@/lib/akademie/bibliothek-dienst";

import { schalteEintrag, verschiebeEintrag } from "./actions";

export const dynamic = "force-dynamic";

/**
 * Die Bibliothek verwalten.
 *
 * Sieben Arten, eine Seite: Prompts, Prompt-Rahmen, Werkzeuge, Abläufe,
 * Begriffe, Neuigkeiten, Vorteile. Jede Zeile zeigt, ob der Eintrag zu
 * sehen ist und wie oft er in den letzten 30 Tagen geöffnet wurde.
 */
export default async function BibliothekVerwaltung({
  searchParams,
}: {
  searchParams: Promise<{ art?: string }>;
}) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");

  const gewaehlt = (await searchParams).art ?? "";
  const art: Eintragsart = istEintragsart(gewaehlt) ? gewaehlt : "prompt";
  const b = BESCHREIBUNG[art];

  const [eintraege, zahlen, geoeffnet] = await Promise.all([
    db.akademieEintrag.findMany({
      where: { art },
      orderBy: art === "neuigkeit" ? [{ datum: "desc" }, { createdAt: "desc" }] : [{ position: "asc" }, { titel: "asc" }],
      include: { lektion: { select: { title: true } } },
    }),
    db.akademieEintrag.groupBy({ by: ["art"], _count: { _all: true } }),
    abrufeJeEintrag(art),
  ]);
  const anzahl = new Map(zahlen.map((z) => [z.art, z._count._all]));

  return (
    <div className="max-w-[980px] mx-auto">
      <Link href="/admin/akademie" className="text-[#5b6b7f] hover:text-[#c9d4e4] text-xs flex items-center gap-1 mb-6">
        <ArrowLeft size={14} /> Academy
      </Link>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold text-[#f0f0f0]">Bibliothek</h1>
          <p className="text-[#888] text-sm mt-1">
            Was Mitglieder über die Lektionen hinaus bekommen. Ein Menüpunkt erscheint bei ihnen erst, wenn
            es dazu einen sichtbaren Eintrag gibt.
          </p>
        </div>
        <Link
          href={`/admin/akademie/bibliothek/neu?art=${art}`}
          className="inline-flex items-center gap-1.5 bg-[#00b8ff] text-black font-semibold text-xs rounded-lg px-4 py-2 hover:bg-[#33c7ff] transition-colors"
        >
          <Plus size={14} /> {b.einzahl} anlegen
        </Link>
      </div>

      <nav className="mb-6 flex flex-wrap gap-2" aria-label="Art">
        {ARTEN.map((a) => (
          <Link
            key={a}
            href={`/admin/akademie/bibliothek?art=${a}`}
            aria-current={a === art ? "page" : undefined}
            className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${
              a === art
                ? "border-[#00b8ff] bg-[#00b8ff]/10 text-[#00b8ff]"
                : "border-[#1a2840] text-[#8a9bb0] hover:text-[#c9d4e4]"
            }`}
          >
            {BESCHREIBUNG[a].mehrzahl} <span className="text-[#5b6b7f]">{anzahl.get(a) ?? 0}</span>
          </Link>
        ))}
      </nav>

      {eintraege.length === 0 ? (
        <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-6 text-sm text-[#888]">
          Noch kein Eintrag dieser Art.
        </div>
      ) : (
        <ul className="space-y-1.5">
          {eintraege.map((e, i) => (
            <li key={e.id} className="flex items-center gap-3 bg-[#0c1520] border border-[#1a2840] rounded-lg px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm text-[#f0f0f0]">
                  <Link href={`/admin/akademie/bibliothek/${e.id}`} className="truncate hover:text-[#00b8ff]">
                    {e.titel}
                  </Link>
                  {e.istTest && (
                    <span className="rounded border border-[#f5a524]/40 px-1.5 py-0.5 text-[10px] text-[#f5a524]">Test</span>
                  )}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-[#5b6b7f]">
                  {[
                    e.kategorie,
                    e.datum ? e.datum.toLocaleDateString("de-DE") : null,
                    e.lektion ? `zu: ${e.lektion.title}` : null,
                    b.mitDetailseite ? `${geoeffnet.get(e.id) ?? 0}× geöffnet in 30 Tagen` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>

              {art !== "neuigkeit" && (
                <div className="flex shrink-0 items-center">
                  <form action={verschiebeEintrag}>
                    <input type="hidden" name="id" value={e.id} />
                    <input type="hidden" name="richtung" value="hoch" />
                    <button disabled={i === 0} aria-label="Nach oben" className="p-1.5 text-[#5b6b7f] hover:text-[#c9d4e4] disabled:opacity-30">
                      <ArrowUp size={14} />
                    </button>
                  </form>
                  <form action={verschiebeEintrag}>
                    <input type="hidden" name="id" value={e.id} />
                    <input type="hidden" name="richtung" value="runter" />
                    <button
                      disabled={i === eintraege.length - 1}
                      aria-label="Nach unten"
                      className="p-1.5 text-[#5b6b7f] hover:text-[#c9d4e4] disabled:opacity-30"
                    >
                      <ArrowDown size={14} />
                    </button>
                  </form>
                </div>
              )}

              <form action={schalteEintrag} className="shrink-0">
                <input type="hidden" name="id" value={e.id} />
                <button
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] ${
                    e.sichtbar ? "border-[#3ddc97]/40 text-[#3ddc97]" : "border-[#1a2840] text-[#8a9bb0] hover:text-[#c9d4e4]"
                  }`}
                >
                  {e.sichtbar ? <Eye size={12} /> : <EyeOff size={12} />}
                  {e.sichtbar ? "Sichtbar" : "Entwurf"}
                </button>
              </form>
              <Link
                href={`/admin/akademie/bibliothek/${e.id}`}
                aria-label={`${e.titel} bearbeiten`}
                className="shrink-0 p-1.5 text-[#5b6b7f] hover:text-[#00b8ff]"
              >
                <Pencil size={14} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
