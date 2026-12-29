"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { speichereEinstellungen } from "@/lib/akademie/einstellungen";

export async function speichere(formData: FormData) {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) redirect("/login?ziel=/akademie/einstellungen");

  // Ein Häkchen, das auf der Seite gar nicht stand, wurde auch nicht
  // abgewählt: Ist ein Schalter der Verwaltung aus, fehlt das Feld — und die
  // gespeicherte Wahl soll das überstehen.
  await speichereEinstellungen(user.id, {
    animationen: formData.get("animationen") === "on",
    ...(formData.get("zeigt_erinnerungen") === "1" ? { erinnerungen: formData.get("erinnerungen") === "on" } : {}),
    ...(formData.get("zeigt_teilen") === "1" ? { fortschrittTeilen: formData.get("fortschrittTeilen") === "on" } : {}),
  });
  revalidatePath("/akademie", "layout");
  redirect("/akademie/einstellungen?gespeichert=1");
}
