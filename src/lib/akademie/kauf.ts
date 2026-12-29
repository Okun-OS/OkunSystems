import { randomInt } from "node:crypto";

import bcryptjs from "bcryptjs";

import { db } from "@/lib/db";
import { sendAkademieZugang } from "@/lib/email";

import { updatesBis } from "./berechtigung";

/**
 * Ein Passwort, das man vorlesen kann.
 *
 * Ohne I, l, O, 0 und 1 — diese Zeichen kosten mehr Support als sie Entropie
 * bringen. Vier Blöcke à vier Zeichen aus 30 Zeichen sind rund 78 Bit; das
 * genügt für ein Startpasswort, das beim ersten Anmelden geändert wird.
 */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function erzeugePasswort(): string {
  const bloecke: string[] = [];
  for (let b = 0; b < 4; b++) {
    let block = "";
    for (let i = 0; i < 4; i++) block += ALPHABET[randomInt(0, ALPHABET.length)];
    bloecke.push(block);
  }
  return bloecke.join("-");
}

export type Kaufdaten = {
  produktId: string;
  email: string;
  name?: string | null;
  betragCents: number;
  waehrung?: string;
  sitze?: number;
  stripeSessionId: string;
  stripeZahlungId?: string | null;
};

export type Kaufergebnis = {
  kaufId: string;
  userId: string;
  neuesKonto: boolean;
  doppelt: boolean;
};

/**
 * Zahlung eingetroffen: Konto, Kauf und Berechtigung.
 *
 * Idempotent über `stripeSessionId` — Stripe stellt Webhooks mehrfach zu, und
 * ein zweites Konto mit einem zweiten Passwort wäre das Schlimmste, was hier
 * passieren kann.
 */
export async function verbucheKauf(daten: Kaufdaten): Promise<Kaufergebnis> {
  const vorhanden = await db.akademieKauf.findUnique({
    where: { stripeSessionId: daten.stripeSessionId },
    select: { id: true, userId: true },
  });
  if (vorhanden?.userId) {
    return { kaufId: vorhanden.id, userId: vorhanden.userId, neuesKonto: false, doppelt: true };
  }

  const produkt = await db.akademieProdukt.findUnique({ where: { id: daten.produktId } });
  if (!produkt) throw new Error(`Unbekanntes Produkt: ${daten.produktId}`);

  const email = daten.email.trim();
  const klein = email.toLowerCase();

  let user =
    (await db.user.findUnique({ where: { email: klein } })) ??
    (await db.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } } }));

  let passwort: string | null = null;
  let neuesKonto = false;

  if (!user) {
    passwort = erzeugePasswort();
    user = await db.user.create({
      data: {
        email: klein,
        name: daten.name?.trim() || null,
        password: await bcryptjs.hash(passwort, 12),
        // Keine eigene Rolle: Was sichtbar ist, entscheidet die Berechtigung.
        // Eine fünfte Rolle würde die Schranke zum Vertriebsbereich aufweichen.
        role: "CLIENT",
        firstLogin: true,
      },
    });
    neuesKonto = true;
  }

  const jetzt = new Date();
  const kauf = await db.$transaction(async (tx) => {
    const k = await tx.akademieKauf.upsert({
      where: { stripeSessionId: daten.stripeSessionId },
      update: { userId: user.id, zustand: "bezahlt", stripeZahlungId: daten.stripeZahlungId ?? null },
      create: {
        produktId: produkt.id,
        email: klein,
        name: daten.name?.trim() || null,
        betragCents: daten.betragCents,
        waehrung: (daten.waehrung ?? produkt.waehrung).toUpperCase(),
        sitze: Math.max(1, daten.sitze ?? 1),
        stripeSessionId: daten.stripeSessionId,
        stripeZahlungId: daten.stripeZahlungId ?? null,
        userId: user.id,
      },
    });

    // Ein zweiter Kauf desselben Produkts verlängert die Updates, statt eine
    // zweite Berechtigung anzulegen.
    await tx.akademieBerechtigung.upsert({
      where: { userId_produktId: { userId: user.id, produktId: produkt.id } },
      update: {
        widerrufenAm: null,
        widerrufenGrund: null,
        updatesBis: updatesBis(jetzt, produkt.updatesMonate ?? null),
      },
      create: {
        userId: user.id,
        produktId: produkt.id,
        quelle: "kauf",
        kaufId: k.id,
        gueltigAb: jetzt,
        updatesBis: updatesBis(jetzt, produkt.updatesMonate ?? null),
      },
    });

    return k;
  });

  const origin = process.env.NEXTAUTH_URL ?? "https://okun-systems.com";
  await sendAkademieZugang({
    toEmail: user.email,
    toName: user.name,
    produktName: produkt.name,
    passwort,
    // Der Link führt dorthin, wofür bezahlt wurde.
    loginUrl: produkt.art === "radar" ? `${origin}/login?ziel=/radar/analysen` : `${origin}/login?ziel=/akademie`,
    neuesKonto,
    art: produkt.art === "radar" ? "radar" : "kurs",
  });

  return { kaufId: kauf.id, userId: user.id, neuesKonto, doppelt: false };
}

/**
 * Erstattung: Die Berechtigung wird widerrufen, die Zeile bleibt stehen.
 *
 * Löschen würde den Nachweis mitnehmen, dass der Zugang einmal galt.
 */
export async function erstatte(kaufId: string, grund?: string | null): Promise<void> {
  const kauf = await db.akademieKauf.findUnique({ where: { id: kaufId } });
  if (!kauf?.userId) return;
  const jetzt = new Date();
  await db.$transaction([
    db.akademieKauf.update({
      where: { id: kaufId },
      data: { zustand: "erstattet", erstattetAm: jetzt },
    }),
    db.akademieBerechtigung.updateMany({
      where: { userId: kauf.userId, produktId: kauf.produktId, widerrufenAm: null },
      data: { widerrufenAm: jetzt, widerrufenGrund: grund ?? "Erstattung" },
    }),
    // Geräte frei machen, damit ein späterer Neukauf nicht an der Sperre hängt.
    db.akademieGeraet.updateMany({
      where: { userId: kauf.userId, entferntAm: null },
      data: { entferntAm: jetzt, entferntVonMir: false },
    }),
  ]);
}

/**
 * Die Zahlung ist nachträglich gescheitert — etwa eine Lastschrift, die die
 * Bank zurückgibt. Der Zugang endet, der Kauf bleibt als Nachweis stehen.
 *
 * Bei einer Lastschrift meldet Stripe den Abschluss der Kasse sofort und das
 * Geld erst Tage später. Der Zugang entsteht beim Abschluss, damit niemand
 * warten muss; kommt das Geld nicht, wird er hier zurückgenommen. Ein Kauf,
 * der schon erstattet oder storniert ist, bleibt, wie er ist.
 */
export async function storniereZahlung(stripeSessionId: string): Promise<boolean> {
  const kauf = await db.akademieKauf.findUnique({ where: { stripeSessionId } });
  if (!kauf || kauf.zustand !== "bezahlt") return false;
  const jetzt = new Date();
  await db.$transaction([
    db.akademieKauf.update({ where: { id: kauf.id }, data: { zustand: "storniert" } }),
    ...(kauf.userId
      ? [
          db.akademieBerechtigung.updateMany({
            where: { userId: kauf.userId, produktId: kauf.produktId, widerrufenAm: null },
            data: { widerrufenAm: jetzt, widerrufenGrund: "Zahlung fehlgeschlagen" },
          }),
          db.akademieGeraet.updateMany({ where: { userId: kauf.userId, entferntAm: null }, data: { entferntAm: jetzt, entferntVonMir: false } }),
        ]
      : []),
  ]);
  return true;
}
