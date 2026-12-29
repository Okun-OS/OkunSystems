import type { Richtung, SelbstBericht, Vergleich } from "./selbst";

/**
 * Der Bericht der Selbstanalyse als Druckbogen.
 *
 * Derselbe Inhalt wie auf dem Bildschirm, in derselben Reihenfolge — hell,
 * damit er sich drucken lässt, und ohne alles, was nur am Bildschirm geht.
 * Abgehakte Schritte bleiben abgehakt: Wer den Bogen in die Besprechung
 * mitnimmt, soll sehen, was schon erledigt ist.
 *
 * Die Seitenränder und die Fußzeile setzt `renderHtmlToPdf`; dieses Dokument
 * bringt deshalb keine eigenen Ränder mit.
 */

function esc(s: unknown): string {
  return String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!
  );
}

const BILD: Record<SelbstBericht["gesamtbild"]["art"], { rahmen: string; flaeche: string; schrift: string }> = {
  gut: { rahmen: "#15803d", flaeche: "#f0fdf4", schrift: "#15803d" },
  ansatz: { rahmen: "#0369a1", flaeche: "#f0f9ff", schrift: "#0369a1" },
  deutlich: { rahmen: "#b45309", flaeche: "#fffbeb", schrift: "#b45309" },
  offen: { rahmen: "#64748b", flaeche: "#f8fafc", schrift: "#334155" },
};

const BAND: Record<string, string> = { gering: "#94a3b8", mittel: "#b45309", hoch: "#0369a1" };
const RICHTUNG: Record<Richtung, string> = {
  besser: "↗ besser",
  schlechter: "↘ schlechter",
  gleich: "unverändert",
  offen: "nicht vergleichbar",
};

const datum = (iso: string) =>
  new Date(iso).toLocaleDateString("de-DE", { day: "2-digit", month: "long", year: "numeric" });
const zahl = (w: number) => w.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const liste = (punkte: string[]) => `<ul>${punkte.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>`;

export function renderSelbstberichtHtml(params: {
  bericht: SelbstBericht;
  vergleich: Vergleich | null;
  erledigt: string[];
}): string {
  const { bericht: b, vergleich } = params;
  const erledigt = new Set(params.erledigt);
  const farbe = BILD[b.gesamtbild.art];

  const achsen = b.achsen
    .map((a) => {
      const f = BAND[a.band] ?? "#64748b";
      const stufen = ["gering", "mittel", "hoch"];
      const anzeige =
        a.wert === null
          ? `<div class="baender">${stufen
              .map((_, i) => `<span style="background:${i <= stufen.indexOf(a.band) ? f : "#e2e8f0"}"></span>`)
              .join("")}</div>`
          : `<div class="balken"><span style="width:${a.wert}%;background:${f}"></span></div>`;
      const wert =
        a.wert === null
          ? `<span class="band-text" style="color:${f}">${esc(a.band)}</span>`
          : `<span class="zahl">${a.wert}<span class="von"> / 100</span></span>`;
      return `<div class="achse">
        <div class="zeile"><span class="name">${esc(a.label)}</span>${wert}</div>
        ${anzeige}
        <div class="klein">${esc(a.frage)}${a.key === "potenzial" ? " Ein hoher Wert heißt: viel offen — nicht: gut." : ""}</div>
      </div>`;
    })
    .join("");

  const dimensionen = `<table>
    <thead><tr><th>Bereich</th><th>Wert</th><th>Einordnung</th><th>Was das heißt</th></tr></thead>
    <tbody>${b.dimensionen
      .map(
        (d) => `<tr>
          <td><b>${esc(d.label)}</b></td>
          <td class="num">${d.wert === null ? "—" : `${zahl(d.wert)} / 5,0`}</td>
          <td>${d.lageText ? esc(d.lageText) : "nicht erfasst"}</td>
          <td>${esc(d.lesart)}</td>
        </tr>`
      )
      .join("")}</tbody>
  </table>`;

  const beobachtungen = (titel: string, eintraege: SelbstBericht["staerken"], leer: string) =>
    `<div class="spalte"><h3>${esc(titel)}</h3>${
      eintraege.length === 0
        ? `<p class="klein">${esc(leer)}</p>`
        : eintraege
            .map((e) => `<p class="beob"><b>${esc(e.titel)}</b> <span class="klein">· ${esc(e.dimension)}</span><br>${esc(e.text)}</p>`)
            .join("")
    }</div>`;

  const felder =
    b.felder.length === 0
      ? `<p>${
          b.gesamtbild.art === "offen"
            ? "Ein Handlungsfeld nennen wir erst, wenn mindestens zwei Ihrer Angaben es stützen. Dafür fehlen noch Antworten."
            : "Kein Feld wird von mindestens zwei Ihrer Angaben gestützt. Eine einzelne Antwort ist ein Hinweis, kein Befund — deshalb steht hier keines."
        }</p>`
      : b.felder
          .map(
            (f, n) => `<div class="feld">
              <h3>${n + 1}. ${esc(f.label)}</h3>
              <p class="klein">${esc(f.beschreibung)}</p>
              <p>${esc(f.empfehlung.worum)}</p>
              <h4>Das haben Sie angegeben</h4>
              ${liste(f.belege)}
              <h4>Erste Schritte, die Sie selbst gehen können</h4>
              <ol class="schritte">${f.empfehlung.schritte
                .map((s, i) => {
                  const an = erledigt.has(`${f.key}:${i}`);
                  return `<li class="${an ? "an" : ""}"><span class="kasten">${an ? "✓" : ""}</span><span>${esc(s)}</span></li>`;
                })
                .join("")}</ol>
              <div class="zwei">
                <div><h4>Daran erkennen Sie Fortschritt</h4><p>${esc(f.empfehlung.woran)}</p></div>
                <div><h4>Wann sich Hilfe lohnt</h4><p>${esc(f.empfehlung.hilfe)}</p></div>
              </div>
            </div>`
          )
          .join("");

  const imBericht = new Set(b.felder.map((f) => f.key));
  const ablaeufe = b.ablaeufe
    .map(
      (a) => `<div class="feld">
        <h3>${esc(a.label)}${a.haupt && b.ablaeufe.length > 1 ? ' <span class="klein">· Hauptablauf</span>' : ""}</h3>
        <p>${a.reibung ? `<b>Reibung ${esc(a.reibung)}.</b> ` : ""}${esc(a.lesart)}</p>
        ${a.aussagen.length > 0 ? liste(a.aussagen) : ""}
        ${
          a.feld
            ? imBericht.has(a.feld.key)
              ? `<p class="klein">Die passenden Schritte stehen unter „${esc(a.feld.label)}“.</p>`
              : `<h4>Womit Sie hier anfangen können</h4><ol>${a.feld.schritte.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>`
            : ""
        }
      </div>`
    )
    .join("");

  const pruefen =
    b.pruefen.length + b.offen.length === 0
      ? ""
      : `<section><h2>Zum Nachprüfen</h2>
          ${b.pruefen.length > 0 ? `<h3>Diese Angaben passen nicht zusammen</h3>${liste(b.pruefen)}` : ""}
          ${b.offen.length > 0 ? `<h3>Dazu fehlt noch eine Antwort</h3>${liste(b.offen)}` : ""}
        </section>`;

  const vergleichHtml = !vergleich
    ? ""
    : `<section><h2>Seit der Analyse vom ${esc(datum(vergleich.vom))}</h2>${
        !vergleich.vergleichbar
          ? `<p>${esc(vergleich.grund)}</p>`
          : `<table>
              <thead><tr><th>Wert</th><th>Damals</th><th>Jetzt</th><th>Veränderung</th></tr></thead>
              <tbody>
                ${vergleich.achsen
                  .map(
                    (a) =>
                      `<tr><td><b>${esc(a.label)}</b></td><td class="num">${esc(a.alt ?? a.altBand)}</td><td class="num">${esc(a.neu ?? a.neuBand)}</td><td>${RICHTUNG[a.richtung]}</td></tr>`
                  )
                  .join("")}
                ${vergleich.dimensionen
                  .map(
                    (d) =>
                      `<tr><td>${esc(d.label)}</td><td class="num">${d.alt === null ? "—" : zahl(d.alt)}</td><td class="num">${d.neu === null ? "—" : zahl(d.neu)}</td><td>${RICHTUNG[d.richtung]}</td></tr>`
                  )
                  .join("")}
              </tbody>
            </table>
            ${vergleich.felderWeg.length > 0 ? `<p class="klein">Nicht mehr unter den Handlungsfeldern: ${esc(vergleich.felderWeg.join(", "))}.</p>` : ""}
            ${vergleich.felderNeu.length > 0 ? `<p class="klein">Neu dazugekommen: ${esc(vergleich.felderNeu.join(", "))}.</p>` : ""}`
      }</section>`;

  const angaben = b.angaben
    .map(
      (g) => `<h3>${esc(g.gruppe)}</h3>
        <table class="angaben"><tbody>${g.zeilen
          .map((z) => `<tr><td>${esc(z.frage)}</td><td>${esc(z.antwort.join(" · "))}</td></tr>`)
          .join("")}</tbody></table>`
    )
    .join("");

  const worte = [
    b.herausforderung ? `<div class="wort"><h4>Ihre größte Baustelle</h4><p>„${esc(b.herausforderung)}“</p></div>` : "",
    b.ziel ? `<div class="wort"><h4>Was sich ändern soll</h4><p>„${esc(b.ziel)}“</p></div>` : "",
  ].join("");

  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8">
<title>OKUN Radar — ${esc(b.firma)}</title>
<style>
  * { box-sizing: border-box; }
  body {
    font-family: -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    color: #15202b; font-size: 9.5pt; line-height: 1.5; margin: 0;
    font-variant-ligatures: none;
  }
  header { border-bottom: 2px solid #15202b; padding-bottom: 9px; margin-bottom: 14px; }
  .marke { font-size: 7.5pt; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: #0369a1; }
  h1 { font-size: 19pt; margin: 2px 0 3px; letter-spacing: -0.3px; }
  .meta { font-size: 8.5pt; color: #64748b; }
  h2 {
    font-size: 8pt; text-transform: uppercase; letter-spacing: 0.9px; color: #475569;
    font-weight: 700; margin: 0 0 8px; padding-bottom: 3px; border-bottom: 1px solid #e2e8f0; break-after: avoid;
  }
  h3 { font-size: 10.5pt; margin: 0 0 3px; break-after: avoid; }
  h4 { font-size: 7.5pt; text-transform: uppercase; letter-spacing: 0.7px; color: #64748b; margin: 9px 0 3px; break-after: avoid; }
  p { margin: 0 0 5px; }
  section { margin-bottom: 16px; }
  ul, ol { margin: 3px 0 5px; padding-left: 15px; }
  li { margin-bottom: 2px; }
  .klein { font-size: 8pt; color: #64748b; }
  .bild { border: 1px solid ${farbe.rahmen}; background: ${farbe.flaeche}; border-radius: 4px; padding: 11px 14px; }
  .bild-titel { font-size: 12.5pt; font-weight: 700; color: ${farbe.schrift}; margin-bottom: 4px; }
  .worte { display: flex; gap: 10px; margin-bottom: 16px; }
  .wort { flex: 1; border: 1px solid #e2e8f0; border-radius: 4px; padding: 8px 11px; break-inside: avoid; }
  .wort h4 { margin-top: 0; }
  .achse { margin-bottom: 10px; break-inside: avoid; }
  .zeile { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 4px; }
  .name { font-size: 10pt; font-weight: 600; }
  .zahl { font-size: 11.5pt; font-weight: 700; }
  .von { font-size: 8pt; font-weight: 400; color: #94a3b8; }
  .band-text { font-size: 8.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.7px; }
  .balken { height: 7px; background: #e2e8f0; border-radius: 4px; overflow: hidden; }
  .balken span { display: block; height: 100%; border-radius: 4px; }
  .baender { display: flex; gap: 3px; }
  .baender span { display: block; height: 7px; flex: 1; border-radius: 4px; }
  table { width: 100%; border-collapse: collapse; font-size: 8.5pt; }
  th { text-align: left; font-size: 7.5pt; text-transform: uppercase; letter-spacing: 0.6px; color: #64748b; padding: 4px 8px 4px 0; border-bottom: 1px solid #cbd5e1; }
  td { padding: 5px 8px 5px 0; border-bottom: 1px solid #eef2f6; vertical-align: top; }
  tr { break-inside: avoid; }
  .num { white-space: nowrap; font-variant-numeric: tabular-nums; }
  .zweispaltig { display: flex; gap: 14px; }
  .spalte { flex: 1; }
  .beob { margin-bottom: 7px; break-inside: avoid; }
  .feld { border: 1px solid #e2e8f0; border-radius: 4px; padding: 10px 13px; margin-bottom: 10px; break-inside: avoid; }
  .schritte { list-style: none; padding-left: 0; }
  .schritte li { display: flex; gap: 8px; margin-bottom: 4px; }
  .schritte li.an { color: #64748b; }
  .kasten {
    flex: 0 0 11px; height: 11px; margin-top: 2px; border: 1px solid #64748b; border-radius: 2px;
    font-size: 8pt; line-height: 9px; text-align: center; color: #15803d; font-weight: 700;
  }
  .zwei { display: flex; gap: 14px; }
  .zwei > div { flex: 1; }
  .angaben td:first-child { width: 58%; color: #475569; }
  .grenzen { margin-top: 14px; padding-top: 8px; border-top: 1px solid #e2e8f0; font-size: 7.5pt; color: #64748b; }
</style></head>
<body>
  <header>
    <div class="marke">OKUN Radar &middot; Selbstanalyse</div>
    <h1>${esc(b.firma)}</h1>
    <div class="meta">${b.eckdaten ? `${esc(b.eckdaten)} &middot; ` : ""}Analyse vom ${esc(datum(b.erstelltAm))}</div>
  </header>

  <section>
    <div class="bild">
      <div class="bild-titel">${esc(b.gesamtbild.titel)}</div>
      <div>${esc(b.gesamtbild.text)}</div>
    </div>
  </section>

  ${worte ? `<div class="worte">${worte}</div>` : ""}

  <section>
    <h2>Wo Ihr Betrieb steht</h2>
    ${achsen}
    <p class="klein">Aussagekraft: ${b.aussagekraft}&nbsp;% der Kernfragen sind verwertbar beantwortet.${
      b.zahlenBelastbar ? "" : " Das reicht für eine Einordnung, aber nicht für Zahlen — deshalb stehen oben keine."
    }</p>
    ${dimensionen}
  </section>

  ${
    b.staerken.length + b.hinweise.length > 0
      ? `<section><h2>Was gut läuft — und was auffällt</h2><div class="zweispaltig">
          ${beobachtungen("Stärken", b.staerken, "Aus Ihren Angaben ergibt sich keine ausdrückliche Stärke.")}
          ${beobachtungen("Hinweise", b.hinweise, "Nichts, was besonders auffällt.")}
        </div></section>`
      : ""
  }

  <section>
    <h2>${b.felder.length === 1 ? "Ihr wichtigstes Handlungsfeld" : "Ihre wichtigsten Handlungsfelder"}</h2>
    ${felder}
  </section>

  ${ablaeufe ? `<section><h2>${b.ablaeufe.length === 1 ? "Ihr Ablauf im Detail" : "Ihre Abläufe im Detail"}</h2>${ablaeufe}</section>` : ""}

  ${pruefen}
  ${vergleichHtml}

  <section>
    <h2>Ihre Angaben im Überblick</h2>
    ${angaben}
  </section>

  <div class="grenzen">
    Dieser Bericht stützt sich ausschließlich auf Ihre eigenen Angaben${
      b.ablaeufe.length > 0
        ? ` und auf ${b.ablaeufe.length === 1 ? "einen im Detail betrachteten Ablauf" : `${b.ablaeufe.length} im Detail betrachtete Abläufe`}`
        : ""
    }. Er ist eine Standortbestimmung, keine Analyse vor Ort, und enthält bewusst keine Einspar- oder
    Kostenzusagen. In die Gesamtwerte geht der Hauptablauf ein. Fragenkatalog ${esc(b.katalogVersion)}.
  </div>
</body></html>`;
}
