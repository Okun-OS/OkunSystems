import Link from "next/link";
import { redirect } from "next/navigation";
import { Laptop, ShieldCheck } from "lucide-react";

import { auth } from "@/auth";
import { SLOTS, WECHSEL_SPERRE_TAGE } from "@/lib/akademie/zugang";
import { meineGeraeteliste } from "@/lib/akademie/wache";

import { gibPlatzFrei, registriereGeraet } from "../aktionen";

export const dynamic = "force-dynamic";

export default async function GeraeteSeite({
  searchParams,
}: {
  searchParams: Promise<{ gesperrt?: string }>;
}) {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) redirect("/login?ziel=/akademie/geraete");

  const { gesperrt } = await searchParams;
  const stand = await meineGeraeteliste(user.id);
  const jetzt = new Date();
  const sperreLaeuft = stand.tauschAb !== null && stand.tauschAb > jetzt;
  const diesesDabei = stand.aktive.some((g) => g.dieses);

  return (
    <div className="max-w-[560px] mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-[#f0f0f0]">Meine Geräte</h1>
        <p className="text-[#888] text-sm mt-1.5">
          {stand.aktive.length} von {SLOTS} Plätzen belegt
        </p>
      </div>

      {(gesperrt || (sperreLaeuft && stand.frei === 0)) && (
        <div className="bg-[#1a1208] border border-[#3d2a0a] rounded-lg p-4 mb-6">
          <p className="text-[#f59e0b] text-xs leading-relaxed">
            Ein Platz lässt sich höchstens alle {WECHSEL_SPERRE_TAGE} Tage tauschen. Der nächste
            Tausch ist ab{" "}
            <strong>{stand.tauschAb?.toLocaleDateString("de-DE")}</strong> möglich. Brauchen Sie
            früher ein neues Gerät, schreiben Sie uns — wir machen den Platz frei.
          </p>
        </div>
      )}

      <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-6 mb-6">
        <div className="space-y-3">
          {stand.aktive.length === 0 && (
            <p className="text-[#888] text-xs">Noch kein Gerät angemeldet.</p>
          )}
          {stand.aktive.map((g) => (
            <div
              key={g.id}
              className="flex items-center justify-between gap-4 border-b border-[#12203a] pb-3 last:border-0 last:pb-0"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Laptop size={15} className={g.dieses ? "text-[#00b8ff]" : "text-[#5b6b7f]"} />
                <div className="min-w-0">
                  <p className="text-sm text-[#c9d4e4] truncate">
                    {g.bezeichnung ?? "Unbenanntes Gerät"}
                    {g.dieses && <span className="text-[#00b8ff] text-xs"> · dieses Gerät</span>}
                    {!g.bestaetigt && <span className="text-[#f59e0b] text-xs"> · unbestätigt</span>}
                  </p>
                  <p className="text-[11px] text-[#5b6b7f]">
                    zuletzt {g.zuletztGesehen.toLocaleString("de-DE")}
                  </p>
                </div>
              </div>
              <form action={gibPlatzFrei}>
                <input type="hidden" name="geraetId" value={g.id} />
                <button
                  type="submit"
                  disabled={sperreLaeuft}
                  className="text-[11px] text-[#ff6b6b] hover:underline shrink-0 disabled:text-[#3a4a5f] disabled:no-underline"
                >
                  Platz freigeben
                </button>
              </form>
            </div>
          ))}
        </div>

        {!diesesDabei && stand.frei > 0 && (
          <form action={registriereGeraet} className="mt-5 pt-5 border-t border-[#12203a]">
            <button
              type="submit"
              className="bg-[#00b8ff] text-black font-semibold text-xs rounded-lg px-4 py-2 hover:bg-[#33c7ff] transition-colors"
            >
              Dieses Gerät anmelden
            </button>
          </form>
        )}
      </div>

      <div className="flex items-start gap-2.5 text-[11px] text-[#5b6b7f] leading-relaxed">
        <ShieldCheck size={13} className="shrink-0 mt-0.5" />
        <p>
          Die Begrenzung hält den Zugang bei Ihnen. Ein neues Gerät bestätigen Sie mit einem Code
          aus Ihrem Postfach, und es läuft immer nur eine Wiedergabe gleichzeitig.
        </p>
      </div>

      <Link href="/akademie" className="inline-block mt-8 text-xs text-[#00b8ff] hover:underline">
        Zurück zum Kurs
      </Link>
    </div>
  );
}
