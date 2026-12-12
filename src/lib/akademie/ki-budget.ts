import { db } from "@/lib/db";
import { kostenEuro, type Verbrauch } from "@/lib/strategy-guide/model";

/**
 * Was KI in der Academy kosten darf.
 *
 * Jede Funktion, die ein Modell aufruft, kostet bei jedem Aufruf Geld — und
 * ein Kurs wird einmal bezahlt. Ohne Grenze trägt der Betrieb ein Risiko,
 * das mit jedem aktiven Lernenden wächst. Darum drei Dinge zusammen:
 *
 *  1. Eine Tagesgrenze je Person und Zweck. Großzügig genug für ehrliches
 *     Lernen, eng genug, dass niemand die Academy als Gratis-Zugang zu einem
 *     Sprachmodell benutzt.
 *  2. Ein Protokoll jedes Aufrufs mit Verbrauch — daraus liest die
 *     Verwaltung, was es im Monat wirklich kostet.
 *  3. Schalter: Was über die Übungen hinausgeht, ist aus, bis es jemand
 *     einschaltet.
 */

export const KI_ZWECKE = ["uebung", "tutor", "playground"] as const;
export type KiZweck = (typeof KI_ZWECKE)[number];

/** Aufrufe je Person und Tag. */
export const TAGESGRENZE: Record<KiZweck, number> = {
  uebung: 40,
  tutor: 25,
  playground: 15,
};

export type Budgetstand = {
  erlaubt: boolean;
  grenze: number;
  verbraucht: number;
  rest: number;
};

/** Reine Rechnung: Wie steht es nach so vielen Aufrufen heute? */
export function budgetstand(zweck: KiZweck, heute: number): Budgetstand {
  const grenze = TAGESGRENZE[zweck];
  const verbraucht = Math.max(0, heute);
  return {
    erlaubt: verbraucht < grenze,
    grenze,
    verbraucht,
    rest: Math.max(0, grenze - verbraucht),
  };
}

function mitternacht(jetzt: Date = new Date()): Date {
  const t = new Date(jetzt);
  t.setHours(0, 0, 0, 0);
  return t;
}

export async function kiBudget(userId: string, zweck: KiZweck): Promise<Budgetstand> {
  const heute = await db.akademieKiNutzung.count({
    where: { userId, zweck, createdAt: { gte: mitternacht() } },
  });
  return budgetstand(zweck, heute);
}

/**
 * Einen Aufruf vermerken.
 *
 * Auch der gescheiterte zählt: Er hat das Modell erreicht oder es versucht,
 * und eine Grenze, die nur Erfolge zählt, lässt sich mit Fehlern umgehen.
 */
export async function protokolliereKi(
  userId: string,
  zweck: KiZweck,
  verbrauch: readonly Verbrauch[] = []
): Promise<void> {
  await db.akademieKiNutzung.create({
    data: {
      userId,
      zweck,
      eingabe: verbrauch.reduce((s, v) => s + v.eingabe + v.ausCache + v.inCache, 0),
      ausgabe: verbrauch.reduce((s, v) => s + v.ausgabe, 0),
    },
  });
}

export type Kostenbild = {
  aufrufe: number;
  euro: number;
  jeZweck: { zweck: string; aufrufe: number; euro: number }[];
  jePerson: { userId: string; name: string | null; email: string; aufrufe: number; euro: number }[];
};

/** Was die KI in den letzten `tage` Tagen gekostet hat — für die Verwaltung. */
export async function kiKosten(tage = 30): Promise<Kostenbild> {
  const seit = new Date(Date.now() - tage * 86_400_000);
  const zeilen = await db.akademieKiNutzung.findMany({
    where: { createdAt: { gte: seit } },
    select: {
      userId: true,
      zweck: true,
      eingabe: true,
      ausgabe: true,
      user: { select: { name: true, email: true } },
    },
  });

  const euroVon = (eingabe: number, ausgabe: number) =>
    kostenEuro([{ label: "", eingabe, ausgabe, ausCache: 0, inCache: 0, sekunden: 0 }]);

  const zwecke = new Map<string, { aufrufe: number; eingabe: number; ausgabe: number }>();
  const personen = new Map<
    string,
    { name: string | null; email: string; aufrufe: number; eingabe: number; ausgabe: number }
  >();
  for (const z of zeilen) {
    const zw = zwecke.get(z.zweck) ?? { aufrufe: 0, eingabe: 0, ausgabe: 0 };
    zw.aufrufe += 1;
    zw.eingabe += z.eingabe;
    zw.ausgabe += z.ausgabe;
    zwecke.set(z.zweck, zw);

    const p =
      personen.get(z.userId) ??
      { name: z.user.name, email: z.user.email, aufrufe: 0, eingabe: 0, ausgabe: 0 };
    p.aufrufe += 1;
    p.eingabe += z.eingabe;
    p.ausgabe += z.ausgabe;
    personen.set(z.userId, p);
  }

  const gesamtEin = zeilen.reduce((s, z) => s + z.eingabe, 0);
  const gesamtAus = zeilen.reduce((s, z) => s + z.ausgabe, 0);

  return {
    aufrufe: zeilen.length,
    euro: euroVon(gesamtEin, gesamtAus),
    jeZweck: [...zwecke.entries()]
      .map(([zweck, v]) => ({ zweck, aufrufe: v.aufrufe, euro: euroVon(v.eingabe, v.ausgabe) }))
      .sort((a, b) => b.euro - a.euro),
    jePerson: [...personen.entries()]
      .map(([userId, v]) => ({
        userId,
        name: v.name,
        email: v.email,
        aufrufe: v.aufrufe,
        euro: euroVon(v.eingabe, v.ausgabe),
      }))
      .sort((a, b) => b.euro - a.euro)
      .slice(0, 15),
  };
}
