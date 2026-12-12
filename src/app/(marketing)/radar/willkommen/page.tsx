import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";

import { Container } from "@/components/marketing/pieces";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Danke — OKUN Radar", robots: { index: false } };

/**
 * Nach der Zahlung.
 *
 * Hier wird nichts verbucht: Das macht der Webhook, auch wenn der Browser
 * diese Seite nie erreicht. Ein Redirect ist kein Zahlungsnachweis.
 */
export default function RadarWillkommen() {
  return (
    <Container className="py-20 sm:py-28">
      <div className="mx-auto max-w-[540px] rounded-xl border border-[#16304f] bg-[#0c1520] p-8 text-center">
        <MailCheck size={26} className="mx-auto mb-5 text-[#38a9f5]" aria-hidden />
        <h1 className="mb-3 text-2xl font-bold text-[#f4f8fd]">Danke — die Zahlung ist da</h1>
        <p className="mb-6 text-sm leading-relaxed text-[#9fb2c9]">
          Wir legen Ihr Konto an und schicken die Zugangsdaten an Ihre E-Mail-Adresse. Das dauert meist nur Sekunden. Wenn
          Sie bereits ein Konto bei uns haben, ist das Radar dort schon freigeschaltet. Sollte die E-Mail nicht ankommen,
          sehen Sie im Spam-Ordner nach oder schreiben Sie uns.
        </p>
        <Link
          href="/login?ziel=/radar/analysen"
          className="inline-block rounded-lg bg-[#00b8ff] px-5 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-[#33c7ff]"
        >
          Zur Anmeldung
        </Link>
      </div>
    </Container>
  );
}
