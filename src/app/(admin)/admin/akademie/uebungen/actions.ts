"use server";

import { revalidatePath } from "next/cache";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { istArt } from "@/lib/akademie/aufgaben";

async function nurAdmin(): Promise<string> {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") throw new Error("Kein Zugriff");
  return user.id;
}

/** Je Zeile ein Kriterium — so, wie man es auch hinschreibt. */
function zeilen(wert: string): string[] {
  return wert
    .split(/\r?\n/)
    .map((z) => z.replace(/^[-*\d.)\s]+/, "").trim())
    .filter(Boolean)
    .slice(0, 12);
}

function schluesselAus(titel: string, lektionId: string): string {
  const basis = titel
    .toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${basis || "uebung"}-${lektionId.slice(-6)}`;
}

export async function legeUebungAn(formData: FormData) {
  await nurAdmin();
  const titel = String(formData.get("titel") ?? "").trim();
  const auftrag = String(formData.get("auftrag") ?? "").trim();
  const lektionId = String(formData.get("lektionId") ?? "");
  const art = String(formData.get("art") ?? "zwei_prompts");
  if (!titel || !auftrag || !lektionId || !istArt(art)) return;

  let schluessel = schluesselAus(titel, lektionId);
  if (await db.akademieAufgabe.findUnique({ where: { schluessel } })) {
    schluessel = `${schluessel}-${Date.now().toString(36).slice(-4)}`;
  }

  const xp = Number(String(formData.get("xp") ?? "")) || 10;
  const schwelle = Number(String(formData.get("schwelle") ?? "")) || 70;

  await db.akademieAufgabe.create({
    data: {
      schluessel,
      lektionId,
      art,
      titel,
      auftrag,
      kriterien: JSON.stringify(zeilen(String(formData.get("kriterien") ?? ""))),
      xp: Math.max(1, Math.min(200, xp)),
      schwelle: Math.max(1, Math.min(100, schwelle)),
      position: await db.akademieAufgabe.count({ where: { lektionId } }),
    },
  });
  revalidatePath("/admin/akademie/uebungen");
}

export async function speichereUebung(formData: FormData) {
  await nurAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const xp = Number(String(formData.get("xp") ?? ""));
  const schwelle = Number(String(formData.get("schwelle") ?? ""));

  await db.akademieAufgabe.update({
    where: { id },
    data: {
      titel: String(formData.get("titel") ?? "").trim() || undefined,
      auftrag: String(formData.get("auftrag") ?? "").trim() || undefined,
      kriterien: JSON.stringify(zeilen(String(formData.get("kriterien") ?? ""))),
      ...(Number.isFinite(xp) && xp > 0 ? { xp: Math.min(200, Math.round(xp)) } : {}),
      ...(Number.isFinite(schwelle) && schwelle > 0
        ? { schwelle: Math.min(100, Math.round(schwelle)) }
        : {}),
      aktiv: formData.get("aktiv") === "on",
    },
  });
  revalidatePath("/admin/akademie/uebungen");
}

/**
 * Löschen geht nur, solange niemand daran gearbeitet hat.
 *
 * Sonst verschwänden mit der Übung die Versuche — und damit der Nachweis,
 * dass jemand etwas geleistet hat. Danach wird sie abgeschaltet, nicht
 * gelöscht.
 */
export async function loescheUebung(formData: FormData) {
  await nurAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const versuche = await db.akademieVersuch.count({ where: { aufgabeId: id } });
  if (versuche > 0) {
    await db.akademieAufgabe.update({ where: { id }, data: { aktiv: false } });
  } else {
    await db.akademieAufgabe.delete({ where: { id } });
  }
  revalidatePath("/admin/akademie/uebungen");
}
