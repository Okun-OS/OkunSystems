import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowUp, GitBranch } from "lucide-react";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { ebenen, gueltigeKanten, leseVoraussetzungen, type Knoten } from "@/lib/akademie/kompetenzbaum";

import { legeKompetenzAn, loescheKompetenz, speichereKompetenz, verschiebeKompetenz } from "./actions";

export const dynamic = "force-dynamic";

const feld =
  "w-full bg-[#080c14] border border-[#1a2840] rounded-lg px-3 py-2 text-sm text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none";
const knopf =
  "bg-[#00b8ff] text-black font-semibold text-xs rounded-lg px-4 py-2 hover:bg-[#33c7ff] transition-colors";

/**
 * Den Kompetenzbaum eines Kurses pflegen.
 *
 * Eine Kompetenz ist etwas, das man nach dem Kurs kann. Belegt wird sie
 * durch Übungen; Voraussetzungen legen fest, was vorher sitzen soll. Daraus
 * zeichnet die Academy den Baum.
 */
export default async function KompetenzVerwaltung({
  searchParams,
}: {
  searchParams: Promise<{ produkt?: string; kreis?: string }>;
}) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");

  const frage = await searchParams;
  const produkte = await db.akademieProdukt.findMany({
    where: { art: "kurs" },
    orderBy: { name: "asc" },
    select: { id: true, name: true, kategorieId: true, istTest: true },
  });
  const produkt = produkte.find((p) => p.id === frage.produkt) ?? produkte[0];

  const [kompetenzen, aufgaben] = produkt
    ? await Promise.all([
        db.akademieKompetenz.findMany({
          where: { produktId: produkt.id },
          orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        }),
        db.akademieAufgabe.findMany({
          where: {
            OR: [
              { produktId: produkt.id },
              ...(produkt.kategorieId ? [{ lektion: { chapter: { categoryId: produkt.kategorieId } } }] : []),
            ],
          },
          orderBy: [{ lektionId: "asc" }, { position: "asc" }],
          select: {
            id: true,
            titel: true,
            aktiv: true,
            kompetenzId: true,
            lektion: { select: { title: true } },
          },
        }),
      ])
    : [[], []];

  const knoten: Knoten[] = kompetenzen.map((k) => ({
    id: k.id,
    titel: k.titel,
    voraussetzungen: leseVoraussetzungen(k.voraussetzungen),
    aufgaben: aufgaben.filter((a) => a.kompetenzId === k.id && a.aktiv).map((a) => a.id),
    position: k.position,
  }));
  const ebene = ebenen(knoten);
  const kanten = gueltigeKanten(knoten);
  const titel = new Map(kompetenzen.map((k) => [k.id, k.titel]));

  return (
    <div className="max-w-[860px] mx-auto">
      <Link href="/admin/akademie" className="text-[#5b6b7f] hover:text-[#c9d4e4] text-xs flex items-center gap-1 mb-6">
        <ArrowLeft size={14} /> Academy
      </Link>

      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <GitBranch size={18} className="text-[#00b8ff]" />
          <h1 className="text-2xl font-bold text-[#f0f0f0]">Kompetenzbaum</h1>
        </div>
        <p className="text-[#888] text-sm">
          Was man nach dem Kurs kann — und was worauf aufbaut. Eine Kompetenz gilt als gemeistert, wenn alle
          ihre Übungen bestanden sind. Ohne Übung wird sie Lernenden nicht gezeigt.
        </p>
      </div>

      {produkte.length === 0 ? (
        <p className="text-[#888] text-sm">Es gibt noch kein Produkt.</p>
      ) : (
        <>
          <nav className="mb-6 flex flex-wrap gap-2" aria-label="Produkt">
            {produkte.map((p) => (
              <Link
                key={p.id}
                href={`/admin/akademie/kompetenzen?produkt=${p.id}`}
                aria-current={p.id === produkt?.id ? "page" : undefined}
                className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${
                  p.id === produkt?.id
                    ? "border-[#00b8ff] bg-[#00b8ff]/10 text-[#00b8ff]"
                    : "border-[#1a2840] text-[#8a9bb0] hover:text-[#c9d4e4]"
                }`}
              >
                {p.name}
                {p.istTest ? " (Test)" : ""}
              </Link>
            ))}
          </nav>

          {frage.kreis && (
            <div role="alert" className="mb-6 rounded-lg border border-[#f5a524]/40 bg-[#f5a524]/[0.06] px-4 py-3 text-sm text-[#f5a524]">
              Gespeichert — bis auf diese Voraussetzung: {frage.kreis}. Sie baut selbst auf dieser Kompetenz auf; beide
              würden sonst aufeinander warten.
            </div>
          )}

          <div className="space-y-4 mb-8">
            {kompetenzen.length === 0 && <p className="text-[#888] text-xs">Noch keine Kompetenz angelegt.</p>}
            {kompetenzen.map((k, i) => {
              const vor = new Set(leseVoraussetzungen(k.voraussetzungen));
              const eigene = aufgaben.filter((a) => a.kompetenzId === k.id);
              return (
                <div key={k.id} className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-5">
                  <div className="mb-3 flex items-center gap-2">
                    <span className="mr-auto text-[11px] text-[#5b6b7f]">
                      Ebene {(ebene.get(k.id) ?? 0) + 1}
                      {(kanten.get(k.id) ?? []).length > 0 && ` · nach: ${(kanten.get(k.id) ?? []).map((v) => titel.get(v)).join(", ")}`}
                      {" · "}
                      {eigene.filter((a) => a.aktiv).length === 0 ? (
                        <span className="text-[#f5a524]">keine aktive Übung — wird nicht gezeigt</span>
                      ) : (
                        `${eigene.filter((a) => a.aktiv).length} Übungen`
                      )}
                    </span>
                    <form action={verschiebeKompetenz}>
                      <input type="hidden" name="id" value={k.id} />
                      <input type="hidden" name="richtung" value="hoch" />
                      <button disabled={i === 0} aria-label="Nach oben" className="p-1.5 text-[#5b6b7f] hover:text-[#c9d4e4] disabled:opacity-30">
                        <ArrowUp size={14} />
                      </button>
                    </form>
                    <form action={verschiebeKompetenz}>
                      <input type="hidden" name="id" value={k.id} />
                      <input type="hidden" name="richtung" value="runter" />
                      <button
                        disabled={i === kompetenzen.length - 1}
                        aria-label="Nach unten"
                        className="p-1.5 text-[#5b6b7f] hover:text-[#c9d4e4] disabled:opacity-30"
                      >
                        <ArrowDown size={14} />
                      </button>
                    </form>
                  </div>

                  <form action={speichereKompetenz}>
                    <input type="hidden" name="id" value={k.id} />
                    <input name="titel" defaultValue={k.titel} maxLength={120} required className={`${feld} mb-2`} aria-label="Titel" />
                    <textarea
                      name="beschreibung"
                      defaultValue={k.beschreibung ?? ""}
                      rows={2}
                      maxLength={600}
                      placeholder="Was man damit kann — ein, zwei Sätze"
                      className={`${feld} mb-4`}
                      aria-label="Beschreibung"
                    />

                    <div className="grid gap-5 sm:grid-cols-2">
                      <fieldset>
                        <legend className="mb-2 text-xs text-[#c9d4e4]">Baut auf</legend>
                        {kompetenzen.length <= 1 ? (
                          <p className="text-[11px] text-[#5b6b7f]">Es gibt noch keine andere Kompetenz.</p>
                        ) : (
                          <div className="space-y-1.5">
                            {kompetenzen
                              .filter((x) => x.id !== k.id)
                              .map((x) => (
                                <label key={x.id} className="flex items-center gap-2 text-[12.5px] text-[#c9d4e4]">
                                  <input
                                    type="checkbox"
                                    name="voraussetzungen"
                                    value={x.id}
                                    defaultChecked={vor.has(x.id)}
                                    className="accent-[#00b8ff]"
                                  />
                                  {x.titel}
                                </label>
                              ))}
                          </div>
                        )}
                      </fieldset>
                      <fieldset>
                        <legend className="mb-2 text-xs text-[#c9d4e4]">Belegt durch diese Übungen</legend>
                        {aufgaben.length === 0 ? (
                          <p className="text-[11px] text-[#5b6b7f]">Für diesen Kurs gibt es noch keine Übungen.</p>
                        ) : (
                          <div className="max-h-[220px] space-y-1.5 overflow-y-auto pr-1">
                            {aufgaben.map((a) => (
                              <label key={a.id} className="flex items-start gap-2 text-[12.5px] text-[#c9d4e4]">
                                <input
                                  type="checkbox"
                                  name="aufgabeIds"
                                  value={a.id}
                                  defaultChecked={a.kompetenzId === k.id}
                                  className="mt-0.5 accent-[#00b8ff]"
                                />
                                <span className="min-w-0">
                                  {a.titel}
                                  <span className="block text-[11px] text-[#5b6b7f]">
                                    {a.lektion?.title ?? "freie Challenge"}
                                    {!a.aktiv && " · abgeschaltet"}
                                    {a.kompetenzId && a.kompetenzId !== k.id && ` · bisher: ${titel.get(a.kompetenzId)}`}
                                  </span>
                                </span>
                              </label>
                            ))}
                          </div>
                        )}
                      </fieldset>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-4">
                      <button type="submit" formAction={loescheKompetenz} className="text-[11px] text-[#ff6b6b] hover:underline">
                        Löschen
                      </button>
                      <button type="submit" className={knopf}>
                        Speichern
                      </button>
                    </div>
                  </form>
                </div>
              );
            })}
          </div>

          {produkt && (
            <form action={legeKompetenzAn} className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-5">
              <p className="text-[11px] text-[#888] mb-3">Neue Kompetenz</p>
              <input type="hidden" name="produktId" value={produkt.id} />
              <input name="titel" placeholder="z. B. Aufträge präzise formulieren" maxLength={120} required className={`${feld} mb-2`} />
              <textarea name="beschreibung" rows={2} maxLength={600} placeholder="Was man damit kann" className={`${feld} mb-3`} />
              <div className="flex justify-end">
                <button type="submit" className={knopf}>
                  Anlegen
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
