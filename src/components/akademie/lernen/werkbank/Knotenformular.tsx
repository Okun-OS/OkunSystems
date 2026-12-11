"use client";

import { Plus, Trash2 } from "lucide-react";

import { KNOTENNAME, OHNE_WERT, OPERATOREN, OPERATORNAME, type Knoten, type Operator, type Szenario } from "@/lib/akademie/lernen/workflow";

const feldKlasse =
  "w-full rounded-lg border border-[#1a2840] bg-[#080c14] px-2.5 py-1.5 text-[13px] text-[#f0f0f0] focus:border-[#00b8ff] focus:outline-none";
const beschriftung = "mb-1 block text-[11px] text-[#8a9bb0]";

/**
 * Die Einstellungen eines Schritts.
 *
 * Je Art genau das, was sie braucht — eine Bedingung ein Feld und einen
 * Vergleich, eine Aktion ihre Aufgabe. Nichts davon ist Code: Alles wird
 * aus Listen gewählt.
 */
export function Knotenformular({
  knoten,
  szenario,
  erweitert,
  nurLesen,
  onAendere,
  onEntferne,
}: {
  knoten: Knoten;
  szenario: Szenario;
  /** Zeigt auch die Einstellungen gegen Dubletten und Zeitüberschreitung. */
  erweitert: boolean;
  nurLesen: boolean;
  onAendere: (teil: Partial<Knoten>) => void;
  onEntferne: (() => void) | null;
}) {
  const id = `kf-${knoten.id}`;
  const aktion = szenario.aktionen.find((a) => a.key === knoten.aktion);
  const zuordnungen = knoten.zuordnungen ?? [];

  return (
    <fieldset disabled={nurLesen} className="space-y-3.5">
      <legend className="sr-only">Einstellungen für {knoten.titel}</legend>

      <div>
        <label htmlFor={`${id}-titel`} className={beschriftung}>
          Name des Schritts
        </label>
        <input id={`${id}-titel`} className={feldKlasse} value={knoten.titel} maxLength={80} onChange={(e) => onAendere({ titel: e.target.value })} />
      </div>

      {knoten.art === "trigger" && (
        <p className="text-[12px] leading-relaxed text-[#8a9bb0]">
          Der Auslöser liefert das Datenpaket: alles, was in der Anfrage steht. Welche Anfrage das ist, wählst du beim Testfall.
        </p>
      )}

      {knoten.art === "transform" && (
        <div>
          <p className={beschriftung}>Welches Feld bekommt seinen Wert woher?</p>
          <ul className="space-y-1.5">
            {zuordnungen.map((z, i) => (
              <li key={i} className="grid grid-cols-[1fr_auto_1fr_auto] items-center gap-1.5">
                <select
                  aria-label={`Zielfeld der Zuordnung ${i + 1}`}
                  className={feldKlasse}
                  value={z.ziel}
                  onChange={(e) => onAendere({ zuordnungen: zuordnungen.map((x, j) => (j === i ? { ...x, ziel: e.target.value } : x)) })}
                >
                  <option value="">Zielfeld …</option>
                  {szenario.felder.map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.label}
                    </option>
                  ))}
                </select>
                <span className="font-mono text-[11px] text-[#5b6b7f]" aria-hidden>
                  ←
                </span>
                <select
                  aria-label={`Quelle der Zuordnung ${i + 1}`}
                  className={feldKlasse}
                  value={z.quelle}
                  onChange={(e) => onAendere({ zuordnungen: zuordnungen.map((x, j) => (j === i ? { ...x, quelle: e.target.value } : x)) })}
                >
                  <option value="">kommt aus …</option>
                  {szenario.felder.map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onAendere({ zuordnungen: zuordnungen.filter((_, j) => j !== i) })}
                  className="rounded-md p-1.5 text-[#5b6b7f] hover:text-[#ff6b6b]"
                  aria-label={`Zuordnung ${i + 1} entfernen`}
                >
                  <Trash2 size={13} />
                </button>
              </li>
            ))}
          </ul>
          {zuordnungen.length < 8 && (
            <button
              type="button"
              onClick={() => onAendere({ zuordnungen: [...zuordnungen, { ziel: "", quelle: "" }] })}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[#1a2840] px-2.5 py-1.5 text-[12px] text-[#c9d4e4] hover:border-[#00b8ff]/60"
            >
              <Plus size={12} /> Zuordnung
            </button>
          )}
        </div>
      )}

      {knoten.art === "klassifikation" && (
        <p className="text-[12px] leading-relaxed text-[#8a9bb0]">
          Schreibt in das Feld <strong className="text-[#c9d4e4]">Kategorie</strong>, worum es in der Nachricht geht. In dieser Übung ist das
          Ergebnis je Testfall vorbereitet — hier rechnet kein Modell. In einem echten Ablauf säße an dieser Stelle eines, und es könnte sich irren.
        </p>
      )}

      {knoten.art === "bedingung" && (
        <div className="grid gap-2 sm:grid-cols-[1.1fr_1.2fr_0.8fr]">
          <div>
            <label htmlFor={`${id}-feld`} className={beschriftung}>
              Feld
            </label>
            <select id={`${id}-feld`} className={feldKlasse} value={knoten.feld ?? ""} onChange={(e) => onAendere({ feld: e.target.value })}>
              <option value="">wählen …</option>
              {szenario.felder.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`${id}-op`} className={beschriftung}>
              Vergleich
            </label>
            <select id={`${id}-op`} className={feldKlasse} value={knoten.operator ?? ""} onChange={(e) => onAendere({ operator: e.target.value as Operator })}>
              <option value="">wählen …</option>
              {OPERATOREN.map((o) => (
                <option key={o} value={o}>
                  {OPERATORNAME[o]}
                </option>
              ))}
            </select>
          </div>
          {!(knoten.operator && OHNE_WERT.includes(knoten.operator)) && (
            <div>
              <label htmlFor={`${id}-wert`} className={beschriftung}>
                Wert
              </label>
              <input id={`${id}-wert`} className={feldKlasse} value={knoten.wert ?? ""} maxLength={80} onChange={(e) => onAendere({ wert: e.target.value })} />
            </div>
          )}
        </div>
      )}

      {knoten.art === "aktion" && (
        <div className="space-y-3">
          <div>
            <label htmlFor={`${id}-aktion`} className={beschriftung}>
              Was soll geschehen?
            </label>
            <select id={`${id}-aktion`} className={feldKlasse} value={knoten.aktion ?? ""} onChange={(e) => onAendere({ aktion: e.target.value })}>
              <option value="">wählen …</option>
              {szenario.aktionen.map((a) => (
                <option key={a.key} value={a.key}>
                  {a.label}
                </option>
              ))}
            </select>
          </div>
          {aktion && (
            <p className="text-[12px] leading-relaxed text-[#8a9bb0]">
              Braucht: {aktion.pflicht.length === 0 ? "nichts Bestimmtes" : aktion.pflicht.map((p) => szenario.felder.find((f) => f.key === p)?.label ?? p).join(", ")}. Fehlt eines davon, schlägt
              die Aktion fehl. Simuliert — es wird nichts verschickt.
            </p>
          )}
          {erweitert && (
            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <label htmlFor={`${id}-einmal`} className={beschriftung}>
                  Höchstens einmal je …
                </label>
                <select id={`${id}-einmal`} className={feldKlasse} value={knoten.einmalJe ?? ""} onChange={(e) => onAendere({ einmalJe: e.target.value || undefined })}>
                  <option value="">nicht begrenzt</option>
                  {szenario.felder.map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={`${id}-wdh`} className={beschriftung}>
                  Neue Versuche, wenn keine Antwort kommt
                </label>
                <select id={`${id}-wdh`} className={feldKlasse} value={String(knoten.wiederholungen ?? 0)} onChange={(e) => onAendere({ wiederholungen: Number(e.target.value) })}>
                  {[0, 1, 2, 3].map((n) => (
                    <option key={n} value={n}>
                      {n === 0 ? "keine" : n}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      )}

      {knoten.art === "freigabe" && (
        <div>
          <label htmlFor={`${id}-wer`} className={beschriftung}>
            Wer entscheidet?
          </label>
          <input id={`${id}-wer`} className={feldKlasse} value={knoten.wer ?? ""} maxLength={60} placeholder="zum Beispiel: Vertriebsleitung" onChange={(e) => onAendere({ wer: e.target.value })} />
          <p className="mt-1.5 text-[12px] leading-relaxed text-[#8a9bb0]">Der Ablauf hält hier an, bis ein Mensch entschieden hat. In den Testfällen ist die Entscheidung vorbereitet.</p>
        </div>
      )}

      {knoten.art === "fehler" && (
        <p className="text-[12px] leading-relaxed text-[#8a9bb0]">
          Ein Ende mit Absicht: Verbinde den Ausgang „bei Fehler“ einer Aktion hierher. Dann bricht ein Fehler den Lauf nicht stumm ab — jemand erfährt davon.
        </p>
      )}

      {onEntferne && (
        <button type="button" onClick={onEntferne} className="inline-flex items-center gap-1.5 text-[12px] text-[#ff6b6b] hover:underline">
          <Trash2 size={12} /> {KNOTENNAME[knoten.art]} entfernen
        </button>
      )}
    </fieldset>
  );
}
