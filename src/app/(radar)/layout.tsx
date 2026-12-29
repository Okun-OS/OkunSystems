import Link from "next/link";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { hatAkademie } from "@/lib/akademie/zugriff";
import { hatRadar } from "@/lib/radar/selbst-dienst";
import { RadarMarke } from "@/components/radar/radar-marke";

import { Abmelden } from "./Abmelden";

export const dynamic = "force-dynamic";

/**
 * Der Rahmen für das Radar zur Selbstanalyse.
 *
 * Ein eigener, schmaler Rahmen und nicht der des Portals oder der Academy:
 * Wer nur das Radar gekauft hat, soll keine Menüpunkte sehen, die ihm nicht
 * gehören. Wer mehr hat — ein Kundenportal, einen Kurs —, findet den Weg
 * dorthin in der Kopfzeile.
 *
 * Zugang hat, wer das Radar gekauft oder von der Verwaltung bekommen hat.
 * Die Verwaltung selbst kommt ohne Kauf hinein, um das Werkzeug zu prüfen.
 */
export default async function RadarLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id) redirect("/login?ziel=/radar/analysen");

  const [konto, radar, akademie] = await Promise.all([
    db.user.findUnique({ where: { id: user.id }, select: { name: true, role: true, companyId: true } }),
    hatRadar(user.id),
    hatAkademie(user.id),
  ]);
  if (!konto) redirect("/login");
  const istAdmin = konto.role === "ADMIN";
  if (!radar && !istAdmin) redirect("/radar");

  const zurueck = istAdmin
    ? { href: "/admin/akademie/radar", label: "Verwaltung" }
    : konto.companyId
      ? { href: "/dashboard", label: "Kundenportal" }
      : akademie
        ? { href: "/akademie", label: "Academy" }
        : null;

  return (
    <div className="flex min-h-screen flex-col bg-[#080c14]">
      <header className="sticky top-0 z-20 border-b border-[#12203a] bg-[#080c14]/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-[1180px] items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/radar/analysen" className="flex items-center gap-2.5">
            <RadarMarke className="h-9 w-9" wellen={false} sweep={false} />
            <span className="font-semibold tracking-tight text-[#f0f0f0]">
              OKUN <span className="text-[#00b8ff]">Radar</span>
            </span>
          </Link>
          <nav aria-label="Konto" className="flex items-center gap-5 text-[13px]">
            <Link href="/radar/analysen" className="text-[#c9d4e4] hover:text-[#f4f8fd]">
              Meine Analysen
            </Link>
            {zurueck && (
              <Link href={zurueck.href} className="hidden text-[#c9d4e4] hover:text-[#f4f8fd] sm:inline">
                {zurueck.label}
              </Link>
            )}
            <Abmelden />
          </nav>
        </div>
        {istAdmin && !radar && (
          <p className="border-t border-[#3d2a0a] bg-[#1a1208] px-5 py-1.5 text-center text-[11.5px] text-[#f5c26b]">
            Vorschau der Verwaltung — Sie sehen das Radar, ohne es gekauft zu haben.
          </p>
        )}
      </header>
      <main className="mx-auto w-full max-w-[1180px] flex-1 px-5 py-8 sm:px-8 lg:py-10">{children}</main>
      <footer className="border-t border-[#12203a] px-5 py-5 sm:px-8">
        <div className="mx-auto flex w-full max-w-[1180px] flex-wrap items-center gap-x-6 gap-y-2">
          <Link href="/impressum" className="text-xs text-[#8b9bb0] hover:text-[#c9d4e4]">
            Impressum
          </Link>
          <Link href="/datenschutz" className="text-xs text-[#8b9bb0] hover:text-[#c9d4e4]">
            Datenschutz
          </Link>
        </div>
      </footer>
    </div>
  );
}
