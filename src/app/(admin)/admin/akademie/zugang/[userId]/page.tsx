import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Monitor, Play } from "lucide-react";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { SLOTS, WECHSEL_SPERRE_TAGE, laeuftNoch } from "@/lib/akademie/zugang";
import { naechsterTauschAb } from "@/lib/akademie/zugang";

import { raeumeGeraet } from "../../actions";

export const dynamic = "force-dynamic";

export default async function ZugangSeite({ params }: { params: Promise<{ userId: string }> }) {
  const session = await auth();
  const actor = session?.user as { id?: string; role?: string } | undefined;
  if (!actor?.id || actor.role !== "ADMIN") redirect("/login");

  const { userId } = await params;
  const kunde = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true },
  });
  if (!kunde) notFound();

  const [geraete, wiedergaben, berechtigungen] = await Promise.all([
    db.akademieGeraet.findMany({ where: { userId }, orderBy: { zuletztGesehen: "desc" } }),
    db.akademieWiedergabe.findMany({
      where: { userId },
      orderBy: { begonnenAm: "desc" },
      take: 30,
      include: { lektion: { select: { title: true } } },
    }),
    db.akademieBerechtigung.findMany({
      where: { userId },
      include: { produkt: { select: { name: true } } },
    }),
  ]);

  const aktive = geraete.filter((g) => !g.entferntAm);
  const tauschAb = naechsterTauschAb(geraete);
  const jetzt = new Date();

  return (
    <div className="max-w-[820px] mx-auto">
      <Link
        href="/admin/akademie"
        className="text-[#5b6b7f] hover:text-[#c9d4e4] text-xs flex items-center gap-1 mb-6"
      >
        <ArrowLeft size={14} /> Academy
      </Link>

      <div className="mb-8">
        <h1 className="text-2xl font-bold text-[#f0f0f0]">{kunde.name ?? kunde.email}</h1>
        <p className="text-[#888] text-sm mt-1">{kunde.email}</p>
        <p className="text-[#5b6b7f] text-xs mt-2">
          {berechtigungen
            .map((b) => `${b.produkt.name}${b.widerrufenAm ? " (widerrufen)" : ""}`)
            .join(" · ") || "keine Berechtigung"}
        </p>
      </div>

      <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-6 mb-6">
        <div className="flex items-center gap-2 mb-2">
          <Monitor size={16} className="text-[#00b8ff]" />
          <h2 className="text-[#f0f0f0] font-semibold text-sm">
            Geräte — {aktive.length} von {SLOTS}
          </h2>
        </div>
        <p className="text-[#888] text-xs mb-5">
          {tauschAb && tauschAb > jetzt
            ? `Eigener Tausch wieder möglich ab ${tauschAb.toLocaleDateString("de-DE")} (Sperre ${WECHSEL_SPERRE_TAGE} Tage).`
            : "Kein eigener Tausch gesperrt."}{" "}
          Räumst du hier einen Platz, löst das keine Sperre aus.
        </p>

        <div className="space-y-2">
          {geraete.length === 0 && <p className="text-[#888] text-xs">Noch kein Gerät.</p>}
          {geraete.map((g) => (
            <div
              key={g.id}
              className="flex items-center justify-between gap-4 border-b border-[#12203a] pb-2 last:border-0"
            >
              <div className="min-w-0">
                <p className={`text-xs truncate ${g.entferntAm ? "text-[#5b6b7f] line-through" : "text-[#c9d4e4]"}`}>
                  {g.bezeichnung ?? "Unbenanntes Gerät"}
                  {!g.bestaetigtAm && <span className="text-[#f59e0b]"> · unbestätigt</span>}
                </p>
                <p className="text-[11px] text-[#5b6b7f]">
                  Netz {g.ipPraefix ?? "?"} · zuletzt {g.zuletztGesehen.toLocaleString("de-DE")}
                  {g.entferntAm &&
                    ` · entfernt ${g.entferntAm.toLocaleDateString("de-DE")}${
                      g.entferntVonMir ? " (vom Kunden)" : ""
                    }`}
                </p>
              </div>
              {!g.entferntAm && (
                <form action={raeumeGeraet}>
                  <input type="hidden" name="userId" value={userId} />
                  <input type="hidden" name="geraetId" value={g.id} />
                  <button type="submit" className="text-[11px] text-[#ff6b6b] hover:underline shrink-0">
                    Platz räumen
                  </button>
                </form>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-6">
        <div className="flex items-center gap-2 mb-5">
          <Play size={16} className="text-[#00b8ff]" />
          <h2 className="text-[#f0f0f0] font-semibold text-sm">Wiedergaben</h2>
        </div>
        {wiedergaben.length === 0 ? (
          <p className="text-[#888] text-xs">Noch nichts angesehen.</p>
        ) : (
          <div className="space-y-1">
            {wiedergaben.map((w) => (
              <div key={w.id} className="flex items-center justify-between gap-4 text-[11px] py-1">
                <span className="text-[#c9d4e4] truncate">
                  {w.lektion?.title ?? "—"}
                  {w.abgewiesen && <span className="text-[#ff6b6b]"> · abgewiesen (schon besetzt)</span>}
                  {!w.abgewiesen && laeuftNoch(w, jetzt) && <span className="text-[#4ade80]"> · läuft</span>}
                </span>
                <span className="text-[#5b6b7f] shrink-0">
                  {w.begonnenAm.toLocaleString("de-DE")} · Netz {w.ipPraefix ?? "?"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
