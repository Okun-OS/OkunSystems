"use server";

import { auth } from "@/auth";
import { verschickeErinnerungen, type Erinnerungslauf } from "@/lib/akademie/wiederholung-dienst";

/** Einen Lauf von Hand anstoßen — als Probe oder echt. */
export async function lauf(probe: boolean): Promise<Erinnerungslauf | null> {
  const session = await auth();
  if ((session?.user as { role?: string } | undefined)?.role !== "ADMIN") return null;
  return verschickeErinnerungen({ probe: probe !== false });
}
