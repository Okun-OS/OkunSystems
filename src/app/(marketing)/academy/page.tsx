import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, CreditCard, LogIn, MailCheck } from "lucide-react";

import { Backdrop, Card, Container, Eyebrow, HERO_OVERLAY, Headline, PrimaryButton, Rule, SectionTitle } from "@/components/marketing/pieces";
import { sichtbareProdukte } from "@/lib/akademie/angebot";
import { SLOTS } from "@/lib/akademie/zugang";
import { formatCents } from "@/lib/money";

// Was hier steht, entscheidet die Verwaltung — bei jedem Aufruf neu.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Academy",
  description: "Die OKUN Academy: Kurse von OKUN Systems. Einmal kaufen, im eigenen Tempo lernen — mit demselben Zugang wie im Kundenportal.",
};

/**
 * Die Academy auf der Website.
 *
 * Die Seite zeigt, was in der Verwaltung als „sichtbar“ geführt wird — Name,
 * Beschreibung und Preis kommen von dort, nichts davon steht hier im Code.
 * Gekauft wird auf der Seite des Produkts; von da geht es zur Kasse. Ist kein
 * Produkt sichtbar, gibt es diese Seite nicht.
 */
export default async function AcademyPage() {
  const produkte = await sichtbareProdukte();
  if (produkte.length === 0) notFound();
  const einziges = produkte.length === 1 ? produkte[0] : null;

  return (
    <>
      <Backdrop src="/marketing/platine.jpg" overlay={HERO_OVERLAY}>
        <Container className="relative py-16 sm:py-20">
          <div className="max-w-xl space-y-6">
            <Eyebrow>OKUN Academy</Eyebrow>
            <Headline lead={<>Wissen, das im Arbeitsalltag</>} accent="ankommt." />
            <p className="text-[#9fb2c9] text-[15px] leading-relaxed">
              Die OKUN Academy ist unser Lernbereich: Kurse, die Sie in Ihrem eigenen Tempo durcharbeiten. Der Zugang ist derselbe, mit dem unsere Kunden ihr Portal nutzen — ein Konto, eine Anmeldung.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <PrimaryButton href={einziges ? `/akademie/kaufen/${einziges.schluessel}` : "#kurse"}>{einziges ? "Zum Kurs" : "Zu den Kursen"}</PrimaryButton>
              <Link href="/login?ziel=/akademie" className="text-sm text-[#9fb2c9] hover:text-[#f4f8fd] transition-colors">
                Bereits gekauft? Anmelden
              </Link>
            </div>
            <div className="pt-2">
              <Rule />
            </div>
          </div>
        </Container>
      </Backdrop>

      <section id="kurse" className="border-t border-[#102138] bg-[#070c15]" aria-label="Kurse">
        <Container className="py-16 sm:py-20">
          <div className="mb-10 space-y-4">
            <Eyebrow>{produkte.length === 1 ? "Der Kurs" : "Die Kurse"}</Eyebrow>
            <SectionTitle lead={<>Einmal kaufen,</>} accent="dauerhaft nutzen." />
          </div>
          <div className={`grid gap-6 ${produkte.length > 1 ? "lg:grid-cols-2" : ""}`}>
            {produkte.map((p) => (
              <article key={p.schluessel} data-produkt={p.schluessel} data-kaufbar={p.kaufbar ? 1 : 0} className="rounded-xl border border-[#16304f] bg-[linear-gradient(160deg,#0d1b2e_0%,#0a1524_100%)] p-6 sm:p-8 flex flex-col gap-5">
                <div>
                  <h3 className="text-[#f4f8fd] text-xl sm:text-2xl font-bold tracking-tight">{p.name}</h3>
                  {p.untertitel && <p className="mt-1.5 text-sm font-medium text-[#38a9f5]">{p.untertitel}</p>}
                </div>
                {p.beschreibung && <p className="text-[#9fb2c9] text-sm leading-relaxed whitespace-pre-wrap line-clamp-6">{p.beschreibung}</p>}
                {p.lektionen > 0 && (
                  <p className="flex items-center gap-2 text-[13px] text-[#c2d0e2]">
                    <BookOpen size={15} className="text-[#38a9f5]" /> {p.kapitel} Kapitel · {p.lektionen} {p.lektionen === 1 ? "Lektion" : "Lektionen"}
                  </p>
                )}
                <div className="mt-auto flex flex-wrap items-end justify-between gap-4 border-t border-[#16304f] pt-5">
                  <div>
                    <p className="text-[#f4f8fd] text-2xl font-bold">{formatCents(p.preisCents, p.waehrung)}</p>
                    <p className="mt-1 text-[12px] text-[#9fb2c9]">
                      Einmalzahlung inkl. MwSt. · {p.updatesMonate ? `Updates ${p.updatesMonate} Monate` : "Updates unbegrenzt"}
                    </p>
                  </div>
                  <PrimaryButton href={`/akademie/kaufen/${p.schluessel}`}>{p.kaufbar ? "Kurs ansehen und kaufen" : "Kurs ansehen"}</PrimaryButton>
                </div>
                {!p.kaufbar && <p className="text-[12px] text-[#9fb2c9]">Dieser Kurs ist derzeit noch nicht bestellbar.</p>}
              </article>
            ))}
          </div>
        </Container>
      </section>

      <section className="border-t border-[#102138] bg-[#060a11]" aria-label="So läuft der Kauf ab">
        <Container className="py-16 sm:py-20">
          <div className="mb-10 space-y-4">
            <Eyebrow>So läuft es ab</Eyebrow>
            <SectionTitle lead={<>Vom Kauf zur ersten Lektion</>} accent="in wenigen Minuten." />
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            <Card icon={<CreditCard size={20} />} title="1. Bezahlen">
              Sie zahlen einmalig per Karte oder SEPA-Lastschrift. Die Zahlung läuft über unseren Zahlungsdienstleister Stripe.
            </Card>
            <Card icon={<MailCheck size={20} />} title="2. Zugang per E-Mail">
              Nach der Zahlung legen wir Ihr Konto an und schicken die Zugangsdaten an Ihre E-Mail-Adresse — in der Regel innerhalb von Sekunden.
            </Card>
            <Card icon={<LogIn size={20} />} title="3. Anmelden und lernen">
              Sie melden sich oben über „Kundenportal“ an und nutzen die Academy auf bis zu {SLOTS} eigenen Geräten. Wer bereits Kunde ist, findet sie in seinem bestehenden Konto.
            </Card>
          </div>
        </Container>
      </section>
    </>
  );
}
