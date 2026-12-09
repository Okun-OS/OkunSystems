import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Circle, Trophy } from "lucide-react";

import { auth } from "@/auth";
import { stufeVon, stufenFortschritt } from "@/lib/akademie/aufgaben";
import { koennenstand } from "@/lib/akademie/uebung";
import { istFreigegeben } from "@/lib/akademie/zugriff";

export const dynamic = "force-dynamic";

/**
 * Was jemand kann.
 *
 * Eine Liste, kein Baum mit Ästen: Wer wissen will, wo er steht, liest
 * schneller von oben nach unten, als er ein Geflecht entziffert. Die
 * Gruppierung nach Kapiteln reicht als Ordnung.
 */
export default async function KoennenSeite() {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) redirect("/login?ziel=/akademie/koennen");

  if (!(await istFreigegeben("uebungen")) || !(await istFreigegeben("skilltree"))) {
    redirect("/akademie");
  }
  const mitXp = await istFreigegeben("aktivitaets_xp");

  const stand = await koennenstand(user.id);
  const stufe = stufeVon(stand.xp);
  const fortschritt = stufenFortschritt(stand.xp);
  const geschafft = stand.aufgaben.filter((a) => a.bestanden).length;

  const kapitel = [...new Set(stand.aufgaben.map((a) => a.kapitel ?? "Ohne Kapitel"))];

  return (
    <div className="max-w-[720px] mx-auto">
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
