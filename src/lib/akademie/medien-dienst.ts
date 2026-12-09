import { db } from "@/lib/db";

import { GERAET_COOKIE } from "./geraete-dienst";
import { ladegrenzeErreicht, tagVon } from "./medien";
import { hashe, pruefeWiedergabe } from "./zugang";
import { istAktiv } from "./freigaben";
import { abgeschaltete, darfLektion } from "./zugriff";

export { GERAET_COOKIE };

export type Videoabruf =
  | { art: "ok"; r2Key: string; minuten: number | null; strikt: boolean; zaehlen: boolean }
  | { art: "nein"; status: number; text: string; seit?: string };

/**
 * Darf dieses Konto dieses Video jetzt laden?
 *
 * Geprüft wird bei jedem Abruf, nicht einmal beim Öffnen der Seite: die
 * Berechtigung, das angemeldete Gerät, und dass kein anderes Gerät gerade
 * spielt. Wer verwaltet, sieht alles — er muss prüfen können, was er
 * hochgeladen hat.
 */
export async function pruefeVideoabruf({
  userId,
  verwaltet,
  lektionId,
  kennung,
}: {
  userId: string;
  verwaltet: boolean;
  lektionId: string;
  kennung: string | undefined;
}): Promise<Videoabruf> {
  const lektion = await db.learningLesson.findUnique({
    where: { id: lektionId },
    select: { r2Key: true, contentType: true, estimatedMinutes: true },
  });
  if (!lektion?.r2Key || lektion.contentType === "pdf" || lektion.contentType === "text") {
    return { art: "nein", status: 404, text: "Kein Video vorhanden" };
  }
  // Die Schalter einmal lesen: Ein Browser fragt ein Video in vielen Stücken ab.
  const aus = await abgeschaltete();
  const strikt = istAktiv("medien_ueber_server", aus);
  const ok = { art: "ok" as const, r2Key: lektion.r2Key, minuten: lektion.estimatedMinutes, strikt };
  if (verwaltet) return { ...ok, zaehlen: false };

  if (!(await darfLektion(userId, lektionId))) return { art: "nein", status: 403, text: "Kein Zugang zu dieser Lektion" };

  let geraetId: string | null = null;
  if (istAktiv("geraetebindung", aus)) {
    const geraet = kennung
      ? await db.akademieGeraet.findUnique({
          where: { userId_kennungHash: { userId, kennungHash: hashe(kennung) } },
          select: { id: true, entferntAm: true },
        })
      : null;
    if (!geraet || geraet.entferntAm) return { art: "nein", status: 403, text: "Dieses Gerät ist nicht angemeldet" };
    geraetId = geraet.id;
  }

  if (istAktiv("eine_wiedergabe", aus)) {
    const laufende = await db.akademieWiedergabe.findMany({ where: { userId, beendetAm: null } });
    const platz = pruefeWiedergabe(geraetId, laufende);
    // „Frei" geht durch: Ein Puls, der kurz ausgesetzt hat, soll kein Video abreißen.
    if (platz.art === "besetzt") {
      return { art: "nein", status: 409, text: "Auf einem anderen Gerät läuft gerade eine Wiedergabe", seit: platz.seit.toISOString() };
    }
  }

  if (strikt) {
    const heute = await db.akademieMedienabruf.findUnique({
      where: { userId_lektionId_tag: { userId, lektionId, tag: tagVon() } },
      select: { bytes: true, groesse: true },
    });
    if (heute && ladegrenzeErreicht(heute.bytes, heute.groesse)) {
      return { art: "nein", status: 429, text: "Diese Lektion wurde heute sehr oft geladen. Morgen steht sie wieder bereit." };
    }
  }
  return { ...ok, zaehlen: true };
}

/** Einen Abruf festhalten: dass es ihn gab, und — wo bekannt — wie viel ausgeliefert wurde. */
export async function zaehleAbruf(userId: string, lektionId: string, bytes: number, groesse: bigint | null): Promise<void> {
  const tag = tagVon();
  await db.akademieMedienabruf
    .upsert({
      where: { userId_lektionId_tag: { userId, lektionId, tag } },
      update: { abrufe: { increment: 1 }, bytes: { increment: BigInt(bytes) }, ...(groesse ? { groesse } : {}) },
      create: { userId, lektionId, tag, abrufe: 1, bytes: BigInt(bytes), groesse },
    })
    .catch((fehler) => console.error("[akademie] Medienabruf nicht gezählt:", fehler));
}
