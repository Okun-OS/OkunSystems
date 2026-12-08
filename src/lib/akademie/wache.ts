import { cookies, headers } from "next/headers";

import { auth } from "@/auth";
import { db } from "@/lib/db";

import { GERAET_COOKIE, ipPraefix, meldeAn, meineGeraete } from "./geraete-dienst";
import { hashe } from "./zugang";
import { meineBerechtigungen, type MeineBerechtigung } from "./zugriff";

/**
 * Ein Name, den der Kunde wiedererkennt.
 *
 * Aus dem User-Agent, nicht aus einem Fingerprint: Es geht darum, dass
 * jemand in seiner Geräteliste weiß, welche Zeile sein Laptop ist.
 */
export function benenneGeraet(ua: string | null | undefined): string {
  if (!ua) return "Unbekanntes Gerät";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Chrome\//.test(ua)
        ? "Chrome"
        : /Safari\//.test(ua)
          ? "Safari"
          : /Firefox\//.test(ua)
            ? "Firefox"
            : "Browser";
  const system = /iPhone/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua)
      ? "iPad"
      : /Android/.test(ua)
        ? "Android"
        : /Mac OS X/.test(ua)
          ? "Mac"
          : /Windows/.test(ua)
            ? "Windows"
            : /Linux/.test(ua)
              ? "Linux"
              : "Gerät";
  return `${browser} auf ${system}`;
}

export type Wache =
  | { art: "anmelden" }
  | { art: "kein_zugang"; userId: string }
  | { art: "kennung_fehlt"; userId: string; bezeichnung: string }
  | { art: "code_noetig"; userId: string; bezeichnung: string }
  | { art: "slots_voll"; userId: string }
  | { art: "gesperrt"; userId: string; frei_ab: Date }
  | { art: "ok"; userId: string; geraetId: string; berechtigungen: MeineBerechtigung[] };

/**
 * Darf dieser Mensch auf diesem Gerät gerade lernen?
 *
 * Drei Fragen in einer Reihenfolge, die nicht beliebig ist: angemeldet,
 * berechtigt, Gerät bekannt. Wer keinen Zugang hat, soll keine Gerätefrage
 * zu sehen bekommen.
 */
export async function wache(): Promise<Wache> {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) return { art: "anmelden" };

  const berechtigungen = await meineBerechtigungen(user.id);
  if (berechtigungen.length === 0) return { art: "kein_zugang", userId: user.id };

  const kopf = await headers();
  const bezeichnung = benenneGeraet(kopf.get("user-agent"));
  const kennung = (await cookies()).get(GERAET_COOKIE)?.value;
  if (!kennung) return { art: "kennung_fehlt", userId: user.id, bezeichnung };

  const stand = await meldeAn({
    userId: user.id,
    kennung,
    bezeichnung,
    ip: kopf.get("x-forwarded-for") ?? kopf.get("x-real-ip"),
  });

  if (stand.art === "ok") {
    return { art: "ok", userId: user.id, geraetId: stand.geraetId, berechtigungen };
  }
  if (stand.art === "code_noetig") return { art: "code_noetig", userId: user.id, bezeichnung };
  if (stand.art === "gesperrt") return { art: "gesperrt", userId: user.id, frei_ab: stand.frei_ab };
  return { art: "slots_voll", userId: user.id };
}

/** Die Geräteliste, wie der Kunde sie sieht. */
export async function meineGeraeteliste(userId: string) {
  const stand = await meineGeraete(userId);
  const kennung = (await cookies()).get(GERAET_COOKIE)?.value;
  const diesesHash = kennung ? hashe(kennung) : null;
  return {
    ...stand,
    aktive: stand.aktive.map((g) => ({
      id: g.id,
      bezeichnung: g.bezeichnung,
      zuletztGesehen: g.zuletztGesehen,
      bestaetigt: Boolean(g.bestaetigtAm),
      dieses: diesesHash !== null && g.kennungHash === diesesHash,
    })),
  };
}

/** Was dieses Konto sehen darf — Kapitel und Lektionen der Berechtigungen. */
export async function meinLernstoff(berechtigungen: MeineBerechtigung[]) {
  const kategorien = berechtigungen
    .map((b) => b.kategorieId)
    .filter((k): k is string => Boolean(k));
  if (kategorien.length === 0) return [];
  return db.learningCategory.findMany({
    where: { id: { in: kategorien } },
    orderBy: { order: "asc" },
    include: {
      chapters: {
        where: { isActive: true },
        orderBy: { order: "asc" },
        include: {
          lessons: {
            where: { isActive: true, status: "PUBLISHED" },
            orderBy: { order: "asc" },
            select: { id: true, title: true, estimatedMinutes: true, contentType: true },
          },
        },
      },
    },
  });
}

export { ipPraefix };
