import Link from "next/link";
import { redirect } from "next/navigation";
import { UserPlus, Users } from "lucide-react";

import { auth } from "@/auth";
import { sitzstand } from "@/lib/akademie/sitze";
import { istFreigegeben } from "@/lib/akademie/zugriff";

import { gibSitz, holeSitzZurueck } from "../aktionen";

export const dynamic = "force-dynamic";

const GRUENDE: Record<string, string> = {
  email: "Bitte eine gültige E-Mail-Adresse angeben.",
  kein_platz: "Alle Sitze sind belegt. Nehmen Sie einen zurück oder kaufen Sie weitere.",
  hat_schon: "Diese Person hat den Kurs bereits — ein Sitz wäre doppelt.",
  nicht_dein_kauf: "Dieser Kauf gehört nicht zu Ihrem Konto.",
};

export default async function SitzeSeite({
  searchParams,
}: {
  searchParams: Promise<{ fehler?: string; vergeben?: string }>;
}) {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) redirect("/login?ziel=/akademie/sitze");

  const { fehler, vergeben } = await searchParams;
  const mitFortschritt = await istFreigegeben("team_fortschritt");
  const staende = await sitzstand(user.id, { mitFortschritt });

  if (staende.length === 0) {
    return (
      <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-6 max-w-[520px] mx-auto">
        <Users size={20} className="text-[#7b8da5] mb-4" />
        <h1 className="text-lg font-semibold text-[#f0f0f0] mb-2">Keine weiteren Sitze</h1>
        <p className="text-[#888] text-sm leading-relaxed">
          Ihr Zugang gilt für Sie persönlich. Wenn Kolleginnen und Kollegen mitlernen sollen,
          können Sie zusätzliche Sitze dazukaufen — jede Person bekommt dann einen eigenen Zugang
          mit eigenem Fortschritt.
        </p>
        <Link href="/akademie" className="inline-block mt-6 text-xs text-[#00b8ff] hover:underline">
          Zurück zum Kurs
        </Link>
      </div>
    );
  }

  const feld =
    "w-full bg-[#080c14] border border-[#1a2840] rounded-lg px-3 py-2 text-sm text-[#f0f0f0] placeholder-[#7b8da5] focus:border-[#00b8ff] focus:outline-none";

  return (
    <div className="max-w-[620px] mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-[#f0f0f0]">Sitze</h1>
        <p className="text-[#888] text-sm mt-1.5">
          Jede Person bekommt einen eigenen Zugang mit eigenem Fortschritt.
          {mitFortschritt &&
            " Wie weit jemand ist, sehen Sie nur, wenn die Person es in ihren Einstellungen freigibt — und dann nur Lektionen, letztes Lernen und die bestandene Prüfung."}
        </p>
      </div>

      {vergeben && (
        <p className="text-[#4ade80] text-xs mb-5">
          Der Zugang ist vergeben — die Zugangsdaten sind unterwegs.
        </p>
      )}
      {fehler && GRUENDE[fehler] && <p className="text-[#ff6b6b] text-xs mb-5">{GRUENDE[fehler]}</p>}

      <div className="space-y-6">
        {staende.map((s) => (
          <div key={s.kaufId} className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 mb-5">
              <h2 className="text-[#f0f0f0] font-semibold text-sm">{s.produktName}</h2>
              <span className="text-[11px] text-[#7b8da5]">
                {s.belegt} von {s.plaetze} belegt
              </span>
            </div>

            <div className="space-y-2 mb-5">
              <div className="flex items-center justify-between gap-4 border-b border-[#12203a] pb-2">
                <span className="text-xs text-[#c9d4e4]">Sie</span>
                <span className="text-[11px] text-[#7b8da5]">Käufer</span>
              </div>
              {s.vergeben.map((v) => (
                <div
                  key={v.berechtigungId}
                  className="flex items-center justify-between gap-4 border-b border-[#12203a] pb-2 last:border-0"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-[#c9d4e4] truncate">{v.name ?? v.email}</p>
                    <p className="text-[11px] text-[#7b8da5] truncate">
                      {v.email} · seit {v.seit.toLocaleDateString("de-DE")}
                    </p>
                    {mitFortschritt &&
                      (v.fortschritt ? (
                        <p className="mt-1 text-[11px] text-[#8a9bb0]">
                          {v.fortschritt.fertig} von {v.fortschritt.gesamt} Lektionen
                          {v.fortschritt.zuletzt
                            ? ` · zuletzt am ${v.fortschritt.zuletzt.toLocaleDateString("de-DE")}`
                            : " · noch nicht begonnen"}
                          {v.fortschritt.bestanden ? " · Prüfung bestanden" : ""}
                        </p>
                      ) : (
                        <p className="mt-1 text-[11px] text-[#7b8da5]">Fortschritt nicht freigegeben</p>
                      ))}
                  </div>
                  <form action={holeSitzZurueck}>
                    <input type="hidden" name="berechtigungId" value={v.berechtigungId} />
                    <button
                      type="submit"
                      className="text-[11px] text-[#ff6b6b] hover:underline shrink-0"
                    >
                      Sitz zurücknehmen
                    </button>
                  </form>
                </div>
              ))}
            </div>

            {s.frei > 0 ? (
              <form action={gibSitz} className="border-t border-[#12203a] pt-5">
                <input type="hidden" name="kaufId" value={s.kaufId} />
                <div className="flex items-center gap-2 mb-3">
                  <UserPlus size={14} className="text-[#00b8ff]" />
                  <p className="text-[11px] text-[#888]">
                    {s.frei} {s.frei === 1 ? "Sitz frei" : "Sitze frei"}
                  </p>
                </div>
                <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
                  <input name="name" placeholder="Name" className={feld} />
                  <input name="email" type="email" placeholder="E-Mail" className={feld} required />
                  <button
                    type="submit"
                    className="bg-[#00b8ff] text-black font-semibold text-xs rounded-lg px-4 py-2 hover:bg-[#33c7ff] transition-colors shrink-0"
                  >
                    Einladen
                  </button>
                </div>
              </form>
            ) : (
              <p className="text-[11px] text-[#7b8da5] border-t border-[#12203a] pt-5">
                Alle Sitze sind belegt. Nehmen Sie einen zurück, um ihn neu zu vergeben.
              </p>
            )}
          </div>
        ))}
      </div>

      <Link href="/akademie" className="inline-block mt-8 text-xs text-[#00b8ff] hover:underline">
        Zurück zum Kurs
      </Link>
    </div>
  );
}
