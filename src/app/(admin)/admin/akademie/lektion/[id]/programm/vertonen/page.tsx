import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Mic, Power, PowerOff, Trash2 } from "lucide-react";

import { Sprecherstudio } from "@/components/akademie/sprecherstudio/Sprecherstudio";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { fassungenVon, inhaltDerFassung } from "@/lib/akademie/lernen/dienst";
import { STUFENNAME } from "@/lib/akademie/lernen/klang";
import { zeitmarke } from "@/lib/akademie/lernen/motion";
import { sprechzeilen, zeilenbilanz } from "@/lib/akademie/lernen/sprecher";
import { aufnahmenVon, textstandVon } from "@/lib/akademie/lernen/sprecherdienst";

import { loesche, schalte } from "./actions";

export const dynamic = "force-dynamic";

const karte = "bg-[#0c1520] border border-[#1a2840] rounded-xl p-6 mb-6";
const knopf = "inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3 py-1.5 text-xs text-[#c9d4e4] hover:border-[#00b8ff]/50 hover:text-white transition-colors";

function datum(d: Date): string {
  return d.toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
}

/**
 * Das Sprecherstudio: den Sprechertext einer Animation selbst einsprechen.
 *
 * Aufgenommen wird im Browser, am Teleprompter und im Takt der Animation.
 * Gespeicherte Aufnahmen stehen unten; Lernende hören eine Aufnahme erst,
 * wenn sie eingeschaltet ist — und nur, solange sie zum Sprechertext passt.
 */
export default async function VertonenSeite({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ fassung?: string; ok?: string; fehler?: string }> }) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");

  const { id } = await params;
  const { fassung: wunsch, ok, fehler } = await searchParams;
  const [lektion, fassungen] = await Promise.all([db.learningLesson.findUnique({ where: { id }, select: { id: true, title: true, chapter: { select: { title: true } } } }), fassungenVon(id)]);
  if (!lektion) notFound();

  // Gearbeitet wird an der veröffentlichten Fassung — sonst an der jüngsten, die sich lesen lässt.
  const lesbar = fassungen.filter((f) => f.lesbar && f.vorlage === "motion");
  const gewollt = Number(wunsch);
  const ziel = lesbar.find((f) => f.fassung === gewollt) ?? lesbar.find((f) => f.zustand === "veroeffentlicht") ?? lesbar[0] ?? null;
  const inhalt = ziel ? await inhaltDerFassung(id, ziel.fassung) : null;
  const zurueck = (
    <Link href={`/admin/akademie/lektion/${id}/programm`} className="text-[#8b9bb0] hover:text-[#c9d4e4] text-xs flex items-center gap-1 mb-6">
      <ArrowLeft size={14} /> Fassungen
    </Link>
  );

  if (!ziel || !inhalt || inhalt.lektion.template !== "motion" || !inhalt.lektion.content.ton) {
    return (
      <div className="max-w-[860px] mx-auto">
        {zurueck}
        <h1 className="text-2xl font-bold text-[#f0f0f0]">Sprecherstudio</h1>
        <p className="text-[#888] text-sm mt-2">
          Vertont werden Animationen mit Sprechertext. An dieser Lektion hängt keine — unter „Fassungen“ lässt sich eine aufnehmen.
        </p>
      </div>
    );
  }

  const motion = inhalt.lektion;
  const stand = textstandVon(motion) as string;
  const { zeilen, gesamt } = sprechzeilen(motion.content.szenen);
  const aufnahmen = await aufnahmenVon(id, motion);
  const tonAdresse = `/api/akademie/lektionsasset/${id}/${encodeURIComponent(motion.content.ton as string)}`;
  const laeuft = aufnahmen.find((a) => a.aktiv && a.passt) ?? null;
  const woerter = zeilen.reduce((n, z) => n + z.woerter, 0);

  return (
    <div className="max-w-[1180px] mx-auto">
      {zurueck}

      <div className="mb-6">
        <p className="text-[11px] text-[#8b9bb0] mb-1">
          {lektion.chapter.title} · {motion.id}
        </p>
        <h1 className="text-2xl font-bold text-[#f0f0f0] flex items-center gap-2">
          <Mic size={20} className="text-[#00b8ff]" /> Sprecherstudio
        </h1>
        <p className="text-[#888] text-sm mt-1">
          „{motion.title}“ · Fassung {ziel.fassung} · {zeilen.length} Zeilen, {woerter} Wörter, {zeitmarke(gesamt)} Minuten.
          {lesbar.length > 1 && (
            <>
              {" "}
              Andere Fassung:{" "}
              {lesbar
                .filter((f) => f.fassung !== ziel.fassung)
                .map((f, i) => (
                  <span key={f.id}>
                    {i > 0 && ", "}
                    <Link href={`?fassung=${f.fassung}`} className="text-[#00b8ff] hover:underline">
                      {f.fassung}
                    </Link>
                  </span>
                ))}
            </>
          )}
        </p>
      </div>

      {ok && <p className="mb-6 rounded-lg border border-[#14532d] bg-[#0c1f14] px-4 py-3 text-sm text-[#4ade80]">{ok}</p>}
      {fehler && <p className="mb-6 rounded-lg border border-[#4a1a1a] bg-[#1f0e0e] px-4 py-3 text-sm text-[#ff6b6b]">{fehler}</p>}

      <div className={karte} data-tonquelle={laeuft ? "aufnahme" : "datei"}>
        <h2 className="text-[#f0f0f0] font-semibold text-sm mb-2">Was Lernende gerade hören</h2>
        <p className="text-sm text-[#c9d4e4]">
          {laeuft
            ? `Die eigene Aufnahme vom ${datum(laeuft.createdAt)}${laeuft.von ? ` (${laeuft.von})` : ""}.`
            : "Die Tondatei der Lektion — bei den Entwürfen ist das die synthetische Arbeitsstimme."}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <label className="text-[11px] text-[#8b9bb0]">
            <span className="block mb-1">Tondatei der Lektion</span>
            <audio controls preload="none" src={`${tonAdresse}?fassung=${ziel.fassung}&stimme=datei`} className="h-9 w-72 max-w-full" />
          </label>
        </div>
        {aufnahmen.some((a) => a.aktiv && !a.passt) && (
          <p className="mt-3 text-xs text-[#f59e0b]">
            Eine Aufnahme ist eingeschaltet, passt aber nicht mehr zum Sprechertext dieser Fassung — Text oder Zeiten haben sich geändert. Lernende hören deshalb die Tondatei der Lektion.
          </p>
        )}
      </div>

      <Sprecherstudio
        lektionId={id}
        fassung={ziel.fassung}
        titel={motion.title}
        kennung={motion.id}
        inhalt={motion.content}
        stand={stand}
        tonAdresse={tonAdresse}
        gespeicherte={aufnahmen.map((a) => ({ id: a.id, aktiv: a.aktiv, passt: a.passt, hatArbeitskopie: a.hatArbeitskopie, stufe: a.angaben?.stufe ?? null }))}
      />

      <div className={`${karte} mt-6`} data-aufnahmen={aufnahmen.length}>
        <h2 className="text-[#f0f0f0] font-semibold text-sm mb-1">Gespeicherte Aufnahmen</h2>
        <p className="text-[#888] text-xs mb-5">
          Eingeschaltet ist höchstens eine. Ausschalten führt zurück zur Tondatei der Lektion; gelöscht wird dabei nichts.
        </p>
        {aufnahmen.length === 0 && <p className="text-[#888] text-xs">Noch keine Aufnahme gespeichert.</p>}
        <div className="space-y-3">
          {aufnahmen.map((a) => {
            const b = zeilenbilanz(a.angaben, zeilen.length);
            return (
              <section key={a.id} className="rounded-lg border border-[#12203a] bg-[#080c14] p-4" aria-label={`Aufnahme vom ${datum(a.createdAt)}`} data-aufnahme={a.id} data-aktiv={a.aktiv ? 1 : 0} data-passt={a.passt ? 1 : 0}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-2">
                  <span className="text-sm text-[#f0f0f0]">{datum(a.createdAt)}</span>
                  {a.aktiv && a.passt && <span className="rounded-md border border-[#4ade80]/40 px-2 py-0.5 text-[10.5px] text-[#4ade80]">eingeschaltet</span>}
                  {a.aktiv && !a.passt && <span className="rounded-md border border-[#f59e0b]/40 px-2 py-0.5 text-[10.5px] text-[#f59e0b]">eingeschaltet, passt nicht mehr</span>}
                  {!a.aktiv && !a.passt && <span className="rounded-md border border-[#1f3252] px-2 py-0.5 text-[10.5px] text-[#8b9bb0]">passt nicht mehr zum Sprechertext</span>}
                  <span className="text-xs text-[#8b9bb0]">
                    {a.von ? `${a.von} · ` : ""}Fassung {a.fassung} · {zeitmarke(a.sekunden)} · {(a.groesse / 1024 / 1024).toLocaleString("de-DE", { maximumFractionDigits: 1 })} MB
                    {a.angaben && ` · ${STUFENNAME[a.angaben.stufe]}`}
                  </span>
                </div>
                <p className={`text-xs mb-3 ${b.fehlen > 0 || b.ueberlauf > 0 ? "text-[#f59e0b]" : "text-[#8b9bb0]"}`}>
                  {a.angaben
                    ? `${b.gesprochen} von ${zeilen.length} Zeilen gesprochen${b.fehlen > 0 ? ` — ${b.fehlen} ${b.fehlen === 1 ? "fehlt" : "fehlen"}, dort bleibt es still` : ""}${b.ueberlauf > 0 ? ` · ${b.ueberlauf} angeschnitten` : ""}${a.angaben.lufs !== null ? ` · ${a.angaben.lufs.toLocaleString("de-DE", { maximumFractionDigits: 1 })} LUFS` : ""}`
                    : "Zu dieser Aufnahme liegen keine Angaben vor."}
                  {!a.hatArbeitskopie && " · ohne Arbeitskopie"}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <audio controls preload="none" src={`${tonAdresse}?fassung=${ziel.fassung}&aufnahme=${a.id}`} className="h-9 w-72 max-w-full" />
                  <form action={schalte}>
                    <input type="hidden" name="lektionId" value={id} />
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="an" value={a.aktiv ? "0" : "1"} />
                    {a.aktiv ? (
                      <button type="submit" className={knopf}>
                        <PowerOff size={12} /> Ausschalten
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={!a.passt}
                        title={a.passt ? "Lernende hören dann diese Aufnahme statt der Tondatei." : "Die Aufnahme passt nicht zum Sprechertext dieser Fassung."}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#00b8ff] px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-[#33c7ff] transition-colors disabled:cursor-not-allowed disabled:bg-[#12203a] disabled:text-[#7b8da5]"
                      >
                        <Power size={12} /> Für Lernende einschalten
                      </button>
                    )}
                  </form>
                  {!a.aktiv && (
                    <form action={loesche} className="ml-auto">
                      <input type="hidden" name="lektionId" value={id} />
                      <input type="hidden" name="id" value={a.id} />
                      <button type="submit" className={`${knopf} hover:border-[#ff6b6b]/60 hover:text-[#ff9c9c]`}>
                        <Trash2 size={12} /> Löschen
                      </button>
                    </form>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
