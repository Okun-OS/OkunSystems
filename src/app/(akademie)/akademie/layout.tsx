import Link from "next/link";
import { GraduationCap } from "lucide-react";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { stufeVon, stufenFortschritt } from "@/lib/akademie/aufgaben";
import { einstellungenVon } from "@/lib/akademie/einstellungen";
import { wuerdigungen } from "@/lib/akademie/errungenschaften-dienst";
import { navigationFuer } from "@/lib/akademie/navigation";
import { istFreigegeben, meineBerechtigungen } from "@/lib/akademie/zugriff";

import { Feier } from "./Feier";
import { wuerdigungGezeigt } from "./feier-aktionen";
import { Seitenleiste } from "./Seitenleiste";

/**
 * Die Academy hat ihren eigenen Rahmen.
 *
 * Nicht die Portal-Seitenleiste: Wer nur einen Kurs gekauft hat, soll nicht
 * Menüpunkte für Blueprint, Projekte und Rechnungen sehen, die ihn nichts
 * angehen.
 *
 * Zwei Fassungen: Wer einen Kurs hat, bekommt die Seitenleiste. Wer nicht
 * angemeldet ist oder (noch) keinen Kurs hat — die Kaufseite, die Seite nach
 * der Zahlung —, bekommt nur die Marke. Eine Navigation voller Punkte, die
 * ihm nicht gehören, wäre dort fehl am Platz.
 */
export default async function AkademieLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id ?? null;

  const gruppen = userId ? await navigationFuer(userId) : [];

  const fuss = (
    <footer className="border-t border-[#12203a] px-6 py-5">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <Link href="/impressum" className="text-xs text-[#7b8da5] hover:text-[#c9d4e4]">
          Impressum
        </Link>
        <Link href="/datenschutz" className="text-xs text-[#7b8da5] hover:text-[#c9d4e4]">
          Datenschutz
        </Link>
      </div>
    </footer>
  );

  if (!userId || gruppen.length === 0) {
    return (
      <div className="min-h-screen bg-[#080c14] flex flex-col">
        <header className="border-b border-[#12203a] sticky top-0 z-20 bg-[#080c14]/95 backdrop-blur">
          <div className="max-w-[1100px] mx-auto px-6 h-16 flex items-center">
            <Link href="/akademie" className="flex items-center gap-2.5">
              <GraduationCap size={20} className="text-[#00b8ff]" />
              <span className="text-[#f0f0f0] font-semibold tracking-tight">
                OKUN <span className="text-[#00b8ff]">Academy</span>
              </span>
            </Link>
          </div>
        </header>
        <main className="flex-1 w-full max-w-[1100px] mx-auto px-6 py-10">{children}</main>
        {fuss}
      </div>
    );
  }

  const [konto, rechte, einstellungen, stand, mitXp] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    meineBerechtigungen(userId),
    einstellungenVon(userId),
    wuerdigungen(userId),
    istFreigegeben("aktivitaets_xp"),
  ]);
  const stufe = stufeVon(stand.xp);
  // Ohne XP gibt es auch keine Aufstiege zu würdigen.
  const zuZeigen = mitXp ? stand.zeigen : stand.zeigen.filter((e) => e.art !== "stufe");
  const testhinweis =
    (await db.akademieProdukt.count({
      where: { id: { in: rechte.map((r) => r.produktId) }, istTest: true },
    })) > 0;

  return (
    <div className="min-h-screen bg-[#080c14]" data-bewegt={einstellungen.animationen ? "1" : "0"}>
      <Seitenleiste
        gruppen={gruppen}
        name={konto?.name ?? null}
        testhinweis={testhinweis}
        stufe={
          mitXp
            ? { nummer: stufe.nummer, name: stufe.name, xp: stand.xp, bis: stufe.bis, anteil: stufenFortschritt(stand.xp) }
            : null
        }
      />
      <div className="lg:pl-[248px] min-h-screen flex flex-col">
        <main className="flex-1 w-full max-w-[1120px] mx-auto px-5 sm:px-8 py-8 lg:py-10">
          {children}
        </main>
        {fuss}
      </div>
      <Feier anstehend={zuZeigen} merken={stand.merken} gezeigt={wuerdigungGezeigt} />
    </div>
  );
}
