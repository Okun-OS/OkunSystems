import Link from "next/link";

/**
 * Die Reiter des Academy-Bereichs: die Übersicht, die offenen Aufgaben und
 * das Radar zur Selbstanalyse, das über dieselbe Kasse verkauft wird.
 *
 * `offen` ist die Zahl der Aufgaben, die noch zu tun sind — sie steht am
 * Reiter, damit niemand nachsehen muss, ob etwas wartet.
 */
export function Reiter({ aktiv, offen }: { aktiv: "uebersicht" | "aufgaben" | "radar"; offen: number }) {
  const eintraege = [
    { id: "uebersicht" as const, href: "/admin/akademie", name: "Übersicht", zahl: null as number | null },
    { id: "aufgaben" as const, href: "/admin/akademie/vertonen", name: "Offene Aufgaben", zahl: offen },
    { id: "radar" as const, href: "/admin/akademie/radar", name: "Radar", zahl: null as number | null },
  ];
  return (
    <nav aria-label="Bereiche der Academy-Verwaltung" className="mb-7 flex gap-1 border-b border-[#1a2840]" data-reiter>
      {eintraege.map((e) => {
        const an = e.id === aktiv;
        return (
          <Link
            key={e.id}
            href={e.href}
            aria-current={an ? "page" : undefined}
            className={`-mb-px inline-flex items-center gap-2 rounded-t-lg border-b-2 px-4 py-2.5 text-sm transition-colors ${an ? "border-[#00b8ff] text-[#f0f0f0]" : "border-transparent text-[#8b9bb0] hover:text-[#f0f0f0]"}`}
          >
            {e.name}
            {e.zahl !== null && (
              <span className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${e.zahl > 0 ? "bg-[#f59e0b]/15 text-[#f5c26b]" : "bg-[#4ade80]/10 text-[#4ade80]"}`} data-offen={e.zahl} aria-label={e.zahl === 1 ? "eine offen" : `${e.zahl} offen`}>
                {e.zahl}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
