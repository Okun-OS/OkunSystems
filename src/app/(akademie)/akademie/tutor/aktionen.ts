"use server";

import { revalidatePath } from "next/cache";

import { mitgliedOderNull } from "@/lib/akademie/mitglied";
import { frageTutor, fuehreImPlaygroundAus, loescheTutorverlauf, type Playgroundlauf, type Tutorantwort } from "@/lib/akademie/tutor-dienst";

export async function tutorFragen(frage: string, lektionId: string | null): Promise<Tutorantwort> {
  const kreis = await mitgliedOderNull();
  if (!kreis) return { art: "kein_zugang" };
  return frageTutor({ kreis, frage: String(frage ?? ""), lektionId: typeof lektionId === "string" && lektionId ? lektionId : null });
}

export async function tutorVerlaufLoeschen(): Promise<void> {
  const kreis = await mitgliedOderNull();
  if (!kreis) return;
  await loescheTutorverlauf(kreis.userId);
  revalidatePath("/akademie/tutor");
}

export async function playgroundAusfuehren(auftrag: string, vergleich: boolean): Promise<Playgroundlauf> {
  const kreis = await mitgliedOderNull();
  if (!kreis) return { art: "fehler", text: "Bitte melden Sie sich neu an." };
  return fuehreImPlaygroundAus({ userId: kreis.userId, auftrag: String(auftrag ?? ""), vergleich: vergleich === true });
}
