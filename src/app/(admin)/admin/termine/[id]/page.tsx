import { OHNE_ACADEMY } from "@/lib/akademie/abgrenzung";
import { auth } from "@/auth";
import { BesprechungPanel } from "./BesprechungPanel";
import { fuehrtZurBesprechung, terminartLabel } from "@/lib/termine/arten";
import { gegenueber } from "@/lib/termine/gegenueber";
import { gastLink } from "@/lib/termine/gastzugang";
import { formatiereBerlin } from "@/lib/zeit";
import { db } from "@/lib/db";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, User, Mail, MapPin, FileText,
  Video, TrendingUp,
} from "lucide-react";
import { assembleBlueprintReport } from "@/lib/blueprint/report-assembler";
import { CreateRoomButton } from "./TermineDetailClient";
import { AppointmentLearningRelease } from "./AppointmentLearningRelease";

function statusLabel(s: string) {
  switch (s) {
    case "SCHEDULED": return { label: "Geplant", cls: "text-blue-400 bg-blue-500/10 border-blue-500/20" };
    case "COMPLETED": return { label: "Durchgeführt", cls: "text-[#00b8ff] bg-[#00b8ff]/10 border-[#00b8ff]/20" };
    case "CANCELLED": return { label: "Abgesagt", cls: "text-red-400 bg-red-500/10 border-red-500/20" };
    default: return { label: s, cls: "text-[#888] bg-[#101c2e] border-[#1a2840]" };
  }
}

const TIER_COLORS: Record<string, string> = {
  foundation: "#00b8ff",
  operations: "#3b82f6",
  custom: "#a855f7",
};
const TIER_LABELS: Record<string, string> = {
  foundation: "Foundation",
  operations: "Operations",
  custom: "Custom Development",
};

export default async function TerminDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user || (session.user as { role?: string }).role !== "ADMIN") redirect("/login");

  const { id } = await params;

  const appointment = await db.appointment.findUnique({
    where: { id },
    include: {
      besprechung: true,
      company: {
        select: {
          id: true,
          name: true,
          industry: true,
          plan: true,
          contactEmail: true,
          analysisSessions: {
            where: { blueprintVersion: "2.0", status: "COMPLETED" },
            orderBy: { completedAt: "desc" },
            take: 1,
            select: { id: true, status: true, completedAt: true },
          },
        },
      },
    },
  });

  if (!appointment) notFound();

  const sc = statusLabel(appointment.status);
  /*
    Ein Termin hat nicht zwingend einen Kunden.

    Erstkontakt, Verband, Partner — dafür steht ein Name am Termin statt
    einer Verknüpfung. Alles Kundengebundene auf dieser Seite hängt deshalb
    an `company` und bleibt sonst aus: Ein Blueprint, den es nicht gibt, ist
    kein leerer Kasten, sondern gar keiner.
  */
  const company = appointment.company;
  const mit = gegenueber(appointment);
  /*
    Bei einer Besprechung entsteht der Raum beim Betreten.

    Deshalb hier kein zweiter Weg daneben: „Videoraum erstellen" und der
    leere Kasten „Kein Videoraum aktiv" sind für diese Arten nur zwei
    Knöpfe, die dasselbe halb können.
  */
  const inDieBesprechung = fuehrtZurBesprechung(appointment.type);
  const blueprintSession = company?.analysisSessions[0] ?? null;

  // Load Blueprint 2.0 report data if session exists
  let reportData: Awaited<ReturnType<typeof assembleBlueprintReport>> | null = null;
  if (blueprintSession) {
    try {
      reportData = await assembleBlueprintReport(blueprintSession.id);
    } catch {
      // If report assembly fails, proceed without it
    }
  }

  // Load active learning assignments — nur bei einem Kunden.
  const learningAssignments = company
    ? await db.customerLearningAssignment.findMany({
        where: { companyId: company.id, status: "active" },
        include: {
          chapter: {
            select: {
              title: true,
              lessons: {
                select: {
                  id: true,
                  progress: {
                    where: { user: { companyId: company.id } },
                    select: { status: true },
                    take: 1,
                  },
                },
              },
            },
          },
        },
        orderBy: { activatedAt: "desc" },
      })
    : [];

  // Load PUBLISHED chapters not yet active for this company
  const assignedChapterIds = new Set(
    learningAssignments.map((a) => a.chapterId)
  );
  const allPublishedChapters = company
    ? await db.learningChapter.findMany({
        // Academy-Kapitel werden nicht zur Freigabe angeboten: Den Zugang
        // gibt dort die Berechtigung, und ein Klick hier wäre ein Geschenk.
        where: { status: "PUBLISHED", isActive: true, category: OHNE_ACADEMY },
        select: { id: true, title: true, estimatedMinutes: true, order: true },
        orderBy: [{ order: "asc" }, { title: "asc" }],
      })
    : [];
  const availableChapters = allPublishedChapters.filter(
    (c) => !assignedChapterIds.has(c.id)
  );

  return (
    <div className="max-w-[1100px] mx-auto">
      {/* Back */}
      <Link
        href="/admin/termine"
        className="inline-flex items-center gap-2 text-[#888] hover:text-[#f0f0f0] text-sm mb-6 transition-colors"
      >
        <ArrowLeft size={15} />
        Zurück zu Termine
      </Link>

      {/* Header */}
      <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-6 mb-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className={`text-xs px-2 py-0.5 rounded-full border ${sc.cls}`}>{sc.label}</span>
              {/* Die Art stand hier nur für das Strategiegespräch — jetzt für jede. */}
              <span className="text-xs px-2 py-0.5 rounded-full border text-purple-400 bg-purple-500/10 border-purple-500/20">
                {terminartLabel(appointment.type)}
              </span>
            </div>
            <h1 className="text-xl font-bold text-[#f0f0f0] mt-1">{appointment.title}</h1>
            {mit.companyId ? (
              <Link
                href={`/admin/kunden/${mit.companyId}`}
                className="text-[#00b8ff] text-sm hover:underline mt-0.5 inline-block"
              >
                {mit.name}
              </Link>
            ) : (
              <p className="text-[#c9d4e4] text-sm mt-0.5">
                {mit.name}
                <span className="ml-2 text-[10px] px-1.5 py-px rounded-full border border-[#1a2840] text-[#6b7f99]">
                  kein Kunde
                </span>
              </p>
            )}
          </div>
          <div className="text-right">
            {/* Berliner Zeit — auf dem Server wäre es sonst UTC. */}
            <p className="text-[#f0f0f0] font-semibold">
              {formatiereBerlin(appointment.startTime, {
                weekday: "long", day: "2-digit", month: "long", year: "numeric",
              })}
            </p>
            <p className="text-[#888] text-sm mt-0.5">
              {formatiereBerlin(appointment.startTime, { hour: "2-digit", minute: "2-digit" })}
              {" – "}
              {formatiereBerlin(appointment.endTime, { hour: "2-digit", minute: "2-digit" })} Uhr
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          {appointment.bookedByName && (
            <div className="flex items-center gap-2 text-[#888]">
              <User size={13} className="text-[#555]" />
              <span>{appointment.bookedByName}</span>
            </div>
          )}
          {appointment.gastEmail && (
            <div className="flex items-center gap-2 text-[#888]">
              <Mail size={13} className="text-[#555]" />
              <a href={`mailto:${appointment.gastEmail}`} className="hover:text-[#00b8ff] transition-colors">
                {appointment.gastEmail}
              </a>
            </div>
          )}
          {appointment.bookedByEmail && (
            <div className="flex items-center gap-2 text-[#888]">
              <Mail size={13} className="text-[#555]" />
              <span>{appointment.bookedByEmail}</span>
            </div>
          )}
          {appointment.location && (
            <div className="flex items-center gap-2 text-[#888]">
              <MapPin size={13} className="text-[#555]" />
              <span>{appointment.location}</span>
            </div>
          )}
          {appointment.description && (
            <div className="flex items-center gap-2 text-[#888] col-span-2">
              <FileText size={13} className="text-[#555]" />
              <span>{appointment.description}</span>
            </div>
          )}
        </div>
      </div>

      {/* Split view: workspace left, video right (sticky when active) */}
      <div className="grid grid-cols-12 gap-6 items-start">

        {/* Left column — workspace tools (scrollable) */}
        <div className="col-span-12 lg:col-span-5 space-y-5">
          {/* Video room control — only show create button when no URL yet */}
          {!appointment.meetingUrl && !inDieBesprechung && (
            <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-5">
              <h2 className="text-[#f0f0f0] font-semibold text-sm mb-4 flex items-center gap-2">
                <Video size={15} className="text-blue-400" />
                Videokonferenz
              </h2>
              <CreateRoomButton appointmentId={id} initialUrl={null} />
              <p className="text-[#555] text-xs mt-3">
                Ein Videoraum wird erstellt und der Link wird gespeichert.
                Er läuft automatisch 1 Stunde nach dem geplanten Ende ab.
              </p>
            </div>
          )}

          {/* Blueprint context — nur bei einem Kunden */}
          {company && (reportData ? (
            <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-5">
              <h2 className="text-[#f0f0f0] font-semibold text-sm mb-4 flex items-center gap-2">
                <TrendingUp size={15} className="text-[#00b8ff]" />
                Blueprint 2.0 — Ergebnis
              </h2>

              <div className="flex items-center justify-between mb-4 p-3 bg-[#060a10] rounded-lg">
                <span className="text-[#888] text-sm">Gesamtergebnis</span>
                <span className="text-[#00b8ff] text-2xl font-bold">
                  {reportData.moduleScores.length > 0
                    ? Math.round(
                        reportData.moduleScores.reduce((s, m) => s + m.score, 0) /
                          reportData.moduleScores.length
                      )
                    : 0}%
                </span>
              </div>

              <div className="space-y-2 mb-4">
                {reportData.moduleScores.map((m) => (
                  <div key={m.moduleNumber}>
                    <div className="flex justify-between mb-1">
                      <span className="text-xs text-[#888]">M{m.moduleNumber} · {m.label}</span>
                      <span className="text-xs text-[#f0f0f0] font-semibold">{Math.round(m.score)}%</span>
                    </div>
                    <div className="h-1.5 bg-[#111e30] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.round(m.score)}%`,
                          backgroundColor: m.moduleNumber === 5 ? "#3b82f6" : "#00b8ff",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 mb-4">
                {(["WORKFORCE", "BEWAEHRTE_LOESUNG", "CUSTOM_DEVELOPMENT"] as const).map((cat) => {
                  const labels: Record<string, string> = {
                    WORKFORCE: "Workforce",
                    BEWAEHRTE_LOESUNG: "Bewährte Lsg.",
                    CUSTOM_DEVELOPMENT: "Custom Dev.",
                  };
                  return (
                    <div key={cat} className="bg-[#060a10] border border-[#101c2e] rounded-lg p-3 text-center">
                      <p className="text-[#f0f0f0] text-xl font-bold">{reportData!.signals[cat]}</p>
                      <p className="text-[#555] text-xs mt-0.5 leading-tight">{labels[cat]}</p>
                    </div>
                  );
                })}
              </div>

              {reportData.packageType && (
                <div className="p-3 bg-[#060a10] border border-[#101c2e] rounded-lg">
                  <p className="text-[#888] text-xs mb-1">Gebuchtes Paket</p>
                  <p className="text-sm font-semibold" style={{ color: TIER_COLORS[reportData.packageType] ?? "#f0f0f0" }}>
                    {TIER_LABELS[reportData.packageType] ?? reportData.packageType}
                  </p>
                </div>
              )}

              <Link
                href={`/blueprint/${blueprintSession!.id}/ergebnis`}
                className="flex items-center gap-1.5 text-xs text-[#00b8ff] hover:underline mt-3"
                target="_blank"
              >
                Vollständige Ergebnisse ansehen →
              </Link>
            </div>
          ) : (
            <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-5">
              <h2 className="text-[#f0f0f0] font-semibold text-sm mb-3 flex items-center gap-2">
                <TrendingUp size={15} className="text-[#555]" />
                Blueprint 2.0 — Kontext
              </h2>
              <p className="text-[#555] text-sm">
                {blueprintSession
                  ? "Ergebnisse werden noch aufbereitet."
                  : "Kein abgeschlossener Blueprint 2.0 vorhanden."}
              </p>
              <Link href={`/admin/kunden/${company.id}/blueprint-portal`}
                className="text-[#00b8ff] text-xs hover:underline mt-2 inline-block">
                Blueprint-Portal öffnen →
              </Link>
            </div>
          ))}

          {/* Lernfreigabe — nur bei einem Kunden */}
          {company && (
            <AppointmentLearningRelease
              companyId={company.id}
              availableChapters={availableChapters}
              activeAssignments={learningAssignments}
            />
          )}

          {/* Notes */}
          {appointment.notes && (
            <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-5">
              <h2 className="text-[#f0f0f0] font-semibold text-sm mb-3">Notizen</h2>
              <p className="text-[#888] text-sm leading-relaxed whitespace-pre-wrap">{appointment.notes}</p>
            </div>
          )}

          {/* Quick links — nur bei einem Kunden */}
          {company && (
          <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-5">
            <h2 className="text-[#888] text-xs font-semibold uppercase tracking-wide mb-3">Kundenlinks</h2>
            <div className="space-y-1.5">
              {[
                { href: `/admin/kunden/${company.id}`, label: "Kundenübersicht" },
                { href: `/admin/kunden/${company.id}/ergebnisse`, label: "Ergebnisse & Analyse" },
                { href: `/admin/kunden/${company.id}/lernen`, label: "Lernverwaltung" },
                { href: `/admin/kunden/${company.id}/dokumente`, label: "Dokumente" },
              ].map(({ href, label }) => (
                <Link key={href} href={href}
                  className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-[#101c2e] text-sm text-[#888] hover:text-[#f0f0f0] transition-colors">
                  {label}
                  <span className="text-[#555] text-xs">→</span>
                </Link>
              ))}
            </div>
          </div>
          )}
        </div>

        {/*
          Die Besprechung.

          Nur bei den Arten, die keinen eigenen Arbeitsplatz haben — ein
          Strategiegespräch wird nebenan vorbereitet, ein Closing führt ins
          Closing-Portal.
        */}
        {inDieBesprechung && (
          <div className="col-span-12">
            <BesprechungPanel
              terminId={id}
              gastLink={appointment.gastToken ? gastLink(appointment.gastToken) : null}
              eingeladenAn={appointment.gastEmail ?? company?.contactEmail ?? null}
              eingeladenAm={appointment.gastEingeladenAm?.toISOString() ?? null}
              ziel={appointment.besprechung?.ziel ?? null}
              vorbereitung={appointment.besprechung?.vorbereitung ?? null}
              mitschrift={appointment.besprechung?.mitschrift ?? ""}
              transkriptLaenge={appointment.besprechung?.transkript.length ?? 0}
              protokoll={appointment.besprechung?.protokoll ?? null}
              protokollAm={appointment.besprechung?.protokollAm?.toISOString() ?? null}
              freigegebenAm={appointment.besprechung?.freigegebenAm?.toISOString() ?? null}
            />
          </div>
        )}

        {/* Right column — video (sticky when URL is set, create button otherwise) */}
        <div className="col-span-12 lg:col-span-7 lg:sticky lg:top-6">
          {appointment.meetingUrl ? (
            <div className="bg-[#0c1520] border border-[#1a2840] rounded-xl p-4">
              <CreateRoomButton appointmentId={id} initialUrl={appointment.meetingUrl} />
            </div>
          ) : inDieBesprechung ? null : (
            <div className="bg-[#060a10] border border-dashed border-[#1a2840] rounded-xl p-8 flex flex-col items-center justify-center text-center" style={{ aspectRatio: "16/9" }}>
              <Video size={32} className="text-[#333] mb-3" />
              <p className="text-[#555] text-sm">Kein Videoraum aktiv</p>
              <p className="text-[#444] text-xs mt-1">Erstellen Sie links einen Videoraum für diesen Termin.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
