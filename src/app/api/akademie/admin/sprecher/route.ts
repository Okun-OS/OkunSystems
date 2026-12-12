import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { inhaltDerFassung } from "@/lib/akademie/lernen/dienst";
import { ausWav } from "@/lib/akademie/lernen/klang";
import { LAENGE_TOLERANZ, MP3_KBIT, istMp3, istWav, leseAngaben, sprechzeilen } from "@/lib/akademie/lernen/sprecher";
import { speichereAufnahme, textstandVon } from "@/lib/akademie/lernen/sprecherdienst";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Eine Tonspur von zehn Minuten hat bei 96 kbit/s gut 7 MB. */
const TON_MAX = 24 * 1024 * 1024;
/** Die Arbeitskopie: mono, 16 Bit, 48 kHz — knapp 6 MB je Minute. */
const ARBEITSKOPIE_MAX = 96 * 1024 * 1024;

/**
 * Eine eigene Sprecheraufnahme speichern.
 *
 * Kommt aus dem Studio der Verwaltung: die fertige Tonspur (MP3) und die
 * verlustfreie Arbeitskopie (WAV). Gespeichert heißt nicht eingeschaltet —
 * Lernende hören sie erst, wenn jemand sie einschaltet.
 *
 * Als eigene Schnittstelle und nicht als Server-Aktion: Aktionen haben eine
 * knappe Obergrenze für den Körper.
 */
export async function POST(req: NextRequest) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string; name?: string | null } | undefined;
  if (!user?.id || user.role !== "ADMIN") return NextResponse.json({ error: "Kein Zugriff" }, { status: 401 });

  let formular: FormData;
  try {
    formular = await req.formData();
  } catch {
    return NextResponse.json({ error: "Ungültige Anfrage" }, { status: 400 });
  }

  const lektionId = String(formular.get("lektionId") ?? "");
  const fassung = Number(formular.get("fassung"));
  const ton = formular.get("ton");
  const arbeitskopie = formular.get("arbeitskopie");
  if (!lektionId || !Number.isInteger(fassung) || fassung < 1 || !(ton instanceof File) || ton.size === 0) {
    return NextResponse.json({ error: "Lektion, Fassung und Tonspur werden gebraucht" }, { status: 400 });
  }
  if (ton.size > TON_MAX) return NextResponse.json({ error: "Die Tonspur ist größer als 24 MB" }, { status: 413 });
  if (arbeitskopie instanceof File && arbeitskopie.size > ARBEITSKOPIE_MAX) return NextResponse.json({ error: "Die Arbeitskopie ist größer als 96 MB" }, { status: 413 });

  const inhalt = await inhaltDerFassung(lektionId, fassung);
  if (!inhalt || inhalt.lektion.template !== "motion" || !inhalt.lektion.content.ton) {
    return NextResponse.json({ error: "Diese Fassung ist keine Animation mit Tonspur" }, { status: 404 });
  }
  const lektion = inhalt.lektion;
  const asset = lektion.content.ton as string;
  if (!lektion.assets.some((a) => a.id === asset)) return NextResponse.json({ error: "Die Lektion nennt keine Tondatei" }, { status: 404 });

  // Zum Sprechertext von jetzt — nicht zu dem, der beim Öffnen des Studios galt.
  const stand = textstandVon(lektion);
  if (!stand || String(formular.get("textstand") ?? "") !== stand) {
    return NextResponse.json({ error: "Der Sprechertext dieser Fassung hat sich geändert. Bitte das Studio neu laden." }, { status: 409 });
  }

  let rohAngaben: unknown = null;
  try {
    rohAngaben = JSON.parse(String(formular.get("angaben") ?? ""));
  } catch {
    /* fällt unten auf */
  }
  const angaben = leseAngaben(rohAngaben);
  if (!angaben) return NextResponse.json({ error: "Die Angaben zur Aufnahme fehlen" }, { status: 400 });

  const { gesamt } = sprechzeilen(lektion.content.szenen);
  const tonBytes = Buffer.from(await ton.arrayBuffer());
  if (!istMp3(tonBytes)) return NextResponse.json({ error: "Die Tonspur ist keine MP3-Datei" }, { status: 415 });
  // Fester Durchsatz: Aus der Größe folgt die Länge.
  const sekunden = (tonBytes.length * 8) / (MP3_KBIT * 1000);
  if (Math.abs(sekunden - gesamt) > LAENGE_TOLERANZ) {
    return NextResponse.json({ error: `Die Tonspur ist ${sekunden.toFixed(1)} s lang, die Animation ${gesamt.toFixed(1)} s` }, { status: 422 });
  }

  let kopieBytes: Buffer | null = null;
  if (arbeitskopie instanceof File && arbeitskopie.size > 0) {
    kopieBytes = Buffer.from(await arbeitskopie.arrayBuffer());
    const gelesen = istWav(kopieBytes) ? ausWav(kopieBytes) : null;
    if (!gelesen) return NextResponse.json({ error: "Die Arbeitskopie ist keine WAV-Datei (mono, 16 Bit)" }, { status: 415 });
    if (Math.abs(gelesen.ton.length / gelesen.rate - gesamt) > LAENGE_TOLERANZ) return NextResponse.json({ error: "Die Arbeitskopie ist nicht so lang wie die Animation" }, { status: 422 });
  }

  try {
    const id = await speichereAufnahme({
      lektionId,
      kennung: lektion.id,
      asset,
      fassung,
      textstand: stand,
      sekunden,
      angaben,
      ton: tonBytes,
      arbeitskopie: kopieBytes,
      wer: { id: user.id, name: user.name ?? null },
    });
    return NextResponse.json({ id });
  } catch (fehler) {
    console.error("[akademie] Sprecheraufnahme ließ sich nicht speichern:", fehler);
    return NextResponse.json({ error: "Der Speicher hat die Aufnahme nicht angenommen. Sie ist im Studio noch da — bitte erneut speichern oder die Arbeitskopie herunterladen." }, { status: 502 });
  }
}
