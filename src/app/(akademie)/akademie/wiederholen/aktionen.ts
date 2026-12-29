"use server";

import { mitgliedOderNull } from "@/lib/akademie/mitglied";
import { beantworteKarte } from "@/lib/akademie/wiederholung-dienst";

export async function karteBeantworten(eintragId: string, gewusst: boolean): Promise<boolean> {
  const kreis = await mitgliedOderNull();
  if (!kreis || typeof eintragId !== "string") return false;
  return beantworteKarte(kreis, eintragId, gewusst === true);
}
