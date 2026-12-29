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
    /** Nur gefüllt, wenn der Schalter an ist. `null` heißt: nicht freigegeben. */
    fortschritt?: Teamfortschritt | null;
  }[];
};

/**
 * Was der Käufer eines Sitzes vom Lernen sieht — wenn die Person zustimmt.
 *
 * Bewusst wenig: wie weit, wann zuletzt, bestanden oder nicht. Keine
 * Antworten, keine Punkte je Übung, keine Notizen, keine Projekte, keine
 * Fragen an den Tutor. Der Käufer soll wissen, ob sein Geld ankommt — nicht,
 * wie jemand lernt.
 */
export type Teamfortschritt = {
  fertig: number;
  gesamt: number;
  zuletzt: Date | null;
  bestanden: boolean;
};

/** Der Fortschritt eines Kontos in einem Produkt, in den vier Angaben, die geteilt werden. */
export async function teamfortschritt(userId: string, produktId: string): Promise<Teamfortschritt> {
  const lektion = {
    isActive: true,
    status: "PUBLISHED",
    chapter: { isActive: true, category: { akademieProdukte: { some: { id: produktId } } } },
  };
  const [gesamt, fertig, zuletzt, zeugnis] = await Promise.all([
    db.learningLesson.count({ where: lektion }),
    db.lessonProgress.count({ where: { userId, status: "completed", lesson: lektion } }),
    db.lessonProgress.findFirst({ where: { userId, lesson: lektion }, orderBy: { updatedAt: "desc" }, select: { updatedAt: true } }),
    db.akademieZertifikat.findFirst({ where: { userId, produktId, widerrufenAm: null }, select: { id: true } }),
  ]);
  return { fertig, gesamt, zuletzt: zuletzt?.updatedAt ?? null, bestanden: Boolean(zeugnis) };
}

/** Wer hat diesem Konto einen Sitz gegeben? Für die Frage in den Einstellungen. */
export async function sitzgeber(userId: string): Promise<{ name: string | null; email: string }[]> {
  const sitze = await db.akademieBerechtigung.findMany({
    where: { userId, widerrufenAm: null, vergebenVonId: { not: null } },
    select: { vergebenVon: { select: { id: true, name: true, email: true } } },
  });
  const gesehen = new Set<string>();
  return sitze
    .map((s) => s.vergebenVon)
    .filter((v): v is { id: string; name: string | null; email: string } => Boolean(v) && v!.id !== userId)
    .filter((v) => (gesehen.has(v.id) ? false : (gesehen.add(v.id), true)))
    .map((v) => ({ name: v.name, email: v.email }));
}

export async function sitzstand(userId: string, { mitFortschritt = false }: { mitFortschritt?: boolean } = {}): Promise<Sitzstand[]> {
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

  // Fortschritt nur für die, die ihn freigegeben haben — für alle anderen wird er gar nicht erst gelesen.
  const fortschritt = new Map<string, Teamfortschritt | null>();
  if (mitFortschritt && vergeben.length > 0) {
    const frei = new Set(
      (
        await db.akademieEinstellung.findMany({
          where: { userId: { in: vergeben.map((v) => v.userId) }, fortschrittTeilen: true },
          select: { userId: true },
        })
      ).map((e) => e.userId)
    );
    await Promise.all(
      vergeben.map(async (v) => {
        fortschritt.set(v.id, frei.has(v.userId) ? await teamfortschritt(v.userId, v.produktId) : null);
      })
    );
  }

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
        ...(mitFortschritt ? { fortschritt: fortschritt.get(v.id) ?? null } : {}),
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
