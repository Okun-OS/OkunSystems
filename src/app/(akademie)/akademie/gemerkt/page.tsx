import Link from "next/link";
import { redirect } from "next/navigation";
import { BookMarked, Clock, Library, PlayCircle } from "lucide-react";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { BESCHREIBUNG, istEintragsart } from "@/lib/akademie/bibliothek";
import { sichtkreis, woSichtbar } from "@/lib/akademie/bibliothek-dienst";
import { formatZeit } from "@/lib/akademie/lektion";

import { entferneMerker } from "./aktionen";

export const dynamic = "force-dynamic";

/** Was sich jemand gemerkt hat: Lektionen, Stellen im Video und Einträge der Bibliothek. */
export default async function GemerktSeite() {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) redirect("/login?ziel=/akademie/gemerkt");

  const merker = await db.akademieMerker.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  // Wohin ein gemerkter Eintrag führt, hängt von seiner Art ab — und ob er
  // noch zu sehen ist, davon, was dieses Konto heute sehen darf.
  const kreis = await sichtkreis(user.id);
  const eintragIds = merker.filter((m) => m.art === "eintrag").map((m) => m.zielId);
  const eintraege =
    kreis && eintragIds.length > 0
      ? await db.akademieEintrag.findMany({
          where: { id: { in: eintragIds }, ...woSichtbar(kreis) },
          select: { id: true, art: true },
        })
      : [];
  const ziel = new Map<string, { pfad: string; art: string }>();
  for (const e of eintraege) {
    if (!istEintragsart(e.art)) continue;
    const b = BESCHREIBUNG[e.art];
    ziel.set(e.id, { pfad: b.mitDetailseite ? `${b.pfad}/${e.id}` : `${b.pfad}#${e.id}`, art: b.einzahl });
  }

  return (
    <div className="max-w-[760px]">
      <div className="mb-8 flex items-center gap-2.5">
        <BookMarked size={18} className="text-[#00b8ff]" />
        <h1 className="text-2xl font-bold text-[#f0f0f0]">Gespeicherte Inhalte</h1>
      </div>

      {merker.length === 0 ? (
        <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-6">
          <p className="text-[#888] text-sm leading-relaxed">
            Noch nichts gemerkt. Über jeder Lektion steht „Lektion merken“ und, bei Videos, „Stelle
            merken“; in der Bibliothek trägt jeder Eintrag ein Lesezeichen — damit finden Sie wieder,
            was Sie später brauchen.
          </p>
        </div>
      ) : (
        <ul className="space-y-1.5">
          {merker.map((m) => {
            const eintrag = m.art === "eintrag" ? ziel.get(m.zielId) : undefined;
            const href =
              m.art === "eintrag"
                ? eintrag?.pfad ?? null
                : `/akademie/lektion/${m.zielId}${m.sekunde !== null ? `?t=${m.sekunde}` : ""}`;
            return (
              <li
                key={m.id}
                className="flex items-center gap-3 bg-[#0c1520] border border-[#1a2840] rounded-lg px-4 py-3"
              >
                {m.art === "stelle" ? (
                  <Clock size={15} className="text-[#00b8ff] shrink-0" />
                ) : m.art === "eintrag" ? (
                  <Library size={15} className="text-[#00b8ff] shrink-0" />
                ) : (
                  <PlayCircle size={15} className="text-[#00b8ff] shrink-0" />
                )}
                {href ? (
                  <Link
                    href={href}
                    prefetch={false}
                    className="flex-1 min-w-0 truncate text-sm text-[#c9d4e4] hover:text-[#f0f0f0]"
                  >
                    {m.titel}
                  </Link>
                ) : (
                  // Der Eintrag wurde zurückgezogen. Der Merker bleibt stehen, damit
                  // man weiß, was fehlt — und ihn selbst entfernen kann.
                  <span className="flex-1 min-w-0 truncate text-sm text-[#7b8da5]">
                    {m.titel} <span className="text-[11px]">· nicht mehr verfügbar</span>
                  </span>
                )}
                {eintrag && <span className="text-[11px] text-[#7b8da5] shrink-0">{eintrag.art}</span>}
                {m.sekunde !== null && (
                  <span className="font-mono text-[11px] text-[#7b8da5] shrink-0">{formatZeit(m.sekunde)}</span>
                )}
                <form action={entferneMerker}>
                  <input type="hidden" name="id" value={m.id} />
                  <button className="text-[11px] text-[#7b8da5] hover:text-[#ff6b6b] shrink-0">Entfernen</button>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
