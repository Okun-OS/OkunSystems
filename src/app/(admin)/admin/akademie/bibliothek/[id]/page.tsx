import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import {
  BESCHREIBUNG,
  istEintragsart,
  jaNein,
  leseDaten,
  liste,
  zeichen,
  zeilen,
  type Eintragsart,
} from "@/lib/akademie/bibliothek";

import { loescheEintrag, speichereEintrag } from "../actions";
import { Zeileneditor } from "../Zeileneditor";

export const dynamic = "force-dynamic";

const karte = "bg-[#0c1520] border border-[#1a2840] rounded-xl p-6 mb-6";
const feld =
  "w-full bg-[#080c14] border border-[#1a2840] rounded-lg px-3 py-2 text-sm text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none";
const beschriftung = "mb-1 block text-xs text-[#c9d4e4]";
const hilfe = "mt-1 block text-[11px] leading-relaxed text-[#5b6b7f]";

/**
 * Ein Eintrag der Bibliothek — anlegen oder ändern.
 *
 * Das Formular entsteht aus der Feldliste der Art. Oben, was jeder Eintrag
 * hat; darunter, was nur diese Art braucht.
 */
export default async function EintragVerwaltung({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ art?: string; gespeichert?: string; fehlt?: string }>;
}) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");

  const { id } = await params;
  const frage = await searchParams;
  const neu = id === "neu";

  const eintrag = neu ? null : await db.akademieEintrag.findUnique({ where: { id } });
  if (!neu && !eintrag) notFound();

  const artRoh = eintrag?.art ?? frage.art ?? "";
  if (!istEintragsart(artRoh)) notFound();
  const art: Eintragsart = artRoh;
  const b = BESCHREIBUNG[art];
  const daten = leseDaten(art, eintrag?.daten ?? "{}");

  const [produkte, lektionen, kategorien] = await Promise.all([
    db.akademieProdukt.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, istTest: true } }),
    db.learningLesson.findMany({
      where: { chapter: { category: { akademieProdukte: { some: {} } } } },
      orderBy: [{ chapter: { order: "asc" } }, { order: "asc" }],
      select: { id: true, title: true, chapter: { select: { title: true } } },
    }),
    db.akademieEintrag.findMany({
      where: { art, kategorie: { not: null } },
      distinct: ["kategorie"],
      select: { kategorie: true },
      orderBy: { kategorie: "asc" },
    }),
  ]);

  return (
    <div className="max-w-[820px] mx-auto">
      <Link
        href={`/admin/akademie/bibliothek?art=${art}`}
        className="text-[#5b6b7f] hover:text-[#c9d4e4] text-xs flex items-center gap-1 mb-6"
      >
        <ArrowLeft size={14} /> {b.mehrzahl}
      </Link>

      <h1 className="text-2xl font-bold text-[#f0f0f0] mb-1">{neu ? `${b.einzahl} anlegen` : eintrag?.titel}</h1>
      <p className="text-[#888] text-sm mb-6">
        {b.einzahl}
        {eintrag && (eintrag.sichtbar ? " · sichtbar" : " · Entwurf")}
      </p>

      {frage.fehlt && (
        <div role="alert" className="mb-6 rounded-lg border border-[#f5a524]/40 bg-[#f5a524]/[0.06] px-4 py-3 text-sm text-[#f5a524]">
          Gespeichert, aber nicht veröffentlicht. Es fehlt: {frage.fehlt}.
        </div>
      )}
      {frage.gespeichert && !frage.fehlt && (
        <div role="status" className="mb-6 rounded-lg border border-[#3ddc97]/30 bg-[#3ddc97]/[0.05] px-4 py-3 text-sm text-[#3ddc97]">
          Gespeichert.
        </div>
      )}

      <form action={speichereEintrag}>
        <input type="hidden" name="id" value={eintrag?.id ?? ""} />
        <input type="hidden" name="art" value={art} />

        <div className={karte}>
          <div className="space-y-4">
            <label className="block">
              <span className={beschriftung}>Titel</span>
              <input name="titel" defaultValue={eintrag?.titel ?? ""} maxLength={160} required className={feld} />
            </label>
            <label className="block">
              <span className={beschriftung}>{b.kurzLabel}</span>
              <textarea name="kurz" defaultValue={eintrag?.kurz ?? ""} rows={2} maxLength={400} className={feld} />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={beschriftung}>Kategorie</span>
                <input
                  name="kategorie"
                  defaultValue={eintrag?.kategorie ?? ""}
                  maxLength={60}
                  list="kategorien"
                  className={feld}
                />
                <datalist id="kategorien">
                  {kategorien.map((k) => (
                    <option key={k.kategorie} value={k.kategorie ?? ""} />
                  ))}
                </datalist>
                <span className={hilfe}>Danach lässt sich die Liste eingrenzen.</span>
              </label>
              <label className="block">
                <span className={beschriftung}>Schlagworte</span>
                <input name="tags" defaultValue={eintrag?.tags ?? ""} maxLength={400} placeholder="E-Mail, Vertrieb" className={feld} />
                <span className={hilfe}>Mit Komma getrennt. Die Suche findet sie.</span>
              </label>
            </div>
            {b.mitDatum && (
              <label className="block max-w-[220px]">
                <span className={beschriftung}>Datum</span>
                <input
                  type="date"
                  name="datum"
                  defaultValue={eintrag?.datum ? eintrag.datum.toISOString().slice(0, 10) : ""}
                  className={feld}
                />
              </label>
            )}
            {b.inhaltLabel && (
              <label className="block">
                <span className={beschriftung}>{b.inhaltLabel}</span>
                <textarea name="inhalt" defaultValue={eintrag?.inhalt ?? ""} rows={7} className={`${feld} font-mono text-xs`} />
                <span className={hilfe}>
                  Überschriften mit #, Listen mit -, fett mit **…**, Links als [Text](https://…).
                </span>
              </label>
            )}
          </div>
        </div>

        <div className={karte}>
          <div className="space-y-5">
            {b.felder.map((f) => {
              const name = `d_${f.schluessel}`;
              if (f.art === "zeilen") {
                return (
                  <div key={f.schluessel}>
                    <p className={beschriftung}>{f.label}</p>
                    {f.hilfe && <p className="mb-3 text-[11px] leading-relaxed text-[#5b6b7f]">{f.hilfe}</p>}
                    <Zeileneditor name={name} spalten={f.spalten} anfang={zeilen(daten, f.schluessel)} einheit={f.einheit} />
                  </div>
                );
              }
              if (f.art === "ja_nein") {
                return (
                  <label key={f.schluessel} className="flex items-center gap-2 text-sm text-[#c9d4e4]">
                    <input type="checkbox" name={name} defaultChecked={jaNein(daten, f.schluessel)} className="accent-[#00b8ff]" />
                    {f.label}
                  </label>
                );
              }
              return (
                <label key={f.schluessel} className="block">
                  <span className={beschriftung}>{f.label}</span>
                  {f.art === "text" ? (
                    <textarea
                      name={name}
                      defaultValue={zeichen(daten, f.schluessel)}
                      rows={f.schluessel === "text" || f.schluessel === "vorlage" ? 12 : 4}
                      placeholder={f.platzhalter}
                      className={`${feld} ${f.schluessel === "text" || f.schluessel === "vorlage" ? "font-mono text-xs" : ""}`}
                    />
                  ) : f.art === "liste" ? (
                    <textarea
                      name={name}
                      defaultValue={liste(daten, f.schluessel).join("\n")}
                      rows={4}
                      placeholder="Je Zeile ein Punkt"
                      className={feld}
                    />
                  ) : f.art === "auswahl" ? (
                    <select name={name} defaultValue={zeichen(daten, f.schluessel)} className={feld}>
                      <option value="">— keine Angabe —</option>
                      {f.optionen.map((o) => (
                        <option key={o.wert} value={o.wert}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={f.art === "adresse" ? "url" : "text"}
                      name={name}
                      defaultValue={zeichen(daten, f.schluessel)}
                      placeholder={f.platzhalter ?? (f.art === "adresse" ? "https://…" : undefined)}
                      className={feld}
                    />
                  )}
                  {f.hilfe && <span className={hilfe}>{f.hilfe}</span>}
                </label>
              );
            })}
          </div>
        </div>

        <div className={karte}>
          <h2 className="text-[#f0f0f0] font-semibold text-sm mb-4">Wer es sieht</h2>
          <div className="space-y-4">
            <label className="flex items-start gap-2 text-sm text-[#c9d4e4]">
              <input type="checkbox" name="sichtbar" defaultChecked={eintrag?.sichtbar ?? false} className="mt-1 accent-[#00b8ff]" />
              <span>
                Für Mitglieder sichtbar
                <span className={hilfe}>Ohne Haken bleibt der Eintrag ein Entwurf.</span>
              </span>
            </label>
            <label className="flex items-start gap-2 text-sm text-[#c9d4e4]">
              <input type="checkbox" name="istTest" defaultChecked={eintrag?.istTest ?? false} className="mt-1 accent-[#00b8ff]" />
              <span>
                Testinhalt
                <span className={hilfe}>
                  Sehen nur Konten mit einem Testprodukt, und dort mit dem Kennzeichen „Testinhalt“.
                </span>
              </span>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={beschriftung}>Nur für Käufer von</span>
                <select name="produktId" defaultValue={eintrag?.produktId ?? ""} className={feld}>
                  <option value="">Alle Mitglieder</option>
                  {produkte.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.istTest ? " (Test)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className={beschriftung}>Gehört zur Lektion</span>
                <select name="lektionId" defaultValue={eintrag?.lektionId ?? ""} className={feld}>
                  <option value="">Keine</option>
                  {lektionen.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.chapter.title} — {l.title}
                    </option>
                  ))}
                </select>
                <span className={hilfe}>Der Eintrag erscheint dann auch unter dieser Lektion.</span>
              </label>
            </div>
          </div>
        </div>

        <div className="mb-10 flex justify-end">
          <button
            type="submit"
            className="bg-[#00b8ff] text-black font-semibold text-xs rounded-lg px-5 py-2.5 hover:bg-[#33c7ff] transition-colors"
          >
            Speichern
          </button>
        </div>
      </form>

      {eintrag && (
        <details className="mb-10 rounded-lg border border-[#1a2840] bg-[#0c1520]">
          <summary className="flex cursor-pointer items-center gap-2 px-4 py-3 text-xs text-[#8a9bb0] hover:text-[#ff6b6b]">
            <Trash2 size={13} /> Eintrag löschen
          </summary>
          <form action={loescheEintrag} className="border-t border-[#12203a] px-4 py-3">
            <input type="hidden" name="id" value={eintrag.id} />
            <p className="mb-3 text-xs leading-relaxed text-[#8a9bb0]">
              Der Eintrag verschwindet aus der Bibliothek. Wer ihn sich gemerkt hat, sieht dort „nicht mehr
              verfügbar“. Das lässt sich nicht zurücknehmen — zum bloßen Ausblenden genügt es, den Haken
              bei „sichtbar“ zu entfernen.
            </p>
            <button className="rounded-md border border-[#ff6b6b]/50 px-3 py-1.5 text-[11px] text-[#ff6b6b] hover:bg-[#ff6b6b]/10">
              Endgültig löschen
            </button>
          </form>
        </details>
      )}
    </div>
  );
}
