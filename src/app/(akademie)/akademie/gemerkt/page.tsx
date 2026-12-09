import Link from "next/link";
import { redirect } from "next/navigation";
import { BookMarked, Clock, PlayCircle } from "lucide-react";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { formatZeit } from "@/lib/akademie/lektion";

import { entferneMerker } from "./aktionen";

export const dynamic = "force-dynamic";

/** Was sich jemand gemerkt hat: Lektionen und Stellen im Video. */
export default async function GemerktSeite() {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) redirect("/login?ziel=/akademie/gemerkt");

  const merker = await db.akademieMerker.findMany({
    where: { userId: user.id, art: { in: ["lektion", "stelle"] } },
    orderBy: { createdAt: "desc" },
  });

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
            merken“ — damit finden Sie wieder, was Sie später brauchen.
          </p>
        </div>
      ) : (
        <ul className="space-y-1.5">
          {merker.map((m) => (
            <li
              key={m.id}
              className="flex items-center gap-3 bg-[#0c1520] border border-[#1a2840] rounded-lg px-4 py-3"
            >
              {m.art === "stelle" ? (
                <Clock size={15} className="text-[#00b8ff] shrink-0" />
              ) : (
                <PlayCircle size={15} className="text-[#00b8ff] shrink-0" />
              )}
              <Link
                href={`/akademie/lektion/${m.zielId}${m.sekunde !== null ? `?t=${m.sekunde}` : ""}`}
                className="flex-1 min-w-0 truncate text-sm text-[#c9d4e4] hover:text-[#f0f0f0]"
              >
                {m.titel}
              </Link>
              {m.sekunde !== null && (
                <span className="font-mono text-[11px] text-[#5b6b7f] shrink-0">{formatZeit(m.sekunde)}</span>
              )}
              <form action={entferneMerker}>
                <input type="hidden" name="id" value={m.id} />
                <button className="text-[11px] text-[#5b6b7f] hover:text-[#ff6b6b] shrink-0">Entfernen</button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
