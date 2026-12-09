"use server";

import { revalidatePath } from "next/cache";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { parseAmountToCents } from "@/lib/money";
import { setzeFreigabe } from "@/lib/akademie/zugriff";
import { erstatte } from "@/lib/akademie/kauf";
import { entferne } from "@/lib/akademie/geraete-dienst";

async function nurAdmin(): Promise<string> {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") throw new Error("Kein Zugriff");
  return user.id;
}

function schluesselAus(name: string): string {
  return name
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export async function legeProduktAn(formData: FormData) {
  await nurAdmin();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;
  const preis = parseAmountToCents(String(formData.get("preis") ?? ""));
  let schluessel = schluesselAus(name) || "produkt";
  // Ein zweites Produkt mit gleichem Namen soll nicht am Schlüssel scheitern.
  if (await db.akademieProdukt.findUnique({ where: { schluessel } })) {
    schluessel = `${schluessel}-${Date.now().toString(36).slice(-4)}`;
  }
  await db.akademieProdukt.create({
    data: {
      schluessel,
      name,
      untertitel: String(formData.get("untertitel") ?? "").trim() || null,
      preisCents: preis && preis > 0 ? preis : 9900,
      kategorieId: String(formData.get("kategorieId") ?? "") || null,
    },
  });
  revalidatePath("/admin/akademie");
}

export async function speichereProdukt(formData: FormData) {
  await nurAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const preis = parseAmountToCents(String(formData.get("preis") ?? ""));
  const sitzPreis = parseAmountToCents(String(formData.get("sitzPreis") ?? ""));
  const monate = Number(String(formData.get("updatesMonate") ?? "").trim());

  await db.akademieProdukt.update({
    where: { id },
    data: {
      name: String(formData.get("name") ?? "").trim() || undefined,
      untertitel: String(formData.get("untertitel") ?? "").trim() || null,
      beschreibung: String(formData.get("beschreibung") ?? "").trim() || null,
      // Ein leeres Feld lässt den Preis stehen; eine Null wäre ein
      // Geschenk, und das soll niemand aus Versehen verschicken.
      ...(preis && preis > 0 ? { preisCents: preis } : {}),
      zusatzSitzCents: sitzPreis && sitzPreis > 0 ? sitzPreis : null,
      updatesMonate: Number.isFinite(monate) && monate > 0 ? Math.trunc(monate) : null,
      kategorieId: String(formData.get("kategorieId") ?? "") || null,
      sichtbar: formData.get("sichtbar") === "on",
      kaufbar: formData.get("kaufbar") === "on",
      istTest: formData.get("istTest") === "on",
    },
  });
  revalidatePath("/admin/akademie");
}

export async function schalteFreigabe(formData: FormData) {
  const actorId = await nurAdmin();
  const schluessel = String(formData.get("schluessel") ?? "");
  const an = String(formData.get("an") ?? "") === "1";
  await setzeFreigabe(schluessel, an, actorId);
  revalidatePath("/admin/akademie");
}

export async function erstatteKauf(formData: FormData) {
  await nurAdmin();
  const kaufId = String(formData.get("kaufId") ?? "");
  if (!kaufId) return;
  await erstatte(kaufId, String(formData.get("grund") ?? "").trim() || null);
  revalidatePath("/admin/akademie");
}

/**
 * Einen Geräteplatz von Hand räumen.
 *
 * `vonMir: false` — der Kunde hat es nicht entschieden, also soll ihn die
 * Wechselsperre auch nicht treffen.
 */
export async function raeumeGeraet(formData: FormData) {
  await nurAdmin();
  const userId = String(formData.get("userId") ?? "");
  const geraetId = String(formData.get("geraetId") ?? "");
  if (!userId || !geraetId) return;
  await entferne({ userId, geraetId, vonMir: false });
  revalidatePath("/admin/akademie");
}

/** Einen Zugang verschenken — für Mitarbeiter, Tests und Kulanz. */
export async function schenkeZugang(formData: FormData) {
  await nurAdmin();
  const produktId = String(formData.get("produktId") ?? "");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!produktId || !email) return;
  const user = await db.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true },
  });
  if (!user) return;
  await db.akademieBerechtigung.upsert({
    where: { userId_produktId: { userId: user.id, produktId } },
    update: { widerrufenAm: null, widerrufenGrund: null },
    create: { userId: user.id, produktId, quelle: "geschenk" },
  });
  revalidatePath("/admin/akademie");
}
