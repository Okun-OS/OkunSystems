import type { Zeugnis } from "./pruefung";

function esc(wert: string): string {
  return wert
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Das Zeugnis als Seite.
 *
 * Zurückhaltend gesetzt, mit einem Satz, der sagt, was es ist und was es
 * nicht ist. Ein Papier, das mehr verspricht, als es halten darf, schadet
 * mehr, als es nützt — dem Inhaber zuerst.
 */
export function zeugnisHtml(z: Zeugnis, pruefUrl: string): string {
  const datum = z.ausgestelltAm.toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8">
<title>Leistungsnachweis ${esc(z.nummer)}</title>
<style>
  @page { size: A4 landscape; margin: 0; }
  * { box-sizing: border-box; }
  body {
    margin: 0; font-family: Helvetica, Arial, sans-serif; color: #10212f;
    background: #fff; width: 297mm; height: 210mm; display: flex;
  }
  .blatt { flex: 1; padding: 22mm 26mm; display: flex; flex-direction: column; }
  .kopf { display: flex; justify-content: space-between; align-items: baseline; }
  .marke { font-size: 13pt; font-weight: 700; letter-spacing: .02em; }
  .marke span { color: #0092cc; }
  .nummer { font-family: ui-monospace, Menlo, monospace; font-size: 9pt; color: #6b7a89; }
  .mitte { flex: 1; display: flex; align-items: center; gap: 16mm; }
  .links { flex: 1; min-width: 0; }
  .art { font-size: 9.5pt; letter-spacing: .22em; text-transform: uppercase; color: #6b7a89; }
  .name { font-size: 32pt; font-weight: 700; margin: 6mm 0 5mm; line-height: 1.1; }
  .satz { font-size: 12pt; color: #3c4c5c; line-height: 1.6; }
  .kurs { font-weight: 700; color: #10212f; }
  .rechts {
    width: 62mm; border-left: 1px solid #dde3ea; padding-left: 14mm;
    display: flex; flex-direction: column; gap: 9mm;
  }
  .siegel {
    width: 26mm; height: 26mm; border-radius: 50%; border: 1.5pt solid #0092cc;
    display: flex; align-items: center; justify-content: center; text-align: center;
    font-size: 7pt; line-height: 1.3; color: #0092cc; letter-spacing: .08em;
    text-transform: uppercase; font-weight: 700;
  }
  .zahl b { display: block; font-size: 17pt; }
  .zahl span { font-size: 8.5pt; color: #6b7a89; text-transform: uppercase; letter-spacing: .12em; }
  .fuss { border-top: 1px solid #dde3ea; padding-top: 5mm; font-size: 8pt; color: #6b7a89; line-height: 1.55; }
  .widerrufen { color: #b42318; font-weight: 700; }
</style></head>
<body><div class="blatt">
  <div class="kopf">
    <div class="marke">OKUN <span>Academy</span></div>
    <div class="nummer">${esc(z.nummer)}</div>
  </div>

  <div class="mitte">
    <div class="links">
      <div class="art">Leistungsnachweis</div>
      <div class="name">${esc(z.name ?? "—")}</div>
      <p class="satz">
        hat die Abschlussprüfung zum Kurs <span class="kurs">${esc(z.produkt)}</span>
        am ${esc(datum)} bestanden.
      </p>
      ${z.gueltig ? "" : `<p class="satz widerrufen">Dieser Nachweis wurde zurückgezogen.</p>`}
    </div>
    <div class="rechts">
      <div class="siegel">OKUN<br>Academy</div>
      <div class="zahl"><b>${z.punkte} / 100</b><span>Punkte</span></div>
      <div class="zahl"><b>${esc(datum)}</b><span>Ausgestellt</span></div>
    </div>
  </div>

  <div class="fuss">
    Dieser Nachweis bescheinigt eine in der OKUN Academy erbrachte Leistung. Er ist kein
    staatlich anerkannter Abschluss und keine Zulassung.<br>
    Echtheit prüfen: ${esc(pruefUrl)}
  </div>
</div></body></html>`;
}
