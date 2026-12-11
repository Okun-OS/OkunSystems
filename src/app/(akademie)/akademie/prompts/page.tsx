import Link from "next/link";
import { Library, Plus } from "lucide-react";

import { kartenFuer, meinePrompts } from "@/lib/akademie/bibliothek-dienst";
import { alsMitglied } from "@/lib/akademie/mitglied";
import { Katalog } from "@/components/akademie/katalog";

import { eintragMerken } from "../bibliothek-aktionen";

export const dynamic = "force-dynamic";

const reiter = (aktiv: boolean) =>
  `border-b-2 px-1 pb-2.5 text-sm transition-colors ${
    aktiv ? "border-[#00b8ff] text-[#f0f0f0]" : "border-transparent text-[#8a9bb0] hover:text-[#c9d4e4]"
  }`;

/**
 * Die Prompt Library.
 *
 * Zwei Hälften: was die Academy mitgibt, und was jemand daraus gemacht hat.
 * In der Liste stehen Titel und Zweck — der Wortlaut erst auf der Seite des
 * Prompts.
 */
export default async function PromptSeite({
  searchParams,
}: {
  searchParams: Promise<{ ansicht?: string }>;
}) {
  const kreis = await alsMitglied("/akademie/prompts");
  const { ansicht } = await searchParams;
  const eigene = ansicht === "eigene";

  const [karten, meine] = await Promise.all([kartenFuer(kreis, "prompt"), meinePrompts(kreis.userId)]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Library size={18} className="text-[#00b8ff]" />
        <h1 className="mr-auto text-2xl font-bold text-[#f0f0f0]">Prompt Library</h1>
        <Link
          href="/akademie/prompts/eigene/neu"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3.5 py-2 text-xs text-[#c9d4e4] hover:border-[#00b8ff]/60 hover:text-[#f0f0f0]"
        >
          <Plus size={14} /> Eigener Prompt
        </Link>
      </div>

      <nav className="mb-6 flex gap-6 border-b border-[#12203a]" aria-label="Ansicht">
        <Link href="/akademie/prompts" aria-current={eigene ? undefined : "page"} className={reiter(!eigene)}>
          Bibliothek <span className="text-[#7b8da5]">{karten.length}</span>
        </Link>
        <Link href="/akademie/prompts?ansicht=eigene" aria-current={eigene ? "page" : undefined} className={reiter(eigene)}>
          Meine Prompts <span className="text-[#7b8da5]">{meine.length}</span>
        </Link>
      </nav>

      {!eigene ? (
        karten.length === 0 ? (
          <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-6 text-sm text-[#888]">
            In der Bibliothek steht noch nichts. Eigene Prompts können Sie schon jetzt anlegen.
          </div>
        ) : (
          <Katalog karten={karten} basis="/akademie/prompts" einheit="Prompts" merken={eintragMerken} />
        )
      ) : meine.length === 0 ? (
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-6 text-sm leading-relaxed text-[#888]">
          Noch keine eigenen Prompts. Übernehmen Sie einen aus der Bibliothek und passen Sie ihn an, bauen
          Sie einen im Prompt Studio — oder fangen Sie mit einem leeren an. Jede Änderung am Wortlaut
          bleibt als Stand erhalten.
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {meine.map((p) => (
            <li key={p.id} className="relative rounded-xl border border-[#1a2840] bg-[#0c1520] p-5 hover:border-[#2a3d5c]">
              {p.kategorie && <p className="mb-1 text-[11px] text-[#7b8da5]">{p.kategorie}</p>}
              <h2 className="mb-2 text-[15px] font-semibold text-[#f0f0f0]">
                <Link href={`/akademie/prompts/eigene/${p.id}`} className="after:absolute after:inset-0 hover:text-[#00b8ff]">
                  {p.titel}
                </Link>
              </h2>
              <p className="mb-3 line-clamp-3 whitespace-pre-wrap font-mono text-[12px] leading-relaxed text-[#8a9bb0]">
                {p.anfang}
              </p>
              <p className="text-[11px] text-[#7b8da5]">
                {p.versionen === 1 ? "1 Stand" : `${p.versionen} Stände`} · zuletzt{" "}
                {new Date(p.geaendert).toLocaleDateString("de-DE")}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
