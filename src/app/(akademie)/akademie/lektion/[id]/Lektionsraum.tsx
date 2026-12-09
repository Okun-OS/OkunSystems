"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Library,
  ListVideo,
  NotebookPen,
  Pencil,
  Presentation,
  ScrollText,
  Search,
  TerminalSquare,
  Trash2,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";

import { Dokument } from "@/components/akademie/dokument";
import { aktivesKapitel, formatGroesse, formatZeit } from "@/lib/akademie/lektion";
import type { Lektionsumgebung, MaterialKarte, NotizKarte } from "@/lib/akademie/lektionsdaten";

import { lektionMerken, merkerLoeschen, notizLoeschen, notizSpeichern } from "./aktionen";
import { Spieler, type SpielerGriff } from "./Spieler";

const MATERIALSYMBOL: Record<string, LucideIcon> = {
  folien: Presentation,
  arbeitsblatt: FileText,
  checkliste: ClipboardCheck,
  download: Download,
  link: ExternalLink,
  werkzeug: Wrench,
  prompt: TerminalSquare,
};

type Reiter = "kapitel" | "material" | "prompts" | "bibliothek" | "transkript" | "notizen";

/**
 * Die Lektion als Arbeitsfläche.
 *
 * Das Video ist der Mittelpunkt, aber nicht alles: Kapitel, Materialien,
 * Transkript und eigene Notizen hängen an derselben Zeitachse. Wer im
 * Transkript einen Satz anklickt oder eine Notiz öffnet, landet an der
 * Stelle im Video — und wer eine Notiz schreibt, schreibt sie an die Stelle,
 * an der er gerade ist.
 */
export function Lektionsraum({
  lektionId,
  titel,
  quelle,
  wasserzeichen,
  startBei,
  startSekunde,
  umgebung,
}: {
  lektionId: string;
  titel: string;
  /** Die Videoadresse — oder null bei Text und PDF. */
  quelle: string | null;
  wasserzeichen: string | null;
  startBei: number;
  /** Eine bestimmte Stelle, etwa aus einem Merker — geht dem Fortschritt vor. */
  startSekunde?: number | null;
  umgebung: Lektionsumgebung;
}) {
  const spieler = useRef<SpielerGriff | null>(null);
  const [zeit, setZeit] = useState(0);
  const [notizen, setNotizen] = useState<NotizKarte[]>(umgebung.notizen);
  const [stellen, setStellen] = useState(umgebung.stellen);
  const [gemerkt, setGemerkt] = useState(umgebung.gemerkt);
  const [offen, setOffen] = useState<MaterialKarte | null>(null);
  const [, starte] = useTransition();

  const dateien = umgebung.material.filter((m) => m.art !== "prompt");
  const prompts = umgebung.material.filter((m) => m.art === "prompt");
  const mitVideo = quelle !== null;

  const reiter = useMemo(() => {
    const liste: { schluessel: Reiter; label: string; symbol: LucideIcon; zahl?: number }[] = [];
    if (mitVideo && umgebung.kapitel.length > 0)
      liste.push({ schluessel: "kapitel", label: "Kapitel", symbol: ListVideo });
    if (dateien.length > 0)
      liste.push({ schluessel: "material", label: "Materialien", symbol: FileText, zahl: dateien.length });
    if (prompts.length > 0)
      liste.push({ schluessel: "prompts", label: "Prompts", symbol: TerminalSquare, zahl: prompts.length });
    if (umgebung.bibliothek.length > 0)
      liste.push({ schluessel: "bibliothek", label: "Bibliothek", symbol: Library, zahl: umgebung.bibliothek.length });
    if (umgebung.transkript.length > 0)
      liste.push({ schluessel: "transkript", label: "Transkript", symbol: ScrollText });
    liste.push({ schluessel: "notizen", label: "Notizen", symbol: NotebookPen, zahl: notizen.length || undefined });
    return liste;
  }, [
    mitVideo,
    umgebung.kapitel.length,
    umgebung.transkript.length,
    umgebung.bibliothek.length,
    dateien.length,
    prompts.length,
    notizen.length,
  ]);

  const [aktiv, setAktiv] = useState<Reiter>(reiter[0]?.schluessel ?? "notizen");
  const kapitelIndex = aktivesKapitel(umgebung.kapitel, zeit);

  const springe = (sekunde: number) => {
    spieler.current?.springeZu(sekunde);
    // Auf dem Telefon liegt das Video oben — dorthin zurück, sonst hört man
    // nur, dass etwas passiert ist.
    document.getElementById("akademie-spieler")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const merkeStelle = () => {
    const sekunde = Math.floor(spieler.current?.zeit() ?? zeit);
    const k = umgebung.kapitel[aktivesKapitel(umgebung.kapitel, sekunde)];
    const name = k ? `${k.titel} · ${formatZeit(sekunde)}` : `${titel} · ${formatZeit(sekunde)}`;
    starte(async () => {
      const antwort = await lektionMerken({ lektionId, titel: name, sekunde });
      if (!antwort) return;
      setStellen((bisher) =>
        antwort.gemerkt && antwort.id
          ? [...bisher, { id: antwort.id, sekunde, titel: name }].sort((a, b) => a.sekunde - b.sekunde)
          : bisher.filter((s) => s.sekunde !== sekunde)
      );
    });
  };

  const merkeLektion = () => {
    starte(async () => {
      const antwort = await lektionMerken({ lektionId, titel });
      if (antwort) setGemerkt(antwort.gemerkt);
    });
  };

  return (
    <div>
      <div className={`mb-4 flex flex-wrap items-center justify-end gap-2 ${mitVideo ? "" : "mt-5"}`}>
        {mitVideo && (
          <button
            onClick={merkeStelle}
            className="flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-3 py-1.5 text-[11.5px] text-[#8b9bb0] transition-colors hover:border-[#00b8ff]/40 hover:text-[#dce9f6]"
          >
            <Bookmark size={13} /> Stelle merken
          </button>
        )}
        <button
          onClick={merkeLektion}
          aria-pressed={gemerkt}
          className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11.5px] transition-colors ${
            gemerkt
              ? "border-[#00b8ff]/50 bg-[rgba(0,184,255,.08)] text-[#00b8ff]"
              : "border-[#1a2840] text-[#8b9bb0] hover:border-[#00b8ff]/40 hover:text-[#dce9f6]"
          }`}
        >
          {gemerkt ? <BookmarkCheck size={13} /> : <Bookmark size={13} />}
          {gemerkt ? "Gemerkt" : "Lektion merken"}
        </button>
      </div>

      {mitVideo && (
        <div id="akademie-spieler" className="scroll-mt-20">
          <Spieler
            ref={spieler}
            lektionId={lektionId}
            quelle={quelle}
            wasserzeichen={wasserzeichen}
            startBei={startBei}
            startSekunde={startSekunde ?? null}
            kapitel={umgebung.kapitel}
            mitUntertiteln={umgebung.untertitel !== null}
            onZeit={setZeit}
          />
        </div>
      )}

      {/* Folien oder ein Arbeitsblatt, geöffnet unter dem Video. */}
      {offen && (
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="truncate text-xs text-[#8b9bb0]">{offen.titel}</p>
            <button
              onClick={() => setOffen(null)}
              aria-label="Schließen"
              className="rounded-md p-1 text-[#5b6b7f] hover:text-[#f0f0f0]"
            >
              <X size={15} />
            </button>
          </div>
          <Dokument quelle={`/api/akademie/material/${offen.id}`} titel={offen.titel} />
        </div>
      )}

      <div className="mt-6 rounded-xl border border-[#1a2840] bg-[#0c1520]">
        <div role="tablist" aria-label="Zur Lektion" className="flex gap-1 overflow-x-auto border-b border-[#12203a] px-3 pt-2">
          {reiter.map((r) => {
            const Symbol = r.symbol;
            const an = aktiv === r.schluessel;
            return (
              <button
                key={r.schluessel}
                role="tab"
                aria-selected={an}
                onClick={() => setAktiv(r.schluessel)}
                className={`relative flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-[12.5px] transition-colors ${
                  an ? "text-[#eaf6ff]" : "text-[#6b7d93] hover:text-[#c9d4e4]"
                }`}
              >
                <Symbol size={13} />
                {r.label}
                {r.zahl ? <span className="text-[10.5px] text-[#52687f]">{r.zahl}</span> : null}
                {an && <span className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-[#00b8ff]" />}
              </button>
            );
          })}
        </div>

        <div className="p-4 sm:p-5" role="tabpanel">
          {aktiv === "kapitel" && (
            <ol className="space-y-1.5">
              {umgebung.kapitel.map((k, i) => (
                <li key={k.t}>
                  <button
                    onClick={() => springe(k.t)}
                    aria-current={i === kapitelIndex ? "true" : undefined}
                    className={`flex w-full items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                      i === kapitelIndex
                        ? "border-[#00b8ff]/40 bg-[rgba(0,184,255,.07)]"
                        : "border-[#16263d] hover:border-[#2a3a52]"
                    }`}
                  >
                    <span className="w-12 shrink-0 font-mono text-[11.5px] text-[#00b8ff]">
                      {formatZeit(k.t)}
                    </span>
                    <span className={`flex-1 text-[13px] ${i === kapitelIndex ? "text-[#f0f0f0]" : "text-[#c9d4e4]"}`}>
                      {k.titel}
                    </span>
                    {i < kapitelIndex && <CheckCircle2 size={14} className="shrink-0 text-[#3a5a4a]" />}
                  </button>
                </li>
              ))}
              {stellen.length > 0 && (
                <li className="pt-3">
                  <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.22em] text-[#4d6078]">
                    Gemerkte Stellen
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {stellen.map((s) => (
                      <span key={s.id} className="flex items-center gap-1 rounded-md border border-[#16263d] pl-2 pr-1 py-1">
                        <button onClick={() => springe(s.sekunde)} className="font-mono text-[11px] text-[#00b8ff]">
                          {formatZeit(s.sekunde)}
                        </button>
                        <button
                          aria-label="Merker entfernen"
                          onClick={() =>
                            starte(async () => {
                              if (await merkerLoeschen(s.id)) setStellen((b) => b.filter((x) => x.id !== s.id));
                            })
                          }
                          className="rounded p-0.5 text-[#52687f] hover:text-[#ff6b6b]"
                        >
                          <X size={11} />
                        </button>
                      </span>
                    ))}
                  </div>
                </li>
              )}
            </ol>
          )}

          {aktiv === "material" && (
            <ul className="space-y-1.5">
              {dateien.map((m) => (
                <Materialzeile key={m.id} material={m} onAnsehen={() => setOffen(m)} />
              ))}
            </ul>
          )}

          {aktiv === "prompts" && (
            <ul className="space-y-3">
              {prompts.map((m) => (
                <Promptkarte key={m.id} material={m} />
              ))}
            </ul>
          )}

          {aktiv === "bibliothek" && (
            <ul className="space-y-1.5">
              {umgebung.bibliothek.map((e) => (
                <li key={e.id}>
                  <Link
                    href={e.pfad}
                    prefetch={false}
                    className="flex items-start gap-3 rounded-lg border border-[#16263d] px-3.5 py-3 transition-colors hover:border-[#2a3a52]"
                  >
                    <span className="mt-0.5 w-[76px] shrink-0 font-mono text-[9px] uppercase tracking-[0.18em] text-[#4d6078]">
                      {e.art}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] text-[#f0f0f0]">{e.titel}</span>
                      {e.kurz && <span className="mt-0.5 block text-[12px] leading-relaxed text-[#8a9bb0]">{e.kurz}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {aktiv === "transkript" && (
            <Transkript absaetze={umgebung.transkript} zeit={zeit} onSprung={mitVideo ? springe : undefined} />
          )}

          {aktiv === "notizen" && (
            <Notizen
              lektionId={lektionId}
              notizen={notizen}
              setNotizen={setNotizen}
              zeit={mitVideo ? () => spieler.current?.zeit() ?? zeit : null}
              onSprung={mitVideo ? springe : undefined}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function Materialzeile({ material, onAnsehen }: { material: MaterialKarte; onAnsehen: () => void }) {
  const Symbol = MATERIALSYMBOL[material.art] ?? FileText;
  const istPdf = material.mimeTyp === "application/pdf" || /\.pdf$/i.test(material.dateiname ?? "");
  const unterzeile = [
    material.beschreibung,
    material.hatDatei ? [istPdf ? "PDF" : null, formatGroesse(material.groesse)].filter(Boolean).join(" · ") : null,
  ]
    .filter(Boolean)
    .join(" — ");

  return (
    <li className="flex items-center gap-3 rounded-lg border border-[#16263d] px-3.5 py-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#101c2e] text-[#00b8ff]">
        <Symbol size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] text-[#dce9f6]">{material.titel}</p>
        {unterzeile && <p className="truncate text-[11.5px] text-[#5b6b7f]">{unterzeile}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {material.hatDatei && istPdf && (
          <button
            onClick={onAnsehen}
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11.5px] text-[#8b9bb0] hover:bg-white/5 hover:text-[#f0f0f0]"
          >
            <Eye size={13} /> Ansehen
          </button>
        )}
        {material.hatDatei && material.herunterladbar && (
          <a
            href={`/api/akademie/material/${material.id}?laden=1`}
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11.5px] text-[#00b8ff] hover:bg-white/5"
          >
            <Download size={13} /> Laden
          </a>
        )}
        {!material.hatDatei && material.url && (
          <a
            href={material.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11.5px] text-[#00b8ff] hover:bg-white/5"
          >
            <ExternalLink size={13} /> Öffnen
          </a>
        )}
      </div>
    </li>
  );
}

function Promptkarte({ material }: { material: MaterialKarte }) {
  const [kopiert, setKopiert] = useState(false);
  const kopiere = async () => {
    try {
      await navigator.clipboard.writeText(material.inhalt ?? "");
      setKopiert(true);
      setTimeout(() => setKopiert(false), 1800);
    } catch {
      // Ohne Zugriff auf die Zwischenablage bleibt der Text markierbar.
    }
  };
  return (
    <li className="rounded-lg border border-[#16263d]">
      <div className="flex items-center justify-between gap-3 border-b border-[#12203a] px-3.5 py-2.5">
        <p className="truncate text-[13px] text-[#dce9f6]">{material.titel}</p>
        <button
          onClick={kopiere}
          className="flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] text-[#00b8ff] hover:bg-white/5"
        >
          {kopiert ? <Check size={13} /> : <Copy size={13} />}
          {kopiert ? "Kopiert" : "Kopieren"}
        </button>
      </div>
      {material.beschreibung && (
        <p className="px-3.5 pt-2.5 text-[11.5px] text-[#5b6b7f]">{material.beschreibung}</p>
      )}
      <pre className="whitespace-pre-wrap px-3.5 py-3 font-mono text-[12px] leading-relaxed text-[#c9d4e4]">
        {material.inhalt}
      </pre>
    </li>
  );
}

function Transkript({
  absaetze,
  zeit,
  onSprung,
}: {
  absaetze: { t: number; text: string }[];
  zeit: number;
  onSprung?: (sekunde: number) => void;
}) {
  const [suche, setSuche] = useState("");
  const begriff = suche.trim().toLowerCase();
  const sichtbar = begriff ? absaetze.filter((a) => a.text.toLowerCase().includes(begriff)) : absaetze;
  // Der Absatz, in dem die Wiedergabe gerade steht.
  let jetzt = -1;
  absaetze.forEach((a, i) => {
    if (a.t <= zeit + 0.25) jetzt = i;
  });

  return (
    <div>
      <label className="mb-4 flex items-center gap-2 rounded-lg border border-[#16263d] bg-[#080c14] px-3 py-2">
        <Search size={13} className="text-[#52687f]" />
        <input
          value={suche}
          onChange={(e) => setSuche(e.target.value)}
          placeholder="Im Transkript suchen"
          className="w-full bg-transparent text-[13px] text-[#f0f0f0] placeholder-[#4a5568] outline-none"
        />
      </label>
      {sichtbar.length === 0 && <p className="text-[12px] text-[#5b6b7f]">Nichts gefunden.</p>}
      <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
        {sichtbar.map((a) => {
          const aktuell = !begriff && absaetze[jetzt] === a;
          return (
            <div key={a.t} className="flex gap-3">
              <button
                onClick={() => onSprung?.(a.t)}
                disabled={!onSprung}
                className="mt-0.5 w-11 shrink-0 text-left font-mono text-[11px] text-[#00b8ff] disabled:text-[#52687f]"
              >
                {formatZeit(a.t)}
              </button>
              <p className={`text-[13px] leading-relaxed ${aktuell ? "text-[#f0f0f0]" : "text-[#a8b5c6]"}`}>
                {a.text}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Notizen({
  lektionId,
  notizen,
  setNotizen,
  zeit,
  onSprung,
}: {
  lektionId: string;
  notizen: NotizKarte[];
  setNotizen: React.Dispatch<React.SetStateAction<NotizKarte[]>>;
  /** Liefert die aktuelle Stelle — oder null, wenn es kein Video gibt. */
  zeit: (() => number) | null;
  onSprung?: (sekunde: number) => void;
}) {
  const [text, setText] = useState("");
  const [mitStelle, setMitStelle] = useState(true);
  const [bearbeitet, setBearbeitet] = useState<string | null>(null);
  const [entwurf, setEntwurf] = useState("");
  const [laeuft, starte] = useTransition();

  const speichere = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const sekunde = zeit && mitStelle ? Math.floor(zeit()) : null;
    starte(async () => {
      const neu = await notizSpeichern({ lektionId, text, sekunde });
      if (!neu) return;
      setNotizen((bisher) =>
        [...bisher, neu].sort((a, b) => (a.sekunde ?? Infinity) - (b.sekunde ?? Infinity))
      );
      setText("");
    });
  };

  return (
    <div>
      <form onSubmit={speichere} className="mb-5">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          placeholder="Was wollen Sie behalten?"
          className="w-full resize-y rounded-lg border border-[#1a2840] bg-[#080c14] px-3.5 py-2.5 text-[13px] text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          {zeit ? (
            <label className="flex items-center gap-2 text-[11.5px] text-[#8b9bb0]">
              <input
                type="checkbox"
                checked={mitStelle}
                onChange={(e) => setMitStelle(e.target.checked)}
                className="accent-[#00b8ff]"
              />
              an dieser Stelle im Video
            </label>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={laeuft || !text.trim()}
            className="rounded-lg bg-[#00b8ff] px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-[#33c7ff] disabled:opacity-50"
          >
            Notiz speichern
          </button>
        </div>
      </form>

      {notizen.length === 0 ? (
        <p className="text-[12px] text-[#5b6b7f]">Noch keine Notiz zu dieser Lektion.</p>
      ) : (
        <ul className="space-y-2">
          {notizen.map((n) => (
            <li key={n.id} className="rounded-lg border border-[#16263d] px-3.5 py-3">
              <div className="mb-1.5 flex items-center justify-between gap-3">
                {n.sekunde !== null ? (
                  <button
                    onClick={() => onSprung?.(n.sekunde as number)}
                    className="font-mono text-[11px] text-[#00b8ff]"
                  >
                    {formatZeit(n.sekunde)}
                  </button>
                ) : (
                  <span className="text-[10.5px] text-[#52687f]">ohne Stelle</span>
                )}
                <span className="flex items-center gap-1">
                  <button
                    aria-label="Notiz bearbeiten"
                    onClick={() => {
                      setBearbeitet(n.id);
                      setEntwurf(n.text);
                    }}
                    className="rounded p-1 text-[#52687f] hover:text-[#c9d4e4]"
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    aria-label="Notiz löschen"
                    onClick={() =>
                      starte(async () => {
                        if (await notizLoeschen(n.id)) setNotizen((b) => b.filter((x) => x.id !== n.id));
                      })
                    }
                    className="rounded p-1 text-[#52687f] hover:text-[#ff6b6b]"
                  >
                    <Trash2 size={12} />
                  </button>
                </span>
              </div>
              {bearbeitet === n.id ? (
                <div>
                  <textarea
                    value={entwurf}
                    onChange={(e) => setEntwurf(e.target.value)}
                    rows={3}
                    className="w-full resize-y rounded-lg border border-[#1a2840] bg-[#080c14] px-3 py-2 text-[13px] text-[#f0f0f0] focus:border-[#00b8ff] focus:outline-none"
                  />
                  <div className="mt-2 flex justify-end gap-2">
                    <button onClick={() => setBearbeitet(null)} className="px-3 py-1.5 text-[11.5px] text-[#8b9bb0]">
                      Abbrechen
                    </button>
                    <button
                      onClick={() =>
                        starte(async () => {
                          const neu = await notizSpeichern({ lektionId, notizId: n.id, text: entwurf });
                          if (neu) setNotizen((b) => b.map((x) => (x.id === n.id ? neu : x)));
                          setBearbeitet(null);
                        })
                      }
                      className="rounded-lg bg-[#00b8ff] px-3 py-1.5 text-[11.5px] font-semibold text-black"
                    >
                      Speichern
                    </button>
                  </div>
                </div>
              ) : (
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[#c9d4e4]">{n.text}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
