import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Check, Mic, Scale } from "lucide-react";

import { auth } from "@/auth";
import { istAktiv } from "@/lib/akademie/freigaben";
import { KATALOGSTAND, KATALOGSTANDNAME, PRUEFUNGEN, PRUEFUNGSNAME, katalogstand, type Katalogstand } from "@/lib/akademie/lernen/dienst";
import { eingeschalteteJeLektion } from "@/lib/akademie/lernen/sprecherdienst";
import { abgeschaltete } from "@/lib/akademie/zugriff";

export const dynamic = "force-dynamic";

const FARBE: Record<Katalogstand, string> = {
  veroeffentlicht: "text-[#4ade80] border-[#4ade80]/40",
  entwurf: "text-[#f59e0b] border-[#f59e0b]/40",
  datei: "text-[#00b8ff] border-[#00b8ff]/40",
  vorlage: "text-[#8b9bb0] border-[#1f3252]",
  offen: "text-[#5b6b7f] border-[#1a2840]",
};

/**
 * Die 55 programmierten Lektionen und wie weit jede ist.
 *
 * Der Stand wird abgelesen, nicht eingetragen: Liegt eine Datei im
 * Repository? Ist sie an einer Lektion aufgenommen? Veröffentlicht? Fertig
 * zählt nur, was veröffentlicht ist — eine Testlektion zählt nicht.
 */
export default async function Katalogseite() {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");

  const [{ stand, zeilen }, aus] = await Promise.all([katalogstand(), abgeschaltete()]);
  const zahl = (s: Katalogstand) => zeilen.filter((z) => z.stand === s).length;
  const fertig = zeilen.filter((z) => z.stand === "veroeffentlicht" && !z.istTest).length;
  // Eine Testlektion zählt nicht als fertig — sie steht eigens da, damit die Summe aufgeht.
  const nurTest = zeilen.filter((z) => z.stand === "veroeffentlicht" && z.istTest).length;
  const modulnummern = [...new Set(zeilen.map((z) => z.moduleId))];
  const schalterAn = istAktiv("interaktive_lektionen", aus);
  // Zu welchen Animationen eine eigene Sprecheraufnahme eingeschaltet ist — sonst läuft die Tondatei der Lektion.
  const eigeneStimme = await eingeschalteteJeLektion(zeilen.flatMap((z) => (z.format === "A" && z.lektionId ? [z.lektionId] : [])));

  return (
    <div className="max-w-[980px] mx-auto">
      <Link href="/admin/akademie" className="text-[#5b6b7f] hover:text-[#c9d4e4] text-xs flex items-center gap-1 mb-6">
        <ArrowLeft size={14} /> Academy
      </Link>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-[#f0f0f0]">Programmierte Lektionen</h1>
        <p className="text-[#888] text-sm mt-1">
          {zeilen.length} Lektionen laut Entwicklungsauftrag{stand ? ` (Stand ${stand.split("-").reverse().join(".")})` : ""}: {zeilen.filter((z) => z.format === "A").length} animierte Erklärvideos,{" "}
          {zeilen.filter((z) => z.format === "I").length} interaktive Lernumgebungen. Aufgenommen und veröffentlicht wird an der jeweiligen Lektion unter{" "}
          <Link href="/admin/akademie/inhalte" className="text-[#00b8ff] hover:underline">
            Inhalte
          </Link>
          .
        </p>
      </div>

      {!schalterAn && (
        <p className="mb-6 rounded-lg border border-[#f59e0b]/40 bg-[#1f1a0e] px-4 py-3 text-sm text-[#f5c26b]">
          Der Schalter „Programmierte Lektionen“ ist aus. Lernende sehen überall die bisherige Fassung der Lektion.
        </p>
      )}

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-4">
          <p className="font-mono text-2xl text-[#f0f0f0]">
            {fertig}
            <span className="text-sm text-[#5b6b7f]"> / {zeilen.length}</span>
          </p>
          <p className="mt-1 text-[11px] text-[#8b9bb0]">im Kurs veröffentlicht</p>
          {nurTest > 0 && <p className="mt-1 text-[11px] text-[#f59e0b]">+ {nurTest} nur an einer Testlektion</p>}
        </div>
        {KATALOGSTAND.filter((s) => s !== "veroeffentlicht").map((s) => (
          <div key={s} className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-4">
            <p className="font-mono text-2xl text-[#f0f0f0]">{zahl(s)}</p>
            <p className="mt-1 text-[11px] text-[#8b9bb0]">{KATALOGSTANDNAME[s]}</p>
          </div>
        ))}
      </div>

      {zeilen.length === 0 && <p className="text-sm text-[#888]">Der Katalog (content/akademie/katalog.json) fehlt oder ist leer.</p>}

      {modulnummern.map((m) => (
        <section key={m} className="mb-8">
          <h2 className="mb-2 text-[11px] uppercase tracking-wide text-[#5b6b7f]">Modul {m}</h2>
          <div className="space-y-1.5">
            {zeilen
              .filter((z) => z.moduleId === m)
              .map((z) => (
                <details key={z.id} className="group rounded-lg border border-[#1a2840] bg-[#0c1520] open:border-[#1f3252]">
                  <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2.5 [&::-webkit-details-marker]:hidden">
                    <span className="w-11 shrink-0 font-mono text-xs text-[#00b8ff]">{z.id}</span>
                    <span className="w-5 shrink-0 text-center font-mono text-[10.5px] text-[#5b6b7f]" title={z.format === "A" ? "Animiertes Erklärvideo" : "Interaktive Lernumgebung"}>
                      {z.format}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm text-[#c9d4e4]">{z.titel}</span>
                    {z.rechtspruefung && (
                      <span title="Braucht eine Rechtsprüfung mit Quellen und Stand">
                        <Scale size={13} className="shrink-0 text-[#f59e0b]" />
                      </span>
                    )}
                    <span className={`shrink-0 rounded-md border px-2 py-0.5 text-[10.5px] ${FARBE[z.stand]}`}>
                      {KATALOGSTANDNAME[z.stand]}
                      {z.istTest && " · Testlektion"}
                    </span>
                  </summary>
                  <div className="border-t border-[#12203a] px-4 py-3 text-xs leading-relaxed text-[#8b9bb0]">
                    <p>
                      <span className="text-[#5b6b7f]">Arbeitstitel:</span> {z.arbeitstitel} · <span className="text-[#5b6b7f]">Vorlage:</span> {z.vorlage}
                      {!z.vorlageGebaut && " (noch nicht gebaut)"}
                    </p>
                    <p className="mt-1">
                      <span className="text-[#5b6b7f]">Kernkonzept:</span> {z.kernkonzept}
                    </p>
                    <p className="mt-1">
                      <span className="text-[#5b6b7f]">Lernziel und Abnahme:</span> {z.abnahme}
                    </p>
                    {z.luecke && <p className="mt-1 text-[#f5c26b]">{z.luecke}</p>}
                    {z.lektionId ? (
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                        <Link href={`/admin/akademie/lektion/${z.lektionId}/programm`} className="text-[#00b8ff] hover:underline">
                          {z.lektionstitel} — Fassungen öffnen
                        </Link>
                        <span className="text-[#5b6b7f]">
                          {z.veroeffentlicht != null ? `Fassung ${z.veroeffentlicht} veröffentlicht` : `Fassung ${z.neuesteFassung} im Entwurf`}
                        </span>
                        {z.format === "A" && (
                          <Link href={`/admin/akademie/lektion/${z.lektionId}/programm/vertonen`} className="inline-flex items-center gap-1 text-[#00b8ff] hover:underline" data-stimme={eigeneStimme.has(z.lektionId) ? "aufnahme" : "datei"}>
                            <Mic size={11} /> {eigeneStimme.has(z.lektionId) ? "eigene Aufnahme eingeschaltet — Studio öffnen" : "Arbeitsstimme — selbst vertonen"}
                          </Link>
                        )}
                        <span className="flex items-center gap-2">
                          {PRUEFUNGEN.map((p) => (
                            <span key={p} className={`inline-flex items-center gap-1 ${z.pruefung[p] ? "text-[#4ade80]" : "text-[#3a4a5f]"}`}>
                              <Check size={11} /> {PRUEFUNGSNAME[p]}
                            </span>
                          ))}
                        </span>
                      </div>
                    ) : (
                      z.hatDatei && <p className="mt-3 text-[#5b6b7f]">Die Datei {z.id}.json liegt im Repository. Aufnehmen: Lektion unter „Inhalte“ öffnen → „Programmierte Lektion“.</p>
                    )}
                  </div>
                </details>
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
