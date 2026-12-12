import Link from "next/link";
import { LineChart, Route } from "lucide-react";

import { alsMitglied } from "@/lib/akademie/mitglied";
import { ROLLEN, ZEITEN, ZIELE, alsAnteil, type Profilzeile } from "@/lib/akademie/profil";
import { kursprofile } from "@/lib/akademie/profil-dienst";

import { einstufen } from "./aktionen";

export const dynamic = "force-dynamic";

const LESART: Record<Profilzeile["lesart"], { text: string; farbe: string } | null> = {
  bestaetigt: { text: "Einschätzung und Nachweis passen zusammen", farbe: "text-[#8a9bb0]" },
  unterschaetzt: { text: "Sie können hier mehr, als Sie sich zutrauen", farbe: "text-[#3ddc97]" },
  ueberschaetzt: { text: "Hier lohnt es sich, noch zu üben", farbe: "text-[#f5a524]" },
  offen: null,
};

const feld =
  "w-full rounded-lg border border-[#1a2840] bg-[#080c14] px-3 py-2.5 text-sm text-[#f0f0f0] focus:border-[#00b8ff] focus:outline-none";

/**
 * Das Kompetenzprofil.
 *
 * Zwei Dinge nebeneinander: wie jemand sich einschätzt und was er in den
 * Übungen gezeigt hat. Weder das eine noch das andere ist allein die
 * Wahrheit — interessant ist, wo sie auseinanderliegen.
 */
export default async function ProfilSeite({
  searchParams,
}: {
  searchParams: Promise<{ kurs?: string; gespeichert?: string; neu?: string }>;
}) {
  const kreis = await alsMitglied("/akademie/profil");
  const [profile, frage] = await Promise.all([kursprofile(kreis.userId), searchParams]);
  const p = profile.find((x) => x.produktId === frage.kurs) ?? profile[0];

  if (!p) return null;
  const mitBaum = p.kompetenzen.length > 0;
  const zeigeFormular = mitBaum && (p.einstufungen === 0 || frage.neu === "1");
  const tag = (d: Date) => d.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="max-w-[820px]">
      <div className="mb-2 flex items-center gap-2.5">
        <LineChart size={18} className="text-[#00b8ff]" />
        <h1 className="text-2xl font-bold text-[#f0f0f0]">Mein Kompetenzprofil</h1>
      </div>
      <p className="mb-6 max-w-[640px] text-sm leading-relaxed text-[#8a9bb0]">
        Wie Sie sich einschätzen — und was Sie in den Übungen gezeigt haben. Das Profil sehen nur Sie.
      </p>

      {profile.length > 1 && (
        <nav className="mb-6 flex flex-wrap gap-2" aria-label="Kurs">
          {profile.map((x) => (
            <Link
              key={x.produktId}
              href={`/akademie/profil?kurs=${x.produktId}`}
              aria-current={x.produktId === p.produktId ? "page" : undefined}
              className={`rounded-full border px-3 py-1.5 text-xs ${
                x.produktId === p.produktId ? "border-[#00b8ff] bg-[#00b8ff]/10 text-[#00b8ff]" : "border-[#1a2840] text-[#8a9bb0] hover:text-[#c9d4e4]"
              }`}
            >
              {x.produktName}
            </Link>
          ))}
        </nav>
      )}

      {frage.gespeichert && (
        <div role="status" className="mb-6 rounded-lg border border-[#3ddc97]/30 bg-[#3ddc97]/[0.05] px-4 py-3 text-sm text-[#3ddc97]">
          Einstufung gespeichert. Ihr Lernpfad richtet sich jetzt danach.
        </div>
      )}

      {!mitBaum ? (
        <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-6 text-sm leading-relaxed text-[#8a9bb0]">
          Für diesen Kurs sind noch keine Kompetenzen eingerichtet. Ihren Fortschritt sehen Sie unter „Können“ — und
          der{" "}
          <Link href="/akademie/lernpfad" className="text-[#00b8ff] hover:underline">
            Lernpfad
          </Link>{" "}
          führt Sie trotzdem durch die Lektionen.
        </div>
      ) : (
        <>
          {p.einstufungen > 0 && (
            <section className="mb-8">
              <ul className="space-y-2.5">
                {p.zeilen.map((z) => {
                  const lesart = LESART[z.lesart];
                  return (
                    <li key={z.id} className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-4 sm:p-5">
                      <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <h2 className="mr-auto text-sm font-semibold text-[#f0f0f0]">{z.titel}</h2>
                        <span className="font-mono text-[11px] text-[#7b8da5]">
                          {z.bestanden} von {z.von} Übungen
                        </span>
                      </div>
                      {/* Der Balken ist der Nachweis; die Marken darüber sind die Einschätzungen. */}
                      <div className="relative h-2 rounded-full bg-[#12203a]">
                        <div className="ak-fuellen h-full rounded-full bg-[#00b8ff]" style={{ width: `${z.nachgewiesen}%` }} />
                        {z.anfangs !== null && (
                          <span
                            aria-hidden
                            className="absolute top-1/2 h-4 w-[2px] -translate-y-1/2 rounded bg-[#8a9bb0]"
                            style={{ left: `${alsAnteil(z.anfangs)}%` }}
                          />
                        )}
                        {z.jetzt !== null && (
                          <span
                            aria-hidden
                            className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#f0f0f0] bg-[#0c1520]"
                            style={{ left: `${alsAnteil(z.jetzt)}%` }}
                          />
                        )}
                      </div>
                      <p className="mt-2.5 text-[12px] leading-relaxed text-[#8a9bb0]">
                        Nachgewiesen: {z.nachgewiesen} %
                        {z.anfangs !== null && ` · eingeschätzt${z.jetzt !== null ? " am Anfang" : ""}: ${z.anfangs} von 5`}
                        {z.jetzt !== null && ` · zuletzt: ${z.jetzt} von 5`}
                        {lesart && <span className={`block ${lesart.farbe}`}>{lesart.text}</span>}
                      </p>
                    </li>
                  );
                })}
              </ul>
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-[#7b8da5]" aria-label="Legende">
                <li className="flex items-center gap-1.5">
                  <span className="h-1.5 w-4 rounded-full bg-[#00b8ff]" /> in Übungen nachgewiesen
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="h-3 w-[2px] rounded bg-[#8a9bb0]" /> eigene Einschätzung{p.einstufungen > 1 ? " am Anfang" : ""}
                </li>
                {p.einstufungen > 1 && (
                  <li className="flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full border-2 border-[#f0f0f0]" /> eigene Einschätzung zuletzt
                  </li>
                )}
              </ul>
              <p className="mt-4 text-[12px] text-[#7b8da5]">
                {p.erste && `Erste Einstufung am ${tag(p.erste.am)}`}
                {p.einstufungen > 1 && p.neueste && ` · zuletzt am ${tag(p.neueste.am)}`}
                {!zeigeFormular && (
                  <>
                    {" · "}
                    <Link href={`/akademie/profil?kurs=${p.produktId}&neu=1`} className="text-[#00b8ff] hover:underline">
                      Neu einstufen
                    </Link>
                  </>
                )}
              </p>
            </section>
          )}

          {zeigeFormular && (
            <form action={einstufen} className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5 sm:p-6">
              <input type="hidden" name="produktId" value={p.produktId} />
              <h2 className="mb-1 text-[17px] font-semibold text-[#f0f0f0]">
                {p.einstufungen === 0 ? "Wo stehen Sie?" : "Neu einstufen"}
              </h2>
              <p className="mb-5 text-[13px] leading-relaxed text-[#8a9bb0]">
                {p.einstufungen === 0
                  ? "Zwei Minuten. Es gibt keine falschen Antworten — die Einstufung bestimmt nur, in welcher Reihenfolge Ihr Lernpfad die Themen vorschlägt. Ihre erste Einstufung bleibt als Vergleich stehen."
                  : "Ihre erste Einstufung bleibt stehen. Diese hier zeigt, wie Sie sich jetzt sehen."}
              </p>

              <div className="mb-6 grid gap-4 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1 block text-xs text-[#c9d4e4]">Ihre Rolle</span>
                  <select name="rolle" defaultValue={p.neueste?.rolle ?? ""} className={feld}>
                    <option value="">— keine Angabe —</option>
                    {ROLLEN.map((r) => (
                      <option key={r.wert} value={r.wert}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-[#c9d4e4]">Worum es Ihnen geht</span>
                  <select name="ziel" defaultValue={p.neueste?.ziel ?? ""} className={feld}>
                    <option value="">— keine Angabe —</option>
                    {ZIELE.map((z) => (
                      <option key={z.wert} value={z.wert}>
                        {z.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-[#c9d4e4]">Zeit je Woche</span>
                  <select name="zeit" defaultValue={String(p.neueste?.zeit ?? 60)} className={feld}>
                    {ZEITEN.map((z) => (
                      <option key={z.wert} value={z.wert}>
                        {z.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <p className="mb-3 text-xs text-[#c9d4e4]">Wie sicher fühlen Sie sich? 1 = gar nicht, 5 = sehr sicher</p>
              <div className="space-y-3">
                {p.kompetenzen.map((k) => (
                  <fieldset key={k.id} className="flex flex-col gap-2 rounded-lg border border-[#12203a] px-3.5 py-3 sm:flex-row sm:items-center">
                    <legend className="sr-only">{k.titel}</legend>
                    <span aria-hidden className="min-w-0 flex-1 text-[13px] text-[#c9d4e4]">
                      {k.titel}
                    </span>
                    <span className="flex gap-1.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <label
                          key={n}
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#1a2840] font-mono text-sm text-[#8a9bb0] transition-colors hover:border-[#2a3d5c] has-[:checked]:border-[#00b8ff] has-[:checked]:bg-[#00b8ff]/10 has-[:checked]:text-[#00b8ff] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#00b8ff]"
                        >
                          <input
                            type="radio"
                            name={`k_${k.id}`}
                            value={n}
                            defaultChecked={(p.neueste?.kompetenzen[k.id] ?? 0) === n}
                            className="sr-only"
                            aria-label={`${n} von 5`}
                          />
                          {n}
                        </label>
                      ))}
                    </span>
                  </fieldset>
                ))}
              </div>

              <div className="mt-6 flex items-center gap-3">
                <button className="rounded-lg bg-[#00b8ff] px-5 py-2.5 text-xs font-semibold text-black hover:bg-[#33c7ff]">
                  Einstufung speichern
                </button>
                {p.einstufungen > 0 && (
                  <Link href={`/akademie/profil?kurs=${p.produktId}`} className="text-xs text-[#8a9bb0] hover:text-[#c9d4e4]">
                    Abbrechen
                  </Link>
                )}
              </div>
            </form>
          )}

          <Link
            href="/akademie/lernpfad"
            className="mt-8 flex items-center gap-3 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5 transition-colors hover:border-[#00b8ff]/50"
          >
            <Route size={18} className="shrink-0 text-[#00b8ff]" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[#f0f0f0]">Zum Lernpfad</span>
              <span className="block text-[12.5px] text-[#8a9bb0]">
                {p.schritte.length === 0
                  ? "Alles erledigt."
                  : `${p.schritte.length} ${p.schritte.length === 1 ? "Schritt" : "Schritte"} in ${p.wochen.length} ${p.wochen.length === 1 ? "Woche" : "Wochen"} — als Nächstes: ${p.schritte[0].titel}`}
              </span>
            </span>
          </Link>
        </>
      )}
    </div>
  );
}
