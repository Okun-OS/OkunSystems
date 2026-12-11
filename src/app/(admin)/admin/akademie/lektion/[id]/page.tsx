import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Eye, EyeOff, Sparkles, Trash2 } from "lucide-react";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import {
  MATERIALARTEN,
  formatGroesse,
  kapitelAlsText,
  kapitelAusJson,
  leseKapitel,
  leseUntertitel,
} from "@/lib/akademie/lektion";

import { inhaltsuebersicht } from "@/lib/akademie/lernen/dienst";

import { loescheMaterial, schalteMaterial, speichereZusatz, verschiebeMaterial } from "./actions";
import { Materialformular } from "./Materialformular";
import { Untertitelfeld } from "./Untertitelfeld";

export const dynamic = "force-dynamic";

const karte = "bg-[#0c1520] border border-[#1a2840] rounded-xl p-6 mb-6";
const feld =
  "w-full bg-[#080c14] border border-[#1a2840] rounded-lg px-3 py-2 text-sm text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none";

/**
 * Was eine Lektion über das Video hinaus trägt.
 *
 * Das Video selbst wird in der Learning Library hochgeladen. Hier kommt
 * dazu, was aus dem Video eine Arbeitsumgebung macht: Kapitel, Untertitel,
 * Text und Materialien.
 */
export default async function LektionVerwaltung({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");

  const { id } = await params;
  const [lektion, zusatz, material] = await Promise.all([
    db.learningLesson.findUnique({
      where: { id },
      include: { chapter: { select: { id: true, title: true } } },
    }),
    db.akademieLektionZusatz.findUnique({ where: { lektionId: id } }),
    db.akademieMaterial.findMany({
      where: { lektionId: id },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    }),
  ]);
  if (!lektion) notFound();
  const programm = (await inhaltsuebersicht([id])).get(id) ?? null;

  const kapitel = kapitelAusJson(zusatz?.kapitel);
  const cues = zusatz?.untertitel ? leseUntertitel(zusatz.untertitel) : [];
  // Was beim letzten Speichern nicht lesbar war, wird nicht stillschweigend
  // verworfen — die Zeilen stehen wieder im Feld, mit dem Hinweis darunter.
  const pruefung = leseKapitel(kapitelAlsText(kapitel));

  return (
    <div className="max-w-[820px] mx-auto">
      <Link
        href="/admin/akademie/inhalte"
        className="text-[#5b6b7f] hover:text-[#c9d4e4] text-xs flex items-center gap-1 mb-6"
      >
        <ArrowLeft size={14} /> Inhalte
      </Link>

      <div className="mb-8">
        <p className="text-[11px] text-[#5b6b7f] mb-1">{lektion.chapter.title}</p>
        <h1 className="text-2xl font-bold text-[#f0f0f0]">{lektion.title}</h1>
        <p className="text-[#888] text-sm mt-1">
          {lektion.contentType === "pdf" ? "PDF-Lektion" : lektion.contentType === "text" ? "Textlektion" : "Videolektion"}
          {" · "}
          {lektion.r2Key ? "Datei vorhanden" : lektion.contentType === "text" ? "Text unten" : "noch keine Datei"}
          {" · "}
          <Link href={`/admin/lernen/kapitel/${lektion.chapter.id}`} className="text-[#00b8ff] hover:underline">
            Video oder PDF hochladen
          </Link>
        </p>
      </div>

      <Link
        href={`/admin/akademie/lektion/${id}/programm`}
        className="mb-6 flex items-center gap-4 rounded-xl border border-[#1a2840] bg-[#0c1520] px-6 py-4 transition-colors hover:border-[#00b8ff]/40"
      >
        <Sparkles size={18} className="shrink-0 text-[#00b8ff]" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-[#f0f0f0]">Programmierte Lektion</span>
          <span className="block text-xs text-[#888]">
            {programm
              ? `${programm.kennung} · ${programm.veroeffentlicht != null ? `Fassung ${programm.veroeffentlicht} veröffentlicht` : "noch nicht veröffentlicht"}${programm.entwurf ? " · ein Entwurf wartet" : ""}`
              : "Animation oder interaktive Lernumgebung an dieser Lektion — noch keine aufgenommen."}
          </span>
        </span>
        <ArrowRight size={15} className="shrink-0 text-[#5b6b7f]" />
      </Link>

      <form action={speichereZusatz} className={karte}>
        <input type="hidden" name="lektionId" value={id} />

        <h2 className="text-[#f0f0f0] font-semibold text-sm mb-1">Videokapitel</h2>
        <p className="text-[#888] text-xs mb-3">
          Je Zeile eine Zeitmarke und ein Titel. Daraus entstehen die Abschnitte der Leiste und die
          Kapitelliste unter dem Video.
        </p>
        <textarea
          name="kapitel"
          defaultValue={kapitelAlsText(kapitel)}
          rows={6}
          placeholder={"00:00 Einführung\n01:45 Die sechs Bestandteile eines Prompts\n04:20 Live-Demonstration"}
          className={`${feld} font-mono text-xs mb-1`}
        />
        <p className="text-[11px] text-[#5b6b7f] mb-6">
          {kapitel.length} Kapitel gespeichert
          {pruefung.fehler.length > 0 && ` · ${pruefung.fehler.length} Zeile(n) nicht lesbar`}
        </p>

        <h2 className="text-[#f0f0f0] font-semibold text-sm mb-1">Untertitel und Transkript</h2>
        <p className="text-[#888] text-xs mb-3">
          Eine Untertiteldatei liefert drei Dinge auf einmal: Untertitel im Bild, das Transkript zum
          Nachlesen und die Suche über das Gesprochene.
        </p>
        <Untertitelfeld anfang={zusatz?.untertitel ?? ""} />
        <p className="text-[11px] text-[#5b6b7f] mt-1 mb-6">
          {cues.length > 0 ? `${cues.length} Untertitelzeilen gespeichert` : "Keine Untertitel gespeichert"}
        </p>

        <h2 className="text-[#f0f0f0] font-semibold text-sm mb-1">Text</h2>
        <p className="text-[#888] text-xs mb-3">
          Der Inhalt einer Textlektion. Überschriften mit <code>#</code>, Listen mit <code>-</code>,
          fett mit <code>**…**</code>, Links als <code>[Text](https://…)</code>.
        </p>
        <textarea
          name="text"
          defaultValue={zusatz?.text ?? ""}
          rows={10}
          className={`${feld} font-mono text-xs mb-5`}
          placeholder="# Überschrift"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            className="bg-[#00b8ff] text-black font-semibold text-xs rounded-lg px-4 py-2 hover:bg-[#33c7ff] transition-colors"
          >
            Speichern
          </button>
        </div>
      </form>

      <div className={karte}>
        <h2 className="text-[#f0f0f0] font-semibold text-sm mb-1">Materialien</h2>
        <p className="text-[#888] text-xs mb-5">
          Folien, Arbeitsblätter, Links, Werkzeuge und Prompts — erscheinen unter der Lektion.
        </p>

        <div className="space-y-2 mb-5">
          {material.length === 0 && <p className="text-[#888] text-xs">Noch kein Material.</p>}
          {material.map((m, i) => (
            <div
              key={m.id}
              className="flex items-center gap-3 border-b border-[#12203a] pb-2 last:border-0"
            >
              <div className="min-w-0 flex-1">
                <p className={`text-xs truncate ${m.sichtbar ? "text-[#c9d4e4]" : "text-[#5b6b7f] line-through"}`}>
                  {m.titel}
                </p>
                <p className="text-[11px] text-[#5b6b7f] truncate">
                  {MATERIALARTEN.find((a) => a.schluessel === m.art)?.label ?? m.art}
                  {m.dateiname && ` · ${m.dateiname}`}
                  {m.groesse ? ` · ${formatGroesse(m.groesse)}` : ""}
                  {m.url && ` · ${m.url}`}
                  {m.r2Key && !m.herunterladbar && " · nur ansehen"}
                </p>
              </div>
              <form action={verschiebeMaterial}>
                <input type="hidden" name="id" value={m.id} />
                <input type="hidden" name="richtung" value="hoch" />
                <button disabled={i === 0} aria-label="Nach oben" className="p-1 text-[#5b6b7f] hover:text-[#c9d4e4] disabled:opacity-25">
                  <ArrowUp size={13} />
                </button>
              </form>
              <form action={verschiebeMaterial}>
                <input type="hidden" name="id" value={m.id} />
                <input type="hidden" name="richtung" value="runter" />
                <button disabled={i === material.length - 1} aria-label="Nach unten" className="p-1 text-[#5b6b7f] hover:text-[#c9d4e4] disabled:opacity-25">
                  <ArrowDown size={13} />
                </button>
              </form>
              <form action={schalteMaterial}>
                <input type="hidden" name="id" value={m.id} />
                <button aria-label={m.sichtbar ? "Ausblenden" : "Einblenden"} className="p-1 text-[#5b6b7f] hover:text-[#c9d4e4]">
                  {m.sichtbar ? <Eye size={13} /> : <EyeOff size={13} />}
                </button>
              </form>
              <form action={loescheMaterial}>
                <input type="hidden" name="id" value={m.id} />
                <button aria-label="Löschen" className="p-1 text-[#5b6b7f] hover:text-[#ff6b6b]">
                  <Trash2 size={13} />
                </button>
              </form>
            </div>
          ))}
        </div>

        <Materialformular lektionId={id} />
      </div>
    </div>
  );
}
