"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { kursplaetze, loescheAufnahme, schalteAufnahme } from "@/lib/akademie/lernen/sprecherdienst";

async function verwaltung(): Promise<void> {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");
}

const LISTE = "/admin/akademie/vertonen";
const kennungVon = (formular: FormData): string => {
  const k = String(formular.get("kennung") ?? "");
  return /^\d{2}\.\d{2}$/.test(k) ? k : "";
};

function zurueck(kennung: string, art: "ok" | "fehler", text: string): never {
  revalidatePath(LISTE);
  revalidatePath(`${LISTE}/${kennung}`);
  redirect(`${LISTE}/${kennung}?${art}=${encodeURIComponent(text)}`);
}

/** Schaltet eine Aufnahme für Lernende ein — oder zurück auf die Tondatei der Lektion. */
export async function schalte(formular: FormData): Promise<void> {
  await verwaltung();
  const kennung = kennungVon(formular);
  const id = String(formular.get("id") ?? "");
  const an = formular.get("an") === "1";
  if (!kennung || !id) redirect(LISTE);
  const ok = await schalteAufnahme(kennung, id, an);
  // Jede Lektion, die diese Animation zeigt, führt den Ton unter einer neuen Adresse.
  for (const p of await kursplaetze(kennung, "")) revalidatePath(`/akademie/lektion/${p.lektionId}`);
  if (!ok) zurueck(kennung, "fehler", "Diese Aufnahme gibt es nicht mehr.");
  zurueck(kennung, "ok", an ? "Die Aufnahme ist eingeschaltet. Lernende hören sie beim nächsten Öffnen der Lektion." : "Die Aufnahme ist ausgeschaltet. Lernende hören wieder die Tondatei der Lektion.");
}

/** Löscht eine Aufnahme samt Tonspur und Arbeitskopie. Eine eingeschaltete bleibt stehen. */
export async function loesche(formular: FormData): Promise<void> {
  await verwaltung();
  const kennung = kennungVon(formular);
  const id = String(formular.get("id") ?? "");
  if (!kennung || !id) redirect(LISTE);
  const ergebnis = await loescheAufnahme(kennung, id);
  if (ergebnis === "aktiv") zurueck(kennung, "fehler", "Eine eingeschaltete Aufnahme wird nicht gelöscht — bitte erst ausschalten.");
  if (ergebnis === "fehlt") zurueck(kennung, "fehler", "Diese Aufnahme gibt es nicht mehr.");
  zurueck(kennung, "ok", "Die Aufnahme ist gelöscht.");
}
