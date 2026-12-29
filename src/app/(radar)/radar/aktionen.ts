"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { selbstAnsicht, type SelbstAnsicht } from "@/lib/radar/selbst";
import {
  beginneAnalyse,
  hakeAb,
  hatRadar,
  ladeAnalyse,
  oeffneWieder,
  schliesseAb,
  setzeKontakt,
  speichereAblaeufe,
  speichereAntwort,
  speichereProfil,
} from "@/lib/radar/selbst-dienst";

/**
 * Was der Käufer im Radar tun kann.
 *
 * Jede Aktion prüft selbst, wer fragt und ob er das Radar hat — die Seite
 * davor ist keine Schranke, eine Server-Aktion lässt sich auch ohne sie
 * aufrufen. Gerechnet und geprüft wird im Dienst; hier steht nur der Weg
 * dorthin und zurück.
 */

async function ich(): Promise<string> {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id) redirect("/login?ziel=/radar/analysen");
  // Die Verwaltung darf das Werkzeug ausprobieren, ohne es zu kaufen.
  if (user.role !== "ADMIN" && !(await hatRadar(user.id))) redirect("/radar");
  return user.id;
}

export type Rueckmeldung =
  | { ok: true; ansicht: SelbstAnsicht }
  | { ok: false; grund: string; fehler?: Record<string, string> };

async function mitAnsicht(userId: string, id: string, ergebnis: { ok: true } | { ok: false; grund: string; fehler?: Record<string, string> }): Promise<Rueckmeldung> {
  if (!ergebnis.ok) return ergebnis;
  const analyse = await ladeAnalyse(userId, id);
  if (!analyse) return { ok: false, grund: "Diese Analyse gibt es nicht." };
  return { ok: true, ansicht: selbstAnsicht(analyse.stand) };
}

export async function starteAnalyse(): Promise<void> {
  const userId = await ich();
  const id = await beginneAnalyse(userId);
  redirect(`/radar/analyse/${id}`);
}

export async function sichereProfil(id: string, profil: Record<string, unknown>): Promise<Rueckmeldung> {
  const userId = await ich();
  return mitAnsicht(userId, id, await speichereProfil(userId, id, profil));
}

export async function sichereAntwort(id: string, schrittId: string, optionKeys: string[]): Promise<Rueckmeldung> {
  const userId = await ich();
  if (typeof schrittId !== "string" || !Array.isArray(optionKeys) || optionKeys.some((k) => typeof k !== "string")) {
    return { ok: false, grund: "Ungültige Angabe." };
  }
  return mitAnsicht(userId, id, await speichereAntwort(userId, id, schrittId, optionKeys.slice(0, 20)));
}

export async function sichereAblaeufe(id: string, keys: string[]): Promise<Rueckmeldung> {
  const userId = await ich();
  if (!Array.isArray(keys) || keys.some((k) => typeof k !== "string")) return { ok: false, grund: "Ungültige Angabe." };
  return mitAnsicht(userId, id, await speichereAblaeufe(userId, id, keys.slice(0, 10)));
}

export async function schliesseAnalyseAb(id: string): Promise<{ ok: false; grund: string } | never> {
  const userId = await ich();
  const r = await schliesseAb(userId, id);
  if (!r.ok) return r;
  revalidatePath("/radar/analysen");
  redirect(`/radar/analyse/${id}/bericht`);
}

export async function oeffneAnalyse(formData: FormData): Promise<void> {
  const userId = await ich();
  const id = String(formData.get("id") ?? "");
  const r = await oeffneWieder(userId, id);
  revalidatePath("/radar/analysen");
  redirect(r.ok ? `/radar/analyse/${id}` : `/radar/analysen?hinweis=laeuft`);
}

export async function hakeSchritt(id: string, schritt: string, erledigt: boolean): Promise<{ ok: boolean }> {
  const userId = await ich();
  const r = await hakeAb(userId, id, String(schritt), Boolean(erledigt));
  return { ok: r.ok };
}

export async function erlaubeKontakt(id: string, erlaubt: boolean): Promise<{ ok: boolean }> {
  const userId = await ich();
  const r = await setzeKontakt(userId, id, Boolean(erlaubt));
  return { ok: r.ok };
}
