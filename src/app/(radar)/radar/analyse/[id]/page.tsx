import { notFound, redirect } from "next/navigation";

import { auth } from "@/auth";
import { Selbstanalyse } from "@/components/radar/selbst/Selbstanalyse";
import { selbstAnsicht } from "@/lib/radar/selbst";
import { ladeAnalyse } from "@/lib/radar/selbst-dienst";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analyse · OKUN Radar" };

/** Die laufende Analyse. Eine abgeschlossene führt zu ihrem Bericht. */
export default async function AnalyseSeite({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  const userId = (session?.user as { id: string }).id;

  const analyse = await ladeAnalyse(userId, id);
  if (!analyse) notFound();
  if (analyse.status === "abgeschlossen") redirect(`/radar/analyse/${id}/bericht`);

  return <Selbstanalyse id={id} start={selbstAnsicht(analyse.stand)} />;
}
