"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";

import { platzhalterMitErklaerung } from "@/lib/akademie/vorlage";

import { Kopierknopf } from "./kopierknopf";
import { Promptwerkstatt } from "./promptwerkstatt";

const feld =
  "w-full rounded-lg border border-[#1a2840] bg-[#080c14] px-3 py-2 text-sm text-[#f0f0f0] placeholder-[#7b8da5] focus:border-[#00b8ff] focus:outline-none";

/**
 * Einen eigenen Prompt schreiben.
 *
 * Wer Platzhalter in doppelte geschweifte Klammern setzt, bekommt darunter
 * dieselbe Ausfüllhilfe wie in der Bibliothek — der eigene Prompt wird so
 * zur wiederverwendbaren Vorlage.
 */
export function Prompteditor({
  id,
  anfang,
  anlegen,
  speichern,
}: {
  /** Null heißt: Es gibt ihn noch nicht. */
  id: string | null;
  anfang: { titel: string; kategorie: string; text: string };
  anlegen: (eingabe: { titel: string; kategorie?: string | null; text: string }) => Promise<{ id: string } | { fehler: string }>;
  speichern: (
    id: string,
    eingabe: { titel: string; kategorie?: string | null; text: string; notiz?: string | null }
  ) => Promise<{ neueVersion: number | null } | { fehler: string }>;
}) {
  const router = useRouter();
  const [titel, setTitel] = useState(anfang.titel);
  const [kategorie, setKategorie] = useState(anfang.kategorie);
  const [text, setText] = useState(anfang.text);
  const [notiz, setNotiz] = useState("");
  const [meldung, setMeldung] = useState<{ text: string; fehler: boolean } | null>(null);
  const [laeuft, starte] = useTransition();

  const platzhalter = useMemo(() => platzhalterMitErklaerung(text, []), [text]);
  const mitPlatzhaltern = platzhalter.length > 0;

  function sichere() {
    setMeldung(null);
    starte(async () => {
      if (id === null) {
        const ergebnis = await anlegen({ titel, kategorie, text });
        if ("fehler" in ergebnis) setMeldung({ text: ergebnis.fehler, fehler: true });
        else router.replace(`/akademie/prompts/eigene/${ergebnis.id}`);
        return;
      }
      const ergebnis = await speichern(id, { titel, kategorie, text, notiz });
      if ("fehler" in ergebnis) {
        setMeldung({ text: ergebnis.fehler, fehler: true });
        return;
      }
      setNotiz("");
      setMeldung({
        text:
          ergebnis.neueVersion === null
            ? "Gespeichert. Der Wortlaut ist unverändert, darum kein neuer Stand."
            : `Gespeichert als Stand ${ergebnis.neueVersion}.`,
        fehler: false,
      });
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5">
        <div className="mb-4 grid gap-3.5 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <label className="block">
            <span className="mb-1 block text-xs text-[#c9d4e4]">Titel</span>
            <input value={titel} onChange={(e) => setTitel(e.target.value)} maxLength={160} className={feld} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-[#c9d4e4]">Kategorie</span>
            <input
              value={kategorie}
              onChange={(e) => setKategorie(e.target.value)}
              maxLength={60}
              placeholder="z. B. Vertrieb"
              className={feld}
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block text-xs text-[#c9d4e4]">Prompt</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={12}
            maxLength={20000}
            placeholder={"Du bist …\n\nAufgabe: …\n\nPlatzhalter schreiben Sie so: {{thema}}"}
            className={`${feld} font-mono text-[13px] leading-relaxed`}
          />
        </label>

        {id !== null && (
          <label className="mt-3.5 block">
            <span className="mb-1 block text-xs text-[#c9d4e4]">Was hat sich geändert? (freiwillig)</span>
            <input
              value={notiz}
              onChange={(e) => setNotiz(e.target.value)}
              maxLength={200}
              placeholder="z. B. Ton sachlicher, Beispiel ergänzt"
              className={feld}
            />
          </label>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={sichere}
            disabled={laeuft || !text.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00b8ff] px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-[#33c7ff] disabled:opacity-50"
          >
            <Save size={14} /> {laeuft ? "Wird gespeichert …" : id === null ? "Anlegen" : "Speichern"}
          </button>
          {!mitPlatzhaltern && text.trim() && <Kopierknopf text={() => text} />}
          <p className={`text-[11px] ${meldung?.fehler ? "text-[#ff6b6b]" : "text-[#7b8da5]"}`} aria-live="polite">
            {meldung?.text}
          </p>
        </div>
      </div>

      {mitPlatzhaltern && <Promptwerkstatt text={text} platzhalter={platzhalter} />}
    </div>
  );
}
