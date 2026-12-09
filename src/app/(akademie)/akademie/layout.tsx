import Link from "next/link";
import { FileCheck, GraduationCap, Monitor, Trophy, Users } from "lucide-react";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { pruefungsstand } from "@/lib/akademie/pruefung";

import { Abmelden } from "./Abmelden";

/**
 * Die Academy hat ihren eigenen Rahmen.
 *
 * Nicht die Portal-Seitenleiste: Wer nur einen Kurs gekauft hat, soll nicht
 * Menüpunkte für Blueprint, Projekte und Rechnungen sehen, die ihn nichts
 * angehen.
 */
export default async function AkademieLayout({ children }: { children: React.ReactNode }) {
  // Die Kaufseite liegt im selben Rahmen, hat aber keinen Besitzer: Wer
  // nicht angemeldet ist, soll keine Menüpunkte für fremde Geräte sehen.
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id ?? null;
  const angemeldet = Boolean(userId);
  // Der Punkt steht nur da, wenn es etwas zu verteilen gibt.
  const mitSitzen = userId
    ? (await db.akademieKauf.count({
        where: { userId, zustand: "bezahlt", sitze: { gt: 1 } },
      })) > 0
    : false;
  // Die Prüfung steht nur da, wenn es für ihn eine gibt — ein Menüpunkt, der
  // auf „nichts eingerichtet" führt, ist kein Hinweis, sondern ein
  // Versprechen, das die Seite nicht hält.
  const mitPruefung = userId ? (await pruefungsstand(userId)).length > 0 : false;

  return (
    <div className="min-h-screen bg-[#080c14] flex flex-col">
      <header className="border-b border-[#12203a] sticky top-0 z-20 bg-[#080c14]/95 backdrop-blur">
        <div className="max-w-[1100px] mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/akademie" className="flex items-center gap-2.5 group">
            <GraduationCap size={20} className="text-[#00b8ff]" />
            <span className="text-[#f0f0f0] font-semibold tracking-tight">
              OKUN <span className="text-[#00b8ff]">Academy</span>
            </span>
          </Link>
          {angemeldet && (
            <nav className="flex items-center gap-6">
              {mitPruefung && (
                <Link
                  href="/akademie/pruefung"
                  className="text-xs text-[#8b9bb0] hover:text-[#f0f0f0] transition-colors flex items-center gap-1.5"
                >
                  <FileCheck size={13} /> Prüfung
                </Link>
              )}
              <Link
                href="/akademie/koennen"
                className="text-xs text-[#8b9bb0] hover:text-[#f0f0f0] transition-colors flex items-center gap-1.5"
              >
                <Trophy size={13} /> Können
              </Link>
              {mitSitzen && (
                <Link
                  href="/akademie/sitze"
                  className="text-xs text-[#8b9bb0] hover:text-[#f0f0f0] transition-colors flex items-center gap-1.5"
                >
                  <Users size={13} /> Sitze
                </Link>
              )}
              <Link
                href="/akademie/geraete"
                className="text-xs text-[#8b9bb0] hover:text-[#f0f0f0] transition-colors flex items-center gap-1.5"
              >
                <Monitor size={13} /> Meine Geräte
              </Link>
              <Abmelden />
            </nav>
          )}
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1100px] mx-auto px-6 py-10">{children}</main>

      <footer className="border-t border-[#12203a] px-6 py-5">
        <div className="max-w-[1100px] mx-auto flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link href="/impressum" className="text-xs text-[#5b6b7f] hover:text-[#c9d4e4]">
            Impressum
          </Link>
          <Link href="/datenschutz" className="text-xs text-[#5b6b7f] hover:text-[#c9d4e4]">
            Datenschutz
          </Link>
        </div>
      </footer>
    </div>
  );
}
