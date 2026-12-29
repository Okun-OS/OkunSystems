import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2, Clock, Laptop, Lock, Play, Repeat, ShieldCheck } from "lucide-react";

import { db } from "@/lib/db";
import { sichtkreis } from "@/lib/akademie/bibliothek-dienst";
import { kursprofile } from "@/lib/akademie/profil-dienst";
import { faelligeKarten } from "@/lib/akademie/wiederholung-dienst";
import { SLOTS } from "@/lib/akademie/zugang";

import { registriereGeraet } from "./aktionen";
import { meinLernstoff, wache } from "@/lib/akademie/wache";

export const dynamic = "force-dynamic";

const karte = "bg-[#0c1520] border border-[#1a2840] rounded-xl p-6";

export default async function AkademieStart() {
  const stand = await wache();

  if (stand.art === "anmelden") redirect("/login?ziel=/akademie");
  if (stand.art === "code_noetig") redirect("/akademie/bestaetigen");
  if (stand.art === "slots_voll" || stand.art === "gesperrt") redirect("/akademie/geraete");

  if (stand.art === "kein_zugang") {
    return (
      <div className={`${karte} max-w-[560px] mx-auto text-center`}>
        <Lock size={22} className="text-[#5b6b7f] mx-auto mb-4" />
        <h1 className="text-lg font-semibold text-[#f0f0f0] mb-2">Noch kein Kurs auf diesem Konto</h1>
        <p className="text-[#888] text-sm leading-relaxed">
          Sobald ein Kauf verbucht ist, erscheint der Kurs hier. Haben Sie gerade bezahlt und sehen
          nichts? Dann laden Sie die Seite in einer Minute neu — die Bestätigung der Zahlung braucht
          manchmal einen Moment.
        </p>
      </div>
    );
  }

  if (stand.art === "kennung_fehlt") {
    return (
      <div className={`${karte} max-w-[560px] mx-auto`}>
        <Laptop size={22} className="text-[#00b8ff] mb-4" />
        <h1 className="text-lg font-semibold text-[#f0f0f0] mb-2">Dieses Gerät anmelden</h1>
        <p className="text-[#888] text-sm leading-relaxed mb-5">
          Ihr Zugang läuft auf bis zu {SLOTS} Geräten. Dieses hier ist noch nicht dabei —
          wir erkennen es künftig an <strong className="text-[#c9d4e4]">{stand.bezeichnung}</strong>.
        </p>
        <form action={registriereGeraet}>
          <button
            type="submit"
            className="bg-[#00b8ff] text-black font-semibold text-sm rounded-lg px-5 py-2.5 hover:bg-[#33c7ff] transition-colors"
          >
            Gerät anmelden
          </button>
        </form>
        <p className="text-[11px] text-[#5b6b7f] mt-4 leading-relaxed">
          Zum Bestätigen schicken wir einen Code an Ihre E-Mail-Adresse. Der Zugang ist persönlich.
        </p>
      </div>
    );
  }

  const [bereiche, fortschritt, profile, kreis] = await Promise.all([
    meinLernstoff(stand.berechtigungen),
    db.lessonProgress.findMany({
      where: { userId: stand.userId },
      select: { lessonId: true, status: true, progressPct: true },
    }),
    kursprofile(stand.userId),
    sichtkreis(stand.userId),
  ]);
  const karten = kreis ? await faelligeKarten(kreis) : { jetzt: 0, gesamt: 0 };
  // Der nächste Schritt aus dem Lernpfad — des ersten Kurses, in dem noch etwas aussteht.
  const naechster = profile.find((p) => p.schritte.length > 0)?.schritte[0] ?? null;
  const standJeLektion = new Map(fortschritt.map((f) => [f.lessonId, f]));

  const alleLektionen = bereiche.flatMap((b) => b.chapters.flatMap((k) => k.lessons));
  const fertig = alleLektionen.filter(
    (l) => standJeLektion.get(l.id)?.status === "completed"
  ).length;

  return (
    <div>
      <div className="mb-10">
        <h1 className="text-2xl font-bold text-[#f0f0f0]">
          {stand.berechtigungen.map((b) => b.produktName).join(" · ")}
        </h1>
        <p className="text-[#888] text-sm mt-1.5">
          {fertig} von {alleLektionen.length} Lektionen abgeschlossen
        </p>
        <div className="h-1.5 bg-[#12203a] rounded-full mt-4 max-w-[320px] overflow-hidden">
          <div
            className="h-full bg-[#00b8ff] rounded-full transition-all"
            style={{
              width: `${alleLektionen.length === 0 ? 0 : Math.round((fertig / alleLektionen.length) * 100)}%`,
            }}
          />
        </div>
      </div>

      {naechster && (
        <Link
          href={naechster.href}
          className="group mb-10 flex items-center gap-4 rounded-xl border border-[#00b8ff]/35 bg-[#0c1520] p-5 transition-colors hover:border-[#00b8ff]/70"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#00b8ff]/40 text-[#00b8ff]">
            <ArrowRight size={18} className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-mono text-[9px] uppercase tracking-[0.22em] text-[#5b6b7f]">Ihr nächster Schritt</span>
            <span className="block truncate text-[15px] font-semibold text-[#f0f0f0]">{naechster.titel}</span>
            <span className="block truncate text-[12px] text-[#8a9bb0]">
              {naechster.art === "lektion" ? "Lektion" : "Übung"} · ca. {naechster.minuten} min · {naechster.grund}
            </span>
          </span>
        </Link>
      )}

      {karten.jetzt > 0 && (
        <Link
          href="/akademie/wiederholen"
          className={`group mb-10 flex items-center gap-3 rounded-xl border border-[#1a2840] bg-[#0c1520] px-5 py-3.5 transition-colors hover:border-[#00b8ff]/50 ${naechster ? "-mt-6" : ""}`}
        >
          <Repeat size={15} className="shrink-0 text-[#00b8ff]" />
          <span className="flex-1 text-[13px] text-[#c9d4e4]">
            {karten.jetzt === 1 ? "Eine Karte ist" : `${karten.jetzt} Karten sind`} zum Wiederholen dran — ein paar Minuten.
          </span>
          <ArrowRight size={14} className="shrink-0 text-[#5b6b7f] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
        </Link>
      )}

      {bereiche.length === 0 && (
        <div className={karte}>
          <p className="text-[#888] text-sm">
            Die Inhalte zu Ihrem Kurs werden gerade eingestellt. Sie erscheinen hier, sobald sie
            freigegeben sind.
          </p>
        </div>
      )}

      <div className="space-y-8">
        {bereiche.map((bereich) =>
          bereich.chapters.map((kapitel) => (
            <section key={kapitel.id}>
              <h2 className="text-[#f0f0f0] font-semibold text-sm mb-1">{kapitel.title}</h2>
              {kapitel.description && (
                <p className="text-[#5b6b7f] text-xs mb-4 max-w-[640px] leading-relaxed">
                  {kapitel.description}
                </p>
              )}
              <div className="space-y-1.5">
                {kapitel.lessons.map((lektion) => {
                  const s = standJeLektion.get(lektion.id);
                  const abgeschlossen = s?.status === "completed";
                  return (
                    <Link
                      key={lektion.id}
                      href={`/akademie/lektion/${lektion.id}`}
                      className="flex items-center gap-4 bg-[#0c1520] border border-[#1a2840] hover:border-[#00b8ff]/40 rounded-lg px-4 py-3 transition-colors group"
                    >
                      {abgeschlossen ? (
                        <CheckCircle2 size={16} className="text-[#4ade80] shrink-0" />
                      ) : (
                        <Play size={16} className="text-[#5b6b7f] group-hover:text-[#00b8ff] shrink-0" />
                      )}
                      <span className="text-sm text-[#c9d4e4] flex-1 min-w-0 truncate">
                        {lektion.title}
                      </span>
                      {s && !abgeschlossen && s.progressPct > 0 && (
                        <span className="text-[11px] text-[#00b8ff] shrink-0">{s.progressPct} %</span>
                      )}
                      {lektion.estimatedMinutes && (
                        <span className="text-[11px] text-[#5b6b7f] shrink-0 flex items-center gap-1">
                          <Clock size={11} /> {lektion.estimatedMinutes} min
                        </span>
                      )}
                    </Link>
                  );
                })}
                {kapitel.lessons.length === 0 && (
                  <p className="text-[#5b6b7f] text-xs">Noch keine Lektion freigegeben.</p>
                )}
              </div>
            </section>
          ))
        )}
      </div>

      <div className="mt-12 flex items-start gap-2.5 text-[11px] text-[#5b6b7f] leading-relaxed max-w-[640px]">
        <ShieldCheck size={13} className="shrink-0 mt-0.5" />
        <p>
          Ihr Zugang ist persönlich und läuft auf bis zu {SLOTS} Geräten, eines davon gleichzeitig.
          Ihr Name steht in jedem Video — bitte geben Sie die Inhalte nicht weiter.
        </p>
      </div>
    </div>
  );
}
