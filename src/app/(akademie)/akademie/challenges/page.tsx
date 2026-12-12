import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Circle, Gamepad2 } from "lucide-react";

import { ARTEN } from "@/lib/akademie/aufgaben";
import { alsMitglied } from "@/lib/akademie/mitglied";
import { koennenstand } from "@/lib/akademie/uebung";
import { istFreigegeben } from "@/lib/akademie/zugriff";

export const dynamic = "force-dynamic";

/**
 * Alle Challenges auf einen Blick.
 *
 * Nach Spiel geordnet, nicht nach Kapitel: Wer zehn Minuten hat und etwas
 * spielen will, sucht eine Mechanik, kein Modul. Was zu einer Prüfung
 * gehört, steht hier nicht — das gibt es nur dort.
 */
export default async function ChallengeSeite() {
  const kreis = await alsMitglied("/akademie/challenges");
  if (!(await istFreigegeben("uebungen"))) redirect("/akademie");
  const mitXp = await istFreigegeben("aktivitaets_xp");

  const stand = await koennenstand(kreis.userId);
  // Was zu einer Prüfung gehört und nicht ohnehin unter einer Lektion geübt
  // wird, steht hier nicht: Spiele gar nicht, freie Übungen auch nicht.
  const spielbar = stand.aufgaben.filter((a) => !a.reserviert || (a.lektionId !== null && a.spiel === null));
  const name = (a: (typeof spielbar)[number]) => a.spiel ?? ARTEN.find((x) => x.schluessel === a.art)?.name ?? "Übung";

  const gruppen = new Map<string, typeof spielbar>();
  for (const a of spielbar) gruppen.set(name(a), [...(gruppen.get(name(a)) ?? []), a]);
  // Spiele zuerst — sie antworten sofort —, dann die Übungen mit Freitext.
  const sortiert = [...gruppen.entries()].sort(
    ([, a], [, b]) => Number(b[0].spiel !== null) - Number(a[0].spiel !== null)
  );
  const geschafft = spielbar.filter((a) => a.bestanden).length;

  return (
    <div className="max-w-[860px]">
      <div className="mb-2 flex items-center gap-2.5">
        <Gamepad2 size={18} className="text-[#00b8ff]" />
        <h1 className="text-2xl font-bold text-[#f0f0f0]">Challenges</h1>
      </div>
      <p className="mb-7 text-sm leading-relaxed text-[#8a9bb0]">
        {geschafft} von {spielbar.length} geschafft. Spiele werten sofort aus; bei Übungen mit Freitext liest eine KI
        Ihre Antwort.
      </p>

      {sortiert.length === 0 ? (
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-6 text-sm text-[#888]">
          Es gibt noch keine Challenges.
        </div>
      ) : (
        sortiert.map(([titel, aufgaben]) => (
          <section key={titel} className="mb-8">
            <h2 className="mb-3 flex items-baseline gap-2 text-sm font-semibold text-[#f0f0f0]">
              {titel}
              <span className="text-[11px] font-normal text-[#7b8da5]">
                {aufgaben.filter((a) => a.bestanden).length} / {aufgaben.length}
                {aufgaben[0].spiel === null && " · mit KI-Auswertung"}
              </span>
            </h2>
            <ul className="space-y-1.5">
              {aufgaben.map((a) => (
                <li key={a.id}>
                  <Link
                    href={a.lektionId ? `/akademie/lektion/${a.lektionId}#uebung-${a.id}` : `/akademie/challenges/${a.id}`}
                    className="flex items-center gap-3 rounded-lg border border-[#1a2840] bg-[#0c1520] px-4 py-3 transition-colors hover:border-[#2a3d5c]"
                  >
                    {a.bestanden ? (
                      <CheckCircle2 size={16} className="shrink-0 text-[#3ddc97]" aria-label="geschafft" />
                    ) : (
                      <Circle size={16} className="shrink-0 text-[#3a4b63]" aria-label="offen" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-[#c9d4e4]">{a.titel}</span>
                      <span className="block truncate text-[11px] text-[#7b8da5]">
                        {a.lektionTitel ? `${a.kapitel} · ${a.lektionTitel}` : "Freie Challenge"}
                      </span>
                    </span>
                    {a.letztePunkte !== null && !a.bestanden && (
                      <span className="shrink-0 text-[11px] text-[#f5a524]">zuletzt {a.letztePunkte} Punkte</span>
                    )}
                    {mitXp && <span className="shrink-0 font-mono text-[11px] text-[#7b8da5]">{a.xp} XP</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
