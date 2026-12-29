"use server";

import { randomBytes } from "node:crypto";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import {
  BESCHREIBUNG,
  fehltZurVeroeffentlichung,
  istEintragsart,
  leseDaten,
  leseTags,
} from "@/lib/akademie/bibliothek";
import { leseAusFormular, vergibKennungen } from "@/lib/akademie/felder";

async function nurAdmin(): Promise<string> {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") throw new Error("Kein Zugriff");
  return user.id;
}

const BASIS = "/admin/akademie/bibliothek";

function zeile(formData: FormData, name: string, max: number): string {
  return String(formData.get(name) ?? "").replace(/\r/g, "").trim().slice(0, max);
}

/**
 * Einen Eintrag anlegen oder ändern.
 *
 * Veröffentlicht wird nur, was vollständig ist: Ein Prompt ohne Wortlaut
 * oder ein Rahmen ohne Felder stünde sonst in der Bibliothek und führte ins
 * Leere. Fehlt etwas, wird gespeichert, aber nicht gezeigt — und die Seite
 * sagt, was fehlt.
 */
export async function speichereEintrag(formData: FormData) {
  await nurAdmin();
  const id = String(formData.get("id") ?? "");
  const art = String(formData.get("art") ?? "");
  if (!istEintragsart(art)) return;
  const b = BESCHREIBUNG[art];

  // Die Zusatzfelder kommen mit dem Vorsatz „d_" — so kann kein Feld der Art
  // ein Feld des Eintrags überschreiben.
  const daten = vergibKennungen(b.felder, leseAusFormular(b.felder, formData), () =>
    randomBytes(6).toString("hex")
  );

  const datumRoh = zeile(formData, "datum", 10);
  const datum = b.mitDatum && /^\d{4}-\d{2}-\d{2}$/.test(datumRoh) ? new Date(`${datumRoh}T12:00:00Z`) : null;

  const titel = zeile(formData, "titel", 160);
  const kurz = zeile(formData, "kurz", 400) || null;
  const inhalt = b.inhaltLabel ? zeile(formData, "inhalt", 20000) || null : null;
  const fehlt = fehltZurVeroeffentlichung(art, { titel, kurz, inhalt, datum }, daten);
  const sollSichtbar = formData.get("sichtbar") === "on";

  const produktId = zeile(formData, "produktId", 40) || null;
  const lektionId = zeile(formData, "lektionId", 40) || null;

  const felder = {
    titel: titel || "Ohne Titel",
    kurz,
    kategorie: zeile(formData, "kategorie", 60) || null,
    tags: leseTags(zeile(formData, "tags", 400)).join(", "),
    inhalt,
    daten: JSON.stringify(daten),
    datum,
    sichtbar: sollSichtbar && fehlt.length === 0,
    istTest: formData.get("istTest") === "on",
    produktId,
    lektionId,
  };

  let zielId = id;
  if (id) {
    await db.akademieEintrag.update({ where: { id }, data: felder });
  } else {
    const letzte = await db.akademieEintrag.findFirst({
      where: { art },
      orderBy: { position: "desc" },
      select: { position: true },
    });
    const neu = await db.akademieEintrag.create({
      data: { art, ...felder, position: (letzte?.position ?? -1) + 1 },
    });
    zielId = neu.id;
  }

  revalidatePath(BASIS);
  const hinweis =
    sollSichtbar && fehlt.length > 0 ? `&fehlt=${encodeURIComponent(fehlt.join(", "))}` : "";
  redirect(`${BASIS}/${zielId}?gespeichert=1${hinweis}`);
}

export async function schalteEintrag(formData: FormData) {
  await nurAdmin();
  const id = String(formData.get("id") ?? "");
  const e = await db.akademieEintrag.findUnique({ where: { id } });
  if (!e || !istEintragsart(e.art)) return;
  if (!e.sichtbar) {
    const fehlt = fehltZurVeroeffentlichung(e.art, e, leseDaten(e.art, e.daten));
    if (fehlt.length > 0) {
      redirect(`${BASIS}/${id}?fehlt=${encodeURIComponent(fehlt.join(", "))}`);
    }
  }
  await db.akademieEintrag.update({ where: { id }, data: { sichtbar: !e.sichtbar } });
  revalidatePath(BASIS);
}

export async function verschiebeEintrag(formData: FormData) {
  await nurAdmin();
  const id = String(formData.get("id") ?? "");
  const richtung = String(formData.get("richtung") ?? "") === "hoch" ? -1 : 1;
  const e = await db.akademieEintrag.findUnique({ where: { id }, select: { art: true } });
  if (!e) return;
  const alle = await db.akademieEintrag.findMany({
    where: { art: e.art },
    orderBy: [{ position: "asc" }, { titel: "asc" }],
    select: { id: true },
  });
  const i = alle.findIndex((x) => x.id === id);
  const j = i + richtung;
  if (i < 0 || j < 0 || j >= alle.length) return;
  [alle[i], alle[j]] = [alle[j], alle[i]];
  await db.$transaction(
    alle.map((x, position) => db.akademieEintrag.update({ where: { id: x.id }, data: { position } }))
  );
  revalidatePath(BASIS);
}

export async function loescheEintrag(formData: FormData) {
  await nurAdmin();
  const id = String(formData.get("id") ?? "");
  const e = await db.akademieEintrag.findUnique({ where: { id }, select: { art: true } });
  if (!e) return;
  await db.akademieEintrag.delete({ where: { id } });
  // Merker, die auf den Eintrag zeigten, bleiben bei den Lernenden stehen und
  // sagen dort „nicht mehr verfügbar" — sie gehören ihnen, nicht der Verwaltung.
  revalidatePath(BASIS);
  redirect(`${BASIS}?art=${e.art}`);
}
