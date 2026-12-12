import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { auth } from "@/auth";
import { Lernraum } from "@/components/akademie/lernen/Lernraum";
import { inhaltDerFassung } from "@/lib/akademie/lernen/dienst";

export const dynamic = "force-dynamic";

/**
 * Eine Fassung so sehen, wie Lernende sie sehen würden — ohne dass etwas
 * gespeichert wird und ohne dass sie veröffentlicht sein muss.
 */
export default async function Vorschau({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; fassung: string }>;
  searchParams: Promise<{ selbstkontrolle?: string }>;
}) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");

  const { id, fassung } = await params;
  const { selbstkontrolle } = await searchParams;
  const nummer = Number(fassung);
  if (!Number.isInteger(nummer) || nummer < 1) notFound();
  const inhalt = await inhaltDerFassung(id, nummer);
  if (!inhalt) notFound();

  const mit = selbstkontrolle === "1";
  const istLab = inhalt.lektion.template === "workflow-lab";

  return (
    <div className="max-w-[1180px] mx-auto">
      <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link href={`/admin/akademie/lektion/${id}/programm`} className="text-[#5b6b7f] hover:text-[#c9d4e4] text-xs flex items-center gap-1">
          <ArrowLeft size={14} /> Fassungen
        </Link>
        <span className="rounded-md border border-[#f59e0b]/40 px-2 py-0.5 text-[10.5px] text-[#f59e0b]">Vorschau · Fassung {inhalt.fassung}</span>
        {istLab && (
          <Link href={`?selbstkontrolle=${mit ? "0" : "1"}`} className="text-xs text-[#00b8ff] hover:underline">
            {mit ? "ohne Selbstkontrolle ansehen" : "mit Selbstkontrolle ansehen"}
          </Link>
        )}
      </div>
      <Lernraum lektion={inhalt.lektion} fassung={inhalt.fassung} gespeichert={null} selbstkontrolle={mit} vorschau wasserzeichen={null} assetBasis={`/api/akademie/lektionsasset/${id}`} assetAnhang={`?fassung=${inhalt.fassung}`} />
    </div>
  );
}
