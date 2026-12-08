import bcryptjs from "bcryptjs";

import { db } from "@/lib/db";
import { sendAkademieZugang } from "@/lib/email";

import { erzeugePasswort } from "./kauf";
import { updatesBis } from "./berechtigung";

/**
 * Sitze, die ein Käufer weitergeben darf.
 *
 * Der wirksamste Schutz gegen Weitergabe ist nicht die Sperre, sondern der
 * legale Weg: Wer Kollegen mitlernen lassen will, kauft Sitze statt sein
 * Passwort herumzugeben. Darum muss das Verteilen leichter sein als das
 * Teilen.
 */

export type Sitzstand = {
  kaufId: string;
  produktId: string;
  produktName: string;
  plaetze: number;
  /** Der Käufer selbst zählt mit. */
  belegt: number;
  frei: number;
  vergeben: {
    berechtigungId: string;
    email: string;
    name: string | null;
    seit: Date;
  }[];
};

export async function sitzstand(userId: string): Promise<Sitzstand[]> {
  const kaeufe = await db.akademieKauf.findMany({
    where: { userId, zustand: "bezahlt", sitze: { gt: 1 } },
    include: { produkt: { select: { id: true, name: true } } },
    orderBy: { createdAt: "desc" },
  });
  if (kaeufe.length === 0) return [];

  const vergeben = await db.akademieBerechtigung.findMany({
    where: {
      vergebenVonId: userId,
      widerrufenAm: null,
      produktId: { in: kaeufe.map((k) => k.produktId) },
    },
    include: { user: { select: { email: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });

  return kaeufe.map((k) => {
    const meine = vergeben.filter((v) => v.produktId === k.produktId);
    const belegt = 1 + meine.length;
    return {
      kaufId: k.id,
      produktId: k.produktId,
      produktName: k.produkt.name,
      plaetze: k.sitze,
      belegt,
      frei: Math.max(0, k.sitze - belegt),
      vergeben: meine.map((v) => ({
        berechtigungId: v.id,
        email: v.user.email,
        name: v.user.name,
        seit: v.createdAt,
      })),
    };
  });
}

export type Vergabe =
  | { art: "ok"; neuesKonto: boolean }
  | { art: "kein_platz" }
  | { art: "hat_schon" }
  | { art: "nicht_dein_kauf" };

/**
 * Einen Sitz an eine Person geben.
 *
 * Das Konto entsteht hier genauso wie beim Kauf — mit Zugangsdaten per
 * E-Mail. Der Beschenkte bekommt einen eigenen Zugang, keinen geteilten:
 * Sonst hätte das Ganze keinen Sinn.
 */
export async function vergibSitz({
  vergeberId,
  kaufId,
  email,
  name,
}: {
  vergeberId: string;
  kaufId: string;
  email: string;
  name?: string | null;
}): Promise<Vergabe> {
  const stand = (await sitzstand(vergeberId)).find((s) => s.kaufId === kaufId);
  if (!stand) return { art: "nicht_dein_kauf" };
  if (stand.frei <= 0) return { art: "kein_platz" };

  const klein = email.trim().toLowerCase();
  let user =
    (await db.user.findUnique({ where: { email: klein } })) ??
    (await db.user.findFirst({ where: { email: { equals: klein, mode: "insensitive" } } }));

  const vorhanden = user
    ? await db.akademieBerechtigung.findUnique({
        where: { userId_produktId: { userId: user.id, produktId: stand.produktId } },
      })
    : null;
  // Eine geltende Berechtigung nicht überschreiben: Wer selbst gekauft hat,
  // soll seinen Kauf nicht gegen einen geliehenen Sitz tauschen.
  if (vorhanden && !vorhanden.widerrufenAm) return { art: "hat_schon" };

  let passwort: string | null = null;
  let neuesKonto = false;
  if (!user) {
    passwort = erzeugePasswort();
    user = await db.user.create({
      data: {
        email: klein,
        name: name?.trim() || null,
        password: await bcryptjs.hash(passwort, 12),
        role: "CLIENT",
        firstLogin: true,
      },
    });
    neuesKonto = true;
  }

  const produkt = await db.akademieProdukt.findUnique({
    where: { id: stand.produktId },
    select: { name: true, updatesMonate: true },
  });
  const jetzt = new Date();

  await db.akademieBerechtigung.upsert({
    where: { userId_produktId: { userId: user.id, produktId: stand.produktId } },
    update: {
      quelle: "sitz",
      vergebenVonId: vergeberId,
      widerrufenAm: null,
      widerrufenGrund: null,
      gueltigAb: jetzt,
      updatesBis: updatesBis(jetzt, produkt?.updatesMonate ?? null),
    },
    create: {
      userId: user.id,
      produktId: stand.produktId,
      quelle: "sitz",
      vergebenVonId: vergeberId,
      gueltigAb: jetzt,
      updatesBis: updatesBis(jetzt, produkt?.updatesMonate ?? null),
    },
  });

  const origin = process.env.NEXTAUTH_URL ?? "https://okun-systems.com";
  await sendAkademieZugang({
    toEmail: user.email,
    toName: user.name,
    produktName: produkt?.name ?? stand.produktName,
    passwort,
    loginUrl: `${origin}/login?ziel=/akademie`,
    neuesKonto,
  });

  return { art: "ok", neuesKonto };
}

/**
 * Einen Sitz zurücknehmen.
 *
 * Nur Sitze, die dieser Käufer selbst vergeben hat — und nie einen eigenen
 * Kauf. Das Konto bleibt stehen; nur der Zugang zu diesem Produkt endet.
 */
export async function nimmSitzZurueck({
  vergeberId,
  berechtigungId,
}: {
  vergeberId: string;
  berechtigungId: string;
}): Promise<boolean> {
  const treffer = await db.akademieBerechtigung.updateMany({
    where: {
      id: berechtigungId,
      vergebenVonId: vergeberId,
      quelle: "sitz",
      widerrufenAm: null,
    },
    data: { widerrufenAm: new Date(), widerrufenGrund: "Sitz zurückgenommen" },
  });
  if (treffer.count === 0) return false;

  // Laufende Wiedergabe beenden, damit der Platz sofort wirkt.
  const b = await db.akademieBerechtigung.findUnique({
    where: { id: berechtigungId },
    select: { userId: true },
  });
  if (b) {
    await db.akademieWiedergabe.updateMany({
      where: { userId: b.userId, beendetAm: null },
      data: { beendetAm: new Date() },
    });
  }
  return true;
}
