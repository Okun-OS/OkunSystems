import Link from "next/link";
import { MailCheck } from "lucide-react";

export const dynamic = "force-dynamic";

/**
 * Nach der Zahlung.
 *
 * Hier wird nichts verbucht: Das macht der Webhook, auch wenn der Browser
 * diese Seite nie erreicht. Ein Redirect ist kein Zahlungsnachweis.
 */
export default function WillkommenSeite() {
  return (
    <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-8 max-w-[520px] mx-auto text-center">
      <MailCheck size={24} className="text-[#00b8ff] mx-auto mb-5" />
      <h1 className="text-xl font-bold text-[#f0f0f0] mb-3">Danke — die Zahlung ist da</h1>
      <p className="text-[#a8b5c6] text-sm leading-relaxed mb-6">
        Wir legen Ihr Konto an und schicken die Zugangsdaten an Ihre E-Mail-Adresse. Das dauert
        meist nur Sekunden. Sollte die Mail nicht ankommen, prüfen Sie den Spam-Ordner oder
        schreiben Sie uns.
      </p>
      <Link
        href="/login?ziel=/akademie"
        className="inline-block bg-[#00b8ff] text-black font-semibold text-sm rounded-lg px-5 py-2.5 hover:bg-[#33c7ff] transition-colors"
      >
        Zur Anmeldung
      </Link>
    </div>
  );
}
