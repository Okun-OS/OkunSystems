"use client";

import { useRef, useState } from "react";

const feld =
  "w-full bg-[#080c14] border border-[#1a2840] rounded-lg px-3 py-2 text-xs text-[#f0f0f0] placeholder-[#4a5568] focus:border-[#00b8ff] focus:outline-none font-mono";

/**
 * Untertitel einfügen oder aus einer Datei laden.
 *
 * Die Datei wird im Browser gelesen und landet im Textfeld: So sieht man,
 * was gespeichert wird, und kann einen Tippfehler gleich ausbessern.
 */
export function Untertitelfeld({ anfang }: { anfang: string }) {
  const [wert, setWert] = useState(anfang);
  const wahl = useRef<HTMLInputElement | null>(null);

  return (
    <div>
      <textarea
        name="untertitel"
        value={wert}
        onChange={(e) => setWert(e.target.value)}
        rows={6}
        placeholder={"WEBVTT\n\n00:00:01.000 --> 00:00:04.000\nWillkommen zur Lektion."}
        className={feld}
      />
      <div className="mt-2 flex items-center gap-3">
        <input
          ref={wahl}
          type="file"
          accept=".vtt,.srt,text/vtt"
          className="hidden"
          onChange={async (e) => {
            const datei = e.target.files?.[0];
            if (datei) setWert(await datei.text());
          }}
        />
        <button
          type="button"
          onClick={() => wahl.current?.click()}
          className="text-[11px] text-[#00b8ff] hover:underline"
        >
          Datei laden (.vtt oder .srt)
        </button>
        {wert && (
          <button type="button" onClick={() => setWert("")} className="text-[11px] text-[#5b6b7f] hover:text-[#ff6b6b]">
            Leeren
          </button>
        )}
      </div>
    </div>
  );
}
