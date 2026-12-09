"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { istArt } from "@/lib/akademie/aufgaben";
import { leseAusFormular } from "@/lib/akademie/felder";
import { istSpielart, leseSpiel, spielFehlt, spielFelder } from "@/lib/akademie/spiele";

/**
 * Der Ablauf einer „Wo klemmt's?"-Übung, wie man ihn hinschreibt.
 *
 * Je Zeile ein Schritt: `Name | Minuten | je Monat | hand`. Das letzte Feld
 * darf fehlen; dann läuft der Schritt von Hand, was der Normalfall ist.
 */
function leseAblauf(roh: string): { name: string; minuten: number; jeMonat: number; vonHand: boolean }[] {
  return roh
    .split(/\r?\n/)
    .map((z) => z.trim())
    .filter(Boolean)
    .map((z) => {
      const teile = z.split("|").map((t) => t.trim());
      return {
        name: teile[0] ?? "",
        minuten: Number(teile[1]) || 0,
        jeMonat: Number(teile[2]) || 0,
        vonHand: !/^(auto|automatisch)$/i.test(teile[3] ?? ""),
      };
    })
    .filter((s) => s.name)
    .slice(0, 12);
}

function engpassKonfig(formData: FormData): string {
  const schritte = leseAblauf(String(formData.get("ablauf") ?? ""));
  // Eins-basiert eingegeben, null-basiert gespeichert: Niemand zählt Schritte
  // ab null.
  const loesung = Math.max(1, Number(String(formData.get("loesung") ?? "1")) || 1) - 1;
  return JSON.stringify({
    schritte,
    loesung: Math.min(loesung, Math.max(0, schritte.length - 1)),
    hinweis: String(formData.get("hinweis") ?? "").trim() || undefined,
  });
}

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
  const produktId = String(formData.get("produktId") ?? "");
  const art = String(formData.get("art") ?? "zwei_prompts");
  // Eine Übung hängt an einer Lektion oder, als freie Challenge, am Produkt.
  if (!titel || !auftrag || (!lektionId && !produktId) || !(istArt(art) || istSpielart(art))) return;

  let schluessel = schluesselAus(titel, lektionId || produktId);
  if (await db.akademieAufgabe.findUnique({ where: { schluessel } })) {
    schluessel = `${schluessel}-${Date.now().toString(36).slice(-4)}`;
  }

  const xp = Number(String(formData.get("xp") ?? "")) || 10;
  const schwelle = Number(String(formData.get("schwelle") ?? "")) || 70;

  const neu = await db.akademieAufgabe.create({
    data: {
      schluessel,
      lektionId: lektionId || null,
      produktId: lektionId ? null : produktId,
      art,
      titel,
      auftrag,
      kriterien: JSON.stringify(zeilen(String(formData.get("kriterien") ?? ""))),
      konfig: art === "engpass" ? engpassKonfig(formData) : "{}",
      musterloesung: String(formData.get("musterloesung") ?? "").trim() || null,
      xp: Math.max(1, Math.min(200, xp)),
      schwelle: Math.max(1, Math.min(100, schwelle)),
      // Ein Spiel ist erst spielbar, wenn seine Bausteine stehen — bis dahin
      // bleibt es abgeschaltet.
      aktiv: !istSpielart(art),
      position: await db.akademieAufgabe.count({ where: lektionId ? { lektionId } : { produktId } }),
    },
  });
  revalidatePath("/admin/akademie/uebungen");
  if (istSpielart(art)) redirect(`/admin/akademie/uebungen/${neu.id}`);
}

/**
 * Ein Spiel speichern.
 *
 * Eingeschaltet wird nur, was sich spielen lässt: Ein Spiel ohne Karten
 * oder ohne Lösung stünde sonst unter der Lektion und führte ins Leere.
 */
export async function speichereSpiel(formData: FormData) {
  await nurAdmin();
  const id = String(formData.get("id") ?? "");
  const aufgabe = await db.akademieAufgabe.findUnique({ where: { id } });
  if (!aufgabe || !istSpielart(aufgabe.art)) return;

  const daten = leseSpiel(aufgabe.art, leseAusFormular(spielFelder(aufgabe.art), formData));
  const fehlt = spielFehlt(aufgabe.art, daten);
  const sollAktiv = formData.get("aktiv") === "on";
  const xp = Number(String(formData.get("xp") ?? ""));
  const schwelle = Number(String(formData.get("schwelle") ?? ""));

  await db.akademieAufgabe.update({
    where: { id },
    data: {
      titel: String(formData.get("titel") ?? "").trim() || aufgabe.titel,
      auftrag: String(formData.get("auftrag") ?? "").trim() || aufgabe.auftrag,
      konfig: JSON.stringify(daten),
      musterloesung: String(formData.get("musterloesung") ?? "").trim() || null,
      ...(Number.isFinite(xp) && xp > 0 ? { xp: Math.min(200, Math.round(xp)) } : {}),
      ...(Number.isFinite(schwelle) && schwelle > 0 ? { schwelle: Math.min(100, Math.round(schwelle)) } : {}),
      aktiv: sollAktiv && fehlt.length === 0,
    },
  });
  revalidatePath("/admin/akademie/uebungen");
  const hinweis = fehlt.length > 0 ? `&fehlt=${encodeURIComponent(fehlt.join(", "))}` : "";
  redirect(`/admin/akademie/uebungen/${id}?gespeichert=1${hinweis}`);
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
      musterloesung: String(formData.get("musterloesung") ?? "").trim() || null,
      ...(String(formData.get("art") ?? "") === "engpass"
        ? { konfig: engpassKonfig(formData) }
        : {}),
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
  redirect("/admin/akademie/uebungen");
}
