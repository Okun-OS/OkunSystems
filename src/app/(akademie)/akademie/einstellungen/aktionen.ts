"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { speichereEinstellungen } from "@/lib/akademie/einstellungen";

export async function speichere(formData: FormData) {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) redirect("/login?ziel=/akademie/einstellungen");

  await speichereEinstellungen(user.id, {
    animationen: formData.get("animationen") === "on",
    erinnerungen: formData.get("erinnerungen") === "on",
  });
  revalidatePath("/akademie", "layout");
  redirect("/akademie/einstellungen?gespeichert=1");
}
