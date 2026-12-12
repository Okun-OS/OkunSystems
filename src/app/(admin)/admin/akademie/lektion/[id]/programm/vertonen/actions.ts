"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { loescheAufnahme, schalteAufnahme } from "@/lib/akademie/lernen/sprecherdienst";

async function verwaltung(): Promise<void> {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");
}

const seite = (lektionId: string) => `/admin/akademie/lektion/${lektionId}/programm/vertonen`;

function zurueck(lektionId: string, art: "ok" | "fehler", text: string): never {
  revalidatePath(seite(lektionId));
  redirect(`${seite(lektionId)}?${art}=${encodeURIComponent(text)}`);
}

/** Schaltet eine Aufnahme für Lernende ein — oder zurück auf die Tondatei der Lektion. */
export async function schalte(formular: FormData): Promise<void> {
  await verwaltung();
  const lektionId = String(formular.get("lektionId") ?? "");
  const id = String(formular.get("id") ?? "");
  const an = formular.get("an") === "1";
  if (!lektionId || !id) redirect("/admin/akademie/lektionsinhalte");
  const ok = await schalteAufnahme(lektionId, id, an);
  revalidatePath(`/akademie/lektion/${lektionId}`);
  if (!ok) zurueck(lektionId, "fehler", "Diese Aufnahme gibt es nicht mehr.");
  zurueck(lektionId, "ok", an ? "Die Aufnahme ist eingeschaltet. Lernende hören sie beim nächsten Öffnen der Lektion." : "Die Aufnahme ist ausgeschaltet. Lernende hören wieder die Tondatei der Lektion.");
}

/** Löscht eine Aufnahme samt Tonspur und Arbeitskopie. Eine eingeschaltete bleibt stehen. */
export async function loesche(formular: FormData): Promise<void> {
  await verwaltung();
  const lektionId = String(formular.get("lektionId") ?? "");
  const id = String(formular.get("id") ?? "");
  if (!lektionId || !id) redirect("/admin/akademie/lektionsinhalte");
  const ergebnis = await loescheAufnahme(lektionId, id);
  if (ergebnis === "aktiv") zurueck(lektionId, "fehler", "Eine eingeschaltete Aufnahme wird nicht gelöscht — bitte erst ausschalten.");
  if (ergebnis === "fehlt") zurueck(lektionId, "fehler", "Diese Aufnahme gibt es nicht mehr.");
  zurueck(lektionId, "ok", "Die Aufnahme ist gelöscht.");
}
