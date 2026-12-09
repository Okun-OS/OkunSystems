"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { bewerteProjekt } from "@/lib/akademie/projekte-dienst";

export async function bewerte(formData: FormData) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") throw new Error("Kein Zugriff");

  const id = String(formData.get("id") ?? "");
  const ergebnis = await bewerteProjekt({
    id,
    annehmen: String(formData.get("urteil") ?? "") === "annehmen",
    rueckmeldung: String(formData.get("rueckmeldung") ?? ""),
    bewertetVonId: user.id,
  });
  revalidatePath("/admin/akademie/projekte");
  if ("fehler" in ergebnis) redirect(`/admin/akademie/projekte?hinweis=${encodeURIComponent(ergebnis.fehler)}#${id}`);
}
