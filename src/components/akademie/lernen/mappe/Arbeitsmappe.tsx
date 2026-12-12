"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CalendarClock, CheckCircle2, ChevronRight, CircleAlert, ClipboardList, Download, Info, ListChecks, Plus, Printer, RotateCcw, Trash2, TriangleAlert } from "lucide-react";

import {
  LANG_MAX,
  SCHRIFTEN,
  TEXT_MAX,
  alsDauer,
  alsDokument,
  alsDruckseite,
  alsKontrast,
  alsUhrzeit,
  alsWert,
  belegbild,
  bloecke,
  fundstellen,
  helligkeit,
  kennzahlenVon,
  kontrast,
  leereZeile,
  leseZustand,
  minuten,
  obergrenze,
  pruefe,
  spannen,
  stelle,
  tafelbild,
  trifft,
  wortliste,
  type Bedingung,
  type Befund,
  type Bereich,
  type Feld,
  type Groesse,
  type Regel,
  type Spanne,
  type Wert,
  type Zeile,
  type Zustand,
} from "@/lib/akademie/lernen/mappe";
import { alsZahl } from "@/lib/akademie/lernen/rechner";
import type { MappeInhalt } from "@/lib/akademie/lernen/schema";

import { Aufloesung, Auftragskarten, Schrittband, beschriftung, feldKlasse, knopf, ladeHerunter, type Schritt } from "../teile/Schritte";

type Stand = { v: 1; schritt: string; zustand: Zustand; offen: string[] };

const SYMBOLE = [ClipboardList, CalendarClock, ListChecks, CheckCircle2];
const TON = { regel: "#f5a524", lernen: "#3ddc97", tief: "#8ad8ff", generativ: "#00b8ff" } as const;
const PLANHOEHE = 420;

function leseStand(roh: unknown, inhalt: MappeInhalt): Stand {
  const o = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : {};
  const schritte = inhalt.schritte.map((s) => s.id);
  const bereiche = inhalt.bereiche as Bereich[];
  const anfang = leseZustand(bereiche, inhalt.anfang);
  return {
    v: 1,
    schritt: schritte.includes(o.schritt as string) ? (o.schritt as string) : schritte[0],
    zustand: o.zustand ? leseZustand(bereiche, o.zustand, anfang) : anfang,
    offen: Array.isArray(o.offen) ? o.offen.filter((x): x is string => typeof x === "string" && schritte.includes(x)) : [],
  };
}

/** Eine Zahl, die man tippen kann: Was im Bereich liegt, gilt sofort; alles andere wird beim Verlassen des Feldes zurechtgerückt. */
function Zahl({ id, feld, wert, onWert }: { id: string; feld: Feld; wert: Wert; onWert: (w: Wert) => void }) {
  const [entwurf, setEntwurf] = useState<string | null>(null);
  return (
    <input
      id={id}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      className={`${feldKlasse} font-mono`}
      value={entwurf ?? (typeof wert === "number" ? String(wert).replace(".", ",") : "")}
      onChange={(ev) => {
        const text = ev.target.value;
        setEntwurf(text);
        if (text.trim() === "") return onWert(null);
        const getippt = Number(text.trim().replace(",", "."));
        const gelesen = alsWert(feld, text);
        if (Number.isFinite(getippt) && gelesen === getippt) onWert(gelesen);
      }}
      onBlur={() => {
        if (entwurf === null) return;
        onWert(alsWert(feld, entwurf));
        setEntwurf(null);
      }}
    />
  );
}

/**
 * Ein kurzes Textfeld, das umbricht, statt abzuschneiden: Ein Satz bleibt ganz
 * lesbar, auch in einer schmalen Spalte. Es wächst mit seinem Inhalt und mit
 * der Breite; einen Zeilenumbruch nimmt es nicht an.
 */
function Textzeile({ id, feld, wert, onWert }: { id: string; feld: Feld; wert: Wert; onWert: (w: Wert) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const text = typeof wert === "string" ? wert : "";
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const passe = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
    };
    passe();
    if (typeof ResizeObserver === "undefined") return;
    let breite = el.offsetWidth;
    const waechter = new ResizeObserver(() => {
      if (el.offsetWidth === breite) return;
      breite = el.offsetWidth;
      passe();
    });
    waechter.observe(el);
    return () => waechter.disconnect();
  }, [text]);
  return (
    <textarea
      ref={ref}
      id={id}
      rows={1}
      maxLength={TEXT_MAX}
      autoComplete="off"
      placeholder={feld.platzhalter}
      className={`${feldKlasse} block resize-none overflow-hidden`}
      value={text}
      onKeyDown={(ev) => {
        if (ev.key === "Enter") ev.preventDefault();
      }}
      onChange={(ev) => onWert(alsWert(feld, ev.target.value.replace(/\s*\n\s*/g, " ")))}
    />
  );
}

/**
 * Eine Farbe: die Farbauswahl des Browsers und daneben der Wert zum Tippen.
 * Solange der getippte Wert keine Farbe ist, bleibt die bisherige stehen.
 */
function Farbfeld({ id, feld, wert, onWert }: { id: string; feld: Feld; wert: Wert; onWert: (w: Wert) => void }) {
  const [entwurf, setEntwurf] = useState<string | null>(null);
  const hex = typeof wert === "string" ? wert : "";
  return (
    <div className="flex items-center gap-2">
      <input id={id} type="color" value={hex || "#000000"} onChange={(ev) => onWert(alsWert(feld, ev.target.value))} className={`h-[34px] w-11 shrink-0 cursor-pointer rounded-lg border bg-[#080c14] p-1 ${hex ? "border-[#1a2840]" : "border-dashed border-[#f5a524]/60 opacity-60"}`} />
      <input
        type="text"
        aria-label={`${feld.label} als Hexwert`}
        maxLength={7}
        spellCheck={false}
        autoComplete="off"
        placeholder="#rrggbb"
        className={`${feldKlasse} font-mono`}
        value={entwurf ?? hex}
        onChange={(ev) => {
          const text = ev.target.value.trim();
          setEntwurf(text);
          const gelesen = alsWert(feld, text);
          if (gelesen !== null) onWert(gelesen);
          else if (text === "") onWert(null);
        }}
        onBlur={() => setEntwurf(null)}
      />
    </div>
  );
}

function Eingabe({ id, feld, wert, onWert }: { id: string; feld: Feld; wert: Wert; onWert: (w: Wert) => void }) {
  if (feld.art === "haken") {
    return (
      <label htmlFor={id} className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#c9d4e4]">
        <input id={id} type="checkbox" checked={wert === true} onChange={(ev) => onWert(ev.target.checked)} className="h-4 w-4 accent-[#00b8ff]" />
        {feld.label}
      </label>
    );
  }
  return (
    <>
      <label htmlFor={id} className={beschriftung}>
        {feld.label}
        {feld.einheit ? ` (${feld.einheit})` : ""}
        {feld.pflicht ? <span className="text-[#f5c46b]"> *</span> : null}
      </label>
      {feld.art === "zahl" && <Zahl id={id} feld={feld} wert={wert} onWert={onWert} />}
      {feld.art === "farbe" && <Farbfeld id={id} feld={feld} wert={wert} onWert={onWert} />}
      {feld.art === "text" && <Textzeile id={id} feld={feld} wert={wert} onWert={onWert} />}
      {feld.art === "lang" && <textarea id={id} rows={3} maxLength={LANG_MAX} placeholder={feld.platzhalter} className={`${feldKlasse} resize-y leading-relaxed`} value={typeof wert === "string" ? wert : ""} onChange={(ev) => onWert(alsWert(feld, ev.target.value))} />}
      {feld.art === "wahl" && (
        <select id={id} className={feldKlasse} value={typeof wert === "string" ? wert : ""} onChange={(ev) => onWert(alsWert(feld, ev.target.value))}>
          <option value="">—</option>
          {(feld.optionen ?? []).map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      )}
      {feld.art === "zeit" && <input id={id} type="time" step={300} className={`${feldKlasse} font-mono [color-scheme:dark]`} value={typeof wert === "string" ? wert : ""} onChange={(ev) => onWert(alsWert(feld, ev.target.value))} />}
      {feld.art === "datum" && <input id={id} type="date" className={`${feldKlasse} font-mono [color-scheme:dark]`} value={typeof wert === "string" ? wert : ""} onChange={(ev) => onWert(alsWert(feld, ev.target.value))} />}
      {feld.hilfe && <p className="mt-1 text-[11px] leading-snug text-[#8a9bb0]">{feld.hilfe}</p>}
    </>
  );
}

/** Eine Auswahl mit langen Einträgen braucht die doppelte Breite — sonst schneidet das Feld sie ab. */
const breiteWahl = (f: Feld) => f.art === "wahl" && (f.optionen ?? []).some((o) => Array.from(o).length > 9);

type Plan = NonNullable<MappeInhalt["zeitplan"]>;

/** „1 und 3“, „1, 3 und 5“ — für den Satz, welche Einträge eine gemeinsame Meldung betrifft. */
const aufgezaehlt = (ns: number[]): string => (ns.length < 2 ? ns.join("") : `${ns.slice(0, -1).join(", ")} und ${ns[ns.length - 1]}`);

/**
 * Der Zeitplan als Bild: die Uhr von oben nach unten, jeder Eintrag mit
 * Beginn und Dauer ein Block. Was sich überschneidet, steht nebeneinander
 * und ist rot gerahmt; der Puffer hinter einem Block ist schraffiert.
 */
function Zeitplan({ plan, zeilen, betroffen }: { plan: Plan; zeilen: Zeile[]; betroffen: Set<number> }) {
  const von = minuten(plan.von)!;
  const bis = minuten(plan.bis)!;
  const jeMinute = PLANHOEHE / (bis - von);
  const alle = bloecke(zeilen, plan.start, plan.dauer, plan.name);
  // Spalten: Jeder Block nimmt die erste, in der vor ihm nichts mehr läuft.
  const enden: number[] = [];
  const gesetzt = alle.map((b) => {
    let spalte = enden.findIndex((ende) => ende <= b.von);
    if (spalte < 0) spalte = enden.length;
    enden[spalte] = b.bis;
    return { ...b, spalte };
  });
  const spalten = Math.max(1, enden.length);
  // Die Marken der Uhr: je kürzer das Fenster, desto feiner — Viertelstunden bis anderthalb Stunden, halbe bis vier, sonst volle.
  const takt = bis - von <= 90 ? 15 : bis - von <= 240 ? 30 : 60;
  const stunden: number[] = [];
  for (let m = Math.ceil(von / takt) * takt; m <= bis; m += takt) stunden.push(m);
  const offen = zeilen.flatMap((z, i) => (alle.some((b) => b.zeile === i) ? [] : [{ i, name: (typeof z[plan.name] === "string" && (z[plan.name] as string).trim()) || `Eintrag ${i + 1}`, dauer: typeof z[plan.dauer] === "number" ? (z[plan.dauer] as number) : null }]));
  const farbe = (z: Zeile) => {
    const w = plan.farbe ? z[plan.farbe.feld] : null;
    return TON[(typeof w === "string" && plan.farbe?.toene[w]) || "generativ"];
  };
  const oben = (m: number) => (Math.max(von, Math.min(bis, m)) - von) * jeMinute;
  return (
    <div>
      <div
        className="relative ml-12 rounded-lg border border-[#1a2840] bg-[#080c14]"
        style={{ height: PLANHOEHE }}
        role="img"
        aria-label={`Zeitplan von ${plan.von} bis ${plan.bis}: ${alle.length ? alle.map((b) => `${b.name} ${alsUhrzeit(b.von)} bis ${alsUhrzeit(b.bis)}`).join("; ") : "noch nichts eingeplant"}`}
      >
        {stunden.map((m) => (
          <div key={m} className="absolute left-0 right-0" style={{ top: oben(m) }} aria-hidden>
            <span className="absolute -left-12 -translate-y-1/2 font-mono text-[11px] text-[#7b8da5]">{alsUhrzeit(m)}</span>
            {m > von && m < bis && <span className="absolute left-0 right-0 border-t border-dashed border-[#1a2840]" />}
          </div>
        ))}
        {gesetzt.map((b) => {
          const z = zeilen[b.zeile];
          const breite = 100 / spalten;
          const rot = betroffen.has(b.zeile);
          const hoehe = Math.max(18, oben(b.bis) - oben(b.von));
          const puffer = plan.puffer && trifft(plan.puffer.wenn as Bedingung | undefined, z) ? Math.max(0, oben(b.bis + plan.puffer.minuten) - oben(b.bis)) : 0;
          return (
            <div key={b.zeile} aria-hidden>
              {puffer > 0 && (
                <span
                  className="absolute rounded-b-md"
                  style={{ top: oben(b.bis), height: puffer, left: `calc(${b.spalte * breite}% + 4px)`, width: `calc(${breite}% - 8px)`, backgroundImage: `repeating-linear-gradient(135deg, ${farbe(z)}55 0 4px, transparent 4px 9px)` }}
                />
              )}
              <span
                data-block={b.zeile}
                className={`absolute overflow-hidden rounded-md border px-2 py-1 text-[11.5px] leading-tight transition-[top,height] duration-300 motion-reduce:transition-none ${rot ? "border-[#ff6b6b] text-[#ffd0d0]" : "border-transparent text-[#04121c]"}`}
                style={{ top: oben(b.von), height: hoehe, left: `calc(${b.spalte * breite}% + 4px)`, width: `calc(${breite}% - 8px)`, background: rot ? "#2b1519" : farbe(z) }}
              >
                <span className="block truncate font-semibold">{b.name}</span>
                {hoehe >= 34 && (
                  <span className="block truncate font-mono text-[10.5px] opacity-80">
                    {alsUhrzeit(b.von)}–{alsUhrzeit(b.bis)}
                  </span>
                )}
              </span>
            </div>
          );
        })}
      </div>
      {plan.farbe && (
        <p className="ml-12 mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-[#8a9bb0]">
          {Object.entries(plan.farbe.toene).map(([wert, ton]) => (
            <span key={wert} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: TON[ton] }} aria-hidden />
              {wert}
            </span>
          ))}
          {plan.puffer && <span>schraffiert: {plan.puffer.minuten} Minuten Puffer</span>}
          <span className="text-[#ff9c9c]">rot: geht nicht auf</span>
        </p>
      )}
      <p className="ml-12 mt-2 text-[12px] leading-snug text-[#c9d4e4]" data-offen={offen.length}>
        {offen.length === 0 ? "Alles ist eingeplant." : `Nicht eingeplant: ${offen.map((o) => `${o.name}${o.dauer ? ` (${alsDauer(o.dauer)})` : ""}`).join(", ")}.`}
      </p>
    </div>
  );
}

type Reihe = NonNullable<MappeInhalt["leiste"]>;

/**
 * Die Leiste: Einträge nach einer Zahl aufgereiht — Entscheidungen nach
 * Wochen, Meilensteine nach Tagen. Jeder Eintrag ist ein nummerierter Punkt;
 * darunter steht, wofür die Nummer steht.
 */
function Leiste({ leiste, zeilen }: { leiste: Reihe; zeilen: Zeile[] }) {
  const spanne = leiste.bis - leiste.von;
  const name = (z: Zeile, i: number) => (typeof z[leiste.name] === "string" && (z[leiste.name] as string).trim()) || `Eintrag ${i + 1}`;
  const marken = zeilen.flatMap((z, i) => {
    const w = z[leiste.feld];
    return typeof w === "number" && w >= leiste.von && w <= leiste.bis ? [{ i, w, name: name(z, i) }] : [];
  });
  const ohne = zeilen.flatMap((z, i) => (marken.some((m) => m.i === i) ? [] : [name(z, i)]));
  const schritte = Array.from({ length: spanne + 1 }, (_, k) => leiste.von + k);
  return (
    <div>
      <div className="relative mx-3 h-[74px]" role="img" aria-label={`${leiste.titel}: ${marken.length ? marken.map((m) => `${leiste.einheit} ${m.w}: ${m.name}`).join("; ") : "noch nichts eingetragen"}`}>
        <span className="absolute left-0 right-0 top-[38px] h-px bg-[#33496b]" aria-hidden />
        {schritte.map((w) => (
          <span key={w} className="absolute top-[32px] -translate-x-1/2 text-center" style={{ left: `${((w - leiste.von) / spanne) * 100}%` }} aria-hidden>
            <span className="mx-auto block h-3 w-px bg-[#33496b]" />
            <span className="mt-1 block font-mono text-[10px] text-[#7b8da5]">{w}</span>
          </span>
        ))}
        {marken.map((m, n) => {
          // Mehrere Einträge auf derselben Zahl stehen übereinander.
          const stapel = marken.slice(0, n).filter((x) => x.w === m.w).length;
          return (
            <span key={m.i} data-marke={m.i} className="absolute flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full bg-[#00b8ff] font-mono text-[11px] font-bold text-[#04121c] transition-[left] duration-300 motion-reduce:transition-none" style={{ left: `${((m.w - leiste.von) / spanne) * 100}%`, top: 4 - stapel * 4, zIndex: 2 + stapel }} aria-hidden>
              {m.i + 1}
            </span>
          );
        })}
      </div>
      <ul className="mt-1 space-y-1 text-[12.5px] text-[#c9d4e4]">
        {marken
          .slice()
          .sort((a, b) => a.w - b.w || a.i - b.i)
          .map((m) => (
            <li key={m.i} className="flex items-baseline gap-2">
              <span className="font-mono text-[11px] text-[#00b8ff]">{m.i + 1}</span>
              <span>
                <span className="text-[#f0f0f0]">
                  {leiste.einheit} {m.w}
                </span>{" "}
                — {m.name}
              </span>
            </li>
          ))}
      </ul>
      <p className="mt-2 text-[12px] leading-snug text-[#8a9bb0]" data-leiste-ohne={ohne.length}>
        {marken.length === 0 && ohne.length === 0 ? "Noch nichts eingetragen." : ohne.length === 0 ? `Alles liegt zwischen ${leiste.einheit} ${leiste.von} und ${leiste.bis}.` : `Ohne ${leiste.einheit}: ${ohne.join(", ")}.`}
      </p>
    </div>
  );
}

type Belegtafel = NonNullable<MappeInhalt["belege"]>;

/**
 * Die Belege als Bild: je Eintrag — etwa je Hypothese — die Einträge eines
 * anderen Bereichs, die denselben Wert tragen, mit ihrer Quelle. Wer genug
 * Belege aus genug Quellen hat, ist grün gefasst; wer keine hat, bleibt blass.
 * Darunter, was noch keinem Eintrag zugeordnet ist.
 */
function Belege({ bild, zustand }: { bild: Belegtafel; zustand: Zustand }) {
  const { gruppen, offen, ohneEintrag } = belegbild(bild, zustand);
  const genug = (g: (typeof gruppen)[number]) => g.belege.length >= bild.mindestens && (bild.quellen === undefined || g.quellen >= bild.quellen);
  const zahl = (n: number) => (n === 0 ? "kein Beleg" : n === 1 ? "ein Beleg" : `${n} Belege`);
  return (
    <div>
      {gruppen.length === 0 ? (
        <p className="text-[12.5px] leading-snug text-[#8a9bb0]">Noch kein Eintrag.</p>
      ) : (
        <ul className="space-y-3">
          {gruppen.map((g) => (
            <li key={g.zeile} data-gruppe={g.zeile} data-belege={g.belege.length} data-quellen={g.quellen} data-genug={genug(g) ? 1 : 0} className={`rounded-lg border px-3.5 py-3 ${genug(g) ? "border-[#3ddc97]/45 bg-[#3ddc97]/[0.04]" : g.belege.length > 0 ? "border-[#f5a524]/45 bg-[#f5a524]/[0.04]" : "border-[#12203a] bg-[#080c14]"}`}>
              <p className="text-[13px] font-semibold leading-snug text-[#f0f0f0]">{g.name}</p>
              <p className="mt-0.5 font-mono text-[10.5px] text-[#8a9bb0]">
                {g.wert === null ? "noch ohne Zuordnung" : `${g.wert} · ${zahl(g.belege.length)}${bild.in.quelle && g.belege.length > 0 ? ` aus ${g.quellen === 1 ? "einer Quelle" : `${g.quellen} Quellen`}` : ""}`}
              </p>
              {g.belege.length > 0 && (
                <ul className="mt-2 space-y-1.5">
                  {g.belege.map((b) => (
                    <li key={b.zeile} className="border-l-2 border-[#1a2840] pl-2.5 text-[12.5px] leading-snug text-[#c9d4e4]">
                      {b.quelle && <span className="mr-1.5 font-mono text-[10.5px] text-[#8ad8ff]">{b.quelle}</span>}
                      {b.text}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
      {ohneEintrag.map((f) => (
        <p key={f.wert} data-frei={f.wert} className="mt-3 text-[12.5px] leading-snug text-[#f5c46b]">
          {f.wert}: {zahl(f.belege.length)} — dazu gibt es noch keinen Eintrag.
        </p>
      ))}
      <p className="mt-3 text-[12.5px] leading-snug text-[#a8b6c8]" data-offen={offen.length}>
        {offen.length === 0 ? "Alles ist zugeordnet." : offen.length === 1 ? "Noch nicht zugeordnet: ein Eintrag." : `Noch nicht zugeordnet: ${offen.length} Einträge.`}
      </p>
    </div>
  );
}

type Tafelplan = NonNullable<MappeInhalt["tafel"]>;

/**
 * Die Tafel als Bild: die Einträge einer Liste, in Spalten gelegt nach dem Wert
 * eines Auswahlfeldes. Ein Eintrag kann in mehreren Spalten stehen, wenn sein
 * Wert dort mitzählt. Zählt die Tafel ein Zahlenfeld zusammen, steht die Summe
 * am Kopf der Spalte — mit einem Balken, wenn die Spalte eine Obergrenze hat.
 * Einträge, an denen die Prüfung etwas findet, sind gefasst wie ihr Befund.
 */
function Tafel({ bild, zustand, fehler, hinweise }: { bild: Tafelplan; zustand: Zustand; fehler: Set<number>; hinweise: Set<number> }) {
  const { spalten, offen } = tafelbild(bild, zustand);
  const einheit = bild.summe?.einheit ?? "";
  const zahl = (n: number) => `${n.toLocaleString("de-DE")}${einheit ? ` ${einheit}` : ""}`;
  return (
    <div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {spalten.map((s) => (
          <li key={s.id} data-spalte={s.id} data-karten={s.karten.length} data-summe={s.summe ?? ""} data-ueber={s.ueber ? 1 : 0} className={`flex min-w-0 flex-col rounded-lg border px-3.5 py-3 ${s.ueber ? "border-[#ff6b6b]/50 bg-[#ff6b6b]/[0.04]" : "border-[#12203a] bg-[#080c14]"}`}>
            <p className="text-[13px] font-semibold leading-snug text-[#f0f0f0]">{s.titel}</p>
            {s.beschreibung && <p className="mt-0.5 text-[11.5px] leading-snug text-[#8a9bb0]">{s.beschreibung}</p>}
            {s.summe !== null && (
              <p className={`mt-1.5 font-mono text-[11px] ${s.ueber ? "text-[#ff9c9c]" : "text-[#8ad8ff]"}`}>
                {zahl(s.summe)}
                {s.hoechstens !== null && ` von höchstens ${zahl(s.hoechstens)}`}
                {s.ueber && " — zu viel"}
              </p>
            )}
            {s.summe !== null && s.hoechstens !== null && (
              <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[#12203a]" aria-hidden>
                <span className={`block h-full rounded-full ${s.ueber ? "bg-[#ff6b6b]" : "bg-[#3ddc97]"}`} style={{ width: `${Math.min(100, (s.summe / s.hoechstens) * 100)}%` }} />
              </span>
            )}
            {s.karten.length === 0 ? (
              <p className="mt-2.5 text-[12px] leading-snug text-[#8a9bb0]">{s.leer ?? "Hier liegt nichts."}</p>
            ) : (
              <ul className="mt-2.5 space-y-1.5">
                {s.karten.map((k) => (
                  <li key={k.zeile} data-karte={k.zeile} className={`rounded-md border px-2.5 py-1.5 text-[12.5px] leading-snug text-[#c9d4e4] ${fehler.has(k.zeile) ? "border-[#ff6b6b]/60 bg-[#ff6b6b]/[0.06]" : hinweise.has(k.zeile) ? "border-[#f5a524]/55 bg-[#f5a524]/[0.05]" : "border-[#1a2840] bg-[#0c1520]"}`}>
                    {k.name}
                    {k.zahl !== null && <span className="ml-1.5 whitespace-nowrap font-mono text-[10.5px] text-[#8a9bb0]">{zahl(k.zahl)}</span>}
                    {fehler.has(k.zeile) ? <span className="sr-only"> — die Prüfung meldet hier einen Fehler</span> : hinweise.has(k.zeile) ? <span className="sr-only"> — die Prüfung hat hier einen Hinweis</span> : null}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[12.5px] leading-snug text-[#a8b6c8]" data-offen={offen.length}>
        {offen.length === 0 ? "Alles ist zugeordnet." : offen.length === 1 ? `Noch nicht zugeordnet: ${offen[0].name}.` : `Noch nicht zugeordnet: ${offen.length} Einträge.`}
      </p>
    </div>
  );
}

type Geltung = NonNullable<MappeInhalt["gueltigkeit"]>;

/**
 * Die Gültigkeit als Bild: je Eintrag ein Balken von „gilt ab“ bis „gilt bis“
 * über der Skala, eine Marke am Stichwert. Was dort nicht gilt, wird blass;
 * stützt sich die Antwort trotzdem darauf, wird es rot. Darunter steht
 * dasselbe in Sätzen.
 */
function Gueltigkeit({ bild, bereiche, zustand }: { bild: Geltung; bereiche: Bereich[]; zustand: Zustand }) {
  const skala = bereiche.find((b) => b.id === bild.stich.bereich)?.felder.find((f) => f.key === bild.stich.feld);
  const stufen = skala?.optionen ?? [];
  const n = Math.max(1, stufen.length);
  const stich = stelle(skala, zustand[bild.stich.bereich]?.[0]?.[bild.stich.feld]);
  const reihen: (Spanne & { bereich: string; stuetzt: boolean })[] = bild.reihen.flatMap((r) => {
    const b = bereiche.find((x) => x.id === r.bereich);
    if (!b) return [];
    const zeilen = zustand[r.bereich] ?? [];
    return spannen(b, zeilen, r.von, r.bis, r.name, stich).map((sp) => ({ ...sp, bereich: b.id, stuetzt: r.stuetzt ? zeilen[sp.zeile]?.[r.stuetzt] === true : false }));
  });
  const kurz = (o: string) => Array.from(o).slice(0, 3).join("");
  const namen = (wahl: (r: (typeof reihen)[number]) => boolean) => reihen.filter(wahl).map((r) => r.name);
  const gilt = namen((r) => r.gilt === true);
  const nicht = namen((r) => r.gilt === false);
  const ohne = namen((r) => r.von === null && r.bis === null);
  const falsch = namen((r) => r.gilt === false && r.stuetzt);
  return (
    <div data-stich={stich ?? ""}>
      <div aria-hidden>
        <div className="grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {stufen.map((o, i) => (
            <span key={o} className={`text-center font-mono text-[10px] ${i === stich ? "font-bold text-[#00b8ff]" : "text-[#7b8da5]"}`}>
              {kurz(o)}
            </span>
          ))}
        </div>
        <ul className="mt-2 space-y-3">
          {reihen.map((r) => {
            const von = r.von ?? 0;
            const bis = r.bis ?? n - 1;
            const leer = r.von === null && r.bis === null;
            const farbe = r.gilt === false ? (r.stuetzt ? "border-[#ff6b6b] bg-[#ff6b6b]/25" : "border-[#33496b] bg-[#33496b]/40") : r.gilt === true ? "border-[#3ddc97] bg-[#3ddc97]/25" : "border-[#00b8ff]/60 bg-[#00b8ff]/15";
            return (
              <li key={`${r.bereich}:${r.zeile}`}>
                <div className="mb-1 flex items-baseline gap-2 text-[12px]">
                  <span className={`min-w-0 truncate ${r.gilt === false && !r.stuetzt ? "text-[#8a9bb0]" : "text-[#f0f0f0]"}`}>{r.name}</span>
                  {r.stuetzt && <span className="shrink-0 rounded-full border border-[#00b8ff]/50 px-1.5 text-[10px] text-[#8ad8ff]">stützt die Antwort</span>}
                </div>
                <div className="relative h-5 rounded border border-[#12203a] bg-[#080c14]">
                  {leer ? (
                    <span className="absolute inset-0 rounded border border-dashed border-[#f5a524]/60" style={{ backgroundImage: "repeating-linear-gradient(135deg, rgba(245,165,36,0.14) 0 6px, transparent 6px 12px)" }} />
                  ) : (
                    <span
                      className={`absolute inset-y-0 border transition-[left,width] duration-300 motion-reduce:transition-none ${farbe} ${r.von === null ? "rounded-r border-l-0" : r.bis === null ? "rounded-l border-r-0" : "rounded"}`}
                      style={{
                        left: `${(von / n) * 100}%`,
                        width: `${((bis - von + 1) / n) * 100}%`,
                        // Ein offenes Ende läuft aus, statt an einer Kante zu enden.
                        maskImage: r.von === null ? "linear-gradient(to right, transparent, black 28px)" : r.bis === null ? "linear-gradient(to left, transparent, black 28px)" : undefined,
                      }}
                    />
                  )}
                  {stich !== null && <span className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded bg-[#00b8ff] transition-[left] duration-300 motion-reduce:transition-none" style={{ left: `${((stich + 0.5) / n) * 100}%` }} />}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <ul className="mt-3 space-y-1 text-[12.5px] leading-snug text-[#c9d4e4]">
        {reihen.map((r) => (
          <li key={`${r.bereich}:${r.zeile}`} data-spanne={`${r.bereich}:${r.zeile}`} data-gilt={r.gilt === null ? "offen" : r.gilt ? "ja" : "nein"} className="sr-only">
            {r.name}: {r.von === null && r.bis === null ? "ohne Gültigkeit" : `${r.von === null ? "" : `ab ${stufen[r.von]}`}${r.von !== null && r.bis !== null ? " " : ""}${r.bis === null ? "" : `bis ${stufen[r.bis]}`}`}
            {r.gilt === null ? "" : r.gilt ? " — gilt" : " — gilt nicht"}
            {r.stuetzt ? " — stützt die Antwort" : ""}
          </li>
        ))}
      </ul>
      {stich === null ? (
        <p className="text-[12.5px] leading-snug text-[#8a9bb0]">Noch kein Stichwert gewählt{skala ? ` — „${skala.label}“ ist leer` : ""}.</p>
      ) : (
        <dl className="space-y-1 text-[12.5px] leading-snug">
          <div className="flex gap-2">
            <dt className="shrink-0 text-[#3ddc97]">{stufen[stich]} · gilt:</dt>
            <dd className="text-[#f0f0f0]">{gilt.length ? gilt.join(", ") : "nichts davon"}</dd>
          </div>
          {nicht.length > 0 && (
            <div className="flex gap-2">
              <dt className="shrink-0 text-[#8a9bb0]">Gilt nicht:</dt>
              <dd className="text-[#c9d4e4]">{nicht.join(", ")}</dd>
            </div>
          )}
          {falsch.length > 0 && (
            <div className="flex gap-2 text-[#ff9c9c]">
              <dt className="shrink-0">Antwort stützt sich auf Abgelaufenes:</dt>
              <dd>{falsch.join(", ")}</dd>
            </div>
          )}
        </dl>
      )}
      {ohne.length > 0 && <p className="mt-1 text-[12.5px] leading-snug text-[#f5c46b]">Ohne Gültigkeit: {ohne.join(", ")}.</p>}
    </div>
  );
}

type Markenbild = NonNullable<MappeInhalt["marke"]>;

/**
 * Die Marke als Karte: Name und Zeile in den Farben und Schriften der Mappe,
 * darunter die Beispieltexte — die Wörter der Liste sind markiert. Unter der
 * Karte stehen die Kontraste. Die Karte ist ein Bild; was sie zeigt, steht
 * in den Feldern und in der Prüfung noch einmal als Text.
 */
function Markenkarte({ bild, zustand }: { bild: Markenbild; zustand: Zustand }) {
  const text = (w: Wert | undefined) => (typeof w === "string" ? w.trim() : "");
  const farben = zustand[bild.farben.bereich]?.[0] ?? {};
  const farbe = (key: string) => (helligkeit(farben[key]) === null ? null : String(farben[key]));
  const hinter = farbe(bild.farben.hinter);
  const schrift = farbe(bild.farben.text);
  const akzent = farbe(bild.farben.akzent);
  const familie = (key: string | undefined) => {
    const w = bild.schrift && key ? zustand[bild.schrift.bereich]?.[0]?.[key] : null;
    return (typeof w === "string" && SCHRIFTEN[w]) || SCHRIFTEN.Serifenlos;
  };
  const name = text(zustand[bild.name.bereich]?.[0]?.[bild.name.feld]);
  const zeile = bild.zeile ? text(zustand[bild.zeile.bereich]?.[0]?.[bild.zeile.feld]) : "";
  const woerter = bild.woerter ? wortliste(bild.woerter, zustand) : [];
  const proben = bild.proben ? (zustand[bild.proben.bereich] ?? []).map((z) => text(z[bild.proben!.feld])).filter(Boolean) : [];
  const stuecke = proben.map((p) => {
    const funde = fundstellen(p, woerter);
    const teile: { text: string; fund: boolean }[] = [];
    let stelle = 0;
    for (const f of funde) {
      if (f.von > stelle) teile.push({ text: p.slice(stelle, f.von), fund: false });
      teile.push({ text: p.slice(f.von, f.bis), fund: true });
      stelle = f.bis;
    }
    if (stelle < p.length) teile.push({ text: p.slice(stelle), fund: false });
    return teile;
  });
  const markiert = stuecke.flat().filter((t) => t.fund).length;
  const kText = kontrast(schrift, hinter);
  const kAkzent = kontrast(akzent, hinter);
  return (
    <div data-marke-funde={markiert}>
      {/* Das Muster zeigt die gewählten Farben, wie sie sind — auch zu blasse. Was es zeigt, steht daneben als Text in den Farben der Oberfläche. */}
      <div
        role="img"
        data-muster="farben"
        aria-label={`Markenkarte${name ? ` „${name}“` : ""}: Hintergrund ${hinter ?? "fehlt"}, Text ${schrift ?? "fehlt"}, Akzent ${akzent ?? "fehlt"}; ${proben.length === 1 ? "ein Beispieltext" : `${proben.length} Beispieltexte`}, ${markiert === 1 ? "ein Wort" : `${markiert} Wörter`} der Liste markiert.`}
        className={`overflow-hidden rounded-lg border ${hinter && schrift ? "border-[#33496b]" : "border-dashed border-[#f5a524]/60"}`}
        style={{ background: hinter ?? "#ffffff", color: schrift ?? "#111111" }}
      >
        <div className="h-1.5" style={{ background: akzent ?? "transparent" }} />
        <div className="px-4 pb-4 pt-3">
          <p className="text-[21px] font-bold leading-tight" style={{ fontFamily: familie(bild.schrift?.kopf) }}>
            {name || "Name der Marke"}
          </p>
          {zeile && (
            <p className="mt-1 text-[12.5px] leading-snug" style={{ fontFamily: familie(bild.schrift?.text) }}>
              {zeile}
            </p>
          )}
          {stuecke.map((teile, i) => (
            <p key={i} className="mt-3 text-[14px] leading-relaxed" style={{ fontFamily: familie(bild.schrift?.text) }}>
              {teile.map((t, n) =>
                t.fund ? (
                  <span key={n} className="rounded-sm px-0.5" style={{ background: "rgba(229, 72, 77, 0.22)", boxShadow: "inset 0 -2px 0 #e5484d" }}>
                    {t.text}
                  </span>
                ) : (
                  <span key={n}>{t.text}</span>
                )
              )}
            </p>
          ))}
          <span className="mt-3 inline-block rounded-md px-3 py-1.5 text-[12.5px] font-semibold" style={{ background: akzent ?? "transparent", color: hinter ?? "#ffffff", fontFamily: familie(bild.schrift?.text) }}>
            Schaltfläche
          </span>
        </div>
      </div>
      <dl className="mt-3 space-y-1 text-[12.5px] leading-snug">
        <div className="flex gap-2">
          <dt className="shrink-0 text-[#8a9bb0]">Text auf Hintergrund:</dt>
          <dd className="font-mono text-[#f0f0f0]" data-kontrast="text">
            {kText === null ? "—" : alsKontrast(kText)}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="shrink-0 text-[#8a9bb0]">Akzent auf Hintergrund:</dt>
          <dd className="font-mono text-[#f0f0f0]" data-kontrast="akzent">
            {kAkzent === null ? "—" : alsKontrast(kAkzent)}
          </dd>
        </div>
        {bild.woerter && (
          <div className="flex gap-2">
            <dt className="shrink-0 text-[#8a9bb0]">Markierte Wörter:</dt>
            <dd className="font-mono text-[#f0f0f0]">{markiert}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

/**
 * Die Arbeitsmappe einer Lektion.
 *
 * Links das Dokument in seinen Bereichen, rechts das Bild dazu, die
 * Kennzahlen und die Prüfung — sie sagt in ganzen Sätzen, was noch nicht
 * aufgeht. Vorbereitete Stände lassen sich laden; das Dokument lässt sich
 * als Textdatei mitnehmen.
 */
export function Arbeitsmappe({ inhalt, gespeichert, onStand, titel }: { inhalt: MappeInhalt; gespeichert: unknown; onStand: (daten: unknown) => void; titel: string }) {
  const [stand, setStand] = useState<Stand>(() => leseStand(gespeichert, inhalt));
  const erster = useRef(true);
  useEffect(() => {
    if (erster.current) {
      erster.current = false;
      return;
    }
    onStand(stand);
  }, [stand, onStand]);

  // Der Fokus folgt der Bedienung: Wer einen Eintrag anlegt, steht in dessen erstem Feld; wer einen entfernt, auf dem
  // Entfernen-Knopf des Eintrags, der an seine Stelle rückt — oder, wenn keiner mehr da ist, auf „hinzufügen“.
  // Sonst fiele der Fokus mit dem verschwundenen Knopf an den Anfang der Seite.
  const wurzel = useRef<HTMLDivElement>(null);
  const fokusziel = useRef<{ bereich: string; zeile: number; was: "feld" | "entfernen" } | null>(null);
  useEffect(() => {
    const ziel = fokusziel.current;
    fokusziel.current = null;
    const bereich = ziel ? wurzel.current?.querySelector(`[data-bereich="${ziel.bereich}"]`) : null;
    if (!ziel || !bereich) return;
    const zeilen = bereich.querySelectorAll<HTMLElement>("[data-zeile]");
    const zeile = zeilen[Math.min(ziel.zeile, zeilen.length - 1)];
    const element = zeile ? zeile.querySelector<HTMLElement>(ziel.was === "feld" ? "input, select, textarea" : 'button[aria-label$=" entfernen"]') : bereich.querySelector<HTMLElement>("button");
    element?.focus();
  }, [stand.zustand]);

  const bereiche = inhalt.bereiche as Bereich[];
  const band: Schritt[] = inhalt.schritte.map((s, i) => ({ key: s.id, name: s.titel, kurz: s.kurz, Symbol: SYMBOLE[i % SYMBOLE.length] }));
  const index = Math.max(0, inhalt.schritte.findIndex((s) => s.id === stand.schritt));
  const schritt = inhalt.schritte[index];
  const offen = stand.offen.includes(schritt.id);
  const fokus = new Set(schritt.fokus);

  const befunde = pruefe(bereiche, inhalt.regeln as Regel[], stand.zustand);
  const fehler = befunde.filter((b) => b.stufe === "fehler");
  const hinweise = befunde.filter((b) => b.stufe === "hinweis");
  const { ergebnisse } = kennzahlenVon(inhalt.groessen as Groesse[], inhalt.fest, inhalt.kennzahlen, stand.zustand);
  /** Sucht diese Mappe in Texten nach Wörtern? Dann sagt sie es unter der Prüfung — sonst stimmt der Satz „liest niemand mit“ nicht. */
  const sucht = (inhalt.regeln as Regel[]).some((r) => r.art === "woerter");
  const jetzt = JSON.stringify(stand.zustand);
  const geladen = inhalt.szenarien.find((sz) => JSON.stringify(leseZustand(bereiche, sz.zustand)) === jetzt)?.id ?? null;
  const zuZeile = (bereich: string, i: number) => befunde.filter((b: Befund) => b.bereich === bereich && b.zeilen.includes(i));
  /**
   * Eine Regel über die Summe oder die Anzahl spricht über mehrere Einträge zugleich.
   * Ihr Satz steht einmal unter der Liste; an den Einträgen selbst bleibt die Markierung.
   */
  const sammelregeln = new Set((inhalt.regeln as Regel[]).filter((r) => r.art === "summe" || r.art === "anzahl").map((r) => r.id));
  const gemeinsam = (b: Befund) => sammelregeln.has(b.regel) && b.zeilen.length > 1;

  const setze = (bereich: Bereich, i: number, feld: Feld, wert: Wert) =>
    setStand((s) => ({ ...s, zustand: { ...s.zustand, [bereich.id]: s.zustand[bereich.id].map((z, j) => (j === i ? { ...z, [feld.key]: wert } : z)) } }));

  /** Das Dokument zum Mitnehmen — für die Textdatei und für die Druckfassung dasselbe. */
  const dokument = () => ({
    titel,
    bereiche,
    zustand: stand.zustand,
    befunde,
    kennzahlen: inhalt.kennzahlen.map((k) => ({ label: k.label, text: ergebnisse[k.key] === null ? (k.ohneWert ?? "nicht berechenbar") : alsZahl(ergebnisse[k.key], k.einheit, k.nachkomma) })),
    tafel: inhalt.tafel ? { titel: inhalt.tafel.titel, einheit: inhalt.tafel.summe?.einheit, ...tafelbild(inhalt.tafel, stand.zustand) } : undefined,
    hinweise: inhalt.grenzen,
    datum: new Date().toISOString().slice(0, 10),
  });
  /** Farben und Schriften der Marke für die Druckfassung — ohne Markenkarte bleibt sie schlicht. */
  const druckbild = () => {
    const m = inhalt.marke;
    if (!m) return {};
    const farben = stand.zustand[m.farben.bereich]?.[0] ?? {};
    const schrift = m.schrift ? (stand.zustand[m.schrift.bereich]?.[0] ?? {}) : {};
    return { hinter: farben[m.farben.hinter], text: farben[m.farben.text], akzent: farben[m.farben.akzent], kopfschrift: m.schrift ? schrift[m.schrift.kopf] : null, textschrift: m.schrift ? schrift[m.schrift.text] : null };
  };

  /** Die Einträge der Tafel, an denen die Prüfung etwas findet — getrennt nach Fehler und Hinweis. */
  const tafelzeilen = (stufe: "fehler" | "hinweis") => new Set(inhalt.tafel ? befunde.filter((b) => b.bereich === inhalt.tafel!.bereich && b.stufe === stufe).flatMap((b) => b.zeilen) : []);

  const plan = inhalt.zeitplan;
  const planzeilen = plan ? (stand.zustand[plan.bereich] ?? []) : [];
  const planbetroffen = new Set(plan ? befunde.filter((b) => b.bereich === plan.bereich && b.stufe === "fehler" && (inhalt.regeln as Regel[]).some((r) => r.id === b.regel && (r.art === "zeitplan" || r.art === "zeitfenster" || r.art === "frist"))).flatMap((b) => b.zeilen) : []);

  return (
    <div ref={wurzel} aria-label={`Arbeitsmappe: ${titel}`}>
      <p className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#f5a524]/35 bg-[#f5a524]/[0.05] px-4 py-3 text-[12.5px] leading-relaxed text-[#f5c46b]">
        <Info size={15} className="mt-0.5 shrink-0" />
        <span>{inhalt.hinweis}</span>
      </p>

      {band.length > 1 && <Schrittband schritte={band} aktiv={schritt.id} onWahl={(key) => setStand((s) => ({ ...s, schritt: key }))} label="Schritte in der Arbeitsmappe" />}

      <div key={schritt.id} className="ak-auf" role={band.length > 1 ? "tabpanel" : undefined}>
        <Auftragskarten zeile={`Schritt ${index + 1} von ${band.length}`} titel={schritt.titel} einfuehrung={schritt.einfuehrung} auftrag={schritt.auftrag} tipp={schritt.tipp} />

        <section className="mb-4 rounded-xl border border-[#1a2840] bg-[#0c1520] px-5 py-4" aria-label="Ausgangslage">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="mr-1 text-[13px] font-semibold text-[#f0f0f0]">Stand laden</h4>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Szenario laden">
              {inhalt.szenarien.map((sz) => (
                <button
                  key={sz.id}
                  type="button"
                  title={sz.beschreibung}
                  aria-pressed={geladen === sz.id}
                  onClick={() => setStand((s) => ({ ...s, zustand: leseZustand(bereiche, sz.zustand) }))}
                  className={`rounded-full border px-3 py-1 text-[12px] transition-colors motion-reduce:transition-none ${geladen === sz.id ? "border-[#00b8ff] bg-[#00b8ff]/10 text-[#f0f0f0]" : "border-[#1a2840] text-[#8a9bb0] hover:border-[#33496b]"}`}
                >
                  {sz.titel}
                </button>
              ))}
            </div>
            <span className="flex-1" />
            <button type="button" className={knopf} onClick={() => setStand((s) => ({ ...s, zustand: leseZustand(bereiche, inhalt.anfang) }))}>
              <RotateCcw size={12} /> Zurücksetzen
            </button>
          </div>
          {geladen && <p className="mt-2 text-[12px] leading-snug text-[#8a9bb0]">{inhalt.szenarien.find((sz) => sz.id === geladen)?.beschreibung}</p>}
        </section>

        <div className="grid items-start gap-4 lg:grid-cols-[1.2fr_1fr]">
          {/* ——— Das Dokument ——— */}
          <div className="min-w-0 space-y-4">
            {bereiche.map((b) => {
              const zeilen = stand.zustand[b.id] ?? [];
              const voll = zeilen.length >= obergrenze(b);
              const zusammen = befunde.filter((x) => x.bereich === b.id && gemeinsam(x));
              return (
                <section key={b.id} data-bereich={b.id} className={`rounded-xl border bg-[#0c1520] p-5 ${fokus.has(b.id) ? "border-[#00b8ff]/45" : "border-[#1a2840]"}`} aria-label={b.titel}>
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <h4 className="text-[13px] font-semibold text-[#f0f0f0]">{b.titel}</h4>
                    <span className="flex-1" />
                    {b.art === "liste" && (
                      <button type="button" className={knopf} disabled={voll} title={voll ? `Höchstens ${obergrenze(b)} Einträge` : undefined} onClick={() => {
                          fokusziel.current = { bereich: b.id, zeile: zeilen.length, was: "feld" };
                          setStand((s) => ({ ...s, zustand: { ...s.zustand, [b.id]: [...s.zustand[b.id], leereZeile(b)] } }));
                        }}
                      >
                        <Plus size={12} /> {b.eintrag ?? "Eintrag"} hinzufügen
                      </button>
                    )}
                  </div>
                  {b.beschreibung && <p className="mb-3 text-[12px] leading-snug text-[#8a9bb0]">{b.beschreibung}</p>}
                  {b.art === "liste" && zeilen.length === 0 && <p className="text-[12.5px] text-[#8a9bb0]">Noch keine Einträge.</p>}
                  <ol className="space-y-3">
                    {zeilen.map((z, i) => {
                      const zu = zuZeile(b.id, i);
                      const eigene = zu.filter((x) => !gemeinsam(x));
                      const rot = zu.some((x) => x.stufe === "fehler");
                      const name = b.art === "liste" ? `${b.eintrag ?? "Eintrag"} ${i + 1}` : b.titel;
                      return (
                        <li key={i} data-zeile={i} className={b.art === "liste" ? `rounded-lg border p-3.5 ${rot ? "border-[#ff6b6b]/55 bg-[#ff6b6b]/[0.04]" : zu.length ? "border-[#f5a524]/40 bg-[#080c14]" : "border-[#12203a] bg-[#080c14]"}` : ""}>
                          {b.art === "liste" && (
                            <div className="mb-2 flex items-center gap-2">
                              <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-[#7b8da5]">{name}</span>
                              <span className="flex-1" />
                              <button type="button" className={knopf} aria-label={`${name} entfernen`} title="Entfernen" onClick={() => {
                                  fokusziel.current = { bereich: b.id, zeile: i, was: "entfernen" };
                                  setStand((s) => ({ ...s, zustand: { ...s.zustand, [b.id]: s.zustand[b.id].filter((_, j) => j !== i) } }));
                                }}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          )}
                          {/* Auch am Telefon zwei Spalten: Kurze Felder stehen nebeneinander, Texte nehmen die ganze Breite. */}
                          <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 xl:grid-cols-4">
                            {b.felder.map((f) => (
                              <div key={f.key} className={f.art === "lang" ? "col-span-2 xl:col-span-4" : f.art === "text" || f.art === "farbe" || breiteWahl(f) ? "col-span-2" : f.art === "haken" ? "self-end pb-1.5" : "min-w-0"}>
                                <Eingabe id={`am-${b.id}-${i}-${f.key}`} feld={f} wert={z[f.key] ?? null} onWert={(w) => setze(b, i, f, w)} />
                              </div>
                            ))}
                          </div>
                          {eigene.length > 0 && (
                            <ul className="mt-2.5 space-y-1">
                              {eigene.map((x, n) => (
                                <li key={n} className={`flex items-start gap-1.5 text-[11.5px] leading-snug ${x.stufe === "fehler" ? "text-[#ff9c9c]" : "text-[#f5c46b]"}`}>
                                  {x.stufe === "fehler" ? <CircleAlert size={12} className="mt-0.5 shrink-0" /> : <TriangleAlert size={12} className="mt-0.5 shrink-0" />}
                                  {x.text}
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                  {zusammen.length > 0 && (
                    <ul className="mt-3 space-y-1.5" data-zusammen>
                      {zusammen.map((x, n) => (
                        <li key={n} data-regel={x.regel} data-eintraege={x.zeilen.length} className={`flex items-start gap-1.5 text-[11.5px] leading-snug ${x.stufe === "fehler" ? "text-[#ff9c9c]" : "text-[#f5c46b]"}`}>
                          {x.stufe === "fehler" ? <CircleAlert size={12} className="mt-0.5 shrink-0" /> : <TriangleAlert size={12} className="mt-0.5 shrink-0" />}
                          <span>
                            {x.text}{" "}
                            <span className="text-[#8a9bb0]" data-wen>
                              {x.zeilen.length === zeilen.length ? `Betrifft alle ${zeilen.length} Einträge zusammen.` : `Betrifft ${b.eintrag ?? "Eintrag"} ${aufgezaehlt(x.zeilen.map((i) => i + 1))}.`}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>

          {/* ——— Bild, Kennzahlen, Prüfung ——— */}
          <div className="min-w-0 space-y-4">
            {plan && (
              <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Zeitplan">
                <h4 className="mb-4 text-[13px] font-semibold text-[#f0f0f0]">{plan.titel}</h4>
                <Zeitplan plan={plan} zeilen={planzeilen} betroffen={planbetroffen} />
              </section>
            )}

            {inhalt.leiste && (
              <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Leiste">
                <h4 className="mb-3 text-[13px] font-semibold text-[#f0f0f0]">{inhalt.leiste.titel}</h4>
                <Leiste leiste={inhalt.leiste} zeilen={stand.zustand[inhalt.leiste.bereich] ?? []} />
              </section>
            )}

            {inhalt.marke && (
              <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Markenkarte">
                <h4 className="mb-3 text-[13px] font-semibold text-[#f0f0f0]">{inhalt.marke.titel}</h4>
                <Markenkarte bild={inhalt.marke} zustand={stand.zustand} />
              </section>
            )}

            {inhalt.tafel && (
              <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Tafel" aria-live="polite">
                <h4 className="mb-3 text-[13px] font-semibold text-[#f0f0f0]">{inhalt.tafel.titel}</h4>
                <Tafel bild={inhalt.tafel} zustand={stand.zustand} fehler={tafelzeilen("fehler")} hinweise={tafelzeilen("hinweis")} />
              </section>
            )}

            {inhalt.belege && (
              <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Belege" aria-live="polite">
                <h4 className="mb-3 text-[13px] font-semibold text-[#f0f0f0]">{inhalt.belege.titel}</h4>
                <Belege bild={inhalt.belege} zustand={stand.zustand} />
              </section>
            )}

            {inhalt.gueltigkeit && (
              <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Gültigkeit" aria-live="polite">
                <h4 className="mb-3 text-[13px] font-semibold text-[#f0f0f0]">{inhalt.gueltigkeit.titel}</h4>
                <Gueltigkeit bild={inhalt.gueltigkeit} bereiche={bereiche} zustand={stand.zustand} />
              </section>
            )}

            {inhalt.kennzahlen.length > 0 && (
              <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Kennzahlen" aria-live="polite">
                <h4 className="mb-3 text-[13px] font-semibold text-[#f0f0f0]">Kennzahlen</h4>
                <dl className="grid gap-2.5 sm:grid-cols-2">
                  {inhalt.kennzahlen.map((k) => {
                    const w = ergebnisse[k.key];
                    return (
                      <div key={k.key} data-kennzahl={k.key} className={`rounded-lg border px-3.5 py-2.5 ${k.betont ? "border-[#00b8ff]/40 bg-[#00b8ff]/[0.05]" : "border-[#12203a] bg-[#080c14]"}`}>
                        <dt className="text-[11.5px] text-[#8a9bb0]">{k.label}</dt>
                        <dd>
                          {w === null ? <span className="block text-[12.5px] leading-snug text-[#f5c46b]">{k.ohneWert ?? "Nicht berechenbar."}</span> : <span className={`font-mono text-[18px] ${w < 0 ? "text-[#ff9c9c]" : "text-[#f0f0f0]"}`}>{alsZahl(w, k.einheit, k.nachkomma)}</span>}
                          <span className="mt-0.5 block text-[11px] leading-snug text-[#8a9bb0]">{k.erklaerung}</span>
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </section>
            )}

            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Prüfung" aria-live="polite">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h4 className="text-[13px] font-semibold text-[#f0f0f0]">Prüfung</h4>
                <span className="flex-1" />
                <button type="button" className={knopf} title="Das Dokument mit Kennzahlen, Prüfung und Hinweisen als Textdatei" onClick={() => ladeHerunter(inhalt.export.datei, alsDokument(dokument()), "text/markdown;charset=utf-8")}>
                  <Download size={12} /> {inhalt.export.knopf}
                </button>
                {inhalt.export.druck && (
                  <button type="button" className={knopf} title="Dasselbe Dokument als eigenständige Seite zum Drucken — ohne Skript, ohne fremde Quelle" onClick={() => ladeHerunter(inhalt.export.druck!.datei, alsDruckseite(dokument(), druckbild()), "text/html;charset=utf-8")}>
                    <Printer size={12} /> {inhalt.export.druck.knopf}
                  </button>
                )}
              </div>
              {fehler.length === 0 ? (
                <p className="flex items-start gap-2 text-[13px] leading-snug text-[#3ddc97]" data-pruefung="ok">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
                  Nach den Regeln dieser Lektion geht der Stand auf.
                </p>
              ) : (
                <ul className="space-y-1.5" data-pruefung="offen">
                  {fehler.map((b, i) => (
                    <li key={i} data-befund={b.regel} className="flex items-start gap-2 rounded-lg border border-[#ff6b6b]/40 bg-[#ff6b6b]/[0.05] px-3 py-2 text-[12.5px] leading-snug text-[#ffb4b4]">
                      <CircleAlert size={14} className="mt-0.5 shrink-0" />
                      {b.text}
                    </li>
                  ))}
                </ul>
              )}
              {hinweise.length > 0 && (
                <ul className="mt-2 space-y-1.5">
                  {hinweise.map((b, i) => (
                    <li key={i} data-hinweis={b.regel} className="flex items-start gap-2 rounded-lg border border-[#f5a524]/35 bg-[#f5a524]/[0.05] px-3 py-2 text-[12.5px] leading-snug text-[#f5c46b]">
                      <TriangleAlert size={14} className="mt-0.5 shrink-0" />
                      {b.text}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-[11.5px] leading-snug text-[#8a9bb0]">
                {sucht
                  ? "Geprüft wird nach festen Regeln — Zahlen, Farben, ob etwas ausgefüllt ist und ob Wörter aus der Wortliste in den Texten vorkommen. Verstanden wird dabei kein Satz; kein Modell liest mit."
                  : (inhalt.regeln as Regel[]).some((r) => r.art === "stuetze")
                    ? "Geprüft wird nach festen Regeln — ob etwas ausgefüllt ist und wie viele Einträge denselben Code tragen. Ob ein Code passt und was in den Textfeldern steht, liest niemand mit."
                    : "Geprüft wird nach festen Regeln — Zeiten, Zahlen und ob etwas ausgefüllt ist. Was in den Textfeldern steht, liest niemand mit."}
              </p>
            </section>

            <section className="rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Grenzen">
              <h4 className="mb-2 text-[13px] font-semibold text-[#f0f0f0]">Was diese Mappe nicht kann</h4>
              <ul className="list-disc space-y-1 pl-5 text-[12.5px] leading-relaxed text-[#c9d4e4] marker:text-[#33496b]">
                {inhalt.grenzen.map((g, i) => (
                  <li key={i}>{g}</li>
                ))}
              </ul>
            </section>
          </div>
        </div>

        <Aufloesung text={schritt.aufloesung} offen={offen} onOffen={(an) => setStand((s) => ({ ...s, offen: an ? [...new Set([...s.offen, schritt.id])] : s.offen.filter((v) => v !== schritt.id) }))} />

        {index < band.length - 1 && (
          <div className="mt-4 flex justify-end">
            <button type="button" onClick={() => setStand((s) => ({ ...s, schritt: band[index + 1].key }))} className="inline-flex items-center gap-1.5 rounded-lg border border-[#00b8ff]/40 px-4 py-2 text-[13px] text-[#00b8ff] hover:bg-[#00b8ff]/[0.07]">
              Weiter: {band[index + 1].name} <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
