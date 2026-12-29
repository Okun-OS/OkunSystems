import { NextRequest } from "next/server";

import { abmeldungGueltig, stelleErinnerungenAb } from "@/lib/akademie/wiederholung-dienst";

export const dynamic = "force-dynamic";

/**
 * Die Lernerinnerungen abstellen — über den Link aus der Nachricht.
 *
 * Ohne Anmeldung: Wer die Nachricht bekommen hat, darf sie abbestellen. Der
 * Link trägt ein Zeichen, das nur der Server bilden kann, und schaltet
 * nichts als diesen einen Schalter.
 *
 * Der Aufruf im Browser zeigt erst eine Seite mit einem Knopf; abgestellt
 * wird mit dem Absenden. Postfächer rufen Links aus Nachrichten nämlich
 * selbst ab, um sie zu prüfen — ein bloßer Aufruf darf deshalb nichts
 * ändern. Den Knopf „Abbestellen“ im Postfach bedient derselbe Weg.
 */

function seite(titel: string, text: string, knopf?: string): Response {
  const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${titel} · OKUN Academy</title></head>
<body style="margin:0;background:#080c14;color:#f0f0f0;font-family:system-ui,sans-serif;">
<main style="max-width:440px;margin:0 auto;padding:72px 24px;">
<h1 style="font-size:20px;margin:0 0 10px;">${titel}</h1>
<p style="color:#8a9bb0;font-size:14px;line-height:1.6;margin:0 0 24px;">${text}</p>
${knopf ? `<form method="post"><button type="submit" style="background:#00b8ff;color:#000;font-weight:600;font-size:14px;border:0;border-radius:8px;padding:11px 20px;cursor:pointer;">${knopf}</button></form>` : `<a href="/akademie" style="color:#00b8ff;font-size:14px;">Zur Academy</a>`}
</main></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

function lies(req: NextRequest): { userId: string; gueltig: boolean } {
  const p = new URL(req.url).searchParams;
  const userId = p.get("u") ?? "";
  return { userId, gueltig: abmeldungGueltig(userId, p.get("z") ?? "") };
}

const UNGUELTIG = "Dieser Link ist nicht vollständig oder nicht mehr gültig. Sie können die Erinnerungen jederzeit in den Einstellungen der Academy abstellen.";

export async function GET(req: NextRequest) {
  if (!lies(req).gueltig) return seite("Link ungültig", UNGUELTIG);
  return seite("Erinnerungen abstellen", "Sie bekommen dann keine Lernerinnerungen mehr von der Academy. Einschalten lässt es sich jederzeit wieder in den Einstellungen.", "Erinnerungen abstellen");
}

export async function POST(req: NextRequest) {
  const { userId, gueltig } = lies(req);
  if (!gueltig) return seite("Link ungültig", UNGUELTIG);
  await stelleErinnerungenAb(userId);
  return seite("Erinnerungen abgestellt", "Sie bekommen keine Lernerinnerungen mehr. Ihr Zugang und Ihr Lernstand bleiben, wie sie sind.");
}
