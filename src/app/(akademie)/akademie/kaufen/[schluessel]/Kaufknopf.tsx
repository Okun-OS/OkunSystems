"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

/**
 * Zur Kasse.
 *
 * E-Mail und Name werden hier erfragt, weil daraus das Konto entsteht —
 * nicht bei Stripe nachträglich. Der Preis kommt nicht von hier.
 */
export function Kaufknopf({
  schluessel,
  sitzPreisCents,
  preisText,
}: {
  schluessel: string;
  sitzPreisCents: number | null;
  preisText: string;
}) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [sitze, setSitze] = useState(1);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  const feld =
    "w-full bg-[#080c14] border border-[#1a2840] rounded-lg px-3.5 py-2.5 text-sm text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none";

  async function zurKasse(e: React.FormEvent) {
    e.preventDefault();
    setFehler(null);
    setLaeuft(true);
    try {
      const antwort = await fetch("/api/stripe/akademie-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schluessel, email, name, sitze }),
      });
      const daten = await antwort.json();
      if (!antwort.ok || !daten.url) {
        setFehler(daten.error ?? "Die Kasse ist gerade nicht erreichbar.");
        setLaeuft(false);
        return;
      }
      window.location.href = daten.url;
    } catch {
      setFehler("Keine Verbindung zur Kasse.");
      setLaeuft(false);
    }
  }

  return (
    <form onSubmit={zurKasse} className="space-y-3">
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Vor- und Nachname"
        required
        className={feld}
      />
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="E-Mail für den Zugang"
        required
        className={feld}
      />

      {sitzPreisCents !== null && (
        <label className="flex items-center justify-between gap-3 text-xs text-[#8b9bb0] pt-1">
          <span>
            Zugänge für Kolleginnen und Kollegen
            <span className="text-[#5b6b7f]">
              {" "}
              (je {(sitzPreisCents / 100).toFixed(2).replace(".", ",")} €)
            </span>
          </span>
          <input
            type="number"
            min={1}
            max={25}
            value={sitze}
            onChange={(e) => setSitze(Math.max(1, Math.min(25, Number(e.target.value) || 1)))}
            className="w-16 bg-[#080c14] border border-[#1a2840] rounded-lg px-2 py-1.5 text-sm text-[#f0f0f0] text-center focus:border-[#00b8ff] focus:outline-none"
          />
        </label>
      )}

      {fehler && <p className="text-[#ff6b6b] text-xs">{fehler}</p>}

      <button
        type="submit"
        disabled={laeuft}
        className="w-full bg-[#00b8ff] text-black font-semibold text-sm rounded-lg px-5 py-3 hover:bg-[#33c7ff] transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
      >
        {laeuft && <Loader2 size={15} className="animate-spin" />}
        {laeuft ? "Kasse öffnet…" : `${preisText} — jetzt kaufen`}
      </button>
      <p className="text-[11px] text-[#5b6b7f] leading-relaxed">
        Nach der Zahlung legen wir Ihr Konto an und schicken die Zugangsdaten an die angegebene
        Adresse. Der Zugang ist persönlich.
      </p>
    </form>
  );
}
