"use client";

import { useActionState } from "react";
import { AlertTriangle, CheckCircle2, FileJson, Loader2 } from "lucide-react";

import { importiereFassung, type Importstand } from "./actions";

const feld =
  "w-full bg-[#080c14] border border-[#1a2840] rounded-lg px-3 py-2 text-sm text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none";

/**
 * Eine Lektionsdatei aufnehmen.
 *
 * Zwei Wege: eine Datei, die mit dem Code ausgeliefert wird, oder Text aus
 * der Zwischenablage. Beide laufen durch dieselbe Prüfung; was nicht
 * besteht, wird nicht gespeichert, sondern Zeile für Zeile benannt.
 */
export function Import({ lektionId, dateien, vorauswahl }: { lektionId: string; dateien: { kennung: string; titel: string | null }[]; vorauswahl: string | null }) {
  const [stand, senden, laeuft] = useActionState<Importstand, FormData>(importiereFassung, { art: "leer" });

  return (
    <form action={senden}>
      <input type="hidden" name="lektionId" value={lektionId} />

      <label className="block text-[11px] uppercase tracking-wide text-[#5b6b7f] mb-1.5" htmlFor="le-datei">
        Datei aus dem Repository
      </label>
      <select id="le-datei" name="datei" defaultValue={vorauswahl ?? ""} className={`${feld} mb-4`}>
        <option value="">— keine —</option>
        {dateien.map((d) => (
          <option key={d.kennung} value={d.kennung}>
            {d.kennung}
            {d.titel ? ` · ${d.titel}` : ""}
          </option>
        ))}
      </select>

      <label className="block text-[11px] uppercase tracking-wide text-[#5b6b7f] mb-1.5" htmlFor="le-json">
        oder Inhalt einfügen
      </label>
      <textarea
        id="le-json"
        name="json"
        rows={5}
        spellCheck={false}
        placeholder={'{ "id": "03.02", "template": "prompt-studio", … }'}
        className={`${feld} font-mono text-xs mb-1`}
      />
      <p className="text-[11px] text-[#5b6b7f] mb-4">Steht hier etwas, gilt es — die Auswahl darüber wird dann nicht gelesen.</p>

      <div className="flex items-center justify-between gap-4">
        <p className="text-[11px] text-[#5b6b7f]">Der Import legt einen Entwurf an. Lernende sehen ihn erst nach der Veröffentlichung.</p>
        <button
          type="submit"
          disabled={laeuft}
          className="shrink-0 inline-flex items-center gap-2 bg-[#00b8ff] text-black font-semibold text-xs rounded-lg px-4 py-2 hover:bg-[#33c7ff] transition-colors disabled:opacity-60"
        >
          {laeuft ? <Loader2 size={13} className="animate-spin motion-reduce:animate-none" /> : <FileJson size={13} />}
          Prüfen und als Entwurf aufnehmen
        </button>
      </div>

      <div aria-live="polite">
        {stand.art === "fehler" && (
          <div className="mt-4 rounded-lg border border-[#4a1a1a] bg-[#1f0e0e] p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-[#ff6b6b] mb-2">
              <AlertTriangle size={14} /> Nicht aufgenommen — {stand.fehler.length === 1 ? "ein Fehler" : `${stand.fehler.length} Fehler`}
            </p>
            <ul className="space-y-1">
              {stand.fehler.map((f, i) => (
                <li key={i} className="text-xs text-[#d4a0a0]">
                  <code className="text-[#ffb4b4]">{f.pfad}</code> — {f.text}
                </li>
              ))}
            </ul>
          </div>
        )}
        {stand.art === "ok" && (
          <div className="mt-4 rounded-lg border border-[#14532d] bg-[#0c1f14] p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-[#4ade80]">
              <CheckCircle2 size={14} /> Fassung {stand.fassung} ist als Entwurf aufgenommen.
            </p>
            {stand.hinweise.length > 0 && (
              <ul className="mt-2 space-y-1">
                {stand.hinweise.map((h, i) => (
                  <li key={i} className="text-xs text-[#a7c4b0]">
                    {h}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </form>
  );
}
