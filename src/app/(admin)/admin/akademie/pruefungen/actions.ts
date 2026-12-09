"use server";

import { revalidatePath } from "next/cache";

import { auth } from "@/auth";
import { db } from "@/lib/db";

async function nurAdmin(): Promise<string> {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") throw new Error("Kein Zugriff");
  return user.id;
}

function gewaehlteAufgaben(formData: FormData): string[] {
  return formData
    .getAll("aufgabeIds")
    .filter((w): w is string => typeof w === "string" && w.length > 0);
}

export async function legePruefungAn(formData: FormData) {
  await nurAdmin();
  const produktId = String(formData.get("produktId") ?? "");
  const titel = String(formData.get("titel") ?? "").trim();
  if (!produktId || !titel) return;
  const bestehenAb = Number(String(formData.get("bestehenAb") ?? "")) || 70;

  await db.akademiePruefung.create({
    data: {
      produktId,
      titel,
      beschreibung: String(formData.get("beschreibung") ?? "").trim() || null,
      bestehenAb: Math.max(1, Math.min(100, bestehenAb)),
      aufgabeIds: JSON.stringify(gewaehlteAufgaben(formData)),
      // Neu angelegte Prüfungen sind aus: Erst die Aufgaben prüfen, dann
      // öffnen. Eine Prüfung, die beim Anlegen schon läuft, kann niemand mehr
      // in Ruhe zusammenstellen.
      aktiv: false,
    },
  });
  revalidatePath("/admin/akademie/pruefungen");
}

export async function speicherePruefung(formData: FormData) {
  await nurAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const bestehenAb = Number(String(formData.get("bestehenAb") ?? ""));

  await db.akademiePruefung.update({
    where: { id },
    data: {
      titel: String(formData.get("titel") ?? "").trim() || undefined,
      beschreibung: String(formData.get("beschreibung") ?? "").trim() || null,
      ...(Number.isFinite(bestehenAb) && bestehenAb > 0
        ? { bestehenAb: Math.min(100, Math.round(bestehenAb)) }
        : {}),
      aufgabeIds: JSON.stringify(gewaehlteAufgaben(formData)),
      aktiv: formData.get("aktiv") === "on",
    },
  });
  revalidatePath("/admin/akademie/pruefungen");
}

/**
 * Ein Zeugnis zurückziehen.
 *
 * Es bleibt stehen und wird öffentlich als zurückgezogen angezeigt — löschen
 * würde heißen, dass eine Nummer, die jemand vorgelegt hat, plötzlich gar
 * nicht mehr existiert.
 */
export async function widerrufeZeugnis(formData: FormData) {
  await nurAdmin();
  const id = String(formData.get("zertifikatId") ?? "");
  if (!id) return;
  await db.akademieZertifikat.update({
    where: { id },
    data: {
      widerrufenAm: new Date(),
      widerrufenGrund: String(formData.get("grund") ?? "").trim() || "Zurückgezogen",
    },
  });
  revalidatePath("/admin/akademie/pruefungen");
}
