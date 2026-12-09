import { redirect } from "next/navigation";

import { auth } from "@/auth";

import { sichtkreis, type Sichtkreis } from "./bibliothek-dienst";

/**
 * Der Eingang zu allem, was Mitgliedern gehört.
 *
 * Wer nicht angemeldet ist, landet beim Login und danach wieder hier. Wer
 * angemeldet ist, aber keinen Kurs hat, landet auf der Startseite der
 * Academy — dort steht, was es zu kaufen gibt.
 */
export async function alsMitglied(ziel: string): Promise<Sichtkreis> {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) redirect(`/login?ziel=${encodeURIComponent(ziel)}`);
  const kreis = await sichtkreis(userId);
  if (!kreis) redirect("/akademie");
  return kreis;
}

/** Dasselbe für Aktionen: kein Umleiten, nur ja oder nein. */
export async function mitgliedOderNull(): Promise<Sichtkreis | null> {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  return userId ? sichtkreis(userId) : null;
}
