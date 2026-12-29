import { notFound, redirect } from "next/navigation";
import { Check, Clock, Monitor, ShieldCheck } from "lucide-react";

import { db } from "@/lib/db";
import { formatCents } from "@/lib/money";
import { SLOTS } from "@/lib/akademie/zugang";
import { istFreigegeben } from "@/lib/akademie/zugriff";

import { Kaufknopf } from "@/components/akademie/Kaufknopf";

export const dynamic = "force-dynamic";

export default async function KaufSeite({
  params,
  searchParams,
}: {
  params: Promise<{ schluessel: string }>;
  searchParams: Promise<{ abgebrochen?: string }>;
}) {
  const { schluessel } = await params;
  const { abgebrochen } = await searchParams;

  const produkt = await db.akademieProdukt.findUnique({
    where: { schluessel },
    include: {
      kategorie: {
        select: {
          title: true,
          chapters: {
            where: { isActive: true },
            orderBy: { order: "asc" },
            select: {
              title: true,
              _count: { select: { lessons: true } },
            },
          },
        },
      },
    },
  });

  if (!produkt || !produkt.sichtbar) notFound();
  // Das Radar hat seine eigene Seite auf der Website; hier stünde es unter
  // der Überschrift „Academy“ und mit Angaben, die nur für Kurse gelten.
  if (produkt.art === "radar") redirect("/radar");

  const [verkaufOffen, sitzeOffen] = await Promise.all([
    istFreigegeben("oeffentlicher_verkauf"),
    istFreigegeben("team_sitze"),
  ]);
  const kaufbar = produkt.kaufbar && verkaufOffen;
  const lektionen = produkt.kategorie?.chapters.reduce((s, k) => s + k._count.lessons, 0) ?? 0;

  return (
    <div className="max-w-[920px] mx-auto grid md:grid-cols-[1fr_340px] gap-10 items-start">
      <div>
        <h1 className="text-3xl font-bold text-[#f0f0f0] tracking-tight">{produkt.name}</h1>
        {produkt.untertitel && (
          <p className="text-[#00b8ff] text-sm mt-2 font-medium">{produkt.untertitel}</p>
        )}
        {produkt.beschreibung && (
          <p className="text-[#a8b5c6] text-sm leading-relaxed mt-5 whitespace-pre-wrap">
            {produkt.beschreibung}
          </p>
        )}

        {produkt.kategorie && produkt.kategorie.chapters.length > 0 && (
          <div className="mt-8">
            <h2 className="text-[#f0f0f0] font-semibold text-sm mb-4">Inhalt</h2>
            <div className="space-y-2">
              {produkt.kategorie.chapters.map((k) => (
                <div
                  key={k.title}
                  className="flex items-center gap-3 bg-[#0c1520] border border-[#1a2840] rounded-lg px-4 py-3"
                >
                  <Check size={14} className="text-[#00b8ff] shrink-0" />
                  <span className="text-sm text-[#c9d4e4] flex-1 min-w-0 truncate">{k.title}</span>
                  <span className="text-[11px] text-[#7b8da5] shrink-0">
                    {k._count.lessons} Lektionen
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <aside className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-6 md:sticky md:top-24">
        <p className="text-3xl font-bold text-[#f0f0f0]">{formatCents(produkt.preisCents)}</p>
        <p className="text-[11px] text-[#7b8da5] mt-1 mb-6">
          Einmalzahlung inkl. MwSt. · dauerhafter Zugang
          {produkt.updatesMonate
            ? ` · Updates ${produkt.updatesMonate} Monate`
            : " · Updates unbegrenzt"}
        </p>

        {abgebrochen && (
          <p className="text-[#f59e0b] text-xs mb-4">
            Der Kauf wurde abgebrochen — es wurde nichts abgebucht.
          </p>
        )}

        {kaufbar ? (
          <Kaufknopf
            schluessel={produkt.schluessel}
            sitzPreisCents={sitzeOffen ? produkt.zusatzSitzCents : null}
            preisText={formatCents(produkt.preisCents)}
          />
        ) : (
          <div className="bg-[#080c14] border border-[#1a2840] rounded-lg p-4">
            <p className="text-[#888] text-xs leading-relaxed">
              Dieses Produkt ist derzeit nicht bestellbar. Schreiben Sie uns, wenn Sie informiert
              werden möchten, sobald es öffnet.
            </p>
          </div>
        )}

        <div className="mt-6 pt-5 border-t border-[#12203a] space-y-2.5">
          {lektionen > 0 && (
            <p className="text-[11px] text-[#8b9bb0] flex items-center gap-2">
              <Clock size={12} className="text-[#7b8da5]" /> {lektionen} Lektionen
            </p>
          )}
          <p className="text-[11px] text-[#8b9bb0] flex items-center gap-2">
            <Monitor size={12} className="text-[#7b8da5]" /> Bis zu {SLOTS} eigene Geräte
          </p>
          <p className="text-[11px] text-[#8b9bb0] flex items-center gap-2">
            <ShieldCheck size={12} className="text-[#7b8da5]" /> Persönlicher Zugang
          </p>
        </div>
      </aside>
    </div>
  );
}
