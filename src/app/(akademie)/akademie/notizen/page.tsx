import Link from "next/link";
import { redirect } from "next/navigation";
import { NotebookPen } from "lucide-react";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { formatZeit } from "@/lib/akademie/lektion";

export const dynamic = "force-dynamic";

/** Alle eigenen Notizen, nach Lektion geordnet. */
export default async function NotizenSeite() {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) redirect("/login?ziel=/akademie/notizen");

  const notizen = await db.akademieNotiz.findMany({
    where: { userId: user.id },
    orderBy: [{ lektionId: "asc" }, { sekunde: "asc" }, { createdAt: "asc" }],
    include: { lektion: { select: { id: true, title: true, chapter: { select: { title: true } } } } },
  });

  const lektionen = [...new Map(notizen.map((n) => [n.lektion.id, n.lektion])).values()];

  return (
    <div className="max-w-[760px]">
      <div className="mb-8 flex items-center gap-2.5">
        <NotebookPen size={18} className="text-[#00b8ff]" />
        <h1 className="text-2xl font-bold text-[#f0f0f0]">Meine Notizen</h1>
      </div>

      {notizen.length === 0 ? (
        <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-6">
          <p className="text-[#888] text-sm leading-relaxed">
            Noch keine Notizen. Unter jeder Lektion können Sie festhalten, was Sie behalten wollen —
            wahlweise an der Stelle im Video, an der es gesagt wird.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {lektionen.map((l) => (
            <section key={l.id}>
              <p className="text-[11px] text-[#7b8da5] mb-1">{l.chapter.title}</p>
              <Link
                href={`/akademie/lektion/${l.id}`}
                className="text-[#f0f0f0] font-semibold text-sm hover:text-[#00b8ff]"
              >
                {l.title}
              </Link>
              <ul className="mt-3 space-y-2">
                {notizen
                  .filter((n) => n.lektionId === l.id)
                  .map((n) => (
                    <li key={n.id} className="bg-[#0c1520] border border-[#1a2840] rounded-lg px-4 py-3">
                      {n.sekunde !== null && (
                        <p className="font-mono text-[11px] text-[#00b8ff] mb-1">{formatZeit(n.sekunde)}</p>
                      )}
                      <p className="text-[13px] text-[#c9d4e4] leading-relaxed whitespace-pre-wrap">{n.text}</p>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
