import { jaNein, liste, zahl, zeichen, zeilen, type Daten, type Feld } from "@/lib/akademie/felder";

import { Zeileneditor } from "./zeileneditor";

const feld =
  "w-full bg-[#080c14] border border-[#1a2840] rounded-lg px-3 py-2 text-sm text-[#f0f0f0] placeholder-[#7b8da5] focus:border-[#00b8ff] focus:outline-none";
const beschriftung = "mb-1 block text-xs text-[#c9d4e4]";
const hilfe = "mt-1 block text-[11px] leading-relaxed text-[#7b8da5]";

/**
 * Die Felder einer Art als Formular.
 *
 * Jedes Feld trägt den Vorsatz „d_" — die Aktion liest sie mit
 * `leseAusFormular` nach derselben Feldliste wieder ein.
 */
export function Felderformular({
  felder,
  daten,
  /** Felder, die als Code gelesen werden und darum in fester Schrift stehen. */
  festeSchrift = [],
}: {
  felder: readonly Feld[];
  daten: Daten;
  festeSchrift?: string[];
}) {
  return (
    <div className="space-y-5">
      {felder.map((f) => {
        const name = `d_${f.schluessel}`;
        if (f.art === "zeilen") {
          return (
            <div key={f.schluessel}>
              <p className={beschriftung}>{f.label}</p>
              {f.hilfe && <p className="mb-3 text-[11px] leading-relaxed text-[#7b8da5]">{f.hilfe}</p>}
              <Zeileneditor name={name} spalten={f.spalten} anfang={zeilen(daten, f.schluessel)} einheit={f.einheit} />
            </div>
          );
        }
        if (f.art === "ja_nein") {
          return (
            <label key={f.schluessel} className="flex items-start gap-2 text-sm text-[#c9d4e4]">
              <input type="checkbox" name={name} defaultChecked={jaNein(daten, f.schluessel)} className="mt-1 accent-[#00b8ff]" />
              <span>
                {f.label}
                {f.hilfe && <span className={hilfe}>{f.hilfe}</span>}
              </span>
            </label>
          );
        }
        const fest = festeSchrift.includes(f.schluessel);
        return (
          <label key={f.schluessel} className="block">
            <span className={beschriftung}>{f.label}</span>
            {f.art === "text" ? (
              <textarea
                name={name}
                defaultValue={zeichen(daten, f.schluessel)}
                rows={fest ? 12 : 4}
                placeholder={f.platzhalter}
                className={`${feld} ${fest ? "font-mono text-xs" : ""}`}
              />
            ) : f.art === "liste" ? (
              <textarea
                name={name}
                defaultValue={liste(daten, f.schluessel).join("\n")}
                rows={4}
                placeholder="Je Zeile ein Punkt"
                className={feld}
              />
            ) : f.art === "auswahl" ? (
              <select name={name} defaultValue={zeichen(daten, f.schluessel)} className={feld}>
                <option value="">— keine Angabe —</option>
                {f.optionen.map((o) => (
                  <option key={o.wert} value={o.wert}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : f.art === "zahl" ? (
              <input
                type="number"
                step="any"
                name={name}
                defaultValue={zahl(daten, f.schluessel)}
                placeholder={f.platzhalter}
                className={`${feld} max-w-[220px]`}
              />
            ) : (
              <input
                type={f.art === "adresse" ? "url" : "text"}
                name={name}
                defaultValue={zeichen(daten, f.schluessel)}
                placeholder={f.platzhalter ?? (f.art === "adresse" ? "https://…" : undefined)}
                className={feld}
              />
            )}
            {f.hilfe && <span className={hilfe}>{f.hilfe}</span>}
          </label>
        );
      })}
    </div>
  );
}
