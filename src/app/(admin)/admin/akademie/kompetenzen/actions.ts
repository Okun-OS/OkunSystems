"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { leseVoraussetzungen, schliesstKreis, type Knoten } from "@/lib/akademie/kompetenzbaum";

async function nurAdmin(): Promise<void> {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") throw new Error("Kein Zugriff");
}

const BASIS = "/admin/akademie/kompetenzen";

function zeile(formData: FormData, name: string, max: number): string {
  return String(formData.get(name) ?? "").replace(/\r/g, "").trim().slice(0, max);
}

export async function legeKompetenzAn(formData: FormData) {
  await nurAdmin();
  const produktId = zeile(formData, "produktId", 40);
  const titel = zeile(formData, "titel", 120);
  if (!produktId || !titel) return;
  const letzte = await db.akademieKompetenz.findFirst({
    where: { produktId },
    orderBy: { position: "desc" },
    select: { position: true },
  });
  await db.akademieKompetenz.create({
    data: { produktId, titel, beschreibung: zeile(formData, "beschreibung", 600) || null, position: (letzte?.position ?? -1) + 1 },
  });
  revalidatePath(BASIS);
}

/**
 * Eine Kompetenz speichern: Titel, Voraussetzungen, Übungen.
 *
 * Eine Voraussetzung, die einen Kreis schlösse, wird nicht gespeichert —
 * sonst wartete A auf B und B auf A, und keine von beiden wäre je dran.
 */
export async function speichereKompetenz(formData: FormData) {
  await nurAdmin();
  const id = zeile(formData, "id", 40);
  const kompetenz = await db.akademieKompetenz.findUnique({ where: { id } });
  if (!kompetenz) return;

  const alle = await db.akademieKompetenz.findMany({ where: { produktId: kompetenz.produktId } });
  const knoten: Knoten[] = alle.map((k) => ({
    id: k.id,
    titel: k.titel,
    voraussetzungen: leseVoraussetzungen(k.voraussetzungen),
    aufgaben: [],
    position: k.position,
  }));
  const bekannt = new Set(alle.map((k) => k.id));
  const gewuenscht = [...new Set(formData.getAll("voraussetzungen").map(String))].filter((v) => v !== id && bekannt.has(v));
  const erlaubt = gewuenscht.filter((v) => !schliesstKreis(knoten, id, [v]));
  const abgelehnt = gewuenscht.filter((v) => !erlaubt.includes(v));

  const aufgabeIds = [...new Set(formData.getAll("aufgabeIds").map(String))];

  await db.$transaction([
    db.akademieKompetenz.update({
      where: { id },
      data: {
        titel: zeile(formData, "titel", 120) || kompetenz.titel,
        beschreibung: zeile(formData, "beschreibung", 600) || null,
        voraussetzungen: JSON.stringify(erlaubt),
      },
    }),
    // Was nicht mehr angehakt ist, gehört nicht mehr dazu …
    db.akademieAufgabe.updateMany({ where: { kompetenzId: id, id: { notIn: aufgabeIds } }, data: { kompetenzId: null } }),
    // … und was angehakt ist, gehört jetzt hierher — auch wenn es vorher woanders hing.
    db.akademieAufgabe.updateMany({ where: { id: { in: aufgabeIds } }, data: { kompetenzId: id } }),
  ]);

  revalidatePath(BASIS);
  if (abgelehnt.length > 0) {
    const namen = alle.filter((k) => abgelehnt.includes(k.id)).map((k) => k.titel).join(", ");
    redirect(`${BASIS}?produkt=${kompetenz.produktId}&kreis=${encodeURIComponent(namen)}`);
  }
}

export async function verschiebeKompetenz(formData: FormData) {
  await nurAdmin();
  const id = zeile(formData, "id", 40);
  const richtung = zeile(formData, "richtung", 10) === "hoch" ? -1 : 1;
  const k = await db.akademieKompetenz.findUnique({ where: { id }, select: { produktId: true } });
  if (!k) return;
  const alle = await db.akademieKompetenz.findMany({
    where: { produktId: k.produktId },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });
  const i = alle.findIndex((x) => x.id === id);
  const j = i + richtung;
  if (i < 0 || j < 0 || j >= alle.length) return;
  [alle[i], alle[j]] = [alle[j], alle[i]];
  await db.$transaction(alle.map((x, position) => db.akademieKompetenz.update({ where: { id: x.id }, data: { position } })));
  revalidatePath(BASIS);
}

export async function loescheKompetenz(formData: FormData) {
  await nurAdmin();
  const id = zeile(formData, "id", 40);
  if (!id) return;
  // Die Übungen bleiben; sie hängen danach an keiner Kompetenz mehr.
  await db.akademieKompetenz.deleteMany({ where: { id } });
  revalidatePath(BASIS);
}
