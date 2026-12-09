import { createHmac, timingSafeEqual } from "node:crypto";

import { db } from "@/lib/db";
import { emailMoeglich, sendAkademieErinnerung } from "@/lib/email";

import { leseDaten, zeichen } from "./bibliothek";
import { sichtkreis, woSichtbar, type Sichtkreis } from "./bibliothek-dienst";
import { kursprofile } from "./profil-dienst";
import { naechsterStand, sitzung, sollErinnern, verteilung, type Kandidat } from "./wiederholung";
import { istFreigegeben } from "./zugriff";

/**
 * Welche Karten es für dieses Konto gibt.
 *
 * Die Begriffe des Lexikons und die eigens geschriebenen Lernkarten — soweit
 * sichtbar. Hängt eine Karte an einer Lektion, zählt sie erst, wenn die
 * Lektion abgeschlossen ist: Wiederholen lässt sich nur, was man gesehen hat.
 */
async function kandidaten(kreis: Sichtkreis): Promise<Kandidat[]> {
  const [eintraege, fertig] = await Promise.all([
    db.akademieEintrag.findMany({
      where: { ...woSichtbar(kreis), art: { in: ["begriff", "karte"] } },
      orderBy: [{ position: "asc" }, { titel: "asc" }],
      select: { id: true, art: true, titel: true, kurz: true, daten: true, lektionId: true },
    }),
    db.lessonProgress.findMany({ where: { userId: kreis.userId, status: "completed" }, select: { lessonId: true } }),
  ]);
  const gesehen = new Set(fertig.map((f) => f.lessonId));
  return eintraege
    .filter((e) => e.kurz?.trim() && (!e.lektionId || gesehen.has(e.lektionId)))
    .map((e) => {
      const istBegriff = e.art === "begriff";
      const d = leseDaten(istBegriff ? "begriff" : "karte", e.daten);
      return {
        id: e.id,
        art: istBegriff ? ("begriff" as const) : ("karte" as const),
        // Bei einem Begriff ist die Frage, was er bedeutet.
        frage: istBegriff ? `Was bedeutet „${e.titel}“?` : e.titel,
        antwort: e.kurz as string,
        erklaerung: istBegriff ? zeichen(d, "beispiel") : zeichen(d, "erklaerung"),
      };
    });
}

export async function wiederholungsstand(kreis: Sichtkreis) {
  const [karten, staende] = await Promise.all([
    kandidaten(kreis),
    db.akademieKarte.findMany({
      where: { userId: kreis.userId },
      select: { eintragId: true, fach: true, faelligAm: true, createdAt: true },
    }),
  ]);
  const bekannt = new Set(karten.map((k) => k.id));
  const eigene = staende.filter((s) => bekannt.has(s.eintragId));
  const naechste = eigene.filter((s) => s.faelligAm.getTime() > Date.now()).sort((a, b) => a.faelligAm.getTime() - b.faelligAm.getTime())[0];
  return {
    ...sitzung(karten, staende),
    faecher: verteilung(eigene, karten.length),
    naechsteAm: naechste?.faelligAm ?? null,
  };
}

/**
 * Wie viele Karten jetzt dran sind — für das Dashboard und die Erinnerung.
 *
 * `jetzt` zählt, was die nächste Sitzung zeigt, also auch neue Karten.
 * `faellig` zählt nur, was jemand schon einmal gesehen hat und was wieder
 * dran ist — nur daran erinnert die Academy.
 */
export async function faelligeKarten(kreis: Sichtkreis): Promise<{ jetzt: number; faellig: number; gesamt: number }> {
  const stand = await wiederholungsstand(kreis);
  return { jetzt: stand.karten.length, faellig: stand.faellig, gesamt: stand.gesamt };
}

/** Eine Karte beantworten: gewusst oder nicht. */
export async function beantworteKarte(kreis: Sichtkreis, eintragId: string, gewusst: boolean): Promise<boolean> {
  // Nur Karten, die es für dieses Konto gibt.
  if (!(await kandidaten(kreis)).some((k) => k.id === eintragId)) return false;
  const vorher = await db.akademieKarte.findUnique({
    where: { userId_eintragId: { userId: kreis.userId, eintragId } },
    select: { fach: true, faelligAm: true },
  });
  const jetzt = new Date();
  const stand = naechsterStand(vorher?.fach ?? 0, gewusst, jetzt, !vorher || vorher.faelligAm.getTime() <= jetzt.getTime());
  await db.akademieKarte.upsert({
    where: { userId_eintragId: { userId: kreis.userId, eintragId } },
    update: { ...stand, ...(gewusst ? { gewusst: { increment: 1 } } : { verfehlt: { increment: 1 } }) },
    create: { userId: kreis.userId, eintragId, ...stand, gewusst: gewusst ? 1 : 0, verfehlt: gewusst ? 0 : 1 },
  });
  return true;
}

// ——— Erinnerungen ———

/**
 * Das Zeichen unter dem Abmeldelink.
 *
 * Wer eine Erinnerung bekommt, soll sie mit einem Klick abstellen können —
 * ohne sich anzumelden. Der Link trägt deshalb die Kontokennung und ein
 * Zeichen, das nur der Server bilden kann. Es öffnet nichts als diesen
 * einen Schalter.
 */
export function abmeldezeichen(userId: string, geheimnis: string): string {
  return createHmac("sha256", geheimnis).update(`akademie-erinnerung-aus:${userId}`).digest("base64url");
}

function geheimnis(): string | null {
  const g = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || "";
  return g.length >= 16 ? g : null;
}

/** Der Abmeldelink für ein Konto — oder nichts, wenn der Server kein Geheimnis hat. */
export function abmeldelink(userId: string): string | null {
  const g = geheimnis();
  if (!g) return null;
  const basis = (process.env.NEXTAUTH_URL ?? "https://okun-systems.com").replace(/\/$/, "");
  return `${basis}/api/akademie/erinnerungen/abmelden?u=${encodeURIComponent(userId)}&z=${abmeldezeichen(userId, g)}`;
}

export function abmeldungGueltig(userId: string, zeichen: string): boolean {
  const g = geheimnis();
  if (!g || !userId || !zeichen) return false;
  const erwartet = Buffer.from(abmeldezeichen(userId, g));
  const geschickt = Buffer.from(zeichen);
  return erwartet.length === geschickt.length && timingSafeEqual(erwartet, geschickt);
}

/** Die Erinnerungen für ein Konto abstellen. Stimmt auch, wenn sie schon aus waren. */
export async function stelleErinnerungenAb(userId: string): Promise<void> {
  await db.akademieEinstellung.updateMany({ where: { userId }, data: { erinnerungen: false } });
}

export type Erinnerungslauf = {
  geprueft: number;
  faellig: { email: string; schritt: string | null; karten: number }[];
  gesendet: number;
  hinweis: string | null;
};

/**
 * Die fälligen Erinnerungen verschicken.
 *
 * Für jede Person, die es sich gewünscht hat: Ist eine Woche ohne Lernen
 * vergangen, gibt es noch etwas zu tun, und liegt die letzte Erinnerung
 * lang genug zurück? Dann eine kurze Nachricht mit dem nächsten Schritt.
 *
 * `probe` zeigt, wer eine bekäme, ohne etwas zu verschicken oder zu
 * vermerken.
 */
export async function verschickeErinnerungen({ probe = false, jetzt = new Date() }: { probe?: boolean; jetzt?: Date } = {}): Promise<Erinnerungslauf> {
  if (!(await istFreigegeben("erinnerungen"))) {
    return { geprueft: 0, faellig: [], gesendet: 0, hinweis: "Der Schalter für Lernerinnerungen ist aus." };
  }
  const gewuenscht = await db.akademieEinstellung.findMany({
    where: { erinnerungen: true },
    select: { userId: true, erinnertAm: true, user: { select: { email: true, name: true } } },
    take: 500,
  });

  const lauf: Erinnerungslauf = { geprueft: gewuenscht.length, faellig: [], gesendet: 0, hinweis: null };
  if (!probe && !emailMoeglich()) lauf.hinweis = "Der E-Mail-Versand ist nicht eingerichtet — es wurde nichts verschickt.";

  for (const e of gewuenscht) {
    const kreis = await sichtkreis(e.userId);
    // Wer keinen gültigen Zugang mehr hat, bekommt keine Post von der Academy.
    if (!kreis) continue;
    const [lektion, versuch, karte, profile, karten] = await Promise.all([
      db.lessonProgress.findFirst({ where: { userId: e.userId }, orderBy: { updatedAt: "desc" }, select: { updatedAt: true } }),
      db.akademieVersuch.findFirst({ where: { userId: e.userId }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
      db.akademieKarte.findFirst({ where: { userId: e.userId }, orderBy: { updatedAt: "desc" }, select: { updatedAt: true } }),
      kursprofile(e.userId),
      faelligeKarten(kreis),
    ]);
    const zeiten = [lektion?.updatedAt, versuch?.createdAt, karte?.updatedAt].filter((d): d is Date => Boolean(d));
    const zuletztGelernt = zeiten.length > 0 ? new Date(Math.max(...zeiten.map((d) => d.getTime()))) : null;
    const schritte = profile.flatMap((p) => p.schritte);

    if (!sollErinnern({ gewuenscht: true, zuletztGelernt, zuletztErinnert: e.erinnertAm, offeneSchritte: schritte.length, faelligeKarten: karten.faellig, jetzt })) continue;

    lauf.faellig.push({ email: e.user.email, schritt: schritte[0]?.titel ?? null, karten: karten.faellig });
    if (probe || !emailMoeglich()) continue;
    try {
      await sendAkademieErinnerung({
        toEmail: e.user.email,
        toName: e.user.name,
        schritt: schritte[0] ? { titel: schritte[0].titel, minuten: schritte[0].minuten } : null,
        karten: karten.faellig,
        abmelden: abmeldelink(e.userId),
      });
      // Erst vermerken, wenn die Nachricht draußen ist — sonst bliebe sie für eine Woche aus, ohne je angekommen zu sein.
      await db.akademieEinstellung.update({ where: { userId: e.userId }, data: { erinnertAm: jetzt } });
      lauf.gesendet++;
    } catch (fehler) {
      console.error("[akademie] Erinnerung nicht verschickt:", fehler);
    }
  }
  return lauf;
}
