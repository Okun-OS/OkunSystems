"use server";

import { revalidatePath } from "next/cache";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { darfLektion } from "@/lib/akademie/zugriff";

/**
 * Eine Text- oder PDF-Lektion als gelesen abschließen.
 *
 * Bei einem Video misst der Abspieler, wie weit jemand gekommen ist. Bei
 * einem Text gibt es nichts zu messen — hier zählt das Wort des Lernenden.
 */
export async function schliesseLektionAb(formData: FormData) {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const lektionId = String(formData.get("lektionId") ?? "");
  if (!userId || !lektionId || !(await darfLektion(userId, lektionId))) return;

  const jetzt = new Date();
  await db.lessonProgress.upsert({
    where: { userId_lessonId: { userId, lessonId: lektionId } },
    update: { status: "completed", progressPct: 100, completedAt: jetzt },
    create: {
      userId,
      lessonId: lektionId,
      status: "completed",
      progressPct: 100,
      startedAt: jetzt,
      completedAt: jetzt,
    },
  });
  revalidatePath(`/akademie/lektion/${lektionId}`);
  revalidatePath("/akademie");
}
