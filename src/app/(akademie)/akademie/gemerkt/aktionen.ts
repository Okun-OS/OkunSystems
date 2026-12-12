"use server";

import { revalidatePath } from "next/cache";

import { auth } from "@/auth";
import { loescheMerker } from "@/lib/akademie/lektionsdaten";

export async function entferneMerker(formData: FormData) {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const id = String(formData.get("id") ?? "");
  if (!userId || !id) return;
  await loescheMerker(userId, id);
  revalidatePath("/akademie/gemerkt");
}
