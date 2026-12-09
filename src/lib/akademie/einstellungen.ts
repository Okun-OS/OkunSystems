import { db } from "@/lib/db";

export type Einstellungen = {
  animationen: boolean;
  erinnerungen: boolean;
  /** Der Käufer des Sitzes darf den Lernfortschritt sehen. */
  fortschrittTeilen: boolean;
};

const STANDARD: Einstellungen = { animationen: true, erinnerungen: false, fortschrittTeilen: false };

/**
 * Die persönlichen Einstellungen.
 *
 * Ohne Zeile gilt der Standard — niemand muss erst etwas speichern, damit
 * die Academy funktioniert.
 */
export async function einstellungenVon(userId: string): Promise<Einstellungen> {
  const zeile = await db.akademieEinstellung.findUnique({ where: { userId } });
  return zeile
    ? { animationen: zeile.animationen, erinnerungen: zeile.erinnerungen, fortschrittTeilen: zeile.fortschrittTeilen }
    : STANDARD;
}

export async function speichereEinstellungen(
  userId: string,
  teil: Partial<Einstellungen>
): Promise<void> {
  await db.akademieEinstellung.upsert({
    where: { userId },
    update: teil,
    create: { userId, ...STANDARD, ...teil },
  });
}
