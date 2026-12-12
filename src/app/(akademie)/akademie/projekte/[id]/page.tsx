import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, FileDown, MessageSquareText, Send, Trash2, Undo2 } from "lucide-react";

import { alsMitglied } from "@/lib/akademie/mitglied";
import { MINDESTENS, STATUS_LABEL, darfBearbeiten, darfLoeschen } from "@/lib/akademie/projekte";
import { meinProjekt } from "@/lib/akademie/projekte-dienst";
import { istFreigegeben } from "@/lib/akademie/zugriff";

import { projektEinreichen, projektLoeschen, projektSpeichern, projektZurueckziehen } from "../aktionen";

export const dynamic = "force-dynamic";

const feld =
  "w-full rounded-lg border border-[#1a2840] bg-[#080c14] px-3 py-2.5 text-sm text-[#f0f0f0] placeholder-[#7b8da5] focus:border-[#00b8ff] focus:outline-none disabled:opacity-70";
const beschriftung = "mb-1 block text-sm font-medium text-[#f0f0f0]";
const hilfe = "mb-2 block text-[12px] leading-relaxed text-[#7b8da5]";

/** Ein Projekt: schreiben, speichern, einreichen — und lesen, was zurückkam. */
export default async function ProjektSeite({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ gespeichert?: string; eingereicht?: string; hinweis?: string }>;
}) {
  const { id } = await params;
  const kreis = await alsMitglied(`/akademie/projekte/${id}`);
  if (!(await istFreigegeben("projekte_privat"))) redirect("/akademie");
  const [p, mitReview, frage] = await Promise.all([meinProjekt(kreis.userId, id), istFreigegeben("projekt_review"), searchParams]);
  if (!p) notFound();

  const offen = darfBearbeiten(p.status);

  return (
    <div className="max-w-[820px]">
      <Link href="/akademie/projekte" className="mb-5 inline-flex items-center gap-1 text-xs text-[#7b8da5] hover:text-[#c9d4e4]">
        <ArrowLeft size={14} /> Meine Projekte
      </Link>
      <div className="mb-6 flex flex-wrap items-start gap-3">
        <div className="mr-auto min-w-0">
          <p className="mb-1 text-[11px] text-[#7b8da5]">{STATUS_LABEL[p.status]}</p>
          <h1 className="text-2xl font-bold text-[#f0f0f0]">{p.titel}</h1>
        </div>
        <a
          href={`/api/akademie/portfolio?id=${p.id}`}
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3.5 py-2 text-xs text-[#c9d4e4] hover:border-[#00b8ff]/60 hover:text-[#f0f0f0]"
        >
          <FileDown size={14} /> Als PDF
        </a>
      </div>

      {frage.hinweis && (
        <div role="alert" className="mb-6 rounded-lg border border-[#f5a524]/40 bg-[#f5a524]/[0.06] px-4 py-3 text-sm text-[#f5a524]">
          {frage.hinweis}
        </div>
      )}
      {(frage.gespeichert || frage.eingereicht) && !frage.hinweis && (
        <div role="status" className="mb-6 rounded-lg border border-[#3ddc97]/30 bg-[#3ddc97]/[0.05] px-4 py-3 text-sm text-[#3ddc97]">
          {frage.eingereicht ? "Eingereicht. Sie bekommen hier eine Rückmeldung." : "Gespeichert."}
        </div>
      )}

      {p.rueckmeldung && (p.status === "zurueck" || p.status === "angenommen") && (
        <section
          className={`mb-6 rounded-xl border p-5 ${
            p.status === "angenommen" ? "border-[#3ddc97]/30 bg-[#3ddc97]/[0.04]" : "border-[#f5a524]/30 bg-[#f5a524]/[0.04]"
          }`}
        >
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#f0f0f0]">
            <MessageSquareText size={15} className={p.status === "angenommen" ? "text-[#3ddc97]" : "text-[#f5a524]"} />
            Rückmeldung{p.bewertetAm ? ` vom ${p.bewertetAm.toLocaleDateString("de-DE")}` : ""}
          </h2>
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[#c9d4e4]">{p.rueckmeldung}</p>
        </section>
      )}

      <form action={projektSpeichern} className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5 sm:p-6">
        <input type="hidden" name="id" value={p.id} />
        <div className="space-y-5">
          <label className="block">
            <span className={beschriftung}>Titel</span>
            <input name="titel" defaultValue={p.titel} maxLength={160} required disabled={!offen} className={feld} />
          </label>
          <label className="block">
            <span className={beschriftung}>Ausgangslage</span>
            <span className={hilfe}>Wo standen Sie? Welche Aufgabe hat wie viel Zeit gekostet, was hat nicht funktioniert?</span>
            <textarea name="ausgangslage" defaultValue={p.ausgangslage} rows={5} maxLength={6000} disabled={!offen} className={feld} />
          </label>
          <label className="block">
            <span className={beschriftung}>Vorgehen</span>
            <span className={hilfe}>Was haben Sie getan — welche Schritte, welche Prompts, was haben Sie verworfen?</span>
            <textarea name="vorgehen" defaultValue={p.vorgehen} rows={6} maxLength={6000} disabled={!offen} className={feld} />
          </label>
          <label className="block">
            <span className={beschriftung}>Ergebnis</span>
            <span className={hilfe}>Was ist jetzt anders? Am besten mit einer Zahl: Minuten je Vorgang, Fehler je Woche.</span>
            <textarea name="ergebnis" defaultValue={p.ergebnis} rows={5} maxLength={6000} disabled={!offen} className={feld} />
          </label>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block">
              <span className={beschriftung}>Eingesetzte Werkzeuge</span>
              <input name="werkzeuge" defaultValue={p.werkzeuge} maxLength={300} placeholder="mit Komma getrennt" disabled={!offen} className={feld} />
            </label>
            <label className="block">
              <span className={beschriftung}>Link (freiwillig)</span>
              <input name="link" type="url" defaultValue={p.link ?? ""} maxLength={500} placeholder="https://…" disabled={!offen} className={feld} />
            </label>
          </div>
        </div>

        {offen && (
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <button className="rounded-lg bg-[#00b8ff] px-5 py-2.5 text-xs font-semibold text-black hover:bg-[#33c7ff]">Speichern</button>
            {mitReview && (
              <button
                formAction={projektEinreichen}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-4 py-2.5 text-xs text-[#c9d4e4] hover:border-[#00b8ff]/60 hover:text-[#f0f0f0]"
              >
                <Send size={13} /> {p.status === "zurueck" ? "Speichern und erneut einreichen" : "Speichern und zur Rückmeldung einreichen"}
              </button>
            )}
          </div>
        )}
        {offen && mitReview && (
          <p className="mt-3 text-[11px] leading-relaxed text-[#7b8da5]">
            Beim Einreichen liest ein Mensch bei OKUN Ihr Projekt und schreibt Ihnen zurück. Bis dahin lässt es sich
            nicht ändern; zurückziehen können Sie es jederzeit. Schreiben Sie nichts hinein, was Ihren Betrieb nicht
            verlassen darf. Nötig sind je mindestens {MINDESTENS} Zeichen zu Ausgangslage, Vorgehen und Ergebnis.
          </p>
        )}
      </form>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        {p.status === "eingereicht" && (
          <form action={projektZurueckziehen}>
            <input type="hidden" name="id" value={p.id} />
            <button className="inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3.5 py-2 text-xs text-[#c9d4e4] hover:border-[#00b8ff]/60">
              <Undo2 size={13} /> Einreichung zurückziehen
            </button>
          </form>
        )}
        {darfLoeschen(p.status) && (
          <details className="rounded-lg border border-[#1a2840] bg-[#0c1520]">
            <summary className="flex cursor-pointer items-center gap-2 px-3.5 py-2 text-xs text-[#8a9bb0] hover:text-[#ff6b6b]">
              <Trash2 size={13} /> Projekt löschen
            </summary>
            <form action={projektLoeschen} className="border-t border-[#12203a] px-3.5 py-3">
              <input type="hidden" name="id" value={p.id} />
              <p className="mb-3 max-w-[420px] text-xs leading-relaxed text-[#8a9bb0]">
                Das Projekt wird gelöscht — auch die Rückmeldung dazu. Das lässt sich nicht zurücknehmen.
              </p>
              <button className="rounded-md border border-[#ff6b6b]/50 px-3 py-1.5 text-[11px] text-[#ff6b6b] hover:bg-[#ff6b6b]/10">
                Endgültig löschen
              </button>
            </form>
          </details>
        )}
      </div>
    </div>
  );
}
