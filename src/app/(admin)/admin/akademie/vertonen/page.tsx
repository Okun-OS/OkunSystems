import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleCheck, Download, GraduationCap, Mic } from "lucide-react";

import { auth } from "@/auth";
import { zeitmarke } from "@/lib/akademie/lernen/motion";
import { VERTONUNGSNAME, type Vertonungsstand } from "@/lib/akademie/lernen/sprecher";
import { vertonungsaufgaben, type Vertonungsaufgabe } from "@/lib/akademie/lernen/sprecherdienst";

import { Reiter } from "../Reiter";

export const dynamic = "force-dynamic";

const ABRUF = "/api/akademie/admin/sprecher";
const FARBE: Record<Vertonungsstand, string> = {
  offen: "text-[#f5c26b] border-[#f59e0b]/40",
  angefangen: "text-[#7cd4ff] border-[#00b8ff]/40",
  aufgenommen: "text-[#7cd4ff] border-[#00b8ff]/40",
  veraltet: "text-[#ff9c9c] border-[#ff6b6b]/40",
  erledigt: "text-[#4ade80] border-[#4ade80]/40",
};

/** Was als Nächstes zu tun ist — in einem Satz. */
function naechsterSchritt(a: Vertonungsaufgabe): string {
  if (a.stand === "offen") return "Noch nichts aufgenommen. Lernende hören die synthetische Arbeitsstimme.";
  if (a.stand === "veraltet") return "Der Sprechertext hat sich seit der Aufnahme geändert. Bitte neu aufnehmen — bis dahin läuft die Arbeitsstimme.";
  if (a.stand === "aufgenommen") return "Alle Zeilen sind gesprochen. Es fehlt nur noch: im Studio anhören und für Lernende einschalten.";
  if (a.stand === "angefangen") return a.eingeschaltet ? `Eingeschaltet, aber ${a.fehlen} ${a.fehlen === 1 ? "Zeile fehlt" : "Zeilen fehlen"} — dort bleibt es für Lernende still.` : `${a.fehlen} ${a.fehlen === 1 ? "Zeile fehlt" : "Zeilen fehlen"} noch.`;
  return "Lernende hören die eigene Aufnahme.";
}

function Aufgabe({ a }: { a: Vertonungsaufgabe }) {
  const anteil = a.zeilen.length ? Math.round((a.gesprochen / a.zeilen.length) * 100) : 0;
  const kapitel = [...new Set(a.zeilen.map((z) => z.kapitel ?? "Ohne Kapitel"))];
  return (
    <li className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" data-aufgabe={a.kennung} data-stand={a.stand} data-gesprochen={a.gesprochen} data-zeilen={a.zeilen.length}>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono text-xs text-[#8b9bb0]">{a.kennung}</span>
            <span className={`rounded-md border px-2 py-0.5 text-[10.5px] ${FARBE[a.stand]}`}>{VERTONUNGSNAME[a.stand]}</span>
          </div>
          <h3 className="mt-1 text-[15px] font-semibold text-[#f0f0f0]">{a.titel}</h3>
          <p className="mt-1 text-xs text-[#8b9bb0]">
            {zeitmarke(a.sekunden)} Minuten · {a.zeilen.length} Zeilen · {a.woerter} Wörter
            {a.zuletzt && ` · zuletzt gespeichert ${a.zuletzt.toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" })}`}
          </p>
        </div>
        <Link href={`/admin/akademie/vertonen/${encodeURIComponent(a.kennung)}`} className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#00b8ff] px-4 py-2 text-[13px] font-semibold text-black hover:bg-[#33c7ff] transition-colors" data-vertonen>
          <Mic size={14} /> {a.stand === "offen" ? "Vertonen" : a.stand === "erledigt" ? "Studio öffnen" : "Weiter vertonen"}
        </Link>
      </div>

      <p className={`mt-3 text-[13px] leading-snug ${a.stand === "veraltet" || (a.stand === "angefangen" && a.eingeschaltet) ? "text-[#f5c26b]" : "text-[#c9d4e4]"}`}>
        {naechsterSchritt(a)}
        {a.ueberlauf > 0 && ` ${a.ueberlauf} ${a.ueberlauf === 1 ? "Zeile läuft" : "Zeilen laufen"} in die nächste — das letzte Wort wäre angeschnitten.`}
      </p>
      {a.stand !== "offen" && a.stand !== "veraltet" && (
        <div className="mt-2 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#12203a]" role="progressbar" aria-label={`Gesprochene Zeilen in ${a.kennung}`} aria-valuemin={0} aria-valuemax={a.zeilen.length} aria-valuenow={a.gesprochen}>
            <div className={`h-full rounded-full ${a.stand === "erledigt" ? "bg-[#4ade80]" : "bg-[#00b8ff]"}`} style={{ width: `${anteil}%` }} />
          </div>
          <span className="shrink-0 font-mono text-[11px] text-[#8b9bb0]">
            {a.gesprochen} von {a.zeilen.length} Zeilen
          </span>
        </div>
      )}

      <details className="mt-4 rounded-lg border border-[#12203a] bg-[#080c14]" data-sprechertext>
        <summary className="cursor-pointer px-4 py-2.5 text-xs text-[#c9d4e4] hover:text-white">Sprechertext ansehen</summary>
        <div className="border-t border-[#12203a] px-4 py-3">
          {kapitel.map((k) => (
            <section key={k} className="mb-4 last:mb-0">
              <h4 className="mb-1.5 font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#8b9bb0]">{k}</h4>
              <ol className="space-y-1.5">
                {a.zeilen
                  .filter((z) => (z.kapitel ?? "Ohne Kapitel") === k)
                  .map((z) => (
                    <li key={z.nr} className="flex gap-3 text-[13px] leading-snug text-[#c9d4e4]">
                      <span className="w-16 shrink-0 font-mono text-[11px] text-[#8b9bb0]">
                        {z.nr} · {zeitmarke(z.von)}
                      </span>
                      <span>{z.text}</span>
                    </li>
                  ))}
              </ol>
            </section>
          ))}
          <a href={`${ABRUF}?kennung=${encodeURIComponent(a.kennung)}&art=text`} className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#00b8ff] hover:underline">
            <Download size={12} /> Diesen Sprechertext als Textdatei
          </a>
        </div>
      </details>
    </li>
  );
}

/**
 * Offene Aufgaben der Academy: alles, was vertont werden muss.
 *
 * Jede Animation ist eine Aufgabe — mit ihrem Sprechertext, damit vor dem
 * Mikrofon nichts mehr zusammengesucht werden muss. Erledigt ist sie, wenn
 * eine vollständige eigene Aufnahme für Lernende eingeschaltet ist.
 */
export default async function AufgabenSeite() {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");

  const aufgaben = await vertonungsaufgaben();
  const offen = aufgaben.filter((a) => a.stand !== "erledigt");
  const erledigt = aufgaben.filter((a) => a.stand === "erledigt");
  const minutenOffen = offen.reduce((n, a) => n + a.sekunden, 0) / 60;
  const zeilenOffen = offen.reduce((n, a) => n + a.fehlen, 0);

  return (
    <div className="max-w-[900px] mx-auto">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#f0f0f0]">OKUN Academy</h1>
          <p className="text-[#888] text-sm mt-1">Was noch zu tun ist, bevor die Lektionen so klingen, wie sie sollen.</p>
        </div>
        <GraduationCap size={22} className="text-[#00b8ff] shrink-0 mt-1" />
      </div>

      <Reiter aktiv="aufgaben" offen={offen.length} />

      <div className="mb-6 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" data-zusammenfassung data-offen={offen.length} data-erledigt={erledigt.length}>
        <h2 className="text-[#f0f0f0] font-semibold text-sm">Vertonen</h2>
        <p className="mt-1 text-sm text-[#c9d4e4]">
          {offen.length === 0
            ? `Alle ${aufgaben.length} Animationen sind vertont.`
            : `${offen.length} von ${aufgaben.length} Animationen warten auf die eigene Stimme — zusammen ${Math.round(minutenOffen)} Minuten Film, ${zeilenOffen} Zeilen.`}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-[#8b9bb0]">
          Der Sprechertext steht an jeder Aufgabe und läuft im Studio am Teleprompter mit. Aufgenommen wird im Browser, Zeile für Zeile oder am Stück; eine Aufgabe lässt sich jederzeit unterbrechen und später fortsetzen. Erledigt ist sie, wenn alle Zeilen
          gesprochen sind und die Aufnahme für Lernende eingeschaltet ist. Bis dahin hören Lernende die synthetische Arbeitsstimme.
        </p>
        <a href={`${ABRUF}?art=text`} className="mt-3 inline-flex items-center gap-1.5 text-xs text-[#00b8ff] hover:underline" data-alle-texte>
          <Download size={12} /> Alle Sprechertexte als eine Textdatei — zum Üben oder Ausdrucken
        </a>
      </div>

      {aufgaben.length === 0 && <p className="text-sm text-[#888]">Im Ordner der Lektionsdateien liegt keine Animation mit Tonspur.</p>}

      <ul className="space-y-4" aria-label="Offene Vertonungen" data-liste="offen">
        {offen.map((a) => (
          <Aufgabe key={a.kennung} a={a} />
        ))}
      </ul>

      {erledigt.length > 0 && (
        <section className="mt-10" aria-label="Erledigte Vertonungen">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#f0f0f0]">
            <CircleCheck size={15} className="text-[#4ade80]" /> Erledigt ({erledigt.length})
          </h2>
          <ul className="space-y-4" data-liste="erledigt">
            {erledigt.map((a) => (
              <Aufgabe key={a.kennung} a={a} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
