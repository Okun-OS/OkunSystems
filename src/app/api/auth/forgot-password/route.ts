import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { sendPasswordResetEmail } from "@/lib/email";
import { randomBytes } from "crypto";
import { findeKonto } from "@/lib/anmeldung-dienst";

export async function POST(req: NextRequest) {
  const { email } = await req.json().catch(() => ({})) as { email?: string };

  if (!email?.trim()) {
    return NextResponse.json({ error: "E-Mail fehlt" }, { status: 400 });
  }

  // Ohne Rücksicht auf Groß- und Kleinschreibung — wie bei der Anmeldung.
  // Vorher wurde die Eingabe kleingeschrieben und dann genau verglichen: Wer
  // sein Konto mit einem Großbuchstaben in der Adresse bekommen hatte, konnte
  // sein Passwort nie zurücksetzen.
  const user = await findeKonto(email);

  // Always return success to prevent user enumeration
  if (!user || user.deactivatedAt) {
    return NextResponse.json({ ok: true });
  }

  // Höchstens ein Link alle zwei Minuten. Sonst könnte jeder, der eine
  // Adresse kennt, deren Postfach füllen — und jeder neue Link macht den
  // vorigen ungültig, also auch den, den der Besitzer gerade öffnen will.
  const GUELTIG_MS = 2 * 60 * 60 * 1000;
  // Ein Link aus einer Einladung gilt Tage, nicht Stunden; der zählt hier
  // nicht. Gemeint ist nur ein Rücksetzlink, der gerade eben ausgestellt wurde.
  const rest = user.resetTokenExpiry ? user.resetTokenExpiry.getTime() - Date.now() : 0;
  if (rest <= GUELTIG_MS && rest > GUELTIG_MS - 2 * 60 * 1000) {
    return NextResponse.json({ ok: true });
  }

  const token = randomBytes(32).toString("hex");
  const expiry = new Date(Date.now() + GUELTIG_MS); // 2 hours

  await db.user.update({
    where: { id: user.id },
    data: { resetToken: token, resetTokenExpiry: expiry },
  });

  const appUrl =
    process.env.NEXTAUTH_URL ??
    process.env.APP_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "";
  const resetUrl = `${appUrl}/passwort-reset/${token}`;

  if (!process.env.RESEND_API_KEY) {
    // Token is stored — admin can share the link manually
    console.warn("[forgot-password] RESEND_API_KEY not set; reset token stored but email not sent.");
    return NextResponse.json({ ok: true });
  }

  try {
    await sendPasswordResetEmail({ toEmail: user.email, resetUrl });
  } catch (err) {
    console.error("[forgot-password] Email send failed:", err);
    // Don't leak error to user — token is stored, they can retry
  }

  return NextResponse.json({ ok: true });
}
