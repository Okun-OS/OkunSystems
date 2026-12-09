"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { beendeLauf, starteLauf } from "@/lib/akademie/pruefung";

async function werBinIch(): Promise<string> {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) redirect("/login?ziel=/akademie/pruefung");
  return user.id;
}

export async function beginne(formData: FormData) {
  const userId = await werBinIch();
  const pruefungId = String(formData.get("pruefungId") ?? "");
  if (!pruefungId) return;
  const start = await starteLauf(userId, pruefungId);
  if (start.art === "ok") redirect(`/akademie/pruefung/${start.laufId}`);
  redirect(`/akademie/pruefung?fehler=${start.art}`);
}

export async function schliesseAb(formData: FormData) {
  const userId = await werBinIch();
  const laufId = String(formData.get("laufId") ?? "");
  if (!laufId) return;
  await beendeLauf(userId, laufId);
  revalidatePath(`/akademie/pruefung/${laufId}`);
}
