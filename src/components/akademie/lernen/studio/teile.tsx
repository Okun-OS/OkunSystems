"use client";

import { setzeEin } from "@/lib/akademie/vorlage";
import type { Baustein, Bausteinstand } from "@/lib/akademie/lernen/prompt";
import type { Herkunft } from "@/lib/akademie/lernen/schema";

/** Je Baustein eine Farbe — in der Reihenfolge, in der die Lektion sie nennt. */
const FARBEN = ["#00b8ff", "#8ad8ff", "#3ddc97", "#ff6b6b", "#f5a524", "#c9d4e4", "#9be8c6", "#ffb37a"];

export function farbeVon(bausteine: Baustein[], key: string): string {
  const i = bausteine.findIndex((b) => b.key === key);
  return FARBEN[(i < 0 ? 0 : i) % FARBEN.length];
}

/**
 * Der Auftrag, Baustein für Baustein.
 *
 * Jeder Abschnitt trägt die Farbe seines Bausteins: So sieht man an einem
 * fertigen Prompt, woraus er besteht — und an einem unfertigen, was fehlt.
 */
export function Auftragstext({
  bausteine,
  stand,
  variablen,
  leer,
  mitLuecken,
}: {
  bausteine: Baustein[];
  stand: Bausteinstand;
  variablen: Record<string, string>;
  /** Was dasteht, solange kein Baustein gesetzt ist. */
  leer?: React.ReactNode;
  /** Zeigt auch, was fehlt — als leere Zeile mit der Frage, die offen bleibt. */
  mitLuecken?: boolean;
}) {
  const aktive = bausteine.filter((b) => stand[b.key]?.an && stand[b.key].text.trim());
  const fehlende = mitLuecken ? bausteine.filter((b) => !aktive.includes(b)) : [];
  if (aktive.length === 0 && fehlende.length === 0) return <>{leer ?? null}</>;
  return (
    <div className="space-y-2">
      {aktive.map((b) => {
        const farbe = farbeVon(bausteine, b.key);
        return (
          <div key={b.key} className="ak-auf relative rounded-lg bg-[#080c14] py-2.5 pl-4 pr-3">
            <span className="absolute left-0 top-2 h-[calc(100%-16px)] w-[3px] rounded-r" style={{ background: farbe }} aria-hidden />
            <span className="mb-0.5 block font-mono text-[8.5px] uppercase tracking-[0.2em]" style={{ color: farbe }}>
              {b.label}
            </span>
            <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-[#e6eef8]">
              {setzeEin(stand[b.key].text, variablen).map((t, i) =>
                t.art === "wert" ? (
                  <span key={i} className="rounded bg-[#00b8ff]/[0.12] px-1 text-[#8ad8ff]">
                    {t.text}
                  </span>
                ) : t.art === "luecke" ? (
                  <span key={i} className="rounded border border-dashed border-[#f5a524]/60 px-1 text-[#f5a524]">
                    {t.text}
                  </span>
                ) : (
                  <span key={i}>{t.text}</span>
                )
              )}
            </p>
          </div>
        );
      })}
      {fehlende.map((b) => (
        <div key={b.key} className="rounded-lg border border-dashed border-[#1f3252] py-2 pl-4 pr-3">
          <span className="mb-0.5 block font-mono text-[8.5px] uppercase tracking-[0.2em] text-[#4a5568]">{b.label} · fehlt</span>
          <p className="text-[12.5px] leading-snug text-[#5b6b7f]">{b.leitfrage} — das muss das Modell raten.</p>
        </div>
      ))}
    </div>
  );
}

export function herkunftszeile(h: Herkunft): string {
  const [j, m, t] = h.datum.split("-");
  const datum = `${t}.${m}.${j}`;
  return h.art === "synthetisch"
    ? `Vorbereitetes Beispiel · redaktionell geschrieben · ${datum} · keine Antwort eines Modells`
    : `Vorbereitete Modellausgabe · ${h.modell} · ${datum}`;
}

/** Text in die Zwischenablage — mit einem Rückweg für Browser, die das verweigern. */
export async function kopiere(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function ladeHerunter(dateiname: string, inhalt: string, typ: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([inhalt], { type: typ }));
  a.download = dateiname;
  a.click();
  URL.revokeObjectURL(a.href);
}
