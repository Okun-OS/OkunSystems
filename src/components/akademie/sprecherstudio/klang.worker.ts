/**
 * Rechnet den Klang abseits der Seite, damit sie bedienbar bleibt:
 * die Klangverbesserung und das Kodieren zu MP3. Kein Netz außer dem einen
 * Abruf des Encoders vom eigenen Server.
 */
import { createEncoder } from "wasm-media-encoders";

import { alsWav, klareStimme, type Klangbericht, type Stufe } from "@/lib/akademie/lernen/klang";
import { MP3_KBIT } from "@/lib/akademie/lernen/sprecher";

export type Auftrag =
  | { nr: number; art: "klar"; ton: Float32Array; rate: number; stufe: Stufe; raumton: Float32Array | null }
  | { nr: number; art: "mp3"; ton: Float32Array; rate: number; encoder: string }
  | { nr: number; art: "wav"; ton: Float32Array; rate: number };

export type Antwort =
  | { nr: number; art: "fortschritt"; anteil: number }
  | { nr: number; art: "klar"; ton: Float32Array; bericht: Klangbericht }
  | { nr: number; art: "datei"; daten: Uint8Array }
  | { nr: number; art: "fehler"; text: string };

const faden = self as unknown as { postMessage: (m: Antwort, uebergabe?: Transferable[]) => void; onmessage: ((e: MessageEvent<Auftrag>) => void) | null };

/** MP3 mit festem Durchsatz: Länge und Spulen stimmen dann in jedem Browser. Raten, die MP3 nicht kennt, rechnet der Encoder um. */
async function alsMp3(ton: Float32Array, rate: number, encoder: string, melde: (anteil: number) => void): Promise<Uint8Array> {
  const enc = await createEncoder("audio/mpeg", encoder);
  enc.configure({ sampleRate: rate, channels: 1, bitrate: MP3_KBIT, outputSampleRate: rate === 44100 || rate === 32000 ? rate : 48000 });
  const teile: Uint8Array[] = [];
  let laenge = 0;
  for (let ab = 0; ab < ton.length; ab += rate) {
    // Der Encoder gibt jedes Mal denselben Puffer zurück — deshalb die Kopie.
    const stueck = new Uint8Array(enc.encode([ton.subarray(ab, Math.min(ton.length, ab + rate))]));
    teile.push(stueck);
    laenge += stueck.length;
    if ((ab / rate) % 5 === 0) melde(ab / ton.length);
  }
  const rest = new Uint8Array(enc.finalize());
  teile.push(rest);
  laenge += rest.length;
  const daten = new Uint8Array(laenge);
  let stelle = 0;
  for (const t of teile) {
    daten.set(t, stelle);
    stelle += t.length;
  }
  return daten;
}

faden.onmessage = (e) => {
  const a = e.data;
  const melde = (anteil: number) => faden.postMessage({ nr: a.nr, art: "fortschritt", anteil });
  void (async () => {
    try {
      if (a.art === "klar") {
        const { ton, bericht } = klareStimme(a.ton, a.rate, a.stufe, a.raumton, melde);
        faden.postMessage({ nr: a.nr, art: "klar", ton, bericht }, [ton.buffer]);
      } else if (a.art === "mp3") {
        const daten = await alsMp3(a.ton, a.rate, a.encoder, melde);
        faden.postMessage({ nr: a.nr, art: "datei", daten }, [daten.buffer]);
      } else {
        const daten = alsWav(a.ton, a.rate);
        faden.postMessage({ nr: a.nr, art: "datei", daten }, [daten.buffer]);
      }
    } catch (fehler) {
      faden.postMessage({ nr: a.nr, art: "fehler", text: fehler instanceof Error ? fehler.message : String(fehler) });
    }
  })();
};
