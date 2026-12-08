"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { auth } from "@/auth";
import {
  GERAET_COOKIE,
  GERAET_COOKIE_TAGE,
  entferne,
  erzeugeKennung,
  fordereCode,
  loeseCodeEin,
  meldeAn,
} from "@/lib/akademie/geraete-dienst";
import { hashe } from "@/lib/akademie/zugang";
import { benenneGeraet } from "@/lib/akademie/wache";
import { nimmSitzZurueck, vergibSitz } from "@/lib/akademie/sitze";

async function werBinIch(): Promise<string> {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) redirect("/login?ziel=/akademie");
  return user.id;
}

/**
 * Dieses Gerät anmelden.
 *
 * Die Kennung ist ein Geheimnis, das nur der Browser hat und von dem wir nur
 * den Hash speichern. Darum eine Aktion und keine Seite: Cookies darf nur
 * eine Server-Funktion setzen.
 */
export async function registriereGeraet() {
  const userId = await werBinIch();
  const kopf = await headers();
  const kennung = erzeugeKennung();

  const laden = await cookies();
  laden.set(GERAET_COOKIE, kennung, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: GERAET_COOKIE_TAGE * 86_400,
  });

  const stand = await meldeAn({
    userId,
    kennung,
    bezeichnung: benenneGeraet(kopf.get("user-agent")),
    ip: kopf.get("x-forwarded-for") ?? kopf.get("x-real-ip"),
  });

  if (stand.art === "code_noetig") redirect("/akademie/bestaetigen");
  if (stand.art === "slots_voll" || stand.art === "gesperrt") redirect("/akademie/geraete");
  redirect("/akademie");
}

export async function bestaetigeGeraet(formData: FormData) {
  const userId = await werBinIch();
  const kennung = (await cookies()).get(GERAET_COOKIE)?.value;
  if (!kennung) redirect("/akademie");

  const code = String(formData.get("code") ?? "").replace(/\s/g, "");
  const ergebnis = await loeseCodeEin({ userId, kennung, code });
  if (ergebnis.art === "ok") redirect("/akademie");
  redirect(`/akademie/bestaetigen?fehler=${ergebnis.art}`);
}

export async function sendeCodeNeu() {
  const userId = await werBinIch();
  const kennung = (await cookies()).get(GERAET_COOKIE)?.value;
  if (!kennung) redirect("/akademie");
  const kopf = await headers();
  await fordereCode({
    userId,
    kennungHash: hashe(kennung),
    bezeichnung: benenneGeraet(kopf.get("user-agent")),
  });
  redirect("/akademie/bestaetigen?gesendet=1");
}

/**
 * Einen eigenen Platz räumen.
 *
 * `vonMir: true` — das löst die Wechselsperre aus, und genau das ist der
 * Sinn: Ein Platz lässt sich nicht beliebig oft weiterreichen.
 */
export async function gibPlatzFrei(formData: FormData) {
  const userId = await werBinIch();
  const geraetId = String(formData.get("geraetId") ?? "");
  if (!geraetId) return;
  const ergebnis = await entferne({ userId, geraetId, vonMir: true });
  if (!ergebnis.ok) redirect("/akademie/geraete?gesperrt=1");
  revalidatePath("/akademie/geraete");
}

/**
 * Einen Sitz an eine Kollegin oder einen Kollegen geben.
 *
 * Eigenes Konto, eigene Zugangsdaten, eigener Fortschritt — sonst wäre der
 * Sitz nur ein geteiltes Passwort mit Rechnung.
 */
export async function gibSitz(formData: FormData) {
  const userId = await werBinIch();
  const kaufId = String(formData.get("kaufId") ?? "");
  const email = String(formData.get("email") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  if (!kaufId || !email.includes("@")) redirect("/akademie/sitze?fehler=email");

  const ergebnis = await vergibSitz({ vergeberId: userId, kaufId, email, name });
  if (ergebnis.art === "ok") redirect("/akademie/sitze?vergeben=1");
  redirect(`/akademie/sitze?fehler=${ergebnis.art}`);
}

export async function holeSitzZurueck(formData: FormData) {
  const userId = await werBinIch();
  const berechtigungId = String(formData.get("berechtigungId") ?? "");
  if (!berechtigungId) return;
  await nimmSitzZurueck({ vergeberId: userId, berechtigungId });
  revalidatePath("/akademie/sitze");
}
