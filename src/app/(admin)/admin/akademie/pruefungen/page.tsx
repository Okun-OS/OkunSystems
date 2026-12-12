import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Award, FileCheck } from "lucide-react";

import { auth } from "@/auth";
import { db } from "@/lib/db";

import { legePruefungAn, speicherePruefung, widerrufeZeugnis } from "./actions";

export const dynamic = "force-dynamic";

const feld =
  "w-full bg-[#080c14] border border-[#1a2840] rounded-lg px-3 py-2 text-sm text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none";
const knopf =
  "bg-[#00b8ff] text-black font-semibold text-xs rounded-lg px-4 py-2 hover:bg-[#33c7ff] transition-colors";

function leseIds(roh: string): string[] {
  try {
    const gelesen: unknown = JSON.parse(roh);
    return Array.isArray(gelesen) ? gelesen.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export default async function PruefungenVerwaltung() {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");

  const [pruefungen, produkte, aufgaben, zeugnisse] = await Promise.all([
    db.akademiePruefung.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        produkt: { select: { name: true, kategorieId: true } },
        _count: { select: { laeufe: true } },
      },
    }),
    db.akademieProdukt.findMany({
      where: { art: "kurs" },
      orderBy: { name: "asc" },
      select: { id: true, name: true, kategorieId: true },
    }),
    db.akademieAufgabe.findMany({
      where: { aktiv: true },
      orderBy: { position: "asc" },
      select: {
        id: true,
        titel: true,
        art: true,
        produktId: true,
        lektion: { select: { chapter: { select: { categoryId: true, title: true } } } },
      },
    }),
    db.akademieZertifikat.findMany({
      orderBy: { ausgestelltAm: "desc" },
      take: 25,
      include: {
        user: { select: { name: true, email: true } },
        produkt: { select: { name: true } },
      },
    }),
  ]);

  /** Welche Übungen zu einem Produkt gehören — über seinen Lernbereich. */
  const fuerProdukt = (produktId: string, kategorieId: string | null) =>
    aufgaben.filter(
      (a) =>
        a.produktId === produktId ||
        (kategorieId !== null && a.lektion?.chapter.categoryId === kategorieId)
    );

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
          <FileCheck size={18} className="text-[#00b8ff]" />
          <h1 className="text-2xl font-bold text-[#f0f0f0]">Prüfungen</h1>
        </div>
        <p className="text-[#888] text-sm">
          Dieselben Übungen wie beim Lernen — nur ohne zweite Runde. Jede Aufgabe zählt einmal.
        </p>
      </div>

      <div className="space-y-4 mb-8">
        {pruefungen.length === 0 && (
          <p className="text-[#888] text-xs">Noch keine Prüfung angelegt.</p>
        )}
        {pruefungen.map((p) => {
          const gewaehlt = new Set(leseIds(p.aufgabeIds));
          const moeglich = fuerProdukt(p.produktId, p.produkt.kategorieId);
          return (
            <form
              key={p.id}
              action={speicherePruefung}
              className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-5"
            >
              <input type="hidden" name="id" value={p.id} />
              <div className="flex items-center justify-between gap-3 mb-3">
                <span className="text-[11px] text-[#5b6b7f]">{p.produkt.name}</span>
                <span className="text-[11px] text-[#5b6b7f]">{p._count.laeufe} Anläufe</span>
              </div>

              <input name="titel" defaultValue={p.titel} className={`${feld} mb-2`} />
              <textarea
                name="beschreibung"
                defaultValue={p.beschreibung ?? ""}
                rows={2}
                className={`${feld} mb-3`}
                placeholder="Was den Lernenden erwartet"
              />

              <p className="text-[11px] text-[#888] mb-2">Aufgaben ({gewaehlt.size} gewählt)</p>
              <div className="space-y-1 mb-4 max-h-[220px] overflow-y-auto pr-1">
                {moeglich.length === 0 && (
                  <p className="text-[11px] text-[#5b6b7f]">
                    Für dieses Produkt gibt es noch keine Übungen.
                  </p>
                )}
                {moeglich.map((a) => (
                  <label key={a.id} className="flex items-center gap-2.5 text-xs text-[#c9d4e4]">
                    <input
                      type="checkbox"
                      name="aufgabeIds"
                      value={a.id}
                      defaultChecked={gewaehlt.has(a.id)}
                      className="accent-[#00b8ff]"
                    />
                    <span className="truncate">{a.titel}</span>
                    <span className="text-[10px] text-[#5b6b7f] shrink-0">{a.art}</span>
                  </label>
                ))}
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <label className="text-[11px] text-[#888]">
                    Bestanden ab
                    <input
                      name="bestehenAb"
                      defaultValue={p.bestehenAb}
                      className={`${feld} w-16 mt-1`}
                    />
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[#c9d4e4] mt-4">
                    <input
                      type="checkbox"
                      name="aktiv"
                      defaultChecked={p.aktiv}
                      className="accent-[#00b8ff]"
                    />
                    geöffnet
                  </label>
                </div>
                <button type="submit" className={knopf}>
                  Speichern
                </button>
              </div>
            </form>
          );
        })}
      </div>

      <form action={legePruefungAn} className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-5 mb-8">
        <p className="text-[11px] text-[#888] mb-3">Neue Prüfung</p>
        <div className="grid grid-cols-[1fr_110px] gap-3 mb-2">
          <select name="produktId" className={feld} required defaultValue="">
            <option value="" disabled>
              Produkt
            </option>
            {produkte.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <input name="bestehenAb" defaultValue={70} className={feld} placeholder="ab Punkten" />
        </div>
        <input name="titel" placeholder="Titel" className={`${feld} mb-2`} required />
        <textarea
          name="beschreibung"
          rows={2}
          placeholder="Was den Lernenden erwartet"
          className={`${feld} mb-3`}
        />
        <p className="text-[11px] text-[#5b6b7f] mb-3">
          Die Aufgaben wählen Sie nach dem Anlegen aus — dann stehen nur die des Produkts zur
          Wahl. Neue Prüfungen sind zunächst geschlossen.
        </p>
        <div className="flex justify-end">
          <button type="submit" className={knopf}>
            Anlegen
          </button>
        </div>
      </form>

      <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <Award size={15} className="text-[#00b8ff]" />
          <h2 className="text-[#f0f0f0] font-semibold text-sm">Ausgestellte Zeugnisse</h2>
        </div>
        {zeugnisse.length === 0 ? (
          <p className="text-[#888] text-xs">Noch keines ausgestellt.</p>
        ) : (
          <div className="space-y-2">
            {zeugnisse.map((z) => (
              <div
                key={z.id}
                className="flex items-center justify-between gap-4 border-b border-[#12203a] pb-2 last:border-0"
              >
                <div className="min-w-0">
                  <p className="text-xs text-[#c9d4e4] truncate">
                    {z.user.name ?? z.user.email} · {z.produkt.name}
                  </p>
                  <p className="font-mono text-[11px] text-[#5b6b7f]">
                    {z.nummer} · {z.punkte} Punkte ·{" "}
                    {z.ausgestelltAm.toLocaleDateString("de-DE")}
                    {z.widerrufenAm && " · zurückgezogen"}
                  </p>
                </div>
                {!z.widerrufenAm && (
                  <form action={widerrufeZeugnis}>
                    <input type="hidden" name="zertifikatId" value={z.id} />
                    <button
                      type="submit"
                      className="text-[11px] text-[#ff6b6b] hover:underline shrink-0"
                    >
                      Zurückziehen
                    </button>
                  </form>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
