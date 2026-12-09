import { redirect } from "next/navigation";
import { KeyRound, SlidersHorizontal } from "lucide-react";

import { auth } from "@/auth";
import { einstellungenVon } from "@/lib/akademie/einstellungen";
import { istFreigegeben } from "@/lib/akademie/zugriff";

import { speichere } from "./aktionen";
import { Passwort } from "./Passwort";

export const dynamic = "force-dynamic";

const karte = "bg-[#0c1520] border border-[#1a2840] rounded-xl p-6";

export default async function EinstellungenSeite({
  searchParams,
}: {
  searchParams: Promise<{ gespeichert?: string }>;
}) {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) redirect("/login?ziel=/akademie/einstellungen");

  const { gespeichert } = await searchParams;
  const [stand, mitErinnerungen] = await Promise.all([
    einstellungenVon(user.id),
    istFreigegeben("erinnerungen"),
  ]);

  return (
    <div className="max-w-[560px]">
      <h1 className="text-2xl font-bold text-[#f0f0f0] mb-8">Einstellungen</h1>

      <form action={speichere} className={`${karte} mb-6`}>
        <div className="flex items-center gap-2 mb-5">
          <SlidersHorizontal size={15} className="text-[#00b8ff]" />
          <h2 className="text-[#f0f0f0] font-semibold text-sm">Darstellung</h2>
        </div>

        <label className="flex items-start gap-3 mb-4 cursor-pointer">
          <input
            type="checkbox"
            name="animationen"
            defaultChecked={stand.animationen}
            className="mt-0.5 accent-[#00b8ff]"
          />
          <span>
            <span className="block text-sm text-[#c9d4e4]">Animationen</span>
            <span className="block text-[11.5px] text-[#5b6b7f] leading-relaxed mt-0.5">
              Bewegung beim Levelaufstieg, beim Abschluss eines Moduls und im Kompetenzbaum. Ist
              in Ihrem Gerät „Bewegung reduzieren“ eingestellt, bleiben sie ohnehin aus.
            </span>
          </span>
        </label>

        {mitErinnerungen && (
          <label className="flex items-start gap-3 mb-4 cursor-pointer">
            <input
              type="checkbox"
              name="erinnerungen"
              defaultChecked={stand.erinnerungen}
              className="mt-0.5 accent-[#00b8ff]"
            />
            <span>
              <span className="block text-sm text-[#c9d4e4]">Erinnerung per E-Mail</span>
              <span className="block text-[11.5px] text-[#5b6b7f] leading-relaxed mt-0.5">
                Eine kurze Nachricht mit Ihrem nächsten Schritt, wenn Sie eine Woche nicht gelernt
                haben. Höchstens eine in der Woche; nach vier Wochen hören sie von selbst auf.
                Abschaltbar hier oder über den Link in jeder Nachricht.
              </span>
            </span>
          </label>
        )}

        <div className="flex items-center gap-4">
          <button
            type="submit"
            className="bg-[#00b8ff] text-black font-semibold text-sm rounded-lg px-5 py-2.5 hover:bg-[#33c7ff] transition-colors"
          >
            Speichern
          </button>
          {gespeichert && <span className="text-xs text-[#4ade80]">Gespeichert.</span>}
        </div>
      </form>

      <div className={karte}>
        <div className="flex items-center gap-2 mb-5">
          <KeyRound size={15} className="text-[#00b8ff]" />
          <h2 className="text-[#f0f0f0] font-semibold text-sm">Passwort</h2>
        </div>
        <Passwort />
      </div>
    </div>
  );
}
