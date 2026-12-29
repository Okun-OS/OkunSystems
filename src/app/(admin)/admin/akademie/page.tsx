import { redirect } from "next/navigation";
import Link from "next/link";
import { Cpu, GraduationCap, Euro, ShieldAlert, ToggleLeft, ToggleRight, Gift, Monitor } from "lucide-react";

import { wartendeProjekte } from "@/lib/akademie/projekte-dienst";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { formatCents } from "@/lib/money";
import { freigabestand } from "@/lib/akademie/zugriff";
import { emailMoeglich } from "@/lib/email";
import { verdachtsliste } from "@/lib/akademie/geraete-dienst";
import { SLOTS, WECHSEL_SPERRE_TAGE } from "@/lib/akademie/zugang";
import { TAGESGRENZE, kiKosten } from "@/lib/akademie/ki-budget";
import { offeneVertonungen } from "@/lib/akademie/lernen/sprecherdienst";

import {
  erstatteKauf,
  legeProduktAn,
  raeumeGeraet,
  schalteFreigabe,
  schenkeZugang,
  speichereProdukt,
} from "./actions";

import { Reiter } from "./Reiter";

export const dynamic = "force-dynamic";

const feld =
  "w-full bg-[#080c14] border border-[#1a2840] rounded-lg px-3 py-2 text-sm text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none";
const knopf =
  "bg-[#00b8ff] text-black font-semibold text-xs rounded-lg px-4 py-2 hover:bg-[#33c7ff] transition-colors";
const karte = "bg-[#0c1520] border border-[#1a2840] rounded-xl p-6 mb-6";

function euro(cents: number | null | undefined): string {
  return cents === null || cents === undefined ? "" : (cents / 100).toFixed(2).replace(".", ",");
}

export default async function AkademieVerwaltung() {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") redirect("/login");

  const [produkte, kategorien, freigaben, kaeufe, verdacht, kosten, wartend, offeneAufgaben] = await Promise.all([
    db.akademieProdukt.findMany({
      orderBy: { createdAt: "asc" },
      include: { _count: { select: { kaeufe: true, berechtigungen: true } } },
    }),
    db.learningCategory.findMany({ orderBy: { order: "asc" }, select: { id: true, title: true } }),
    freigabestand(),
    db.akademieKauf.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      include: { produkt: { select: { name: true } } },
    }),
    verdachtsliste(),
    kiKosten(30),
    wartendeProjekte(),
    // Die Zahl am Reiter „Offene Aufgaben“. Scheitert das Lesen, steht dort null — die Übersicht bleibt bedienbar.
    offeneVertonungen().catch(() => 0),
  ]);

  const gruppen = [...new Set(freigaben.map((f) => f.gruppe))];
  const postGeht = emailMoeglich();

  return (
    <div className="max-w-[900px] mx-auto">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#f0f0f0]">OKUN Academy</h1>
          <p className="text-[#888] text-sm mt-1">
            Produkte, Preise, Zugänge. Videos liegen in der{" "}
            <Link href="/admin/lernen" className="text-[#00b8ff] hover:underline">
              Learning Library
            </Link>
            , Kapitel und Materialien unter{" "}
            <Link href="/admin/akademie/inhalte" className="text-[#00b8ff] hover:underline">
              Inhalte
            </Link>
            , Prompts, Werkzeuge und Lexikon in der{" "}
            <Link href="/admin/akademie/bibliothek" className="text-[#00b8ff] hover:underline">
              Bibliothek
            </Link>
            , Übungen unter{" "}
            <Link href="/admin/akademie/uebungen" className="text-[#00b8ff] hover:underline">
              Übungen
            </Link>
            , der{" "}
            <Link href="/admin/akademie/kompetenzen" className="text-[#00b8ff] hover:underline">
              Kompetenzbaum
            </Link>
            , eingereichte{" "}
            <Link href="/admin/akademie/projekte" className="text-[#00b8ff] hover:underline">
              Projekte{wartend > 0 ? ` (${wartend} offen)` : ""}
            </Link>
            ,{" "}
            <Link href="/admin/akademie/pruefungen" className="text-[#00b8ff] hover:underline">
              Prüfungen
            </Link>{" "}
            ,{" "}
            <Link href="/admin/akademie/erinnerungen" className="text-[#00b8ff] hover:underline">
              Lernerinnerungen
            </Link>{" "}
            und{" "}
            <Link href="/admin/akademie/lektionsinhalte" className="text-[#00b8ff] hover:underline">
              programmierte Lektionen
            </Link>
            .
          </p>
        </div>
        <GraduationCap size={22} className="text-[#00b8ff] shrink-0 mt-1" />
      </div>

      <Reiter aktiv="uebersicht" offen={offeneAufgaben} />

      {!postGeht && (
        <div className="bg-[#1f0e0e] border border-[#4a1a1a] rounded-xl p-5 mb-6">
          <p className="text-[#ff6b6b] font-semibold text-sm mb-1.5">Kein Mailversand eingerichtet</p>
          <p className="text-[#d4a0a0] text-xs leading-relaxed">
            Ohne <code>RESEND_API_KEY</code> und <code>EMAIL_FROM</code> gehen keine Zugangsdaten
            nach dem Kauf heraus und keine Gerätecodes. Verkaufen lässt sich so nicht: Der Käufer
            zahlt und bekommt nichts. Die Gerätebestätigung ist deshalb vorläufig ausgesetzt — neue
            Geräte kommen ohne Code herein, bis der Versand steht.
          </p>
        </div>
      )}

      {/* ——— Produkte ——— */}
      <div className={karte}>
        <div className="flex items-center gap-2 mb-5">
          <Euro size={16} className="text-[#00b8ff]" />
          <h2 className="text-[#f0f0f0] font-semibold text-sm">Produkte</h2>
        </div>

        {produkte.length === 0 && (
          <p className="text-[#888] text-xs mb-5">Noch kein Produkt angelegt.</p>
        )}

        <div className="space-y-4 mb-6">
          {produkte.map((p) => (
            <form key={p.id} action={speichereProdukt} className="border border-[#12203a] rounded-lg p-4">
              <input type="hidden" name="id" value={p.id} />
              <div className="flex items-center justify-between gap-3 mb-3">
                <span className="flex items-center gap-2.5">
                  {p.art === "radar" && (
                    <span className="rounded-full border border-[#00b8ff]/40 px-2 py-0.5 text-[10.5px] font-medium text-[#7cd4ff]" data-art="radar">
                      Radar
                    </span>
                  )}
                  <code className="text-[11px] text-[#5b6b7f]">{p.art === "radar" ? "/radar" : `/akademie/kaufen/${p.schluessel}`}</code>
                </span>
                <span className="text-[11px] text-[#5b6b7f]">
                  {p._count.kaeufe} Käufe · {p._count.berechtigungen} Zugänge
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <label className="block">
                  <span className="text-[11px] text-[#888] block mb-1">Name</span>
                  <input name="name" defaultValue={p.name} className={feld} />
                </label>
                <label className="block">
                  <span className="text-[11px] text-[#888] block mb-1">Untertitel</span>
                  <input name="untertitel" defaultValue={p.untertitel ?? ""} className={feld} />
                </label>
                <label className="block">
                  <span className="text-[11px] text-[#888] block mb-1">Preis (€, inkl. MwSt.)</span>
                  <input name="preis" defaultValue={euro(p.preisCents)} className={feld} />
                </label>
                {/* Sitze, Lernbereich und Updates gibt es nur bei Kursen. */}
                {p.art !== "radar" && (
                  <>
                    <label className="block">
                      <span className="text-[11px] text-[#888] block mb-1">
                        Zusätzlicher Sitz (€) — leer = keine Team-Sitze
                      </span>
                      <input name="sitzPreis" defaultValue={euro(p.zusatzSitzCents)} className={feld} />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-[#888] block mb-1">Lernbereich</span>
                      <select name="kategorieId" defaultValue={p.kategorieId ?? ""} className={feld}>
                        <option value="">— keiner —</option>
                        {kategorien.map((k) => (
                          <option key={k.id} value={k.id}>
                            {k.title}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-[#888] block mb-1">
                        Updates (Monate) — leer = unbegrenzt
                      </span>
                      <input name="updatesMonate" defaultValue={p.updatesMonate ?? ""} className={feld} />
                    </label>
                  </>
                )}
              </div>
              {p.art === "radar" && (
                <p className="text-[11px] text-[#8b9bb0] mb-3 leading-relaxed">
                  Schaltet das Radar zur Selbstanalyse frei. Name, Untertitel, Beschreibung und Preis stehen so auf der
                  Seite <code>/radar</code>. Analysen und Zugänge:{" "}
                  <Link href="/admin/akademie/radar" className="text-[#00b8ff] hover:underline">
                    Reiter „Radar“
                  </Link>
                  .
                </p>
              )}
              <label className="block mb-3">
                <span className="text-[11px] text-[#888] block mb-1">Beschreibung</span>
                <textarea name="beschreibung" defaultValue={p.beschreibung ?? ""} rows={2} className={feld} />
              </label>
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-5">
                  <label className="flex items-center gap-2 text-xs text-[#c9d4e4]">
                    <input type="checkbox" name="sichtbar" defaultChecked={p.sichtbar} className="accent-[#00b8ff]" />
                    sichtbar
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[#c9d4e4]">
                    <input type="checkbox" name="kaufbar" defaultChecked={p.kaufbar} className="accent-[#00b8ff]" />
                    kaufbar
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[#f59e0b]">
                    <input type="checkbox" name="istTest" defaultChecked={p.istTest} className="accent-[#f59e0b]" />
                    Testinhalt
                  </label>
                </div>
                <button type="submit" className={knopf}>
                  Speichern
                </button>
              </div>
            </form>
          ))}
        </div>

        <form action={legeProduktAn} className="border-t border-[#12203a] pt-5">
          <p className="text-[11px] text-[#888] mb-3">Neues Produkt</p>
          <div className="grid grid-cols-3 gap-3 mb-3">
            <input name="name" placeholder="Name" className={feld} required />
            <input name="untertitel" placeholder="Untertitel" className={feld} />
            <input name="preis" placeholder="Preis €" className={feld} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-1 items-center gap-3">
              <select name="art" className={`${feld} max-w-[150px]`} defaultValue="kurs" aria-label="Art des Produkts">
                <option value="kurs">Kurs</option>
                <option value="radar">Radar</option>
              </select>
              <select name="kategorieId" className={`${feld} max-w-[260px]`} defaultValue="" aria-label="Lernbereich">
                <option value="">Lernbereich später</option>
                {kategorien.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.title}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className={knopf}>
              Anlegen
            </button>
          </div>
          <p className="text-[11px] text-[#5b6b7f] mt-3">
            Neue Produkte sind zunächst unsichtbar und nicht kaufbar. Die Art (Kurs oder Radar) steht ab dem Anlegen
            fest.
          </p>
        </form>
      </div>

      {/* ——— Freigaben ——— */}
      <div className={karte}>
        <div className="flex items-center gap-2 mb-2">
          <ToggleRight size={16} className="text-[#00b8ff]" />
          <h2 className="text-[#f0f0f0] font-semibold text-sm">Freigaben</h2>
        </div>
        <p className="text-[#888] text-xs mb-5">
          Das meiste läuft, solange du es nicht abschaltest. Was laufend Geld kostet oder Daten
          Dritter berührt, ist aus, bis du es einschaltest. Grau heißt: läuft nicht — abgeschaltet
          oder weil eine Voraussetzung fehlt.
        </p>

        {gruppen.map((g) => (
          <div key={g} className="mb-5 last:mb-0">
            <p className="text-[11px] uppercase tracking-wide text-[#5b6b7f] mb-2">{g}</p>
            <div className="space-y-1">
              {freigaben
                .filter((f) => f.gruppe === g)
                .map((f) => (
                  <form key={f.schluessel} action={schalteFreigabe} className="flex items-center gap-3 py-1">
                    <input type="hidden" name="schluessel" value={f.schluessel} />
                    <input type="hidden" name="an" value={f.eigenerSchalter ? "0" : "1"} />
                    <button type="submit" className="shrink-0" title={f.eigenerSchalter ? "Abschalten" : "Anschalten"}>
                      {f.eigenerSchalter ? (
                        <ToggleRight size={20} className="text-[#00b8ff]" />
                      ) : (
                        <ToggleLeft size={20} className="text-[#3a4a5f]" />
                      )}
                    </button>
                    <span className={`text-xs ${f.laeuft ? "text-[#c9d4e4]" : "text-[#5b6b7f]"}`}>
                      {f.label}
                    </span>
                    {f.fehlt.length > 0 && (
                      <span className="text-[11px] text-[#f59e0b]">
                        wartet auf: {f.fehlt.join(", ")}
                      </span>
                    )}
                    {!f.standard && !f.eigenerSchalter && (
                      <span className="text-[11px] text-[#5b6b7f]">aus, bis du es einschaltest</span>
                    )}
                  </form>
                ))}
            </div>
          </div>
        ))}
      </div>

      {/* ——— KI-Kosten ——— */}
      <div className={karte}>
        <div className="flex items-center gap-2 mb-2">
          <Cpu size={16} className="text-[#00b8ff]" />
          <h2 className="text-[#f0f0f0] font-semibold text-sm">KI-Kosten, letzte 30 Tage</h2>
        </div>
        <p className="text-[#888] text-xs mb-5">
          Jeder Aufruf eines Modells steht hier. Grenzen je Person und Tag: {TAGESGRENZE.uebung}{" "}
          bewertete Übungen, {TAGESGRENZE.tutor} Tutor-Fragen, {TAGESGRENZE.playground}{" "}
          Playground-Läufe.
        </p>
        {kosten.aufrufe === 0 ? (
          <p className="text-[#888] text-xs">Noch keine Aufrufe.</p>
        ) : (
          <>
            <div className="flex gap-8 mb-5">
              <div>
                <p className="text-xl font-bold text-[#f0f0f0]">
                  {kosten.euro.toFixed(2).replace(".", ",")} €
                </p>
                <p className="text-[10px] uppercase tracking-wide text-[#5b6b7f]">gesamt</p>
              </div>
              <div>
                <p className="text-xl font-bold text-[#f0f0f0]">{kosten.aufrufe}</p>
                <p className="text-[10px] uppercase tracking-wide text-[#5b6b7f]">Aufrufe</p>
              </div>
              {kosten.jeZweck.map((z) => (
                <div key={z.zweck}>
                  <p className="text-xl font-bold text-[#c9d4e4]">
                    {z.euro.toFixed(2).replace(".", ",")} €
                  </p>
                  <p className="text-[10px] uppercase tracking-wide text-[#5b6b7f]">
                    {z.zweck} · {z.aufrufe}
                  </p>
                </div>
              ))}
            </div>
            <div className="space-y-1">
              {kosten.jePerson.map((p) => (
                <div key={p.userId} className="flex items-center justify-between gap-4 text-[11px]">
                  <span className="text-[#c9d4e4] truncate">{p.name ?? p.email}</span>
                  <span className="text-[#5b6b7f] shrink-0">
                    {p.aufrufe} Aufrufe · {p.euro.toFixed(2).replace(".", ",")} €
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* ——— Käufe ——— */}
      <div className={karte}>
        <div className="flex items-center gap-2 mb-5">
          <Euro size={16} className="text-[#00b8ff]" />
          <h2 className="text-[#f0f0f0] font-semibold text-sm">Käufe</h2>
        </div>
        {kaeufe.length === 0 ? (
          <p className="text-[#888] text-xs">Noch keine Käufe.</p>
        ) : (
          <div className="space-y-2">
            {kaeufe.map((k) => (
              <div key={k.id} className="flex items-center justify-between gap-4 border-b border-[#12203a] pb-2 last:border-0">
                <div className="min-w-0">
                  <p className="text-xs text-[#c9d4e4] truncate">
                    {k.email} · {k.produkt.name}
                    {k.sitze > 1 && <span className="text-[#5b6b7f]"> · {k.sitze} Sitze</span>}
                  </p>
                  <p className="text-[11px] text-[#5b6b7f]">
                    {k.createdAt.toLocaleDateString("de-DE")} · {formatCents(k.betragCents)} ·{" "}
                    {k.zustand}
                  </p>
                </div>
                {k.zustand === "bezahlt" && (
                  <form action={erstatteKauf}>
                    <input type="hidden" name="kaufId" value={k.id} />
                    <button
                      type="submit"
                      className="text-[11px] text-[#ff6b6b] hover:underline shrink-0"
                    >
                      Zugang widerrufen
                    </button>
                  </form>
                )}
              </div>
            ))}
          </div>
        )}

        <form action={schenkeZugang} className="border-t border-[#12203a] mt-5 pt-5">
          <div className="flex items-center gap-2 mb-3">
            <Gift size={14} className="text-[#00b8ff]" />
            <p className="text-[11px] text-[#888]">Zugang schenken (Konto muss bestehen)</p>
          </div>
          <div className="flex gap-3">
            <input name="email" placeholder="E-Mail" className={feld} required />
            <select name="produktId" className={feld} required defaultValue="">
              <option value="" disabled>
                Produkt
              </option>
              {produkte.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button type="submit" className={`${knopf} shrink-0`}>
              Geben
            </button>
          </div>
        </form>
      </div>

      {/* ——— Verdacht ——— */}
      <div className={karte}>
        <div className="flex items-center gap-2 mb-2">
          <ShieldAlert size={16} className="text-[#f59e0b]" />
          <h2 className="text-[#f0f0f0] font-semibold text-sm">Auffällige Nutzung</h2>
        </div>
        <p className="text-[#888] text-xs mb-5">
          {SLOTS} Geräte je Zugang, Tausch höchstens einmal in {WECHSEL_SPERRE_TAGE} Tagen. Diese Liste
          sperrt nichts — am schwersten wiegt, wenn zwei gleichzeitig schauen wollten.
        </p>
        {verdacht.length === 0 ? (
          <p className="text-[#888] text-xs">Nichts auffällig.</p>
        ) : (
          <div className="space-y-2">
            {verdacht.map((v) => (
              <div key={v.userId} className="flex items-center justify-between gap-4 border-b border-[#12203a] pb-2 last:border-0">
                <div className="min-w-0">
                  <p className="text-xs text-[#c9d4e4] truncate">{v.name ?? v.email}</p>
                  <p className="text-[11px] text-[#5b6b7f]">
                    {v.geraeteGesehen} Geräte · {v.orte} Netze · {v.wechsel} Wechsel
                    {v.vielGeladen > 0 ? ` · an ${v.vielGeladen} ${v.vielGeladen === 1 ? "Tag" : "Tagen"} ein Video auffällig oft geladen` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`text-xs font-semibold ${
                      v.wert >= 60 ? "text-[#ff6b6b]" : v.wert >= 30 ? "text-[#f59e0b]" : "text-[#5b6b7f]"
                    }`}
                  >
                    {v.wert}
                  </span>
                  <Link
                    href={`/admin/akademie/zugang/${v.userId}`}
                    className="text-[11px] text-[#00b8ff] hover:underline flex items-center gap-1"
                  >
                    <Monitor size={12} /> Geräte
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* raeumeGeraet wird auf der Geräteseite benutzt */}
      <form action={raeumeGeraet} className="hidden" />
    </div>
  );
}
