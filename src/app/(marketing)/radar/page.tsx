import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BarChart3, CircleSlash, ClipboardCheck, CreditCard, FileText, ListChecks, MailCheck, Repeat, Search, ShieldCheck, UserRound } from "lucide-react";

import { Kaufknopf } from "@/components/akademie/Kaufknopf";
import { Backdrop, Card, Container, Eyebrow, HERO_OVERLAY, Headline, PrimaryButton, Rule, SectionTitle } from "@/components/marketing/pieces";
import { RadarChart } from "@/components/radar/radar-chart";
import { istFreigegeben } from "@/lib/akademie/zugriff";
import { formatCents } from "@/lib/money";
import { DIMENSIONEN, DIMENSION_REIHENFOLGE, FRAGEN } from "@/lib/radar/catalog";
import { MAX_ABLAEUFE } from "@/lib/radar/selbst";
import { radarAngebot } from "@/lib/radar/selbst-dienst";

// Name, Beschreibung und Preis kommen aus der Verwaltung — bei jedem Aufruf neu.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "OKUN Radar",
  description:
    "Das OKUN Radar zur Selbstanalyse: In rund 20 Minuten sehen Sie, wo Ihr Betrieb digital steht, wo es hakt und womit Sie anfangen können — als Bericht aus Ihren eigenen Angaben.",
};

/** Ein Beispielbild für die Kopfzeile. Erfundene Werte, als Beispiel beschriftet. */
const BEISPIEL = [3.4, 1.6, 2.2, 2.8, 4.1];

/**
 * Das Radar auf der Website.
 *
 * Dieselbe Regel wie bei der Academy: Was in der Verwaltung „sichtbar“ ist,
 * steht hier; Name, Beschreibung und Preis kommen von dort. Gibt es kein
 * sichtbares Radar-Produkt, gibt es diese Seite nicht.
 *
 * Die Zahlen im Text — wie viele Fragen, wie viele Abläufe — kommen aus dem
 * Katalog, damit die Seite nicht mehr verspricht, als das Werkzeug fragt.
 */
export default async function RadarSeite({ searchParams }: { searchParams: Promise<{ abgebrochen?: string }> }) {
  const { abgebrochen } = await searchParams;
  const verkaufOffen = (await istFreigegeben("oeffentlicher_verkauf")) && (await istFreigegeben("kasse"));
  const angebot = await radarAngebot(verkaufOffen);
  if (!angebot) notFound();

  const preis = formatCents(angebot.preisCents, angebot.waehrung);
  const fragenCheck = FRAGEN.filter((f) => f.phase === "potenzial").length;
  const fragenAblauf = FRAGEN.filter((f) => f.phase === "spotlight").length;
  const beispiel = DIMENSION_REIHENFOLGE.map((key, i) => ({
    key,
    label: DIMENSIONEN[key].label,
    wert: BEISPIEL[i],
    status: "erfasst" as const,
    beantwortet: 2,
    gesamt: 2,
  }));

  return (
    <>
      <Backdrop src="/marketing/platine.jpg" overlay={HERO_OVERLAY}>
        <Container className="relative py-16 sm:py-20">
          <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_380px]">
            <div className="max-w-xl space-y-6">
              <Eyebrow>OKUN Radar · Selbstanalyse</Eyebrow>
              <Headline lead={<>Wo steht Ihr Betrieb digital —</>} accent="und wo hakt es?" />
              <p className="text-[15px] leading-relaxed text-[#9fb2c9]">
                In rund 20 Minuten beantworten Sie Fragen zu Abläufen, Programmen und Daten in Ihrem Betrieb. Sie bekommen
                einen Bericht, der zeigt, wo Sie stehen, wo es hakt und womit Sie anfangen können — ohne Termin und ohne
                Beratungsgespräch.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <PrimaryButton href="#kaufen">{angebot.kaufbar ? `Für ${preis} starten` : "Mehr erfahren"}</PrimaryButton>
                <Link href="/login?ziel=/radar/analysen" className="text-sm text-[#9fb2c9] transition-colors hover:text-[#f4f8fd]">
                  Bereits gekauft? Anmelden
                </Link>
              </div>
              <div className="pt-2">
                <Rule />
              </div>
            </div>

            <figure className="hidden rounded-2xl border border-[#16304f] bg-[linear-gradient(165deg,rgba(11,20,36,0.92),rgba(7,13,23,0.92))] p-5 lg:block">
              <div className="flex justify-center">
                <RadarChart dimensionen={beispiel} groesse={300} sweep={false} />
              </div>
              <figcaption className="mt-2 text-center text-[11.5px] leading-snug text-[#9fb2c9]">
                Beispielhafte Darstellung mit erfundenen Werten. Ihr Bild entsteht aus Ihren Antworten.
              </figcaption>
            </figure>
          </div>
        </Container>
      </Backdrop>

      <section className="border-t border-[#102138] bg-[#070c15]" aria-label="Was Sie bekommen">
        <Container className="py-16 sm:py-20">
          <div className="mb-10 space-y-4">
            <Eyebrow>Was Sie bekommen</Eyebrow>
            <SectionTitle lead={<>Ein Bericht, mit dem Sie</>} accent="arbeiten können." />
          </div>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            <Card icon={<BarChart3 size={20} />} title="Ihr Stand in fünf Bereichen">
              Prozesse, Systeme, Automatisierung, Daten und Organisation — jeweils mit einem Wert und einem Satz dazu, was er
              bedeutet.
            </Card>
            <Card icon={<ListChecks size={20} />} title="Ihre wichtigsten Handlungsfelder">
              Bis zu drei Felder, jedes belegt mit Ihren eigenen Angaben — und mit ersten Schritten, die Sie ohne neues
              Programm und ohne uns gehen können.
            </Card>
            <Card icon={<Search size={20} />} title={`Bis zu ${MAX_ABLAEUFE === 3 ? "drei" : MAX_ABLAEUFE} Abläufe im Detail`}>
              Sie wählen die Abläufe, die Sie am meisten beschäftigen — etwa Angebote, Rechnungen oder Einsatzplanung — und
              sehen, wo dort die Reibung sitzt.
            </Card>
            <Card icon={<FileText size={20} />} title="Bericht als PDF">
              Zum Ausdrucken, Weitergeben und Mitnehmen in die nächste Besprechung. Erledigte Schritte haken Sie im Bericht
              ab.
            </Card>
            <Card icon={<Repeat size={20} />} title="Wiederholen und vergleichen">
              Sie können die Analyse beliebig oft wiederholen. Der neue Bericht zeigt, was sich seit dem letzten bewegt hat.
            </Card>
            <Card icon={<UserRound size={20} />} title="Ohne Termin, in Ihrem Tempo">
              Sie brauchen niemanden dazu. Unterbrechen Sie jederzeit — Ihr Stand bleibt gespeichert.
            </Card>
          </div>
        </Container>
      </section>

      <section className="border-t border-[#102138] bg-[#060a11]" aria-label="So läuft es ab">
        <Container className="py-16 sm:py-20">
          <div className="mb-10 space-y-4">
            <Eyebrow>So läuft es ab</Eyebrow>
            <SectionTitle lead={<>Vom Kauf zum Bericht</>} accent="in einer halben Stunde." />
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            <Card icon={<CreditCard size={20} />} title="1. Kaufen">
              Sie zahlen einmalig per Karte oder SEPA-Lastschrift über unseren Zahlungsdienstleister Stripe. Die
              Zugangsdaten kommen per E-Mail, in der Regel innerhalb von Sekunden.
            </Card>
            <Card icon={<ClipboardCheck size={20} />} title="2. Fragen beantworten">
              Ein paar Eckdaten, dann {fragenCheck} Fragen zum Ankreuzen und je {fragenAblauf} zu jedem Ablauf, den Sie
              genauer ansehen möchten. Was Sie nicht wissen, überspringen Sie.
            </Card>
            <Card icon={<MailCheck size={20} />} title="3. Bericht lesen">
              Der Bericht steht sofort bereit — am Bildschirm und als PDF. Er bleibt in Ihrem Konto, solange Sie ihn
              brauchen.
            </Card>
          </div>
        </Container>
      </section>

      <section className="border-t border-[#102138] bg-[#070c15]" aria-label="Was das Radar nicht tut">
        <Container className="py-16 sm:py-20">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div className="space-y-4">
              <Eyebrow>Ehrlich gesagt</Eyebrow>
              <SectionTitle lead={<>Was das Radar</>} accent="nicht tut." />
              <p className="text-sm leading-relaxed text-[#9fb2c9]">
                Ein Werkzeug, das jedem Betrieb dasselbe sagt, ist nichts wert. Deshalb steht hier, wo seine Grenzen liegen.
              </p>
            </div>
            <ul className="space-y-5">
              {[
                ["Es verspricht keine Einsparungen.", "Der Bericht nennt keine Euro-Beträge und keine Prozentzahlen, die niemand belegen kann. Er zeigt, was Sie selbst angegeben haben."],
                ["Es vergleicht Sie nicht mit einer Branche.", "Dafür bräuchte es Daten, die wir nicht haben. Verglichen wird nur Ihr Betrieb mit sich selbst — heute und bei der nächsten Analyse."],
                ["Es findet nicht bei jedem etwas.", "Wer gut aufgestellt ist, bekommt genau das gesagt. Ein Bericht ohne dringenden Handlungsbedarf ist ein reguläres Ergebnis."],
                ["Es ersetzt keine Analyse vor Ort.", "Das Radar ist eine Standortbestimmung aus Ihren Antworten. Was in einem Ablauf im Einzelnen steckt, zeigt erst der genaue Blick."],
              ].map(([titel, text]) => (
                <li key={titel} className="flex gap-3.5">
                  <CircleSlash size={18} className="mt-0.5 flex-shrink-0 text-[#38a9f5]" aria-hidden />
                  <div>
                    <p className="text-[15px] font-semibold text-[#f4f8fd]">{titel}</p>
                    <p className="mt-1 text-sm leading-relaxed text-[#9fb2c9]">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      <section id="kaufen" className="scroll-mt-24 border-t border-[#102138] bg-[#060a11]" aria-label="Kaufen">
        <Container className="py-16 sm:py-20">
          <div className="grid items-start gap-10 md:grid-cols-[minmax(0,1fr)_360px]">
            <div>
              <Eyebrow>Das Angebot</Eyebrow>
              <h2 className="mt-4 text-[26px] font-bold leading-tight tracking-tight text-[#f4f8fd] sm:text-[32px]" data-produktname>
                {angebot.name}
              </h2>
              {angebot.untertitel && <p className="mt-2 text-sm font-medium text-[#38a9f5]">{angebot.untertitel}</p>}
              {angebot.beschreibung && (
                <p className="mt-4 max-w-xl whitespace-pre-wrap text-sm leading-relaxed text-[#9fb2c9]">{angebot.beschreibung}</p>
              )}
              <ul className="mt-6 space-y-2.5 text-sm text-[#c2d0e2]">
                <li className="flex gap-2.5">
                  <ShieldCheck size={16} className="mt-0.5 flex-shrink-0 text-[#38a9f5]" aria-hidden />
                  Einmalzahlung — kein Abonnement, keine Folgekosten.
                </li>
                <li className="flex gap-2.5">
                  <Repeat size={16} className="mt-0.5 flex-shrink-0 text-[#38a9f5]" aria-hidden />
                  Beliebig viele Analysen für Ihren Betrieb, mit Vergleich zur vorherigen.
                </li>
                <li className="flex gap-2.5">
                  <FileText size={16} className="mt-0.5 flex-shrink-0 text-[#38a9f5]" aria-hidden />
                  Jeder Bericht am Bildschirm und als PDF.
                </li>
              </ul>
              <p className="mt-6 max-w-xl text-[12.5px] leading-relaxed text-[#9fb2c9]">
                Ihre Angaben speichern wir, damit Sie Ihren Bericht jederzeit abrufen können. Zu Ihrem Ergebnis sprechen wir
                Sie nur an, wenn Sie das im Bericht ausdrücklich erlauben. Näheres in der{" "}
                <Link href="/datenschutz" className="underline underline-offset-4 hover:text-[#f4f8fd]">
                  Datenschutzerklärung
                </Link>
                .
              </p>
            </div>

            <aside className="rounded-xl border border-[#16304f] bg-[#0c1520] p-6" data-kasse data-kaufbar={angebot.kaufbar ? 1 : 0}>
              <p className="text-3xl font-bold text-[#f4f8fd]" data-preis>
                {preis}
              </p>
              <p className="mb-6 mt-1 text-[12px] text-[#9fb2c9]">Einmalzahlung inkl. MwSt.</p>

              {abgebrochen && (
                <p role="status" className="mb-4 text-xs text-[#f5c26b]">
                  Der Kauf wurde abgebrochen — es wurde nichts abgebucht.
                </p>
              )}

              {angebot.kaufbar ? (
                <Kaufknopf schluessel={angebot.schluessel} sitzPreisCents={null} preisText={preis} />
              ) : (
                <div className="rounded-lg border border-[#1a2840] bg-[#080c14] p-4">
                  <p className="text-xs leading-relaxed text-[#9fb2c9]">
                    Das Radar ist derzeit noch nicht bestellbar. Schreiben Sie uns über die{" "}
                    <Link href="/kontakt" className="underline underline-offset-4 hover:text-[#f4f8fd]">
                      Kontaktseite
                    </Link>
                    , wenn Sie informiert werden möchten, sobald es öffnet.
                  </p>
                </div>
              )}
            </aside>
          </div>
        </Container>
      </section>
    </>
  );
}
