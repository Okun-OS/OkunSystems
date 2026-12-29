import { randomBytes } from "node:crypto";

import { db } from "@/lib/db";
import { emailMoeglich, sendAkademieGeraetCode } from "@/lib/email";

import { auffaelligGeladen, tagVon } from "./medien";
import {
  CODE_GUELTIG_MINUTEN,
  SLOTS,
  erzeugeCode,
  hashe,
  naechsterTauschAb,
  pruefeAufnahme,
  pruefeCode,
  pruefeWiedergabe,
  teilungsverdacht,
} from "./zugang";
import { istFreigegeben } from "./zugriff";

export const GERAET_COOKIE = "okun_ak_geraet";
/** Zwei Jahre: Das Gerät soll nicht alle paar Wochen neu bestätigt werden. */
export const GERAET_COOKIE_TAGE = 730;

export function erzeugeKennung(): string {
  return randomBytes(32).toString("hex");
}

/**
 * Nur der grobe Ort.
 *
 * Für den Verdacht genügt „anderes Netz" — die vollständige Adresse wäre
 * mehr Daten, als die Frage braucht.
 */
export function ipPraefix(ip: string | null | undefined): string | null {
  if (!ip) return null;
  const rein = ip.split(",")[0].trim();
  if (rein.includes(":")) return rein.split(":").slice(0, 3).join(":");
  const teile = rein.split(".");
  if (teile.length !== 4) return null;
  return `${teile[0]}.${teile[1]}`;
}

/**
 * Wird für ein neues Gerät ein Code verlangt?
 *
 * Nur wenn er auch ankommen kann. Ohne eingerichteten Mailversand wäre die
 * Bestätigung eine Tür ohne Schlüssel — und der Kunde hat bezahlt.
 */
async function codeVerlangt(): Promise<boolean> {
  if (!(await istFreigegeben("geraetecode"))) return false;
  if (!emailMoeglich()) {
    console.warn("[akademie] Gerätecode verlangt, aber kein Mailversand eingerichtet — Gerät wird ohne Code aufgenommen");
    return false;
  }
  return true;
}

export type Anmeldung =
  | { art: "ok"; geraetId: string }
  | { art: "code_noetig"; bezeichnung: string | null }
  | { art: "slots_voll"; geraete: { id: string; bezeichnung: string | null; zuletztGesehen: Date }[] }
  | { art: "gesperrt"; frei_ab: Date; geraete: { id: string; bezeichnung: string | null; zuletztGesehen: Date }[] };

/**
 * Dieses Gerät benutzt den Zugang.
 *
 * Ein bekanntes Gerät wird nur vermerkt. Ein neues braucht einen freien
 * Platz und — solange die Bestätigung läuft — einen Code aus dem Postfach
 * des Käufers. Das ist die Stelle, an der Weitergabe teuer wird.
 */
export async function meldeAn({
  userId,
  kennung,
  bezeichnung,
  ip,
}: {
  userId: string;
  kennung: string;
  bezeichnung?: string | null;
  ip?: string | null;
}): Promise<Anmeldung> {
  const kennungHash = hashe(kennung);
  const praefix = ipPraefix(ip);

  if (!(await istFreigegeben("geraetebindung"))) {
    // Ohne Gerätebindung wird nur mitgeschrieben, nichts begrenzt.
    const g = await db.akademieGeraet.upsert({
      where: { userId_kennungHash: { userId, kennungHash } },
      update: { zuletztGesehen: new Date(), ipPraefix: praefix, entferntAm: null },
      create: { userId, kennungHash, bezeichnung: bezeichnung ?? null, ipPraefix: praefix, bestaetigtAm: new Date() },
    });
    return { art: "ok", geraetId: g.id };
  }

  const alle = await db.akademieGeraet.findMany({ where: { userId } });
  const entscheid = pruefeAufnahme(kennungHash, alle, new Date());

  if (entscheid.art === "bekannt") {
    // Ein Gerät, dessen Code nie eingelöst wurde, kommt nicht durch.
    if (!entscheid.geraet.bestaetigtAm && (await codeVerlangt())) {
      await fordereCode({ userId, kennungHash, bezeichnung });
      return { art: "code_noetig", bezeichnung: bezeichnung ?? null };
    }
    await db.akademieGeraet.update({
      where: { id: entscheid.geraet.id },
      data: { zuletztGesehen: new Date(), ipPraefix: praefix },
    });
    return { art: "ok", geraetId: entscheid.geraet.id };
  }

  const offeneListe = alle
    .filter((g) => !g.entferntAm)
    .map((g) => ({ id: g.id, bezeichnung: g.bezeichnung, zuletztGesehen: g.zuletztGesehen }))
    .sort((a, b) => b.zuletztGesehen.getTime() - a.zuletztGesehen.getTime());

  if (entscheid.art === "slots_voll") return { art: "slots_voll", geraete: offeneListe };
  if (entscheid.art === "gesperrt") {
    return { art: "gesperrt", frei_ab: entscheid.frei_ab, geraete: offeneListe };
  }

  // Platz frei: eintragen, aber erst nach dem Code benutzbar.
  const mitCode = await codeVerlangt();
  const neu = await db.akademieGeraet.create({
    data: {
      userId,
      kennungHash,
      bezeichnung: bezeichnung ?? null,
      ipPraefix: praefix,
      bestaetigtAm: mitCode ? null : new Date(),
    },
  });
  if (!mitCode) return { art: "ok", geraetId: neu.id };
  await fordereCode({ userId, kennungHash, bezeichnung });
  return { art: "code_noetig", bezeichnung: bezeichnung ?? null };
}

/** Ein frischer Code; ältere offene verfallen dabei. */
export async function fordereCode({
  userId,
  kennungHash,
  bezeichnung,
}: {
  userId: string;
  kennungHash: string;
  bezeichnung?: string | null;
}): Promise<void> {
  const code = erzeugeCode();
  const jetzt = new Date();
  await db.$transaction([
    db.akademieGeraetcode.updateMany({
      where: { userId, eingeloestAm: null, gueltigBis: { gt: jetzt } },
      data: { gueltigBis: jetzt },
    }),
    db.akademieGeraetcode.create({
      data: {
        userId,
        codeHash: hashe(code),
        kennungHash,
        bezeichnung: bezeichnung ?? null,
        gueltigBis: new Date(jetzt.getTime() + CODE_GUELTIG_MINUTEN * 60_000),
      },
    }),
  ]);
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true, name: true } });
  if (user) {
    await sendAkademieGeraetCode({
      toEmail: user.email,
      toName: user.name,
      code,
      bezeichnung: bezeichnung ?? null,
      minuten: CODE_GUELTIG_MINUTEN,
    });
  }
}

export type Einloesung =
  | { art: "ok"; geraetId: string }
  | { art: "falsch"; verbleibend: number }
  | { art: "kein_code" }
  | { art: "abgelaufen" }
  | { art: "zu_viele" };

export async function loeseCodeEin({
  userId,
  kennung,
  code,
}: {
  userId: string;
  kennung: string;
  code: string;
}): Promise<Einloesung> {
  const kennungHash = hashe(kennung);
  const satz = await db.akademieGeraetcode.findFirst({
    where: { userId, eingeloestAm: null },
    orderBy: { erstelltAm: "desc" },
  });
  if (!satz) return { art: "kein_code" };

  const ergebnis = pruefeCode(code, satz, kennungHash, new Date());
  if (ergebnis.art !== "ok") {
    if (ergebnis.art === "falsch") {
      await db.akademieGeraetcode.update({
        where: { id: satz.id },
        data: { versuche: { increment: 1 } },
      });
      return { art: "falsch", verbleibend: Math.max(0, ergebnis.verbleibend) };
    }
    if (ergebnis.art === "verbraucht") return { art: "kein_code" };
    return ergebnis.art === "abgelaufen" ? { art: "abgelaufen" } : { art: "zu_viele" };
  }

  const jetzt = new Date();
  const [, geraet] = await db.$transaction([
    db.akademieGeraetcode.update({ where: { id: satz.id }, data: { eingeloestAm: jetzt } }),
    db.akademieGeraet.update({
      where: { userId_kennungHash: { userId, kennungHash } },
      data: { bestaetigtAm: jetzt, zuletztGesehen: jetzt, entferntAm: null },
    }),
  ]);
  return { art: "ok", geraetId: geraet.id };
}

/**
 * Einen Platz räumen.
 *
 * `vonMir` trennt die eigene Entscheidung von der des Betriebs: Nur die
 * eigene löst die Wechselsperre aus. Eine Erstattung oder ein Eingriff von
 * uns soll den Kunden nicht einen Monat lang festhalten.
 */
export async function entferne({
  userId,
  geraetId,
  vonMir,
}: {
  userId: string;
  geraetId: string;
  vonMir: boolean;
}): Promise<{ ok: boolean; frei_ab?: Date }> {
  if (vonMir) {
    const alle = await db.akademieGeraet.findMany({ where: { userId } });
    const ab = naechsterTauschAb(alle);
    if (ab && ab > new Date()) return { ok: false, frei_ab: ab };
  }
  await db.akademieGeraet.updateMany({
    where: { id: geraetId, userId, entferntAm: null },
    data: { entferntAm: new Date(), entferntVonMir: vonMir },
  });
  await db.akademieWiedergabe.updateMany({
    where: { userId, geraetId, beendetAm: null },
    data: { beendetAm: new Date() },
  });
  return { ok: true };
}

export async function meineGeraete(userId: string) {
  const alle = await db.akademieGeraet.findMany({
    where: { userId },
    orderBy: { zuletztGesehen: "desc" },
  });
  const aktive = alle.filter((g) => !g.entferntAm);
  return {
    aktive,
    plaetze: SLOTS,
    frei: Math.max(0, SLOTS - aktive.length),
    tauschAb: naechsterTauschAb(alle),
  };
}

// ——— Wiedergabe ———

export type Wiedergabeplatz =
  | { art: "ok"; wiedergabeId: string }
  | { art: "besetzt"; seit: Date };

/**
 * Einen Platz zum Abspielen nehmen.
 *
 * Die laufende Zeile ist der ganze Mechanismus: Wer pulst, hält den Platz.
 * Dasselbe Gerät bekommt seine eigene Zeile zurück, damit ein Seitenwechsel
 * nicht wie ein zweiter Zuschauer aussieht.
 */
export async function starteWiedergabe({
  userId,
  geraetId,
  lektionId,
  ip,
}: {
  userId: string;
  geraetId: string | null;
  lektionId?: string | null;
  ip?: string | null;
}): Promise<Wiedergabeplatz> {
  const jetzt = new Date();
  const laufende = await db.akademieWiedergabe.findMany({ where: { userId, beendetAm: null } });

  if (!(await istFreigegeben("eine_wiedergabe"))) {
    const neu = await db.akademieWiedergabe.create({
      data: { userId, geraetId, lektionId: lektionId ?? null, ipPraefix: ipPraefix(ip) },
    });
    return { art: "ok", wiedergabeId: neu.id };
  }

  const platz = pruefeWiedergabe(geraetId, laufende, jetzt);

  if (platz.art === "eigene") {
    await db.akademieWiedergabe.update({
      where: { id: platz.id },
      data: { letzterPuls: jetzt, lektionId: lektionId ?? null },
    });
    return { art: "ok", wiedergabeId: platz.id };
  }
  if (platz.art === "besetzt") {
    // Der Versuch wird vermerkt, nicht verschwiegen: Er ist das Signal, das
    // die Verdachtsliste trägt.
    await db.akademieWiedergabe.create({
      data: {
        userId,
        geraetId,
        lektionId: lektionId ?? null,
        ipPraefix: ipPraefix(ip),
        abgewiesen: true,
        beendetAm: jetzt,
      },
    });
    return { art: "besetzt", seit: platz.seit };
  }

  // Frei: verstummte Zeilen schließen, damit die Tabelle nicht wächst.
  await db.akademieWiedergabe.updateMany({
    where: { userId, beendetAm: null },
    data: { beendetAm: jetzt },
  });
  const neu = await db.akademieWiedergabe.create({
    data: { userId, geraetId, lektionId: lektionId ?? null, ipPraefix: ipPraefix(ip) },
  });
  return { art: "ok", wiedergabeId: neu.id };
}

export async function pulsiere(userId: string, wiedergabeId: string): Promise<boolean> {
  const treffer = await db.akademieWiedergabe.updateMany({
    where: { id: wiedergabeId, userId, beendetAm: null },
    data: { letzterPuls: new Date() },
  });
  return treffer.count > 0;
}

export async function beendeWiedergabe(userId: string, wiedergabeId: string): Promise<void> {
  await db.akademieWiedergabe.updateMany({
    where: { id: wiedergabeId, userId, beendetAm: null },
    data: { beendetAm: new Date() },
  });
}

// ——— Verdacht ———

/**
 * Was für die Verwaltung auffällig aussieht.
 *
 * Sperrt nichts. Die Liste ist dafür da, dass ein Mensch hinschaut.
 */
export async function verdachtsliste(tage = 14) {
  const seit = new Date(Date.now() - tage * 86_400_000);
  const berechtigte = await db.akademieBerechtigung.findMany({
    // Geräte und Wiedergaben gibt es nur bei Kursen.
    where: { widerrufenAm: null, produkt: { art: "kurs" } },
    select: { userId: true, user: { select: { email: true, name: true } } },
    distinct: ["userId"],
  });

  const zeilen = await Promise.all(
    berechtigte.map(async (b) => {
      const [geraete, wiedergaben] = await Promise.all([
        db.akademieGeraet.findMany({ where: { userId: b.userId } }),
        db.akademieWiedergabe.findMany({
          where: { userId: b.userId, begonnenAm: { gte: seit } },
          select: { ipPraefix: true },
        }),
      ]);
      const praefixe = [
        ...geraete.map((g) => g.ipPraefix),
        ...wiedergaben.map((w) => w.ipPraefix),
      ].filter((p): p is string => Boolean(p));
      const wechsel = geraete.filter((g) => g.entferntVonMir && g.entferntAm && g.entferntAm >= seit).length;
      const abgewiesen = await db.akademieWiedergabe.count({
        where: { userId: b.userId, begonnenAm: { gte: seit }, abgewiesen: true },
      });
      const geladen = await db.akademieMedienabruf.findMany({
        where: { userId: b.userId, tag: { gte: tagVon(seit) } },
        select: { bytes: true, groesse: true },
      });
      const vielGeladen = geladen.filter((g) => auffaelligGeladen(g.bytes, g.groesse)).length;
      return {
        userId: b.userId,
        email: b.user.email,
        name: b.user.name,
        geraeteGesehen: geraete.length,
        orte: new Set(praefixe).size,
        wechsel,
        vielGeladen,
        wert: teilungsverdacht({
          ipPraefixe: praefixe,
          geraeteGesehen: geraete.length,
          wechsel,
          abgewieseneWiedergaben: abgewiesen,
          vielGeladen,
        }),
      };
    })
  );

  return zeilen.filter((z) => z.wert > 0).sort((a, b) => b.wert - a.wert);
}
