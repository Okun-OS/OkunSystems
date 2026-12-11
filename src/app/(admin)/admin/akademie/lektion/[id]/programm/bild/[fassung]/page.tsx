import { notFound, redirect } from "next/navigation";

import { auth } from "@/auth";
import { inhaltDerFassung } from "@/lib/akademie/lernen/dienst";

import { Renderbild } from "./Renderbild";

export const dynamic = "force-dynamic";

/**
 * Das reine Bild einer Animation, 1920 × 1080, ohne Bedienung.
 *
 * Für Menschen ist das nur eine Kontrollansicht. Gebaut ist die Seite für
 * das Renderskript: Es stellt die Zeit Bild für Bild und fotografiert —
 * daraus wird das Video.
 */
export default async function Bildseite({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; fassung: string }>;
  searchParams: Promise<{ untertitel?: string; t?: string }>;
}) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");

  const { id, fassung } = await params;
  const { untertitel, t } = await searchParams;
  const nummer = Number(fassung);
  if (!Number.isInteger(nummer) || nummer < 1) notFound();
  const inhalt = await inhaltDerFassung(id, nummer);
  if (!inhalt || inhalt.lektion.template !== "motion") notFound();

  const start = Number(t);
  return (
    <Renderbild
      inhalt={inhalt.lektion.content}
      titel={inhalt.lektion.title}
      kennung={inhalt.lektion.id}
      mitUntertiteln={untertitel !== "0"}
      start={Number.isFinite(start) && start > 0 ? start : 0}
    />
  );
}
