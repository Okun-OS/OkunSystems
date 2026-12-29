"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { MarketingLogo } from "./marketing-logo";
import { PrimaryButton, Container } from "./pieces";
import { BOOKING_URL } from "@/lib/marketing/company";

const NAV = [
  { href: "/", label: "Startseite" },
  { href: "/leistungen", label: "Leistungen" },
  { href: "/ueber-uns", label: "Über uns" },
  { href: "/kontakt", label: "Kontakt" },
];
/** Steht nur da, wenn in der Verwaltung ein Academy-Produkt auf „sichtbar“ steht. */
const ACADEMY = { href: "/academy", label: "Academy" };
/** Ebenso das Radar zur Selbstanalyse: nur mit sichtbarem Produkt. */
const RADAR = { href: "/radar", label: "Radar" };

/**
 * Die Kopfzeile der Website.
 *
 * Neben der Navigation steht ein Zugang zum Kundenportal. Er führt auf die
 * Anmeldung; wer bereits angemeldet ist, landet von dort automatisch in
 * seinem Bereich — Kunde im Portal, Berater im Adminbereich, Academy-Käufer
 * in der Academy.
 *
 * Die Punkte „Academy“ und „Radar“ hängen an der Verwaltung: Sie erscheinen,
 * sobald dort ein passendes Produkt sichtbar geschaltet ist, und verschwinden mit ihm. Gefragt wird
 * einmal beim Laden — die Seiten der Website selbst bleiben, was sie sind.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [academy, setAcademy] = useState(false);
  const [radar, setRadar] = useState(false);

  useEffect(() => {
    let da = true;
    fetch("/api/akademie/angebot")
      .then((antwort) => (antwort.ok ? antwort.json() : null))
      .then((daten: { produkte?: number; radar?: boolean } | null) => {
        if (!da || !daten) return;
        if (typeof daten.produkte === "number") setAcademy(daten.produkte > 0);
        setRadar(daten.radar === true);
      })
      .catch(() => undefined);
    return () => {
      da = false;
    };
  }, []);

  const nav = [...NAV.slice(0, 2), ...(radar ? [RADAR] : []), ...(academy ? [ACADEMY] : []), ...NAV.slice(2)];

  return (
    <header className="sticky top-0 z-40 border-b border-[#102138] bg-[#070c15]/92 backdrop-blur">
      <Container className="flex items-center justify-between gap-6 py-3.5">
        <Link href="/" aria-label="OKUN Systems — Startseite" className="flex-shrink-0">
          <MarketingLogo width={138} />
        </Link>

        <nav className="hidden lg:flex items-center gap-8">
          {nav.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative text-sm transition-colors ${
                  active ? "text-[#38a9f5]" : "text-[#c2d0e2] hover:text-[#f4f8fd]"
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute -bottom-1.5 left-0 right-0 h-px bg-[#38a9f5]" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-5">
          <Link
            href="/login"
            className="text-sm text-[#8fa3bc] hover:text-[#f4f8fd] transition-colors"
          >
            Kundenportal
          </Link>
          <PrimaryButton href={BOOKING_URL} className="py-2.5">
            Strategiegespräch vereinbaren
          </PrimaryButton>
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? "Menü schließen" : "Menü öffnen"}
          aria-expanded={open}
          className="lg:hidden p-2 text-[#c2d0e2] hover:text-[#f4f8fd] transition-colors"
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </Container>

      {open && (
        <div className="lg:hidden border-t border-[#102138] bg-[#070c15]">
          <Container className="py-4 flex flex-col gap-1">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`py-2.5 text-sm ${
                  pathname === item.href ? "text-[#38a9f5]" : "text-[#c2d0e2]"
                }`}
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="py-2.5 text-sm text-[#8fa3bc]"
            >
              Kundenportal
            </Link>
            <PrimaryButton href={BOOKING_URL} className="mt-3 w-full">
              Strategiegespräch vereinbaren
            </PrimaryButton>
          </Container>
        </div>
      )}
    </header>
  );
}
