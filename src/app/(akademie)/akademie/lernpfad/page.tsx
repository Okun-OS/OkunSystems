import Link from "next/link";
import { BookOpen, CheckCircle2, Gamepad2, Route } from "lucide-react";

import { alsMitglied } from "@/lib/akademie/mitglied";
import { kursprofile } from "@/lib/akademie/profil-dienst";

export const dynamic = "force-dynamic";

/**
 * Der Lernpfad.
 *
 * Eine Empfehlung, keine Vorschrift: Jede Lektion und jede Übung bleibt
 * jederzeit erreichbar. Der Pfad sagt nur, was als Nächstes am meisten
 * bringt — und warum.
 */
export default async function LernpfadSeite({ searchParams }: { searchParams: Promise<{ kurs?: string }> }) {
  const kreis = await alsMitglied("/akademie/lernpfad");
  const [profile, frage] = await Promise.all([kursprofile(kreis.userId), searchParams]);
  const p = profile.find((x) => x.produktId === frage.kurs) ?? profile[0];
  if (!p) return null;

  const stunden = p.minutenJeWoche >= 120 ? "zwei Stunden" : p.minutenJeWoche >= 60 ? "eine Stunde" : "eine halbe Stunde";

  return (
    <div className="max-w-[760px]">
      <div className="mb-2 flex items-center gap-2.5">
        <Route size={18} className="text-[#00b8ff]" />
        <h1 className="text-2xl font-bold text-[#f0f0f0]">Mein Lernpfad</h1>
      </div>
      <p className="mb-6 max-w-[640px] text-sm leading-relaxed text-[#8a9bb0]">
        {p.schritte.length === 0
          ? "Sie haben alles gesehen und jede Übung bestanden."
          : `Verteilt auf etwa ${stunden} je Woche. Die Reihenfolge ist eine Empfehlung — alles bleibt jederzeit erreichbar.`}{" "}
        {p.kompetenzen.length > 0 && p.einstufungen === 0 && (
          <>
            Mit einer{" "}
            <Link href={`/akademie/profil?kurs=${p.produktId}`} className="text-[#00b8ff] hover:underline">
              kurzen Einstufung
            </Link>{" "}
            richtet er sich nach dem, wo Sie stehen.
          </>
        )}
      </p>

      {profile.length > 1 && (
        <nav className="mb-6 flex flex-wrap gap-2" aria-label="Kurs">
          {profile.map((x) => (
            <Link
              key={x.produktId}
              href={`/akademie/lernpfad?kurs=${x.produktId}`}
              aria-current={x.produktId === p.produktId ? "page" : undefined}
              className={`rounded-full border px-3 py-1.5 text-xs ${
                x.produktId === p.produktId ? "border-[#00b8ff] bg-[#00b8ff]/10 text-[#00b8ff]" : "border-[#1a2840] text-[#8a9bb0] hover:text-[#c9d4e4]"
              }`}
            >
              {x.produktName}
            </Link>
          ))}
        </nav>
      )}

      {p.schritte.length === 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-[#3ddc97]/30 bg-[#0c1520] p-5 text-sm text-[#c9d4e4]">
          <CheckCircle2 size={18} className="shrink-0 text-[#3ddc97]" /> Für diesen Kurs steht nichts mehr aus.
        </div>
      ) : (
        <ol className="space-y-7">
          {p.wochen.map((woche, w) => (
            <li key={w}>
              <h2 className="mb-2.5 flex items-baseline gap-2 text-sm font-semibold text-[#f0f0f0]">
                {w === 0 ? "Diese Woche" : `Woche ${w + 1}`}
                <span className="font-mono text-[11px] font-normal text-[#7b8da5]">
                  ca. {woche.reduce((s, x) => s + x.minuten, 0)} min
                </span>
              </h2>
              <ol className="space-y-1.5">
                {woche.map((s, i) => (
                  <li key={`${s.art}-${s.id}`}>
                    <Link
                      href={s.href}
                      className={`flex items-center gap-3.5 rounded-lg border bg-[#0c1520] px-4 py-3 transition-colors hover:border-[#00b8ff]/50 ${
                        w === 0 && i === 0 ? "border-[#00b8ff]/45" : "border-[#1a2840]"
                      }`}
                    >
                      {s.art === "lektion" ? (
                        <BookOpen size={16} className="shrink-0 text-[#00b8ff]" aria-label="Lektion" />
                      ) : (
                        <Gamepad2 size={16} className="shrink-0 text-[#00b8ff]" aria-label="Übung" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-[#f0f0f0]">{s.titel}</span>
                        <span className="block truncate text-[11.5px] text-[#7b8da5]">{s.grund}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-[#7b8da5]">{s.minuten} min</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
