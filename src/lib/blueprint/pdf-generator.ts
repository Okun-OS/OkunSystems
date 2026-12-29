import type { Browser } from "puppeteer";
import { execFileSync } from "child_process";

let _browser: Browser | null = null;

function resolveChromiumPath(): string | undefined {
  if (process.env.PUPPETEER_EXECUTABLE_PATH) {
    return process.env.PUPPETEER_EXECUTABLE_PATH;
  }
  // Locate system chromium installed via nixpkgs at runtime
  for (const bin of ["chromium", "chromium-browser", "google-chrome-stable"]) {
    try {
      const p = execFileSync("which", [bin], { encoding: "utf8" }).trim();
      if (p) return p;
    } catch {
      // not found, try next
    }
  }
  return undefined;
}

async function getBrowser(): Promise<Browser> {
  if (_browser) return _browser;

  const puppeteer = await import("puppeteer");
  const executablePath = resolveChromiumPath();

  _browser = await puppeteer.default.launch({
    headless: true,
    executablePath,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      // Kein Netzwerkverkehr beim Start: der Renderer arbeitet ausschließlich
      // mit dem übergebenen HTML und blockiert sonst in isolierten Umgebungen.
      "--disable-background-networking",
      "--disable-component-update",
      "--disable-default-apps",
      "--disable-sync",
      "--no-first-run",
      "--no-default-browser-check",
      "--metrics-recording-only",
      "--mute-audio",
    ],
  });

  process.once("exit", () => { _browser?.close(); });

  return _browser;
}

/** Schließt die Browser-Instanz (z. B. am Ende eines Testlaufs). */
export async function closePdfBrowser(): Promise<void> {
  if (!_browser) return;
  const browser = _browser;
  _browser = null;
  await browser.close();
}

/**
 * renderHtmlToPdf renders an HTML string to a PDF Buffer using Puppeteer.
 *
 * Uses a singleton browser instance to avoid re-launching for each report.
 * The browser is closed automatically on process exit.
 */
export async function renderHtmlToPdf(
  html: string,
  /**
   * Quer statt hoch.
   *
   * Hier und nicht im CSS: Das Format der Seite setzt der Aufruf, und `format`
   * sticht eine `@page`-Regel im Dokument aus. Wer das übersieht, bekommt
   * stillschweigend ein Hochformat zurück.
   */
  optionen?: {
    quer?: boolean;
    /**
     * Eine Fußzeile auf jeder Seite, mit Seitenzahl.
     *
     * Dann setzt dieser Aufruf auch die Ränder — die Fußzeile braucht Platz,
     * den nur der Seitenrand geben kann. Das Dokument selbst darf dann keine
     * eigenen Ränder an `@page` haben.
     */
    fuss?: { links: string; rechts: string };
  }
): Promise<Buffer> {
  const browser = await getBrowser();
  const page = await browser.newPage();
  const fuss = optionen?.fuss;
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  try {
    await page.setContent(html, { waitUntil: "load", timeout: 30_000 });

    const pdf = await page.pdf({
      format: "A4",
      landscape: optionen?.quer === true,
      printBackground: true,
      margin: fuss
        ? { top: "18mm", right: "18mm", bottom: "20mm", left: "18mm" }
        : { top: "0", right: "0", bottom: "0", left: "0" },
      displayHeaderFooter: Boolean(fuss),
      ...(fuss
        ? {
            headerTemplate: "<span></span>",
            footerTemplate: `<div style="width:100%;padding:0 18mm;font-family:Helvetica,Arial,sans-serif;font-size:7.5pt;color:#8795a2;display:flex;justify-content:space-between"><span>${esc(fuss.links)}</span><span>${esc(fuss.rechts)} · Seite <span class="pageNumber"></span> von <span class="totalPages"></span></span></div>`,
          }
        : {}),
    });

    return Buffer.from(pdf);
  } finally {
    await page.close();
  }
}
