"use client";

import type { CSSProperties, ReactNode } from "react";

import { ein, getippt, kurve, zwischen } from "@/lib/akademie/lernen/motion";
import type { Szene } from "@/lib/akademie/lernen/schema";

/**
 * Die Szenen der Bühne.
 *
 * Jede Szene ist eine reine Funktion ihrer Zeit `t` in Sekunden: kein
 * Zustand, kein Timer, keine CSS-Animation. Dasselbe `t` ergibt immer
 * dasselbe Bild — beim Abspielen, beim Zurückspulen und beim Rendern zu
 * einem Video.
 *
 * Gezeichnet wird auf einer festen Fläche von 1920 × 1080; der Abspieler
 * skaliert sie als Ganzes.
 */

export const BREITE = 1920;
export const HOEHE = 1080;

const TON = { regel: "#f5a524", lernen: "#3ddc97", tief: "#8ad8ff", generativ: "#00b8ff" } as const;
type Ton = keyof typeof TON;

const WEISS = "#f4f7fb";
const GRAU = "#8a9bb0";
const MATT = "#7b8da5";
const BLAU = "#00b8ff";
const FLAECHE = "#0c1520";
const LINIE = "#1f3252";

function Auf({ t, ab, d = 0.55, y = 30, children, style, className }: { t: number; ab: number; d?: number; y?: number; children: ReactNode; style?: CSSProperties; className?: string }) {
  const p = ein(t, ab, d);
  return (
    <div className={className} style={{ ...style, opacity: p, transform: `translateY(${(1 - p) * y}px)` }}>
      {children}
    </div>
  );
}

function Kopfzeile({ text, t }: { text: string; t: number }) {
  const p = ein(t, 0.15, 0.6);
  return (
    <div style={{ position: "absolute", left: 120, top: 92, display: "flex", alignItems: "center", gap: 22, opacity: p }}>
      <span style={{ width: 54 * p, height: 4, borderRadius: 2, background: BLAU }} />
      <span style={{ fontSize: 34, fontWeight: 600, color: WEISS, letterSpacing: "-0.01em" }}>{text}</span>
    </div>
  );
}

/** Die Schriftgröße nach der Länge des Texts: Je länger, desto kleiner — damit nichts aus seinem Kasten läuft. */
function nachLaenge(text: string, stufen: [number, number][], sonst: number): number {
  const n = Array.from(text).length;
  return stufen.find(([bis]) => n <= bis)?.[1] ?? sonst;
}

/**
 * Die größte Schrift aus `stufen`, mit der `text` in einen Kasten von `breite` × `hoehe` passt.
 *
 * Die Bühne misst nichts aus — jedes Bild ist eine reine Funktion der Zeit. Also wird geschätzt: gut ein halbes
 * Geviert je Zeichen, Umbruch nur zwischen Wörtern. Ein Wort, das allein breiter wäre als der Kasten, schließt
 * die Schriftgröße aus; ebenso eine Zeilenzahl, die höher würde als der Kasten.
 */
function passend(text: string, breite: number, hoehe: number, stufen: number[], zeilenhoehe: number): number {
  const woerter = text.split(/\s+/).map((w) => Array.from(w).length);
  for (const groesse of stufen) {
    const jeZeile = breite / (groesse * 0.53);
    if (Math.max(...woerter) > jeZeile) continue;
    let zeilen = 1;
    let voll = 0;
    for (const w of woerter) {
      if (voll > 0 && voll + 1 + w > jeZeile) {
        zeilen++;
        voll = w;
      } else voll += (voll > 0 ? 1 : 0) + w;
    }
    if (zeilen * groesse * zeilenhoehe <= hoehe) return groesse;
  }
  return stufen[stufen.length - 1];
}

function Fusszeile({ text }: { text: string }) {
  return <p style={{ position: "absolute", left: 120, bottom: 214, fontSize: 23, color: MATT, fontStyle: "italic", maxWidth: 1500 }}>{text}</p>;
}

function Fazit({ text, t, ab }: { text: string; t: number; ab: number }) {
  return (
    <Auf t={t} ab={ab} style={{ position: "absolute", left: 120, right: 120, bottom: 262 }}>
      <p style={{ fontSize: 46, fontWeight: 600, color: WEISS, letterSpacing: "-0.015em", lineHeight: 1.2 }}>{text}</p>
    </Auf>
  );
}

// ——— Titel ———

function Titel({ s, t }: { s: Extract<Szene, { art: "titel" }>; t: number }) {
  const woerter = s.titel.split(" ");
  return (
    <>
      <svg width={BREITE} height={HOEHE} style={{ position: "absolute", inset: 0 }} aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => {
          const r = 180 + i * 150 + ((t * 26) % 150);
          return <circle key={i} cx={1560} cy={540} r={r} fill="none" stroke={BLAU} strokeOpacity={Math.max(0, 0.16 - r / 7000)} strokeWidth={2} />;
        })}
        <line x1={120} y1={900} x2={120 + 1680 * ein(t, 0.8, 2.2, kurve.einAus)} y2={900} stroke={LINIE} strokeWidth={2} />
        {Array.from({ length: 9 }, (_, i) => {
          const x = 120 + i * 210;
          return <line key={i} x1={x} y1={890} x2={x} y2={910} stroke={LINIE} strokeWidth={2} opacity={ein(t, 0.9 + i * 0.16, 0.3)} />;
        })}
      </svg>
      <div style={{ position: "absolute", left: 120, top: 300, maxWidth: 1380 }}>
        {s.kennung && (
          <Auf t={t} ab={0.2}>
            <span style={{ display: "inline-block", border: `2px solid ${BLAU}`, borderRadius: 10, padding: "6px 18px", fontFamily: "var(--font-geist-mono), monospace", fontSize: 32, color: BLAU, letterSpacing: "0.12em" }}>
              {s.kennung}
            </span>
          </Auf>
        )}
        <p style={{ marginTop: 38, fontSize: 112, lineHeight: 1.04, fontWeight: 700, color: WEISS, letterSpacing: "-0.03em", textWrap: "balance" }}>
          {woerter.map((w, i) => {
            const p = ein(t, 0.45 + i * 0.09, 0.6);
            return (
              <span key={i} style={{ display: "inline-block", marginRight: "0.26em", opacity: p, transform: `translateY(${(1 - p) * 44}px)` }}>
                {w}
              </span>
            );
          })}
        </p>
        {s.untertitel && (
          <Auf t={t} ab={1.5} style={{ marginTop: 40, display: "flex", alignItems: "center", gap: 24 }}>
            <span style={{ width: 90 * ein(t, 1.5, 0.7), height: 5, borderRadius: 3, background: BLAU }} />
            <span style={{ fontSize: 46, color: "#c9d4e4" }}>{s.untertitel}</span>
          </Auf>
        )}
      </div>
    </>
  );
}

// ——— Definition ———

function Definition({ s, t }: { s: Extract<Szene, { art: "definition" }>; t: number }) {
  const farbe = TON[s.ton as Ton];
  return (
    <div style={{ position: "absolute", left: 120, top: 250, right: 120 }}>
      <Auf t={t} ab={0.3}>
        <p style={{ fontSize: 30, color: farbe, fontFamily: "var(--font-geist-mono), monospace", letterSpacing: "0.2em", textTransform: "uppercase" }}>Begriff</p>
        <p style={{ marginTop: 14, fontSize: 118, fontWeight: 700, color: WEISS, letterSpacing: "-0.03em", lineHeight: 1.05 }}>{s.begriff}</p>
      </Auf>
      <Auf t={t} ab={1.2} style={{ marginTop: 44, maxWidth: 1400 }}>
        <p style={{ fontSize: 50, lineHeight: 1.3, color: "#dde6f2" }}>{s.erklaerung}</p>
      </Auf>
      {s.beispiel && (
        <Auf t={t} ab={2.6} style={{ marginTop: 50, maxWidth: 1300, borderLeft: `5px solid ${farbe}`, paddingLeft: 30 }}>
          <p style={{ fontSize: 38, lineHeight: 1.35, color: GRAU }}>{s.beispiel}</p>
        </Auf>
      )}
    </div>
  );
}

// ——— Fallstudie: eine Nachricht, an der alles hängt ———

function Fallstudie({ s, t, dauer }: { s: Extract<Szene, { art: "fallstudie" }>; t: number; dauer: number }) {
  const i = s.markierung ? s.nachricht.indexOf(s.markierung) : -1;
  const teile = i >= 0 && s.markierung ? [s.nachricht.slice(0, i), s.markierung, s.nachricht.slice(i + s.markierung.length)] : [s.nachricht, "", ""];
  const strich = ein(t, dauer * 0.3, 0.9, kurve.einAus);
  const karte = ein(t, 0.5, 0.7);
  // Die Schrift richtet sich nach der Länge der Nachricht — und danach, was in die Karte passt: 968 px breit,
  // und so hoch, dass die Karte über dem Untertitel endet, auch wenn der zwei Zeilen hat.
  const schrift = Math.min(nachLaenge(s.nachricht, [[62, 100], [72, 84], [100, 74], [130, 64]], 56), passend(`„${s.nachricht}“`, 968, 421, [100, 92, 84, 74, 64, 56, 50], 1.1));
  return (
    <>
      <Kopfzeile text={s.ueberschrift} t={t} />
      <div
        style={{
          position: "absolute",
          left: 120,
          top: 250,
          width: 1080,
          padding: "46px 56px 58px",
          borderRadius: 34,
          background: FLAECHE,
          border: `2px solid ${LINIE}`,
          boxShadow: "0 40px 90px rgba(0,0,0,0.45)",
          opacity: karte,
          transform: `translateY(${(1 - karte) * 40}px) scale(${0.97 + 0.03 * karte})`,
          transformOrigin: "0 50%",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 22, marginBottom: 40 }}>
          <span style={{ width: 66, height: 66, borderRadius: 33, background: "#12203a", border: `2px solid ${LINIE}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, color: GRAU, fontWeight: 600 }}>
            {(s.absender ?? "?").slice(0, 1)}
          </span>
          <span style={{ fontSize: 30, color: GRAU }}>{s.absender}</span>
          <span style={{ marginLeft: "auto", fontSize: 24, color: MATT, fontFamily: "var(--font-geist-mono), monospace" }}>neu</span>
        </div>
        <p style={{ fontSize: schrift, fontWeight: 700, lineHeight: 1.1, color: WEISS, letterSpacing: "-0.03em" }}>
          {getippt("„", t, 1.3, 40)}
          {getippt(teile[0], t, 1.3, 20)}
          <span
            style={{
              backgroundImage: `linear-gradient(${BLAU}, ${BLAU})`,
              backgroundRepeat: "no-repeat",
              backgroundPosition: "0 96%",
              backgroundSize: `${strich * 100}% 10px`,
              color: strich > 0.5 ? "#dff5ff" : WEISS,
            }}
          >
            {getippt(teile[1], t, 1.3 + teile[0].length / 20, 20)}
          </span>
          {getippt(`${teile[2]}“`, t, 1.3 + (teile[0].length + teile[1].length) / 20, 20)}
        </p>
      </div>
      <div style={{ position: "absolute", left: 1290, top: 280, width: 520, display: "flex", flexDirection: "column", gap: 26 }}>
        {s.notizen.map((n, k) => {
          const p = ein(t, n.at, 0.5);
          const letzte = k === s.notizen.length - 1;
          return (
            <div
              key={k}
              style={{
                opacity: p,
                transform: `translateX(${(1 - p) * 46}px)`,
                padding: "22px 30px",
                borderRadius: 20,
                border: `2px solid ${letzte ? BLAU : LINIE}`,
                background: letzte ? "rgba(0,184,255,0.09)" : "rgba(12,21,32,0.9)",
                fontSize: 34,
                lineHeight: 1.25,
                color: letzte ? "#dff5ff" : "#c9d4e4",
                fontWeight: letzte ? 600 : 400,
              }}
            >
              {n.text}
            </div>
          );
        })}
      </div>
    </>
  );
}

// ——— Frage: Denkpause oder Übertragung ———

function Frage({ s, t, dauer }: { s: Extract<Szene, { art: "frage" }>; t: number; dauer: number }) {
  const umfang = 2 * Math.PI * 92;
  const anteil = Math.min(1, t / dauer);
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "0 220px 190px", textAlign: "center" }}>
      <Auf t={t} ab={0.2}>
        <svg width={220} height={220} aria-hidden>
          <circle cx={110} cy={110} r={92} fill="rgba(0,184,255,0.06)" stroke={LINIE} strokeWidth={6} />
          <circle cx={110} cy={110} r={92} fill="none" stroke={BLAU} strokeWidth={6} strokeLinecap="round" strokeDasharray={`${umfang * anteil} ${umfang}`} transform="rotate(-90 110 110)" />
          <text x={110} y={146} textAnchor="middle" fontSize={104} fontWeight={700} fill={BLAU}>
            ?
          </text>
        </svg>
      </Auf>
      <Auf t={t} ab={0.5} style={{ marginTop: 26 }}>
        <p style={{ fontSize: 30, color: BLAU, fontFamily: "var(--font-geist-mono), monospace", letterSpacing: "0.24em", textTransform: "uppercase" }}>{s.ueberschrift}</p>
      </Auf>
      <Auf t={t} ab={0.9} style={{ marginTop: 28 }}>
        <p style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.14, color: WEISS, letterSpacing: "-0.025em", maxWidth: 1400 }}>{s.frage}</p>
      </Auf>
      {s.hinweis && (
        <Auf t={t} ab={2.2} style={{ marginTop: 34 }}>
          <p style={{ fontSize: 36, color: GRAU }}>{s.hinweis}</p>
        </Auf>
      )}
    </div>
  );
}

// ——— Zeitstrahl ———

function Zeitstrahl({ s, t }: { s: Extract<Szene, { art: "zeitstrahl" }>; t: number }) {
  const links = 150;
  const rechts = 1770;
  const y = 760;
  const x = (jahr: number) => links + ((jahr - s.von) / (s.bis - s.von)) * (rechts - links);
  const achse = ein(t, 0.2, 1.1, kurve.einAus);
  // Ein Grenzjahr gehört zu der Epoche, die mit ihm beginnt: 1986 ist der Anfang des Lernens, nicht das Ende der Regeln.
  const epocheVon = (jahr: number): Ton => (s.epochen.findLast((e) => jahr >= e.von && jahr <= e.bis)?.ton ?? "generativ") as Ton;
  // Ein Ereignis gehört nicht immer zu der Epoche, in deren Jahren es liegt — dann trägt es seinen eigenen Ton.
  const tonVon = (jahr: number): Ton => ((s.ereignisse.find((e) => e.jahr === jahr)?.ton as Ton | undefined) ?? epocheVon(jahr));
  const eigene = new Set(s.ereignisse.map((e) => tonVon(e.jahr)));
  const dran = [...s.ereignisse].filter((e) => t >= e.at).sort((a, b) => b.at - a.at)[0];
  const jahrzehnte: number[] = [];
  for (let j = Math.ceil(s.von / 10) * 10; j <= s.bis; j += 10) jahrzehnte.push(j);
  // Liegen zwei Ereignisse dicht beieinander, steht die Jahreszahl des späteren eine Zeile höher.
  const hoch = new Set<number>();
  [...s.ereignisse].sort((a, b) => a.jahr - b.jahr).forEach((e, i, alle) => {
    if (i > 0 && x(e.jahr) - x(alle[i - 1].jahr) < 76 && !hoch.has(alle[i - 1].jahr)) hoch.add(e.jahr);
  });
  // Der Zeiger gleitet zum Jahr des Ereignisses, um das es gerade geht.
  const sortiert = [...s.ereignisse].sort((a, b) => a.at - b.at);
  let zeiger = x(sortiert[0].jahr);
  sortiert.forEach((e, i) => {
    if (i > 0) zeiger = zwischen(t, [e.at - 0.7, e.at + 0.1], [zeiger, x(e.jahr)]);
  });

  return (
    <>
      <Kopfzeile text={s.ueberschrift} t={t} />
      <svg width={BREITE} height={HOEHE} style={{ position: "absolute", inset: 0 }} aria-hidden>
        {s.epochen.map((e, i) => {
          const an = eigene.has(e.ton as Ton);
          const p = ein(t, 0.5 + i * 0.14, 0.7);
          // Passt der Name nicht in sein Band, steht er eine Zeile höher — das letzte Band richtet ihn rechts aus.
          const passt = x(e.bis) - x(e.von) > e.titel.length * 15;
          const letzte = i === s.epochen.length - 1;
          return (
            <g key={i} opacity={(an ? 1 : 0.28) * p}>
              <rect x={x(e.von) + 4} y={y - 86} width={Math.max(0, (x(e.bis) - x(e.von) - 8) * p)} height={14} rx={7} fill={TON[e.ton as Ton]} />
              <text
                x={!passt && letzte ? x(e.bis) - 4 : x(e.von) + 6}
                y={passt || letzte ? y - 104 : y - 138}
                textAnchor={!passt && letzte ? "end" : "start"}
                fontSize={26}
                fontWeight={600}
                fill={TON[e.ton as Ton]}
              >
                {e.titel}
              </text>
            </g>
          );
        })}
        <line x1={links} y1={y} x2={links + (rechts - links) * achse} y2={y} stroke="#33496b" strokeWidth={3} strokeLinecap="round" />
        {jahrzehnte.map((j) => (
          <g key={j} opacity={ein(t, 0.4 + ((j - s.von) / (s.bis - s.von)) * 1.0, 0.3)}>
            <line x1={x(j)} y1={y - 10} x2={x(j)} y2={y + 10} stroke="#33496b" strokeWidth={2} />
            <text x={x(j)} y={y + 48} textAnchor="middle" fontSize={24} fill={MATT} fontFamily="var(--font-geist-mono), monospace">
              {j}
            </text>
          </g>
        ))}
        {s.spuren.map((j) => (
          <circle key={j} cx={x(j)} cy={y} r={7} fill="#5b6b7f" opacity={ein(t, 0.6, 0.5)} />
        ))}
        {s.ereignisse.map((e) => {
          const p = ein(t, e.at, 0.5, kurve.federnd);
          const farbe = TON[tonVon(e.jahr)];
          const aktiv = dran === e;
          return (
            <g key={e.jahr} opacity={Math.min(1, p)}>
              <circle cx={x(e.jahr)} cy={y} r={30 * p} fill={farbe} opacity={aktiv ? 0.2 : 0} />
              <circle cx={x(e.jahr)} cy={y} r={13 * p} fill={farbe} />
              <circle cx={x(e.jahr)} cy={y} r={5 * p} fill="#06101c" />
              {!aktiv && (
                <text x={x(e.jahr)} y={hoch.has(e.jahr) ? y - 50 : y - 26} textAnchor="middle" fontSize={24} fontWeight={600} fill="#c9d4e4" fontFamily="var(--font-geist-mono), monospace">
                  {e.jahr}
                </text>
              )}
            </g>
          );
        })}
        <g opacity={ein(t, sortiert[0].at, 0.4)}>
          <line x1={zeiger} y1={y - 64} x2={zeiger} y2={y - 22} stroke={WEISS} strokeOpacity={0.5} strokeWidth={2} strokeDasharray="6 8" />
        </g>
      </svg>
      {s.ereignisse.map((e) => {
        const naechstes = sortiert[sortiert.indexOf(e) + 1];
        const p = Math.min(ein(t, e.at + 0.1, 0.5), naechstes ? 1 - ein(t, naechstes.at - 0.35, 0.35, kurve.linear) : 1);
        if (p <= 0) return null;
        const breite = 860;
        const l = Math.max(120, Math.min(BREITE - 120 - breite, x(e.jahr) - breite / 2));
        const farbe = TON[tonVon(e.jahr)];
        return (
          <div key={e.jahr} style={{ position: "absolute", left: l, top: 262, width: breite, opacity: p, transform: `translateY(${(1 - p) * 26}px)` }}>
            <p style={{ fontSize: 84, fontWeight: 700, color: farbe, fontFamily: "var(--font-geist-mono), monospace", letterSpacing: "-0.03em", lineHeight: 1 }}>{e.jahr}</p>
            <p style={{ marginTop: 16, fontSize: 60, fontWeight: 700, color: WEISS, letterSpacing: "-0.025em", lineHeight: 1.08 }}>{e.titel}</p>
            <p style={{ marginTop: 14, fontSize: 36, lineHeight: 1.3, color: "#c9d4e4" }}>{e.text}</p>
          </div>
        );
      })}
    </>
  );
}

// ——— Generation 1: die Wortregel ———

function DemoRegel({ s, t, dauer }: { s: Extract<Szene, { art: "demo_regel" }>; t: number; dauer: number }) {
  const klein = s.eingabe.toLowerCase();
  const treffer = s.regeln.find((r) => klein.includes(r.wenn.toLowerCase()));
  const ab = (i: number) => (i === 0 ? 1.0 : dauer * 0.48 + (i - 1) * 1.1);
  const urteilAb = (i: number) => (i === 0 ? dauer * 0.31 : ab(i) + 1.3);
  const lauf = zwischen(t, [dauer * 0.12, dauer * 0.3], [0, 1], kurve.linear);
  const sucht = t > dauer * 0.12 && t < dauer * 0.3;
  const ende = dauer * 0.74;
  return (
    <>
      <Kopfzeile text={s.ueberschrift} t={t} />
      <Auf t={t} ab={0.4} style={{ position: "absolute", left: 120, top: 250, width: 800 }}>
        <p style={{ fontSize: 24, color: BLAU, fontFamily: "var(--font-geist-mono), monospace", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 16 }}>Eingang</p>
        <div style={{ position: "relative", overflow: "hidden", borderRadius: 26, border: `2px solid ${BLAU}66`, background: "rgba(0,184,255,0.06)", padding: "40px 44px" }}>
          <p style={{ fontSize: 66, fontWeight: 700, color: WEISS, letterSpacing: "-0.025em", lineHeight: 1.12 }}>„{s.eingabe}“</p>
          {sucht && <span style={{ position: "absolute", top: 0, bottom: 0, left: `${lauf * 100}%`, width: 6, background: TON.regel, boxShadow: `0 0 34px 10px ${TON.regel}66` }} />}
        </div>
      </Auf>
      <div style={{ position: "absolute", left: 1010, top: 250, width: 790 }}>
        <Auf t={t} ab={0.7}>
          <p style={{ fontSize: 24, color: TON.regel, fontFamily: "var(--font-geist-mono), monospace", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 16 }}>Regeln, von Menschen geschrieben</p>
        </Auf>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {s.regeln.map((r, i) => {
            const p = ein(t, ab(i), 0.5);
            const u = ein(t, urteilAb(i), 0.4);
            const passt = klein.includes(r.wenn.toLowerCase());
            return (
              <div key={i} style={{ opacity: p, transform: `translateX(${(1 - p) * 40}px)`, display: "flex", alignItems: "center", gap: 20, borderRadius: 18, border: `2px solid ${LINIE}`, background: FLAECHE, padding: "20px 26px" }}>
                <span style={{ fontFamily: "var(--font-geist-mono), monospace", fontSize: 30, color: "#c9d4e4", flex: 1 }}>
                  <span style={{ color: TON.regel }}>WENN</span> enthält „{r.wenn}“ <span style={{ color: TON.regel }}>→</span> {r.dann}
                </span>
                <span style={{ opacity: u, fontSize: 24, fontWeight: 600, color: passt ? TON.lernen : "#ff8f8f", whiteSpace: "nowrap" }}>{passt ? "Treffer" : "kein Treffer"}</span>
              </div>
            );
          })}
        </div>
      </div>
      <Auf t={t} ab={ende - 0.9} style={{ position: "absolute", left: 120, top: 560, width: 800 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <span style={{ fontSize: 30, color: GRAU }}>Ergebnis</span>
          <span style={{ fontSize: 40, fontWeight: 700, color: treffer ? TON.lernen : "#ff8f8f", border: `2px solid ${treffer ? TON.lernen : "#ff8f8f"}66`, borderRadius: 14, padding: "8px 22px" }}>{treffer ? treffer.dann : s.sonst}</span>
        </div>
      </Auf>
      <Fazit text={s.fazit} t={t} ab={ende} />
    </>
  );
}

// ——— Generation 2: der Klassifikator ———

function DemoKlassifikator({ s, t, dauer }: { s: Extract<Szene, { art: "demo_klassifikator" }>; t: number; dauer: number }) {
  const farben = [TON.lernen, TON.tief, TON.regel, TON.generativ, "#c9d4e4"];
  const farbeVon = (label: string) => farben[Math.max(0, s.verteilung.findIndex((v) => v.label === label)) % farben.length];
  const satzAb = dauer * 0.3;
  const balkenAb = dauer * 0.5;
  const hoechster = [...s.verteilung].sort((a, b) => b.anteil - a.anteil)[0];
  return (
    <>
      <Kopfzeile text={s.ueberschrift} t={t} />
      <div style={{ position: "absolute", left: 120, top: 236, width: 700 }}>
        {s.anweisung && (
          <Auf t={t} ab={0.3} style={{ marginBottom: 26 }}>
            <p style={{ fontSize: 24, color: BLAU, fontFamily: "var(--font-geist-mono), monospace", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 14 }}>Anweisung</p>
            <div style={{ borderRadius: 16, border: `2px solid ${LINIE}`, background: FLAECHE, padding: "16px 22px" }}>
              <p style={{ fontSize: 28, lineHeight: 1.3, color: "#e6eef8" }}>{s.anweisung}</p>
            </div>
          </Auf>
        )}
        <Auf t={t} ab={0.4}>
          <p style={{ fontSize: 24, color: TON.lernen, fontFamily: "var(--font-geist-mono), monospace", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 16 }}>{s.beispiele.length > 0 ? "Beispiele mit Etikett" : "Beispiele"}</p>
        </Auf>
        {s.beispiele.length === 0 && (
          <Auf t={t} ab={0.8}>
            <div style={{ borderRadius: 16, border: `2px dashed ${LINIE}`, padding: "22px 22px" }}>
              <p style={{ fontSize: 27, color: GRAU }}>keine — das Modell bekommt nur die Anweisung</p>
            </div>
          </Auf>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {s.beispiele.map((b, i) => {
            const p = ein(t, 0.8 + i * 0.75, 0.5);
            return (
              <div key={i} style={{ opacity: p, transform: `translateY(${(1 - p) * 22}px)`, display: "flex", alignItems: "center", gap: 16, borderRadius: 16, border: `2px solid ${LINIE}`, background: FLAECHE, padding: "16px 22px" }}>
                <span style={{ flex: 1, fontSize: 27, lineHeight: 1.25, color: "#c9d4e4" }}>„{b.text}“</span>
                <span style={{ fontSize: 22, fontWeight: 600, color: farbeVon(b.label), border: `2px solid ${farbeVon(b.label)}66`, borderRadius: 10, padding: "4px 14px", whiteSpace: "nowrap" }}>{b.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      <svg width={BREITE} height={HOEHE} style={{ position: "absolute", inset: 0 }} aria-hidden>
        <path d="M 850 470 C 920 470, 930 470, 990 470" fill="none" stroke="#33496b" strokeWidth={3} strokeDasharray="8 10" strokeDashoffset={-t * 26} opacity={ein(t, satzAb - 0.6, 0.5)} />
      </svg>

      <div style={{ position: "absolute", left: 1010, top: 236, width: 790 }}>
        <Auf t={t} ab={satzAb}>
          <p style={{ fontSize: 24, color: BLAU, fontFamily: "var(--font-geist-mono), monospace", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 16 }}>Neuer Satz</p>
          <div style={{ borderRadius: 22, border: `2px solid ${BLAU}66`, background: "rgba(0,184,255,0.06)", padding: "26px 32px" }}>
            <p style={{ fontSize: 50, fontWeight: 700, color: WEISS, letterSpacing: "-0.02em" }}>„{s.eingabe}“</p>
          </div>
        </Auf>
        <Auf t={t} ab={balkenAb - 0.3} style={{ marginTop: 40 }}>
          <p style={{ fontSize: 24, color: GRAU, fontFamily: "var(--font-geist-mono), monospace", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 18 }}>Einschätzung</p>
        </Auf>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {s.verteilung.map((v, i) => {
            const p = ein(t, balkenAb + i * 0.25, 1.1, kurve.einAus);
            const oben = v === hoechster;
            return (
              <div key={v.label} style={{ display: "flex", alignItems: "center", gap: 20, opacity: ein(t, balkenAb + i * 0.25 - 0.2, 0.4) }}>
                <span style={{ width: 190, fontSize: 30, fontWeight: oben ? 700 : 400, color: oben ? WEISS : "#c9d4e4" }}>{v.label}</span>
                <span style={{ flex: 1, height: 26, borderRadius: 13, background: "#12203a", overflow: "hidden" }}>
                  <span style={{ display: "block", height: "100%", width: `${v.anteil * p * 100}%`, borderRadius: 13, background: farbeVon(v.label), boxShadow: oben ? `0 0 26px ${farbeVon(v.label)}88` : "none" }} />
                </span>
                <span style={{ width: 96, textAlign: "right", fontFamily: "var(--font-geist-mono), monospace", fontSize: 30, color: oben ? WEISS : GRAU }}>{Math.round(v.anteil * p * 100)} %</span>
              </div>
            );
          })}
        </div>
      </div>
      <Fazit text={s.fazit} t={t} ab={dauer * 0.75} />
      <Fusszeile text={s.hinweis} />
    </>
  );
}

// ——— Generation 3: das generative Modell ———

function DemoGenerator({ s, t, dauer }: { s: Extract<Szene, { art: "demo_generator" }>; t: number; dauer: number }) {
  const ab = dauer * 0.27;
  const text = getippt(s.ausgabe, t, ab, 24);
  const fertig = text.length >= Array.from(s.ausgabe).length;
  const marke = !fertig && t > ab ? "▍" : "";
  return (
    <>
      <Kopfzeile text={s.ueberschrift} t={t} />
      <Auf t={t} ab={0.4} style={{ position: "absolute", left: 120, top: 240, width: 820 }}>
        <p style={{ fontSize: 24, color: BLAU, fontFamily: "var(--font-geist-mono), monospace", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 16 }}>Eingang</p>
        <div style={{ borderRadius: 24, borderBottomLeftRadius: 6, border: `2px solid ${LINIE}`, background: FLAECHE, padding: "28px 34px" }}>
          {/* Der Kasten der Eingabe endet über dem der Ausgabe: 752 px breit, höchstens 164 px Text. */}
          <p style={{ fontSize: Math.min(nachLaenge(s.eingabe, [[56, 52], [80, 44], [115, 38]], 32), passend(`„${s.eingabe}“`, 752, 164, [52, 44, 38, 32, 28], 1.2)), fontWeight: 700, lineHeight: 1.2, color: WEISS, letterSpacing: "-0.02em" }}>„{s.eingabe}“</p>
        </div>
      </Auf>
      <Auf t={t} ab={ab - 0.5} style={{ position: "absolute", left: 560, top: 470, width: 1240 }}>
        <p style={{ fontSize: 24, color: TON.generativ, fontFamily: "var(--font-geist-mono), monospace", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 16, textAlign: "right" }}>Entwurf des Modells · Wort für Wort</p>
        <div style={{ minHeight: 210, borderRadius: 24, borderBottomRightRadius: 6, border: `2px solid ${BLAU}77`, background: "rgba(0,184,255,0.07)", padding: "30px 36px", boxShadow: "0 0 70px rgba(0,184,255,0.10)" }}>
          <p style={{ fontSize: 44, lineHeight: 1.3, color: "#e8f6ff" }}>
            {text}
            <span style={{ color: BLAU, opacity: Math.floor(t * 3) % 2 ? 1 : 0.35 }}>{marke}</span>
          </p>
        </div>
      </Auf>
      <Fazit text={s.fazit} t={t} ab={dauer * 0.76} />
      <Fusszeile text={s.hinweis} />
    </>
  );
}

// ——— Netzwerk ———

function Netzwerk({ s, t, dauer }: { s: Extract<Szene, { art: "netzwerk" }>; t: number; dauer: number }) {
  const l0 = 520;
  const l1 = 1400;
  const mitte = 500;
  const abstand = 86;
  const punkt = (schicht: number, i: number) => ({
    x: l0 + (schicht / (s.schichten.length - 1)) * (l1 - l0),
    y: mitte + (i - (s.schichten[schicht] - 1) / 2) * abstand,
  });
  // Eine Welle läuft von links nach rechts durch die Schichten.
  const welle = ((t * 0.5) % 1.3) * (s.schichten.length - 1 + 1.2) - 0.6;
  const hell = (schicht: number) => Math.exp(-Math.pow(schicht - welle, 2) / 0.5);
  const da = ein(t, 0.4, 1.0);
  return (
    <>
      <Kopfzeile text={s.ueberschrift} t={t} />
      <svg width={BREITE} height={HOEHE} style={{ position: "absolute", inset: 0, opacity: da }} aria-hidden>
        {s.schichten.slice(0, -1).map((n, a) =>
          Array.from({ length: n }, (_, i) =>
            Array.from({ length: s.schichten[a + 1] }, (_, j) => {
              const p = punkt(a, i);
              const q = punkt(a + 1, j);
              const h = hell(a + 0.5);
              return <line key={`${a}-${i}-${j}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={BLAU} strokeOpacity={0.07 + h * 0.3 * (((i * 7 + j * 3) % 5) / 5 + 0.2)} strokeWidth={1.6} />;
            })
          )
        )}
        {s.schichten.map((n, a) =>
          Array.from({ length: n }, (_, i) => {
            const p = punkt(a, i);
            const h = hell(a) * (0.55 + (((i * 5 + a * 3) % 4) / 4) * 0.45);
            return (
              <g key={`${a}-${i}`}>
                <circle cx={p.x} cy={p.y} r={20 + h * 12} fill={BLAU} opacity={h * 0.22} />
                <circle cx={p.x} cy={p.y} r={15} fill="#0c1520" stroke={BLAU} strokeOpacity={0.35 + h * 0.65} strokeWidth={3} />
                <circle cx={p.x} cy={p.y} r={6} fill={BLAU} opacity={0.2 + h * 0.8} />
              </g>
            );
          })
        )}
      </svg>
      <Auf t={t} ab={0.9} style={{ position: "absolute", left: 120, top: mitte - 60, width: 330, textAlign: "right" }}>
        <p style={{ fontSize: 24, color: GRAU, fontFamily: "var(--font-geist-mono), monospace", letterSpacing: "0.16em", textTransform: "uppercase" }}>hinein</p>
        <p style={{ marginTop: 8, fontSize: 40, fontWeight: 600, color: WEISS }}>{s.eingang}</p>
      </Auf>
      <Auf t={t} ab={1.5} style={{ position: "absolute", left: 1470, top: mitte - 60, width: 330 }}>
        <p style={{ fontSize: 24, color: BLAU, fontFamily: "var(--font-geist-mono), monospace", letterSpacing: "0.16em", textTransform: "uppercase" }}>heraus</p>
        <p style={{ marginTop: 8, fontSize: 40, fontWeight: 600, color: "#dff5ff" }}>{s.ausgang}</p>
      </Auf>
      <Fazit text={s.fazit} t={t} ab={dauer * 0.42} />
    </>
  );
}

// ——— Vergleich ———

function Vergleich({ s, t, dauer }: { s: Extract<Szene, { art: "vergleich" }>; t: number; dauer: number }) {
  const n = s.spalten.length;
  const luecke = 36;
  const breite = (BREITE - 240 - luecke * (n - 1)) / n;
  return (
    <>
      <Kopfzeile text={s.ueberschrift} t={t} />
      {s.spalten.map((sp, i) => {
        const ab = 0.7 + i * dauer * 0.24;
        const p = ein(t, ab, 0.6);
        const farbe = TON[sp.ton as Ton];
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 120 + i * (breite + luecke),
              top: 240,
              width: breite,
              height: 560,
              borderRadius: 28,
              border: `2px solid ${LINIE}`,
              background: FLAECHE,
              padding: "40px 40px",
              opacity: p,
              transform: `translateY(${(1 - p) * 40}px)`,
              boxShadow: "0 30px 70px rgba(0,0,0,0.35)",
            }}
          >
            <span style={{ display: "block", width: 70, height: 6, borderRadius: 3, background: farbe }} />
            <p style={{ marginTop: 26, fontSize: 52, fontWeight: 700, color: WEISS, letterSpacing: "-0.025em", lineHeight: 1.08 }}>{sp.titel}</p>
            {sp.zeit && <p style={{ marginTop: 10, fontSize: 24, color: farbe, fontFamily: "var(--font-geist-mono), monospace" }}>{sp.zeit}</p>}
            <p style={{ marginTop: sp.zeit ? 22 : 30, fontSize: n === 3 ? nachLaenge(sp.kern, [[45, 34], [70, 30]], 27) : nachLaenge(sp.kern, [[90, 34]], 30), lineHeight: 1.3, color: "#c9d4e4" }}>{sp.kern}</p>
            <div style={{ position: "absolute", left: 40, right: 40, bottom: 40, borderTop: `2px solid ${LINIE}`, paddingTop: 26, opacity: ein(t, ab + 1.2, 0.5) }}>
              <p style={{ fontSize: 22, color: MATT, fontFamily: "var(--font-geist-mono), monospace", letterSpacing: "0.18em", textTransform: "uppercase" }}>{s.etikett ?? "Am Satz"}</p>
              <p style={{ marginTop: 8, fontSize: 38, fontWeight: 700, color: farbe, lineHeight: 1.18 }}>{sp.urteil}</p>
            </div>
          </div>
        );
      })}
    </>
  );
}

// ——— Prozess ———

function Prozess({ s, t, dauer }: { s: Extract<Szene, { art: "prozess" }>; t: number; dauer: number }) {
  const n = s.schritte.length;
  const luecke = 70;
  const breite = (BREITE - 240 - luecke * (n - 1)) / n;
  const y = 300;
  // Bei vier Schritten sind die Kästen schmal. Passt der längste Text nicht mehr hinein, wird die Schrift kleiner und der Kasten etwas höher.
  const zeilen = (text: string, jeZeile: number) => Math.ceil(Array.from(text).length / jeZeile);
  const eng = n === 4 && s.schritte.some((sch) => zeilen(sch.titel, 13) * 46 + 18 + zeilen(sch.text, 20) * 39 > 217);
  const hoehe = eng ? 350 : 330;
  const ab = (i: number) => 0.8 + i * dauer * 0.15;
  const paket = zwischen(t, [ab(n - 1) + 1, dauer * 0.92], [0, n - 1], kurve.einAus);
  const paketDa = ein(t, ab(n - 1) + 0.8, 0.4);
  return (
    <>
      <Kopfzeile text={s.ueberschrift} t={t} />
      <svg width={BREITE} height={HOEHE} style={{ position: "absolute", inset: 0 }} aria-hidden>
        {s.schritte.slice(0, -1).map((_, i) => {
          const x1 = 120 + i * (breite + luecke) + breite;
          const p = ein(t, ab(i + 1) - 0.3, 0.5);
          return (
            <g key={i} opacity={p}>
              <line x1={x1 + 10} y1={y + hoehe / 2} x2={x1 + 10 + (luecke - 26) * p} y2={y + hoehe / 2} stroke="#33496b" strokeWidth={3} />
              <path d={`M ${x1 + luecke - 22} ${y + hoehe / 2 - 10} L ${x1 + luecke - 8} ${y + hoehe / 2} L ${x1 + luecke - 22} ${y + hoehe / 2 + 10}`} fill="none" stroke="#33496b" strokeWidth={3} />
            </g>
          );
        })}
        <g opacity={paketDa}>
          <circle cx={120 + breite / 2 + paket * (breite + luecke)} cy={y - 34} r={22} fill={BLAU} opacity={0.2} />
          <circle cx={120 + breite / 2 + paket * (breite + luecke)} cy={y - 34} r={11} fill={BLAU} />
        </g>
      </svg>
      {s.schritte.map((sch, i) => {
        const p = ein(t, ab(i), 0.6);
        const farbe = TON[sch.ton as Ton];
        const nah = Math.max(0, 1 - Math.abs(paket - i)) * paketDa;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 120 + i * (breite + luecke),
              top: y,
              width: breite,
              height: hoehe,
              borderRadius: 26,
              border: `2px solid ${nah > 0.5 ? farbe : LINIE}`,
              background: FLAECHE,
              padding: "34px 32px",
              opacity: p,
              transform: `translateY(${(1 - p) * 34}px)`,
              boxShadow: nah > 0.5 ? `0 0 60px ${farbe}33` : "0 24px 60px rgba(0,0,0,0.3)",
            }}
          >
            <p style={{ fontFamily: "var(--font-geist-mono), monospace", fontSize: 24, color: farbe }}>{String(i + 1).padStart(2, "0")}</p>
            <p style={{ marginTop: 16, fontSize: eng ? 36 : 42, fontWeight: 700, color: WEISS, letterSpacing: "-0.02em", lineHeight: 1.1 }}>{sch.titel}</p>
            <p style={{ marginTop: eng ? 14 : 18, fontSize: eng ? 26 : 30, lineHeight: 1.3, color: "#c9d4e4" }}>{sch.text}</p>
          </div>
        );
      })}
      <Fazit text={s.fazit} t={t} ab={dauer * 0.7} />
    </>
  );
}

// ——— Zusammenfassung ———

function Zusammenfassung({ s, t, dauer }: { s: Extract<Szene, { art: "zusammenfassung" }>; t: number; dauer: number }) {
  // Brauchen die Punkte zusammen mehr als sechs Zeilen, wird die Schrift kleiner — sonst rutscht der Ausblick in den Bereich der Untertitel.
  const zeilen = s.punkte.reduce((a, punkt) => a + Math.ceil(Array.from(punkt).length / 60), 0);
  const eng = zeilen > 6 || (zeilen > 5 && s.punkte.length > 4);
  const schrift = eng ? 40 : 46;
  return (
    <div style={{ position: "absolute", left: 120, top: eng ? 150 : 170, right: 120 }}>
      <Auf t={t} ab={0.2}>
        <p style={{ fontSize: 86, fontWeight: 700, color: WEISS, letterSpacing: "-0.03em" }}>{s.ueberschrift}</p>
      </Auf>
      <div style={{ marginTop: eng ? 44 : 54, display: "flex", flexDirection: "column", gap: eng ? 26 : 32 }}>
        {s.punkte.map((punkt, i) => {
          const p = ein(t, 0.9 + i * dauer * 0.16, 0.55);
          return (
            <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 30, opacity: p, transform: `translateX(${(1 - p) * -34}px)` }}>
              <span style={{ marginTop: 6, width: 46, height: 46, borderRadius: 23, flexShrink: 0, border: `3px solid ${BLAU}`, display: "flex", alignItems: "center", justifyContent: "center", color: BLAU, fontSize: 24, fontWeight: 700, fontFamily: "var(--font-geist-mono), monospace" }}>
                {i + 1}
              </span>
              <p style={{ fontSize: schrift, lineHeight: 1.24, color: "#e6eef8", maxWidth: 1560 }}>{punkt}</p>
            </div>
          );
        })}
      </div>
      {s.ausblick && (
        <Auf t={t} ab={dauer * 0.8} style={{ marginTop: eng ? 40 : 56 }}>
          <span style={{ display: "inline-block", fontSize: 30, color: BLAU, border: `2px solid ${BLAU}55`, borderRadius: 14, padding: "12px 26px" }}>{s.ausblick} →</span>
        </Auf>
      )}
    </div>
  );
}

// ——— Matrix ———

/**
 * Zwei Achsen, einige Punkte. Ein Punkt, dessen Lage auf der senkrechten
 * Achse nicht belegt ist, steht nicht irgendwo — er bekommt eine
 * gestrichelte Linie über die ganze Höhe und ein Fragezeichen.
 */
function Matrix({ s, t, dauer }: { s: Extract<Szene, { art: "matrix" }>; t: number; dauer: number }) {
  const links = 190;
  const oben = 250;
  const breite = 820;
  const hoehe = 520;
  const ab = (i: number) => 1.4 + i * dauer * 0.2;
  const achsen = ein(t, 0.5, 0.8, kurve.einAus);
  return (
    <>
      <Kopfzeile text={s.ueberschrift} t={t} />
      <svg width={BREITE} height={HOEHE} style={{ position: "absolute", inset: 0 }} aria-hidden>
        <g opacity={achsen}>
          <rect x={links} y={oben} width={breite} height={hoehe} rx={18} fill={FLAECHE} stroke={LINIE} strokeWidth={2} />
          <line x1={links + breite / 2} y1={oben} x2={links + breite / 2} y2={oben + hoehe} stroke={LINIE} strokeWidth={2} strokeDasharray="6 10" />
          <line x1={links} y1={oben + hoehe / 2} x2={links + breite} y2={oben + hoehe / 2} stroke={LINIE} strokeWidth={2} strokeDasharray="6 10" />
          <text x={links + breite / 2} y={oben + hoehe + 84} textAnchor="middle" fontSize={28} fontWeight={600} fill="#c9d4e4">
            {s.achseX.titel}
          </text>
          <text x={links} y={oben + hoehe + 42} fontSize={24} fill={MATT} fontFamily="var(--font-geist-mono), monospace">
            {s.achseX.links}
          </text>
          <text x={links + breite} y={oben + hoehe + 42} textAnchor="end" fontSize={24} fill={MATT} fontFamily="var(--font-geist-mono), monospace">
            {s.achseX.rechts}
          </text>
          <text transform={`translate(${links - 70} ${oben + hoehe / 2}) rotate(-90)`} textAnchor="middle" fontSize={28} fontWeight={600} fill="#c9d4e4">
            {s.achseY.titel}
          </text>
          <text transform={`translate(${links - 26} ${oben + hoehe}) rotate(-90)`} fontSize={24} fill={MATT} fontFamily="var(--font-geist-mono), monospace">
            {s.achseY.unten}
          </text>
          <text transform={`translate(${links - 26} ${oben}) rotate(-90)`} textAnchor="end" fontSize={24} fill={MATT} fontFamily="var(--font-geist-mono), monospace">
            {s.achseY.oben}
          </text>
        </g>
        {s.punkte.map((p, i) => {
          const da = ein(t, ab(i), 0.6);
          const farbe = TON[p.ton as Ton];
          const x = links + 60 + p.x * (breite - 120);
          if (p.y === null)
            return (
              <g key={i} opacity={da}>
                <line x1={x} y1={oben + 24} x2={x} y2={oben + 24 + (hoehe - 48) * da} stroke={farbe} strokeWidth={4} strokeDasharray="4 12" strokeLinecap="round" />
                <circle cx={x} cy={oben + hoehe / 2} r={30} fill={FLAECHE} stroke={farbe} strokeWidth={3} strokeDasharray="5 7" />
                <text x={x} y={oben + hoehe / 2 + 12} textAnchor="middle" fontSize={34} fontWeight={700} fill={farbe}>
                  ?
                </text>
              </g>
            );
          const y = oben + hoehe - 60 - p.y * (hoehe - 120);
          return (
            <g key={i} opacity={da}>
              <circle cx={x} cy={y} r={44 * da} fill={farbe} opacity={0.16} />
              <circle cx={x} cy={y} r={18} fill={farbe} />
            </g>
          );
        })}
      </svg>
      <div style={{ position: "absolute", left: links + breite + 90, top: oben, width: BREITE - (links + breite + 90) - 120, display: "flex", flexDirection: "column", gap: 22 }}>
        {s.punkte.map((p, i) => {
          const da = ein(t, ab(i), 0.6);
          const farbe = TON[p.ton as Ton];
          return (
            <div key={i} style={{ opacity: da, transform: `translateX(${(1 - da) * 30}px)`, borderRadius: 20, border: `2px solid ${LINIE}`, background: FLAECHE, padding: "22px 28px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <span style={{ width: 22, height: 22, borderRadius: 11, flexShrink: 0, background: p.y === null ? "transparent" : farbe, border: `3px ${p.y === null ? "dashed" : "solid"} ${farbe}` }} />
                <span style={{ fontSize: 36, fontWeight: 700, color: WEISS, letterSpacing: "-0.02em" }}>{p.titel}</span>
              </div>
              {p.notiz && <p style={{ marginTop: 10, fontSize: 28, lineHeight: 1.3, color: p.y === null ? farbe : "#c9d4e4" }}>{p.notiz}</p>}
            </div>
          );
        })}
        <p style={{ marginTop: 14, fontSize: 38, fontWeight: 600, lineHeight: 1.22, color: WEISS, letterSpacing: "-0.015em", opacity: ein(t, dauer * 0.72, 0.6) }}>{s.fazit}</p>
      </div>
    </>
  );
}

/**
 * Zwei Achsen über derselben Zeit — etwa „regelmäßig abfragen“ gegen
 * „benachrichtigt werden“. Ein Zeiger läuft von links nach rechts; was er
 * überstreicht, erscheint: das Ereignis, die Zeitpunkte jeder Achse und
 * der Moment, in dem sie das Ereignis bemerkt. Die Strecke dazwischen ist
 * die Wartezeit.
 */
function Zeitachsen({ s, t, dauer }: { s: Extract<Szene, { art: "zeitachsen" }>; t: number; dauer: number }) {
  const links = 560;
  const breite = 1200;
  const lagen = [372, 580];
  /** Die Sekunde, in der der Zeiger der Achse `i` die Stelle `x` erreicht. */
  const wann = (i: number, x: number) => s.achsen[i].ab + x * s.lauf;
  const px = (x: number) => links + x * breite;
  const ex = px(s.ereignis.x);
  const eDa = ein(t, Math.min(...s.achsen.map((_, i) => wann(i, s.ereignis.x))), 0.45);
  const eRechts = s.ereignis.x > 0.7;
  return (
    <>
      <Kopfzeile text={s.ueberschrift} t={t} />
      <svg width={BREITE} height={HOEHE} style={{ position: "absolute", inset: 0 }} aria-hidden>
        {/* Das Ereignis: eine Linie durch beide Achsen. */}
        <g opacity={eDa}>
          <line x1={ex} y1={262} x2={ex} y2={262 + (lagen[1] + 26 - 262) * eDa} stroke={WEISS} strokeWidth={3} strokeDasharray="5 9" strokeLinecap="round" />
          <text x={eRechts ? ex + 14 : ex - 14} y={238} textAnchor={eRechts ? "end" : "start"} fontSize={30} fontWeight={700} fill={WEISS}>
            {s.ereignis.text}
          </text>
        </g>
        {s.achsen.map((a, i) => {
          const y = lagen[i];
          const farbe = TON[a.ton as Ton];
          const bx = px(a.bemerkt.x);
          const strecke = bx - ex;
          const zeiger = zwischen(t, [a.ab, a.ab + s.lauf], [0, 1], kurve.linear);
          const achsen = ein(t, Math.max(0.4, a.ab - 0.8), 0.7, kurve.einAus);
          const bis = Math.min(bx, Math.max(ex, px(zeiger)));
          const bDa = ein(t, wann(i, a.bemerkt.x), 0.5);
          const nachLinks = a.bemerkt.x > 0.62;
          const mitte = a.warten && strecke >= 300 && !nachLinks;
          return (
            <g key={i}>
              <g opacity={achsen}>
                <line x1={links} y1={y} x2={links + breite * achsen} y2={y} stroke={LINIE} strokeWidth={4} strokeLinecap="round" />
                {s.marken.map((m, j) => {
                  const mx = px(j / (s.marken.length - 1));
                  return (
                    <g key={j}>
                      <line x1={mx} y1={y - 12} x2={mx} y2={y + 12} stroke={LINIE} strokeWidth={3} />
                      <text x={mx} y={y + 46} textAnchor="middle" fontSize={22} fill={MATT} fontFamily="var(--font-geist-mono), monospace">
                        {m}
                      </text>
                    </g>
                  );
                })}
              </g>
              {/* Die Wartezeit: vom Ereignis bis zum Bemerken. */}
              {bis > ex && <line x1={ex} y1={y} x2={bis} y2={y} stroke={farbe} strokeWidth={14} strokeLinecap="round" opacity={0.34} />}
              {a.punkte.map((x, j) => {
                const da = ein(t, wann(i, x), 0.4);
                return <circle key={j} cx={px(x)} cy={y} r={11} fill={FLAECHE} stroke={farbe} strokeWidth={4} opacity={da} />;
              })}
              <g opacity={bDa}>
                <circle cx={bx} cy={y} r={34 * bDa} fill={farbe} opacity={0.18} />
                <circle cx={bx} cy={y} r={15} fill={farbe} />
                <text x={nachLinks ? bx - 30 : bx + 30} y={a.warten && !mitte ? y - 62 : y - 30} textAnchor={nachLinks ? "end" : "start"} fontSize={29} fontWeight={700} fill={WEISS}>
                  {a.bemerkt.text}
                </text>
                {a.warten && !mitte && (
                  <text x={nachLinks ? bx - 30 : bx + 30} y={y - 28} textAnchor={nachLinks ? "end" : "start"} fontSize={25} fontWeight={600} fill={farbe}>
                    {a.warten}
                  </text>
                )}
                {mitte && (
                  <text x={ex + strecke / 2} y={y - 30} textAnchor="middle" fontSize={26} fontWeight={600} fill={farbe}>
                    {a.warten}
                  </text>
                )}
              </g>
              {/* Der Zeiger: die Zeit, die auf dieser Achse gerade läuft. */}
              <line x1={px(zeiger)} y1={y - 40} x2={px(zeiger)} y2={y + 22} stroke={BLAU} strokeWidth={3} strokeLinecap="round" opacity={0.85 * ein(t, a.ab, 0.3) * (1 - ein(t, a.ab + s.lauf, 0.5))} />
            </g>
          );
        })}
      </svg>
      {s.achsen.map((a, i) => (
        <Auf key={i} t={t} ab={Math.max(0.4, a.ab - 0.8)} y={16} style={{ position: "absolute", left: 120, top: lagen[i] - 58, width: 390 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <span style={{ width: 20, height: 20, borderRadius: 10, flexShrink: 0, background: TON[a.ton as Ton] }} />
            <span style={{ fontSize: nachLaenge(a.titel, [[14, 40], [20, 34]], 28), fontWeight: 700, color: WEISS, letterSpacing: "-0.02em", lineHeight: 1.1 }}>{a.titel}</span>
          </div>
          {a.notiz && <p style={{ marginTop: 10, fontSize: 25, lineHeight: 1.28, color: GRAU }}>{a.notiz}</p>}
        </Auf>
      ))}
      <Fazit text={s.fazit} t={t} ab={dauer * 0.72} />
    </>
  );
}

/**
 * Ein Bild der Bühne.
 *
 * `ruhig` zeigt die Szene in ihrem Endzustand, ohne Ein- und Ausblenden —
 * für den Standbild-Modus bei reduzierter Bewegung.
 */
export function Szenenbild({ szene, t, zeit, ruhig }: { szene: Szene; t: number; zeit: number; ruhig: boolean }) {
  const dauer = szene.dauer;
  const lokal = ruhig ? dauer - 0.01 : t;
  const blende = ruhig ? 1 : Math.min(ein(lokal, 0, 0.45), 1 - ein(lokal, dauer - 0.4, 0.4, kurve.linear));
  return (
    <div style={{ position: "absolute", inset: 0, width: BREITE, height: HOEHE, overflow: "hidden", background: "#060a11", fontFamily: "var(--font-space-grotesk), system-ui, sans-serif" }}>
      {/* Der Grund: ein leises Raster, das wandert, und ein Schein von rechts oben. */}
      <div
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: "linear-gradient(#0f1b2d 1px, transparent 1px), linear-gradient(90deg, #0f1b2d 1px, transparent 1px)",
          backgroundSize: "96px 96px",
          backgroundPosition: ruhig ? "0 0" : `${-(zeit * 5) % 96}px ${-(zeit * 2.5) % 96}px`,
          opacity: 0.55,
        }}
      />
      <div aria-hidden style={{ position: "absolute", right: -260, top: -320, width: 1100, height: 1100, borderRadius: "50%", background: "radial-gradient(circle, rgba(0,184,255,0.11), transparent 62%)" }} />
      <div aria-hidden style={{ position: "absolute", left: -300, bottom: -420, width: 1000, height: 1000, borderRadius: "50%", background: "radial-gradient(circle, rgba(0,184,255,0.05), transparent 60%)" }} />
      <div style={{ position: "absolute", inset: 0, opacity: blende }}>
        {szene.art === "titel" && <Titel s={szene} t={lokal} />}
        {szene.art === "definition" && <Definition s={szene} t={lokal} />}
        {szene.art === "fallstudie" && <Fallstudie s={szene} t={lokal} dauer={dauer} />}
        {szene.art === "frage" && <Frage s={szene} t={lokal} dauer={dauer} />}
        {szene.art === "zeitstrahl" && <Zeitstrahl s={szene} t={lokal} />}
        {szene.art === "demo_regel" && <DemoRegel s={szene} t={lokal} dauer={dauer} />}
        {szene.art === "demo_klassifikator" && <DemoKlassifikator s={szene} t={lokal} dauer={dauer} />}
        {szene.art === "demo_generator" && <DemoGenerator s={szene} t={lokal} dauer={dauer} />}
        {szene.art === "netzwerk" && <Netzwerk s={szene} t={lokal} dauer={dauer} />}
        {szene.art === "vergleich" && <Vergleich s={szene} t={lokal} dauer={dauer} />}
        {szene.art === "prozess" && <Prozess s={szene} t={lokal} dauer={dauer} />}
        {szene.art === "zusammenfassung" && <Zusammenfassung s={szene} t={lokal} dauer={dauer} />}
        {szene.art === "matrix" && <Matrix s={szene} t={lokal} dauer={dauer} />}
        {szene.art === "zeitachsen" && <Zeitachsen s={szene} t={lokal} dauer={dauer} />}
      </div>
    </div>
  );
}
