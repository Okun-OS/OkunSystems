import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Gamepad2 } from "lucide-react";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { SPIELE, istSpielart, leseSpiel, spielFehlt, spielFelder, spielName } from "@/lib/akademie/spiele";
import { Felderformular } from "@/components/akademie/verwaltung/felderformular";

import { loescheUebung, speichereSpiel } from "../actions";

export const dynamic = "force-dynamic";

const karte = "bg-[#0c1520] border border-[#1a2840] rounded-xl p-6 mb-6";
const feld =
  "w-full bg-[#080c14] border border-[#1a2840] rounded-lg px-3 py-2 text-sm text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none";
const beschriftung = "mb-1 block text-xs text-[#c9d4e4]";

/**
 * Ein Spiel einrichten.
 *
 * Oben, was jede Übung hat; darunter die Bausteine der Mechanik. Die Lösung
 * steckt in den Bausteinen selbst — die Reihenfolge der Schritte, das Fach
 * einer Karte, der Haken an einem Abschnitt. Lernende sehen davon nichts.
 */
export default async function SpielVerwaltung({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ gespeichert?: string; fehlt?: string }>;
}) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");

  const { id } = await params;
  const frage = await searchParams;
  const aufgabe = await db.akademieAufgabe.findUnique({
    where: { id },
    include: {
      lektion: { select: { title: true, chapter: { select: { title: true } } } },
      produkt: { select: { name: true } },
      _count: { select: { versuche: true } },
    },
  });
  if (!aufgabe || !istSpielart(aufgabe.art)) notFound();

  const art = aufgabe.art;
  const daten = leseSpiel(art, aufgabe.konfig);
  const fehlt = spielFehlt(art, daten);
  const beschreibung = SPIELE.find((s) => s.schluessel === art);

  return (
    <div className="max-w-[820px] mx-auto">
      <Link href="/admin/akademie/uebungen" className="text-[#5b6b7f] hover:text-[#c9d4e4] text-xs flex items-center gap-1 mb-6">
        <ArrowLeft size={14} /> Übungen
      </Link>

      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <Gamepad2 size={18} className="text-[#00b8ff]" />
          <h1 className="text-2xl font-bold text-[#f0f0f0]">{aufgabe.titel}</h1>
        </div>
        <p className="text-[#888] text-sm">
          {spielName(art, daten)} · {beschreibung?.mechanik} ·{" "}
          {aufgabe.lektion ? `${aufgabe.lektion.chapter.title} — ${aufgabe.lektion.title}` : `freie Challenge (${aufgabe.produkt?.name ?? "ohne Produkt"})`}
          {" · "}
          {aufgabe._count.versuche} Versuche · {aufgabe.aktiv ? "eingeschaltet" : "abgeschaltet"}
        </p>
        <p className="text-[#5b6b7f] text-xs mt-2 leading-relaxed">
          Ausgewertet wird gerechnet, nicht von einer KI: Dieses Spiel kostet nichts je Versuch und antwortet sofort.
        </p>
      </div>

      {frage.fehlt ? (
        <div role="alert" className="mb-6 rounded-lg border border-[#f5a524]/40 bg-[#f5a524]/[0.06] px-4 py-3 text-sm text-[#f5a524]">
          Gespeichert, aber nicht eingeschaltet. Es fehlt: {frage.fehlt}.
        </div>
      ) : frage.gespeichert ? (
        <div role="status" className="mb-6 rounded-lg border border-[#3ddc97]/30 bg-[#3ddc97]/[0.05] px-4 py-3 text-sm text-[#3ddc97]">
          Gespeichert.
        </div>
      ) : fehlt.length > 0 ? (
        <div className="mb-6 rounded-lg border border-[#1a2840] bg-[#0c1520] px-4 py-3 text-sm text-[#8a9bb0]">
          Noch nicht spielbar. Es fehlt: {fehlt.join(", ")}.
        </div>
      ) : null}

      <form action={speichereSpiel}>
        <input type="hidden" name="id" value={aufgabe.id} />

        <div className={karte}>
          <div className="space-y-4">
            <label className="block">
              <span className={beschriftung}>Titel</span>
              <input name="titel" defaultValue={aufgabe.titel} maxLength={160} required className={feld} />
            </label>
            <label className="block">
              <span className={beschriftung}>Die Aufgabe, wie sie Lernende lesen</span>
              <textarea name="auftrag" defaultValue={aufgabe.auftrag} rows={3} required className={feld} />
            </label>
          </div>
        </div>

        <div className={karte}>
          <Felderformular felder={spielFelder(art)} daten={daten} festeSchrift={["prompt"]} />
        </div>

        <div className={karte}>
          <label className="block mb-4">
            <span className={beschriftung}>Zusätzliche Erklärung zur Musterlösung (freiwillig)</span>
            <textarea name="musterloesung" defaultValue={aufgabe.musterloesung ?? ""} rows={3} className={feld} />
            <span className="mt-1 block text-[11px] leading-relaxed text-[#5b6b7f]">
              Die Lösung selbst entsteht aus den Bausteinen oben. Gezeigt wird sie nach dem Bestehen oder nach drei
              misslungenen Anläufen — und nur, solange der Schalter „Musterlösung“ an ist.
            </span>
          </label>
          <div className="flex flex-wrap items-end gap-4">
            <label className="text-[11px] text-[#888]">
              XP
              <input name="xp" defaultValue={aufgabe.xp} className={`${feld} w-20 mt-1`} />
            </label>
            <label className="text-[11px] text-[#888]">
              Bestanden ab Punkten
              <input name="schwelle" defaultValue={aufgabe.schwelle} className={`${feld} w-20 mt-1`} />
            </label>
            <label className="flex items-center gap-2 text-sm text-[#c9d4e4] pb-2">
              <input type="checkbox" name="aktiv" defaultChecked={aufgabe.aktiv} className="accent-[#00b8ff]" />
              Eingeschaltet
            </label>
            <button
              type="submit"
              className="ml-auto bg-[#00b8ff] text-black font-semibold text-xs rounded-lg px-5 py-2.5 hover:bg-[#33c7ff] transition-colors"
            >
              Speichern
            </button>
          </div>
        </div>
      </form>

      <form action={loescheUebung} className="mb-10">
        <input type="hidden" name="id" value={aufgabe.id} />
        <button className="text-[11px] text-[#ff6b6b] hover:underline">
          {aufgabe._count.versuche > 0 ? "Abschalten (es gibt schon Versuche)" : "Spiel löschen"}
        </button>
      </form>
    </div>
  );
}
