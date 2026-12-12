import { redirect } from "next/navigation";
import { MailCheck } from "lucide-react";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { CODE_GUELTIG_MINUTEN } from "@/lib/akademie/zugang";

import { bestaetigeGeraet, sendeCodeNeu } from "../aktionen";

export const dynamic = "force-dynamic";

const GRUENDE: Record<string, string> = {
  falsch: "Der Code stimmt nicht. Bitte prüfen Sie die Ziffern.",
  abgelaufen: "Der Code ist abgelaufen. Lassen Sie sich einen neuen schicken.",
  zu_viele: "Zu viele Versuche. Lassen Sie sich einen neuen Code schicken.",
  kein_code: "Es liegt kein offener Code vor. Lassen Sie sich einen neuen schicken.",
};

export default async function BestaetigenSeite({
  searchParams,
}: {
  searchParams: Promise<{ fehler?: string; gesendet?: string }>;
}) {
  const session = await auth();
  const user = session?.user as { id?: string; email?: string } | undefined;
  if (!user?.id) redirect("/login?ziel=/akademie");

  const { fehler, gesendet } = await searchParams;
  const konto = await db.user.findUnique({
    where: { id: user.id },
    select: { email: true },
  });

  return (
    <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-6 max-w-[480px] mx-auto">
      <MailCheck size={22} className="text-[#00b8ff] mb-4" />
      <h1 className="text-lg font-semibold text-[#f0f0f0] mb-2">Code eingeben</h1>
      <p className="text-[#888] text-sm leading-relaxed mb-6">
        Wir haben einen sechsstelligen Code an{" "}
        <strong className="text-[#c9d4e4]">{konto?.email}</strong> geschickt. Er gilt{" "}
        {CODE_GUELTIG_MINUTEN} Minuten und nur für dieses Gerät.
      </p>

      {gesendet && (
        <p className="text-[#4ade80] text-xs mb-4">Ein neuer Code ist unterwegs.</p>
      )}
      {fehler && GRUENDE[fehler] && (
        <p className="text-[#ff6b6b] text-xs mb-4">{GRUENDE[fehler]}</p>
      )}

      <form action={bestaetigeGeraet} className="mb-5">
        <input
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          placeholder="123456"
          required
          className="w-full bg-[#080c14] border border-[#1a2840] rounded-lg px-4 py-3 text-center text-2xl tracking-[0.5em] text-[#f0f0f0] placeholder-[#2a3a4f] focus:border-[#00b8ff] focus:outline-none"
        />
        <button
          type="submit"
          className="w-full mt-4 bg-[#00b8ff] text-black font-semibold text-sm rounded-lg px-5 py-2.5 hover:bg-[#33c7ff] transition-colors"
        >
          Gerät bestätigen
        </button>
      </form>

      <form action={sendeCodeNeu}>
        <button type="submit" className="text-xs text-[#7b8da5] hover:text-[#c9d4e4]">
          Neuen Code schicken
        </button>
      </form>
    </div>
  );
}
