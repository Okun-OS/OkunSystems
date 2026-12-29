import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { alsMitglied } from "@/lib/akademie/mitglied";
import { eigenerKontext, freieChallenge } from "@/lib/akademie/uebung";
import { istFreigegeben } from "@/lib/akademie/zugriff";

import { Uebung } from "../../lektion/[id]/Uebung";

export const dynamic = "force-dynamic";

/** Eine freie Challenge — eine Übung ohne Lektion drumherum. */
export default async function ChallengeEinzelseite({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const kreis = await alsMitglied(`/akademie/challenges/${id}`);
  const [karte, mitXp] = await Promise.all([freieChallenge(kreis.userId, id), istFreigegeben("aktivitaets_xp")]);
  if (!karte) notFound();
  const kontext = karte.art === "eigener_betrieb" ? await eigenerKontext(kreis.userId) : null;

  return (
    <div className="max-w-[760px]">
      <Link href="/akademie/challenges" className="mb-5 inline-flex items-center gap-1 text-xs text-[#5b6b7f] hover:text-[#c9d4e4]">
        <ArrowLeft size={14} /> Challenges
      </Link>
      <Uebung
        aufgabeId={karte.id}
        art={karte.art}
        titel={karte.titel}
        auftrag={karte.auftrag}
        xp={mitXp ? karte.xp : null}
        schwelle={karte.schwelle}
        bereitsBestanden={karte.bestanden}
        schritte={karte.schritte}
        eigenerKontext={kontext}
        spiel={karte.spiel}
        loesung={karte.loesung}
      />
    </div>
  );
}
