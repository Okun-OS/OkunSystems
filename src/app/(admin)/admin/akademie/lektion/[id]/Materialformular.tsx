"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";

import { MATERIALARTEN } from "@/lib/akademie/lektion";

const feld =
  "w-full bg-[#080c14] border border-[#1a2840] rounded-lg px-3 py-2 text-sm text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none";

/**
 * Ein Material anlegen.
 *
 * Das Formular zeigt nur die Felder, die zur gewählten Art gehören: eine
 * Datei für Folien, eine Adresse für einen Link, einen Text für einen
 * Prompt. Ein Formular, das immer alles zeigt, lädt dazu ein, das Falsche
 * auszufüllen.
 */
export function Materialformular({ lektionId }: { lektionId: string }) {
  const router = useRouter();
  const [art, setArt] = useState<string>("folien");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  const mitDatei = MATERIALARTEN.find((m) => m.schluessel === art)?.mitDatei ?? false;

  async function anlegen(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formular = e.currentTarget;
    setFehler(null);
    setLaeuft(true);
    try {
      const antwort = await fetch("/api/akademie/admin/material", {
        method: "POST",
        body: new FormData(formular),
      });
      const daten = await antwort.json().catch(() => ({}));
      if (!antwort.ok) {
        setFehler(daten.error ?? "Das hat nicht geklappt.");
        return;
      }
      formular.reset();
      setArt("folien");
      router.refresh();
    } catch {
      setFehler("Keine Verbindung.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <form onSubmit={anlegen} className="border-t border-[#12203a] pt-5">
      <input type="hidden" name="lektionId" value={lektionId} />
      <p className="text-[11px] text-[#888] mb-3">Neues Material</p>
      <div className="grid grid-cols-[180px_1fr] gap-3 mb-2">
        <select name="art" value={art} onChange={(e) => setArt(e.target.value)} className={feld}>
          {MATERIALARTEN.map((m) => (
            <option key={m.schluessel} value={m.schluessel}>
              {m.label}
            </option>
          ))}
        </select>
        <input name="titel" placeholder="Titel" className={feld} required />
      </div>
      <input name="beschreibung" placeholder="Kurze Beschreibung (optional)" className={`${feld} mb-2`} />

      {mitDatei && (
        <div className="mb-2">
          <input
            type="file"
            name="datei"
            required
            className="block w-full text-xs text-[#8b9bb0] file:mr-3 file:rounded-md file:border-0 file:bg-[#101c2e] file:px-3 file:py-2 file:text-xs file:text-[#c9d4e4]"
          />
          <label className="mt-2 flex items-center gap-2 text-xs text-[#c9d4e4]">
            <input type="checkbox" name="herunterladbar" value="nein" className="accent-[#00b8ff]" />
            Nur zum Ansehen, nicht zum Herunterladen
          </label>
        </div>
      )}
      {(art === "link" || art === "werkzeug") && (
        <input name="url" type="url" placeholder="https://…" className={`${feld} mb-2`} required />
      )}
      {art === "prompt" && (
        <textarea
          name="inhalt"
          rows={5}
          placeholder="Der Prompt, wie er kopiert werden soll"
          className={`${feld} mb-2 font-mono text-xs`}
          required
        />
      )}

      {fehler && <p className="text-[#ff6b6b] text-xs mb-2">{fehler}</p>}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={laeuft}
          className="flex items-center gap-1.5 bg-[#00b8ff] text-black font-semibold text-xs rounded-lg px-4 py-2 hover:bg-[#33c7ff] transition-colors disabled:opacity-60"
        >
          {laeuft ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
          {laeuft ? "Wird hochgeladen…" : "Hinzufügen"}
        </button>
      </div>
    </form>
  );
}
