"use server";

import { auth } from "@/auth";
import { merkeGefeiert } from "@/lib/akademie/errungenschaften-dienst";

/** Diese Würdigungen sind gezeigt worden und gehen nicht noch einmal auf. */
export async function wuerdigungGezeigt(schluessel: string[]): Promise<void> {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  // Eine leere Liste ist erlaubt: Sie heißt „abgeglichen, nichts erreicht".
  if (!userId || !Array.isArray(schluessel)) return;
  await merkeGefeiert(userId, schluessel);
}
