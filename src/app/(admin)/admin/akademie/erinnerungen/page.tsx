import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BellRing, CheckCircle2, CircleAlert } from "lucide-react";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { ERINNERUNG_ABSTAND_TAGE, ERINNERUNG_BIS_TAGE, ERINNERUNG_NACH_TAGEN } from "@/lib/akademie/wiederholung";
import { istFreigegeben } from "@/lib/akademie/zugriff";
import { emailMoeglich } from "@/lib/email";

import { lauf } from "./actions";
import { Lauf } from "./Lauf";

export const dynamic = "force-dynamic";

const karte = "bg-[#0c1520] border border-[#1a2840] rounded-xl p-6";

/**
 * Lernerinnerungen.
 *
 * Was eingerichtet sein muss, damit sie von selbst laufen — und ein Knopf,
 * um zu sehen, wen ein Lauf jetzt träfe.
 */
export default async function Erinnerungen() {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");

  const [schalter, gewuenscht, zuletzt] = await Promise.all([
    istFreigegeben("erinnerungen"),
    db.akademieEinstellung.count({ where: { erinnerungen: true } }),
    db.akademieEinstellung.findFirst({ where: { erinnertAm: { not: null } }, orderBy: { erinnertAm: "desc" }, select: { erinnertAm: true } }),
  ]);
  const versand = emailMoeglich();
  const zeitplan = (process.env.CRON_SECRET ?? "").length >= 16;

  const punkte = [
    {
      ok: schalter,
      titel: "Schalter „Lernerinnerungen“",
      text: schalter
        ? "An. Lernende sehen die Einstellung und können sich Erinnerungen wünschen."
        : "Aus. Lernende sehen die Einstellung nicht, und es wird nichts verschickt. Einschalten unter Academy → Freigaben.",
    },
    {
      ok: versand,
      titel: "E-Mail-Versand",
      text: versand
        ? "Eingerichtet."
        : "Nicht eingerichtet: Es fehlt der Schlüssel des Versanddienstes (RESEND_API_KEY) in der Umgebung des Servers. Ohne ihn verschickt die Anwendung keine Nachricht.",
    },
    {
      ok: zeitplan,
      titel: "Täglicher Zeitplan",
      text: zeitplan
        ? "Das Geheimnis für den Zeitplan ist gesetzt. Der Zeitplan ruft einmal am Tag die Adresse /api/akademie/erinnerungen auf (POST, Kopfzeile x-cron-secret)."
        : "Kein Geheimnis gesetzt (CRON_SECRET, mindestens 16 Zeichen): Von außen nimmt die Adresse nichts an. Bis dahin laufen Erinnerungen nur, wenn sie hier von Hand angestoßen werden.",
    },
  ];

  return (
    <div className="max-w-[760px] mx-auto">
      <Link href="/admin/akademie" className="text-[#5b6b7f] hover:text-[#c9d4e4] text-xs flex items-center gap-1 mb-6">
        <ArrowLeft size={14} /> Academy
      </Link>
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <BellRing size={18} className="text-[#00b8ff]" />
          <h1 className="text-2xl font-bold text-[#f0f0f0]">Lernerinnerungen</h1>
        </div>
        <p className="text-[#888] text-sm leading-relaxed">
          Eine kurze Nachricht mit dem nächsten Schritt — nur an Lernende, die sie in ihren Einstellungen
          eingeschaltet haben. Frühestens nach {ERINNERUNG_NACH_TAGEN} Tagen ohne Lernen, höchstens alle{" "}
          {ERINNERUNG_ABSTAND_TAGE} Tage, und nach {ERINNERUNG_BIS_TAGE} Tagen ohne Besuch nicht mehr. Jede Nachricht
          trägt einen Link, der die Erinnerungen ohne Anmeldung abstellt.
        </p>
      </div>

      <div className={`${karte} mb-6`}>
        <h2 className="text-[#f0f0f0] font-semibold text-sm mb-4">Was dafür eingerichtet sein muss</h2>
        <ul className="space-y-3.5">
          {punkte.map((p) => (
            <li key={p.titel} className="flex items-start gap-3">
              {p.ok ? (
                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#3ddc97]" />
              ) : (
                <CircleAlert size={16} className="mt-0.5 shrink-0 text-[#f5a524]" />
              )}
              <span>
                <span className="block text-sm text-[#c9d4e4]">{p.titel}</span>
                <span className="block text-[12px] leading-relaxed text-[#8a9bb0]">{p.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className={karte}>
        <h2 className="text-[#f0f0f0] font-semibold text-sm mb-1">Ein Lauf von Hand</h2>
        <p className="text-[12px] leading-relaxed text-[#8a9bb0] mb-4">
          {gewuenscht === 0
            ? "Noch hat sich niemand Erinnerungen gewünscht."
            : `${gewuenscht} ${gewuenscht === 1 ? "Konto wünscht" : "Konten wünschen"} sich Erinnerungen.`}{" "}
          {zuletzt?.erinnertAm
            ? `Zuletzt verschickt am ${zuletzt.erinnertAm.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" })}.`
            : "Bisher wurde keine verschickt."}{" "}
          Der Probelauf verschickt nichts.
        </p>
        <Lauf starte={lauf} versandMoeglich={versand && schalter} />
      </div>
    </div>
  );
}
