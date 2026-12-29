"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { mitgliedOderNull } from "@/lib/akademie/mitglied";
import { speichereEinstufung } from "@/lib/akademie/profil-dienst";

export async function einstufen(formData: FormData) {
  const kreis = await mitgliedOderNull();
  const produktId = String(formData.get("produktId") ?? "");
  if (!kreis || !produktId) return;

  const kompetenzen: Record<string, string> = {};
  for (const [name, wert] of formData.entries()) {
    if (name.startsWith("k_") && typeof wert === "string") kompetenzen[name.slice(2)] = wert;
  }
  await speichereEinstufung(kreis.userId, produktId, {
    rolle: formData.get("rolle"),
    ziel: formData.get("ziel"),
    zeit: formData.get("zeit"),
    kompetenzen,
  });
  revalidatePath("/akademie/profil");
  revalidatePath("/akademie/lernpfad");
  redirect(`/akademie/profil?kurs=${produktId}&gespeichert=1`);
}
