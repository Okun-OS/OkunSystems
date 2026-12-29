"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCircle2, RotateCcw, X } from "lucide-react";

type Karte = { id: string; frage: string; antwort: string; erklaerung: string; art: "begriff" | "karte"; fach: number };

/**
 * Eine Wiederholungssitzung.
 *
 * Eine Karte nach der anderen: die Frage, dann — wenn man sich festgelegt
 * hat — die Antwort, dann die ehrliche Auskunft, ob man es gewusst hat.
 * Niemand prüft das nach; wer sich selbst betrügt, sieht die Karte nur
 * später wieder, als gut für ihn wäre.
 */
export function Karten({
  karten,
  beantworte,
}: {
  karten: Karte[];
  beantworte: (eintragId: string, gewusst: boolean) => Promise<boolean>;
}) {
  const router = useRouter();
  // Was nicht gewusst wurde, kommt am Ende der Sitzung noch einmal.
  const [stapel, setStapel] = useState<Karte[]>(karten);
  const [offen, setOffen] = useState(false);
  const [gewusst, setGewusst] = useState(0);
  const [verfehlt, setVerfehlt] = useState(0);
  const [hinweis, setHinweis] = useState<string | null>(null);
  const [laeuft, starte] = useTransition();

  const karte = stapel[0];

  function antworte(richtig: boolean) {
    if (!karte || laeuft) return;
    setHinweis(null);
    starte(async () => {
      const ok = await beantworte(karte.id, richtig);
      if (!ok) {
        setHinweis("Das ließ sich nicht speichern. Versuchen Sie es noch einmal.");
        return;
      }
      if (richtig) setGewusst((n) => n + 1);
      else setVerfehlt((n) => n + 1);
      setStapel((alt) => (richtig ? alt.slice(1) : [...alt.slice(1), alt[0]]));
      setOffen(false);
    });
  }

  function taste(e: React.KeyboardEvent) {
    if (!karte) return;
    if (!offen && (e.key === " " || e.key === "Enter")) {
      e.preventDefault();
      setOffen(true);
    } else if (offen && (e.key === "1" || e.key.toLowerCase() === "n")) antworte(false);
    else if (offen && (e.key === "2" || e.key.toLowerCase() === "j")) antworte(true);
  }

  if (!karte) {
    return (
      <div className="ak-auf rounded-xl border border-[#3ddc97]/30 bg-[#0c1520] p-7 text-center">
        <CheckCircle2 size={26} className="mx-auto mb-3 text-[#3ddc97]" />
        <h2 className="mb-1 text-lg font-semibold text-[#f0f0f0]">Für jetzt geschafft</h2>
        <p className="mb-5 text-sm text-[#8a9bb0]">
          {gewusst} gewusst{verfehlt > 0 ? `, ${verfehlt} Mal noch einmal angesehen` : ""}. Die Karten kommen wieder, wenn sie
          dran sind.
        </p>
        <button
          type="button"
          onClick={() => router.refresh()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-4 py-2 text-xs text-[#c9d4e4] hover:border-[#00b8ff]/60"
        >
          <RotateCcw size={13} /> Stand ansehen
        </button>
      </div>
    );
  }

  return (
    <div onKeyDown={taste}>
      <p className="mb-3 flex items-center justify-between text-[11px] text-[#5b6b7f]" aria-live="polite">
        <span>
          Noch {stapel.length} {stapel.length === 1 ? "Karte" : "Karten"}
        </span>
        <span>{karte.fach === 0 ? "neu" : `Fach ${karte.fach} von 5`}</span>
      </p>

      <div key={`${karte.id}-${stapel.length}`} className="ak-auf rounded-xl border border-[#1a2840] bg-[#0c1520] p-6 sm:p-8">
        <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.22em] text-[#5b6b7f]">
          {karte.art === "begriff" ? "Aus dem Lexikon" : "Lernkarte"}
        </p>
        <h2 className="text-[19px] font-semibold leading-snug text-[#f0f0f0]">{karte.frage}</h2>

        {!offen ? (
          <button
            type="button"
            autoFocus
            onClick={() => setOffen(true)}
            className="mt-7 rounded-lg bg-[#00b8ff] px-5 py-2.5 text-sm font-semibold text-black hover:bg-[#33c7ff]"
          >
            Antwort zeigen
          </button>
        ) : (
          <div className="mt-6 border-t border-[#12203a] pt-5">
            <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-[#c9d4e4]">{karte.antwort}</p>
            {karte.erklaerung && (
              <p className="mt-3 whitespace-pre-wrap border-l-2 border-[#1a2840] pl-3 text-[13px] leading-relaxed text-[#8a9bb0]">
                {karte.erklaerung}
              </p>
            )}
            <div className="mt-6 flex flex-wrap gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => antworte(true)}
                disabled={laeuft}
                className="inline-flex items-center gap-2 rounded-lg border border-[#3ddc97]/50 bg-[#3ddc97]/[0.07] px-5 py-2.5 text-sm font-semibold text-[#3ddc97] hover:bg-[#3ddc97]/[0.14] disabled:opacity-50"
              >
                <Check size={15} /> Gewusst
              </button>
              <button
                type="button"
                onClick={() => antworte(false)}
                disabled={laeuft}
                className="inline-flex items-center gap-2 rounded-lg border border-[#1a2840] px-5 py-2.5 text-sm text-[#c9d4e4] hover:border-[#f5a524]/60 disabled:opacity-50"
              >
                <X size={15} /> Nicht gewusst
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="mt-3 hidden text-[10.5px] text-[#5b6b7f] sm:block" aria-hidden>
        {offen ? "J oder 2: gewusst · N oder 1: nicht gewusst" : "Leertaste: Antwort zeigen"}
      </p>
      {hinweis && (
        <p role="alert" className="mt-2 text-xs text-[#ff6b6b]">
          {hinweis}
        </p>
      )}
    </div>
  );
}
