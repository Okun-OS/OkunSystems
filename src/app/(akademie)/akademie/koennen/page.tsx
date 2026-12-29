import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Circle, Medal, Trophy } from "lucide-react";

import { auth } from "@/auth";
import { stufeVon, stufenFortschritt } from "@/lib/akademie/aufgaben";
import { auszeichnungenVon, lageVon } from "@/lib/akademie/errungenschaften-dienst";
import { baumstand, ordneAn } from "@/lib/akademie/kompetenzbaum";
import { koennenstand } from "@/lib/akademie/uebung";
import { istFreigegeben, meineBerechtigungen } from "@/lib/akademie/zugriff";

import { Kompetenzbaum, type Baumknoten } from "./Kompetenzbaum";

export const dynamic = "force-dynamic";

/**
 * Was jemand kann.
 *
 * Oben der Kompetenzbaum — was aufeinander aufbaut und wo man steht. Darunter
 * dieselben Übungen als Liste nach Kapiteln: Wer etwas Bestimmtes sucht,
 * liest schneller von oben nach unten, als er ein Geflecht entziffert.
 * Gibt es für einen Kurs keine Kompetenzen, bleibt die Liste allein.
 */
export default async function KoennenSeite() {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) redirect("/login?ziel=/akademie/koennen");

  if (!(await istFreigegeben("uebungen")) || !(await istFreigegeben("skilltree"))) {
    redirect("/akademie");
  }
  const mitXp = await istFreigegeben("aktivitaets_xp");

  const [stand, lage, rechte] = await Promise.all([koennenstand(user.id), lageVon(user.id), meineBerechtigungen(user.id)]);
  const auszeichnungen = auszeichnungenVon(lage);
  const zurAufgabe = new Map(stand.aufgaben.map((a) => [a.id, a]));
  // Je Kurs ein Baum — Kompetenzen verschiedener Kurse bauen nicht aufeinander auf.
  const baeume = rechte
    .map((r) => {
      const knoten = lage.knoten.filter((k) => k.produktId === r.produktId);
      const zustand = baumstand(knoten, lage.bestandeneIds);
      const karten: Baumknoten[] = knoten.map((k) => {
        const z = zustand.get(k.id);
        return {
          id: k.id,
          titel: k.titel,
          beschreibung: k.beschreibung,
          zustand: z?.zustand ?? "offen",
          bestanden: z?.bestanden ?? 0,
          von: z?.von ?? 0,
          wartetAuf: z?.wartetAuf ?? [],
          aufgaben: k.aufgaben.map((id) => {
            const a = zurAufgabe.get(id);
            return {
              id,
              titel: a?.titel ?? "Übung",
              bestanden: lage.bestandeneIds.has(id),
              // Was zu einer Prüfung gehört, lässt sich hier nicht aufrufen.
              href: !a || (a.reserviert && (a.spiel !== null || !a.lektionId))
                ? null
                : a.lektionId
                  ? `/akademie/lektion/${a.lektionId}#uebung-${id}`
                  : `/akademie/challenges/${id}`,
            };
          }),
        };
      });
      return { produktName: r.produktName, karten, anordnung: ordneAn(knoten) };
    })
    .filter((b) => b.karten.length > 0);
  const stufe = stufeVon(stand.xp);
  const fortschritt = stufenFortschritt(stand.xp);
  const geschafft = stand.aufgaben.filter((a) => a.bestanden).length;

  const kapitel = [...new Set(stand.aufgaben.map((a) => a.kapitel ?? "Ohne Kapitel"))];

  return (
    <div className="max-w-[860px]">
      <div className="mb-10">
        <div className="flex items-center gap-2.5 mb-2">
          <Trophy size={18} className="text-[#00b8ff]" />
          <h1 className="text-2xl font-bold text-[#f0f0f0]">Ihr Können</h1>
        </div>
        <p className="text-[#888] text-sm">
          {mitXp && (
            <>
              Stufe {stufe.nummer} — {stufe.name} · {stand.xp} XP ·{" "}
            </>
          )}
          {geschafft} von {stand.aufgaben.length} Übungen geschafft
        </p>
        {mitXp && (
          <>
            <div className="h-1.5 bg-[#12203a] rounded-full mt-4 max-w-[320px] overflow-hidden">
              <div
                className="h-full bg-[#00b8ff] rounded-full transition-all"
                style={{ width: `${fortschritt}%` }}
              />
            </div>
            {stufe.bis !== null && (
              <p className="text-[11px] text-[#5b6b7f] mt-2">
                Noch {stufe.bis - stand.xp} XP bis zur nächsten Stufe.
              </p>
            )}
          </>
        )}
      </div>

      {auszeichnungen.length > 0 && (
        <section className="mb-10" aria-label="Auszeichnungen">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#f0f0f0]">
            <Medal size={15} className="text-[#00b8ff]" /> Auszeichnungen
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {auszeichnungen.map((a) => (
              <li
                key={a.schluessel}
                className={`flex items-center gap-3 rounded-lg border px-4 py-3 ${
                  a.erreicht ? "border-[#00b8ff]/35 bg-[#00b8ff]/[0.05]" : "border-[#1a2840] bg-[#0c1520]"
                }`}
              >
                <Medal size={18} className={`shrink-0 ${a.erreicht ? "text-[#00b8ff]" : "text-[#3a4b63]"}`} aria-hidden />
                <span className="min-w-0">
                  <span className={`block text-sm ${a.erreicht ? "text-[#f0f0f0]" : "text-[#8a9bb0]"}`}>
                    {a.titel}
                    <span className="sr-only">{a.erreicht ? " — erreicht" : " — noch offen"}</span>
                  </span>
                  <span className="block text-[11.5px] text-[#5b6b7f]">{a.bedingung}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {baeume.map((b) => (
        <section key={b.produktName} className="mb-10">
          <h2 className="mb-1 text-sm font-semibold text-[#f0f0f0]">Kompetenzbaum</h2>
          <p className="mb-4 text-xs text-[#5b6b7f]">
            {b.produktName} · {b.karten.filter((k) => k.zustand === "gemeistert").length} von {b.karten.length} Kompetenzen
            gemeistert
          </p>
          <Kompetenzbaum knoten={b.karten} anordnung={b.anordnung} />
        </section>
      ))}

      {baeume.length > 0 && stand.aufgaben.length > 0 && (
        <h2 className="mb-4 text-sm font-semibold text-[#f0f0f0]">Alle Übungen nach Kapitel</h2>
      )}

      {stand.aufgaben.length === 0 ? (
        <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-6">
          <p className="text-[#888] text-sm">
            Für Ihren Kurs sind noch keine Übungen eingestellt. Sie erscheinen hier, sobald es
            welche gibt.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {kapitel.map((k) => (
            <section key={k}>
              <h2 className="text-[#f0f0f0] font-semibold text-sm mb-3">{k}</h2>
              <div className="space-y-1.5">
                {stand.aufgaben
                  .filter((a) => (a.kapitel ?? "Ohne Kapitel") === k)
                  .map((a) => {
                    const zeile = (
                      <>
                        {a.bestanden ? (
                          <CheckCircle2 size={15} className="text-[#4ade80] shrink-0" />
                        ) : (
                          <Circle size={15} className="text-[#3a4a5f] shrink-0" />
                        )}
                        <span className="text-sm text-[#c9d4e4] flex-1 min-w-0 truncate">
                          {a.titel}
                        </span>
                        {a.letztePunkte !== null && !a.bestanden && (
                          <span className="text-[11px] text-[#f59e0b] shrink-0">
                            zuletzt {a.letztePunkte}
                          </span>
                        )}
                        {mitXp && (
                          <span className="text-[11px] text-[#5b6b7f] shrink-0">{a.xp} XP</span>
                        )}
                      </>
                    );
                    const klasse =
                      "flex items-center gap-3 bg-[#0c1520] border border-[#1a2840] rounded-lg px-4 py-3";
                    return a.lektionId ? (
                      <Link
                        key={a.id}
                        href={`/akademie/lektion/${a.lektionId}`}
                        className={`${klasse} hover:border-[#00b8ff]/40 transition-colors`}
                      >
                        {zeile}
                      </Link>
                    ) : (
                      <div key={a.id} className={klasse}>
                        {zeile}
                      </div>
                    );
                  })}
              </div>
            </section>
          ))}
        </div>
      )}

      <Link href="/akademie" className="inline-block mt-10 text-xs text-[#00b8ff] hover:underline">
        Zurück zum Kurs
      </Link>
    </div>
  );
}
