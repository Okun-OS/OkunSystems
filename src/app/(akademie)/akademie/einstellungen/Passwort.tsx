"use client";

import { useState } from "react";

const feld =
  "w-full bg-[#080c14] border border-[#1a2840] rounded-lg px-3.5 py-2.5 text-sm text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none";

/**
 * Das Passwort ändern.
 *
 * Wer über einen Kauf hereinkommt, hat ein Passwort aus der Mail. Es ist
 * stark genug, aber es steht in einem Postfach — und soll nicht dort bleiben.
 */
export function Passwort() {
  const [aktuell, setAktuell] = useState("");
  const [neu, setNeu] = useState("");
  const [nochmal, setNochmal] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<{ gut: boolean; text: string } | null>(null);

  async function aendern(e: React.FormEvent) {
    e.preventDefault();
    if (neu !== nochmal) {
      setMeldung({ gut: false, text: "Die beiden neuen Passwörter stimmen nicht überein." });
      return;
    }
    if (neu.length < 8) {
      setMeldung({ gut: false, text: "Das neue Passwort braucht mindestens 8 Zeichen." });
      return;
    }
    setLaeuft(true);
    setMeldung(null);
    try {
      const antwort = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: aktuell, newPassword: neu }),
      });
      const daten = await antwort.json();
      if (!antwort.ok) {
        setMeldung({ gut: false, text: daten.error ?? "Das hat nicht geklappt." });
        return;
      }
      setMeldung({ gut: true, text: "Passwort geändert." });
      setAktuell("");
      setNeu("");
      setNochmal("");
    } catch {
      setMeldung({ gut: false, text: "Keine Verbindung." });
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <form onSubmit={aendern} className="space-y-3">
      <input
        type="password"
        autoComplete="current-password"
        placeholder="Aktuelles Passwort"
        value={aktuell}
        onChange={(e) => setAktuell(e.target.value)}
        required
        className={feld}
      />
      <input
        type="password"
        autoComplete="new-password"
        placeholder="Neues Passwort"
        value={neu}
        onChange={(e) => setNeu(e.target.value)}
        required
        className={feld}
      />
      <input
        type="password"
        autoComplete="new-password"
        placeholder="Neues Passwort wiederholen"
        value={nochmal}
        onChange={(e) => setNochmal(e.target.value)}
        required
        className={feld}
      />
      {meldung && (
        <p className={`text-xs ${meldung.gut ? "text-[#4ade80]" : "text-[#ff6b6b]"}`}>
          {meldung.text}
        </p>
      )}
      <button
        type="submit"
        disabled={laeuft}
        className="bg-[#00b8ff] text-black font-semibold text-sm rounded-lg px-5 py-2.5 hover:bg-[#33c7ff] transition-colors disabled:opacity-60"
      >
        {laeuft ? "Wird gespeichert…" : "Passwort ändern"}
      </button>
    </form>
  );
}
