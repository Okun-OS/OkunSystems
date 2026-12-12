import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";

import { db } from "@/lib/db";
import { istFreigegeben } from "@/lib/akademie/zugriff";

export const dynamic = "force-dynamic";

/**
 * Kasse für ein Produkt aus der Verwaltung — einen Kurs oder das Radar.
 *
 * Der Preis kommt ausschließlich aus der Datenbank. Käme er aus dem Browser,
 * wäre er verhandelbar.
 */
export async function POST(req: NextRequest) {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    return NextResponse.json({ error: "Stripe nicht konfiguriert" }, { status: 503 });
  }

  let körper: { schluessel?: string; email?: string; name?: string; sitze?: number };
  try {
    körper = await req.json();
  } catch {
    return NextResponse.json({ error: "Ungültige Anfrage" }, { status: 400 });
  }

  const schluessel = körper.schluessel?.trim();
  const email = körper.email?.trim();
  if (!schluessel || !email || !email.includes("@")) {
    return NextResponse.json({ error: "Produkt und E-Mail werden gebraucht" }, { status: 400 });
  }

  if (!(await istFreigegeben("kasse")) || !(await istFreigegeben("oeffentlicher_verkauf"))) {
    return NextResponse.json({ error: "Der Verkauf ist derzeit nicht geöffnet" }, { status: 503 });
  }

  const produkt = await db.akademieProdukt.findUnique({ where: { schluessel } });
  if (!produkt || !produkt.sichtbar || !produkt.kaufbar) {
    return NextResponse.json({ error: "Produkt nicht verfügbar" }, { status: 404 });
  }

  // Zusätzliche Sitze nur, wenn ein Preis dafür steht und die Freigabe läuft.
  const sitzeGewuenscht = Math.max(1, Math.min(25, Math.trunc(körper.sitze ?? 1)));
  const sitzePreis = produkt.zusatzSitzCents ?? 0;
  // Das Radar ist ein Zugang für einen Betrieb — Sitze gibt es dort nicht.
  const istRadar = produkt.art === "radar";
  const sitzeErlaubt = !istRadar && sitzePreis > 0 && (await istFreigegeben("team_sitze"));
  const sitze = sitzeErlaubt ? sitzeGewuenscht : 1;

  const stripe = new Stripe(secretKey, { apiVersion: "2026-07-29.dahlia" });
  const origin = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  const waehrung = produkt.waehrung.toLowerCase();

  const posten: Stripe.Checkout.SessionCreateParams.LineItem[] = [
    {
      quantity: 1,
      price_data: {
        currency: waehrung,
        unit_amount: produkt.preisCents,
        product_data: {
          name: produkt.name,
          description: produkt.untertitel ?? `${istRadar ? "OKUN Radar" : "OKUN Academy"} — Einmalzahlung inkl. 19 % MwSt.`,
        },
      },
    },
  ];
  if (sitze > 1) {
    posten.push({
      quantity: sitze - 1,
      price_data: {
        currency: waehrung,
        unit_amount: sitzePreis,
        product_data: {
          name: `${produkt.name} — zusätzlicher Sitz`,
          description: "Je Person ein eigener Zugang.",
        },
      },
    });
  }

  try {
    const sitzung = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card", "sepa_debit"],
      line_items: posten,
      customer_email: email,
      // Der Name wird gebraucht, um das Konto anzulegen und das
      // Wasserzeichen zu setzen.
      custom_fields: körper.name?.trim()
        ? undefined
        : [
            {
              key: "voller_name",
              label: { type: "custom", custom: "Vor- und Nachname" },
              type: "text",
              optional: false,
            },
          ],
      metadata: {
        type: "akademie_kauf",
        produktId: produkt.id,
        sitze: String(sitze),
        name: körper.name?.trim()?.slice(0, 120) ?? "",
      },
      // Wer das Radar kauft, kommt auf die Seiten des Radar zurück — nicht in
      // eine Academy, die er nicht gekauft hat.
      success_url: istRadar
        ? `${origin}/radar/willkommen?sitzung={CHECKOUT_SESSION_ID}`
        : `${origin}/akademie/willkommen?sitzung={CHECKOUT_SESSION_ID}`,
      cancel_url: istRadar
        ? `${origin}/radar?abgebrochen=1#kaufen`
        : `${origin}/akademie/kaufen/${produkt.schluessel}?abgebrochen=1`,
    });
    return NextResponse.json({ url: sitzung.url });
  } catch (fehler) {
    console.error("[akademie] Kasse fehlgeschlagen:", fehler);
    return NextResponse.json({ error: "Kasse derzeit nicht erreichbar" }, { status: 502 });
  }
}
