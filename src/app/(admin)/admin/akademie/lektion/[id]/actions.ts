"use server";

import { revalidatePath } from "next/cache";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { deleteFromR2 } from "@/lib/storage";
import { leseKapitel, leseUntertitel } from "@/lib/akademie/lektion";

async function nurAdmin(): Promise<string> {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") throw new Error("Kein Zugriff");
  return user.id;
}

function pfad(lektionId: string) {
  return `/admin/akademie/lektion/${lektionId}`;
}

/** Kapitel, Untertitel und Text einer Lektion speichern. */
export async function speichereZusatz(formData: FormData) {
  await nurAdmin();
  const lektionId = String(formData.get("lektionId") ?? "");
  if (!lektionId) return;

  const { kapitel } = leseKapitel(String(formData.get("kapitel") ?? ""));
  const untertitelRoh = String(formData.get("untertitel") ?? "").trim();
  // Nur speichern, was sich lesen lässt — sonst stünde im Video ein Knopf
  // für Untertitel, die es nicht gibt.
  const untertitel = untertitelRoh && leseUntertitel(untertitelRoh).length > 0 ? untertitelRoh : null;
  const text = String(formData.get("text") ?? "").trim() || null;

  await db.akademieLektionZusatz.upsert({
    where: { lektionId },
    update: { kapitel: JSON.stringify(kapitel), untertitel, text },
    create: { lektionId, kapitel: JSON.stringify(kapitel), untertitel, text },
  });
  revalidatePath(pfad(lektionId));
}

export async function schalteMaterial(formData: FormData) {
  await nurAdmin();
  const id = String(formData.get("id") ?? "");
  const m = await db.akademieMaterial.findUnique({ where: { id } });
  if (!m) return;
  await db.akademieMaterial.update({ where: { id }, data: { sichtbar: !m.sichtbar } });
  revalidatePath(pfad(m.lektionId));
}

export async function verschiebeMaterial(formData: FormData) {
  await nurAdmin();
  const id = String(formData.get("id") ?? "");
  const richtung = String(formData.get("richtung") ?? "") === "hoch" ? -1 : 1;
  const m = await db.akademieMaterial.findUnique({ where: { id } });
  if (!m) return;
  const alle = await db.akademieMaterial.findMany({
    where: { lektionId: m.lektionId },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });
  const i = alle.findIndex((x) => x.id === id);
  const j = i + richtung;
  if (i < 0 || j < 0 || j >= alle.length) return;
  [alle[i], alle[j]] = [alle[j], alle[i]];
  // Alle Positionen neu schreiben: Nach Löschungen haben sie Lücken, und ein
  // bloßer Tausch zweier Zahlen würde dann nichts bewegen.
  await db.$transaction(
    alle.map((x, position) => db.akademieMaterial.update({ where: { id: x.id }, data: { position } }))
  );
  revalidatePath(pfad(m.lektionId));
}

export async function loescheMaterial(formData: FormData) {
  await nurAdmin();
  const id = String(formData.get("id") ?? "");
  const m = await db.akademieMaterial.findUnique({ where: { id } });
  if (!m) return;
  await db.akademieMaterial.delete({ where: { id } });
  // Die Datei geht mit — sonst bliebe sie im Speicher liegen, ohne dass
  // noch jemand von ihr wüsste.
  if (m.r2Key) await deleteFromR2(m.r2Key).catch(() => {});
  revalidatePath(pfad(m.lektionId));
}
