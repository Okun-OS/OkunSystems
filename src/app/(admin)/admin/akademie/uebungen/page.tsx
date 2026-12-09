import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Target } from "lucide-react";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { ARTEN, leseEngpass } from "@/lib/akademie/aufgaben";

import { legeUebungAn, loescheUebung, speichereUebung } from "./actions";

export const dynamic = "force-dynamic";

const feld =
  "w-full bg-[#080c14] border border-[#1a2840] rounded-lg px-3 py-2 text-sm text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none";
const knopf =
  "bg-[#00b8ff] text-black font-semibold text-xs rounded-lg px-4 py-2 hover:bg-[#33c7ff] transition-colors";

/** Der gespeicherte Ablauf zurück in die Zeilenform, in der man ihn eingibt. */
function ablaufText(roh: string): string {
  const k = leseEngpass(roh);
  if (!k) return "";
  return k.schritte
    .map((s) => `${s.name} | ${s.minuten} | ${s.jeMonat}${s.vonHand ? "" : " | auto"}`)
    .join("\n");
}

function kriterienText(roh: string): string {
  try {
    const gelesen: unknown = JSON.parse(roh);
    return Array.isArray(gelesen) ? gelesen.filter((k) => typeof k === "string").join("\n") : "";
  } catch {
    return "";
  }
}

export default async function UebungenVerwaltung() {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");

  const [aufgaben, lektionen] = await Promise.all([
    db.akademieAufgabe.findMany({
      orderBy: [{ lektionId: "asc" }, { position: "asc" }],
      include: {
        lektion: { select: { title: true, chapter: { select: { title: true } } } },
        _count: { select: { versuche: true } },
      },
    }),
    db.learningLesson.findMany({
      where: { isActive: true },
      orderBy: [{ chapterId: "asc" }, { order: "asc" }],
      select: { id: true, title: true, chapter: { select: { title: true } } },
    }),
  ]);

  return (
    <div className="max-w-[820px] mx-auto">
      <Link
        href="/admin/akademie"
        className="text-[#5b6b7f] hover:text-[#c9d4e4] text-xs flex items-center gap-1 mb-6"
      >
        <ArrowLeft size={14} /> Academy
      </Link>

      <div className="mb-8">
        <div className="flex items-center gap-2 mb-1">
          <Target size={18} className="text-[#00b8ff]" />
          <h1 className="text-2xl font-bold text-[#f0f0f0]">Übungen</h1>
        </div>
        <p className="text-[#888] text-sm">
          Gelernt wird nicht am Zusehen. Jede Übung stellt eine Aufgabe, lässt den Lernenden
          antworten und gibt eine Rückmeldung — ohne die Lösung zu verraten.
        </p>
      </div>

      <div className="space-y-4 mb-8">
        {aufgaben.length === 0 && (
          <p className="text-[#888] text-xs">Noch keine Übung angelegt.</p>
        )}
        {aufgaben.map((a) => (
          <form
            key={a.id}
            action={speichereUebung}
            className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-5"
          >
            <input type="hidden" name="id" value={a.id} />
            <div className="flex items-center justify-between gap-3 mb-3">
              <span className="text-[11px] text-[#5b6b7f] truncate">
                {a.lektion?.chapter.title} · {a.lektion?.title ?? "ohne Lektion"}
              </span>
              <span className="text-[11px] text-[#5b6b7f] shrink-0">
                {ARTEN.find((x) => x.schluessel === a.art)?.name ?? a.art} · {a._count.versuche}{" "}
                Versuche
              </span>
            </div>

            <input name="titel" defaultValue={a.titel} className={`${feld} mb-2`} />
            <textarea
              name="auftrag"
              defaultValue={a.auftrag}
              rows={3}
              className={`${feld} mb-2`}
              placeholder="Die Aufgabe, wie sie der Lernende liest"
            />
            <textarea
              name="kriterien"
              defaultValue={kriterienText(a.kriterien)}
              rows={3}
              className={`${feld} mb-3`}
              placeholder="Woran gemessen wird — je Zeile ein Kriterium"
            />

            {a.art === "engpass" && (
              <>
                <input type="hidden" name="art" value="engpass" />
                <textarea
                  name="ablauf"
                  defaultValue={ablaufText(a.konfig)}
                  rows={5}
                  className={`${feld} mb-2 font-mono text-xs`}
                  placeholder={"Schritt | Minuten | je Monat | hand\nAngebot schreiben | 25 | 40"}
                />
                <div className="grid grid-cols-[90px_1fr] gap-2 mb-3">
                  <input
                    name="loesung"
                    defaultValue={(leseEngpass(a.konfig)?.loesung ?? 0) + 1}
                    className={feld}
                    placeholder="Lösung"
                  />
                  <input
                    name="hinweis"
                    defaultValue={leseEngpass(a.konfig)?.hinweis ?? ""}
                    className={feld}
                    placeholder="Hinweis für die Rückmeldung, falls daneben"
                  />
                </div>
              </>
            )}

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <label className="text-[11px] text-[#888]">
                  XP
                  <input name="xp" defaultValue={a.xp} className={`${feld} w-16 mt-1`} />
                </label>
                <label className="text-[11px] text-[#888]">
                  Ab Punkten
                  <input name="schwelle" defaultValue={a.schwelle} className={`${feld} w-16 mt-1`} />
                </label>
                <label className="flex items-center gap-2 text-xs text-[#c9d4e4] mt-4">
                  <input type="checkbox" name="aktiv" defaultChecked={a.aktiv} className="accent-[#00b8ff]" />
                  aktiv
                </label>
              </div>
              <div className="flex items-center gap-3">
                <button type="submit" className={knopf}>
                  Speichern
                </button>
                <button
                  type="submit"
                  formAction={loescheUebung}
                  className="text-[11px] text-[#ff6b6b] hover:underline"
                >
                  {a._count.versuche > 0 ? "Abschalten" : "Löschen"}
                </button>
              </div>
            </div>
          </form>
        ))}
      </div>

      <form action={legeUebungAn} className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-5">
        <p className="text-[11px] text-[#888] mb-3">Neue Übung</p>
        <div className="grid grid-cols-2 gap-3 mb-2">
          <select name="lektionId" className={feld} required defaultValue="">
            <option value="" disabled>
              Lektion
            </option>
            {lektionen.map((l) => (
              <option key={l.id} value={l.id}>
                {l.chapter.title} · {l.title}
              </option>
            ))}
          </select>
          <select name="art" className={feld} defaultValue="zwei_prompts">
            {ARTEN.map((a) => (
              <option key={a.schluessel} value={a.schluessel}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
        <input name="titel" placeholder="Titel" className={`${feld} mb-2`} required />
        <textarea
          name="auftrag"
          rows={3}
          placeholder="Die Aufgabe, wie sie der Lernende liest"
          className={`${feld} mb-2`}
          required
        />
        <textarea
          name="kriterien"
          rows={3}
          placeholder="Woran gemessen wird — je Zeile ein Kriterium"
          className={`${feld} mb-3`}
        />
        <p className="text-[11px] text-[#5b6b7f] mb-2">
          Nur für &bdquo;Wo klemmt&apos;s?&ldquo;: der Ablauf, je Zeile ein Schritt als
          <code className="text-[#8b9bb0]"> Name | Minuten | je Monat | hand</code>, und welcher
          Schritt der richtige ist.
        </p>
        <textarea
          name="ablauf"
          rows={4}
          placeholder={"Angebot schreiben | 25 | 40\nNachfassen | 10 | 40 | auto"}
          className={`${feld} mb-2 font-mono text-xs`}
        />
        <div className="grid grid-cols-[90px_1fr] gap-2 mb-3">
          <input name="loesung" defaultValue={1} className={feld} placeholder="Lösung" />
          <input
            name="hinweis"
            className={feld}
            placeholder="Hinweis für die Rückmeldung, falls daneben"
          />
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <label className="text-[11px] text-[#888]">
              XP
              <input name="xp" defaultValue={10} className={`${feld} w-16 mt-1`} />
            </label>
            <label className="text-[11px] text-[#888]">
              Ab Punkten
              <input name="schwelle" defaultValue={70} className={`${feld} w-16 mt-1`} />
            </label>
          </div>
          <button type="submit" className={knopf}>
            Anlegen
          </button>
        </div>
      </form>
    </div>
  );
}
