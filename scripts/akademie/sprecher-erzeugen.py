#!/usr/bin/env python3
"""
Den Sprechertext einer animierten Lektion vertonen.

Liest die Lektionsdatei, spricht jede Zeile mit einer lokalen Stimme (Piper)
und setzt die Zeilen an ihre Zeitmarken — es entsteht eine Tonspur, die so
lang ist wie die Animation und zu ihr passt. Das läuft einmal je Fassung
auf dem Rechner der Redaktion, nicht im Betrieb, und ruft keinen Dienst auf.

  python3 scripts/akademie/sprecher-erzeugen.py \\
      --lektion content/akademie/lektionen/01.04.json \\
      --stimme pfad/zu/de_DE-thorsten-high.onnx

Schreibt content/akademie/assets/<Kennung>/sprecher.mp3 und daneben einen
Bericht (sprecher.json) mit Dauer und Tempo jeder Zeile. Passt eine Zeile
nicht in ihre Lücke, wird sie etwas schneller gesprochen; reicht auch das
nicht, bricht das Skript ab und nennt die Zeile — dann braucht die Szene
mehr Zeit oder der Satz weniger Wörter.

Voraussetzungen: `pip install piper-tts`, eine Stimme (zum Beispiel
`python3 -m piper.download_voices de_DE-thorsten-high`) und ffmpeg.

Dieselbe Tonspur kann aus einer Aufnahme stammen: Wer selbst spricht, legt
die Datei unter demselben Namen ab und braucht dieses Skript nicht.
"""
import argparse
import json
import re
import subprocess
import sys
import wave
from array import array
from pathlib import Path

RATE_ZIEL = 44100
PAUSE = 0.18  # so viel Luft bleibt mindestens zwischen zwei Zeilen
TEMPO_SCHNELLSTES = 0.84  # Dehnung der Stimme; kleiner ist schneller — darunter klingt es gehetzt


def lies_argumente():
    p = argparse.ArgumentParser(description="Sprechertext einer animierten Lektion vertonen")
    p.add_argument("--lektion", required=True, help="Lektionsdatei (JSON)")
    p.add_argument("--stimme", required=True, help="Piper-Stimme (.onnx)")
    p.add_argument("--aus", help="Zieldatei; Standard: content/akademie/assets/<Kennung>/sprecher.mp3")
    p.add_argument("--aussprache", default="content/akademie/aussprache.json", help="Wörter, die anders gesprochen als geschrieben werden")
    p.add_argument("--tempo", type=float, default=1.0, help="Grundtempo: 1.0 ist die Stimme, wie sie ist; 0.95 etwas schneller")
    p.add_argument("--nur-pruefen", action="store_true", help="nur messen und berichten, keine Datei schreiben")
    p.add_argument("--tabelle", action="store_true", help="je Zeile ausgeben: Beginn, gesprochene Dauer, Lücke")
    return p.parse_args()


def aussprache_laden(pfad):
    datei = Path(pfad)
    if not datei.exists():
        return []
    roh = json.loads(datei.read_text(encoding="utf-8"))
    # Längere Einträge zuerst, damit „ChatGPT" nicht an „GPT" hängen bleibt.
    return sorted(roh.get("woerter", {}).items(), key=lambda e: -len(e[0]))


def sprechfassung(text, woerter):
    """Der Text, wie er gesprochen wird: Anführungszeichen weg, Sonderfälle ersetzt."""
    t = text.replace("„", "").replace("“", "").replace("”", "").replace("–", ",").replace("—", ",")
    # Kennungen wie 01.06 werden als „eins Punkt sechs" gesprochen, nicht Ziffer für Ziffer.
    t = re.sub(r"\b0?(\d{1,2})\.0?(\d{1,2})\b", lambda m: f"{int(m.group(1))} Punkt {int(m.group(2))}", t)
    for geschrieben, gesprochen in woerter:
        t = re.sub(r"(?<![\w])" + re.escape(geschrieben) + r"(?![\w])", gesprochen, t)
    return re.sub(r"\s+", " ", t).strip()


def stille_abschneiden(werte, rate, schwelle=260):
    """Anfang und Ende ohne Ton entfernen — sonst zählt die Stille als Sprechzeit."""
    n = len(werte)
    a = 0
    while a < n and abs(werte[a]) < schwelle:
        a += 1
    b = n
    while b > a and abs(werte[b - 1]) < schwelle:
        b -= 1
    rand = int(rate * 0.03)
    return werte[max(0, a - rand):min(n, b + rand)]


def spreche(stimme, text, dehnung):
    from piper import SynthesisConfig

    stuecke = array("h")
    rate = None
    for chunk in stimme.synthesize(text, syn_config=SynthesisConfig(length_scale=dehnung, sentence_silence=0.22)):
        rate = chunk.sample_rate
        stuecke.frombytes(chunk.audio_int16_bytes)
    return stille_abschneiden(stuecke, rate), rate


def main():
    arg = lies_argumente()
    lektion = json.loads(Path(arg.lektion).read_text(encoding="utf-8"))
    if lektion.get("template") != "motion":
        sys.exit("Nur animierte Lektionen (Vorlage motion) haben einen Sprechertext.")
    kennung = lektion["id"]
    ziel = Path(arg.aus) if arg.aus else Path("content/akademie/assets") / kennung / "sprecher.mp3"
    woerter = aussprache_laden(arg.aussprache)

    try:
        from piper import PiperVoice
    except ImportError:
        sys.exit("Piper fehlt: pip install piper-tts")
    stimme = PiperVoice.load(arg.stimme)

    # Jede Zeile mit ihrer Zeit im ganzen Film und der Lücke bis zur nächsten.
    zeilen = []
    start = 0.0
    for szene in lektion["content"]["szenen"]:
        for z in szene.get("sprecher", []):
            zeilen.append({"szene": szene["id"], "ab": start + z["at"], "text": z["text"], "szenenende": start + szene["dauer"]})
        start += szene["dauer"]
    gesamt = start
    for i, z in enumerate(zeilen):
        z["bis"] = zeilen[i + 1]["ab"] if i + 1 < len(zeilen) else gesamt

    rate = None
    zu_lang = []
    for z in zeilen:
        gesprochen = sprechfassung(z["text"], woerter)
        luecke = z["bis"] - z["ab"] - PAUSE
        dehnung = arg.tempo
        ton, rate = spreche(stimme, gesprochen, dehnung)
        dauer = len(ton) / rate
        if dauer > luecke:
            # Etwas schneller sprechen — so viel wie nötig, aber nicht gehetzt.
            dehnung = max(TEMPO_SCHNELLSTES, arg.tempo * luecke / dauer * 0.98)
            ton, rate = spreche(stimme, gesprochen, dehnung)
            dauer = len(ton) / rate
        z.update(ton=ton, dauer=dauer, dehnung=round(dehnung, 3), luecke=round(luecke, 2), gesprochen=gesprochen)
        if dauer > luecke + 0.02:
            zu_lang.append(z)

    if arg.tabelle:
        for z in zeilen:
            print(f"  {z['szene']:14s} ab {z['ab']:6.1f} s  spricht {z['dauer']:4.1f} s  Lücke {z['luecke']:4.1f} s  {'<' if z['dehnung'] < arg.tempo - 0.001 else ' '} {z['text'][:58]}")
    wortzahl = sum(len(z["text"].split()) for z in zeilen)
    sprechzeit = sum(z["dauer"] for z in zeilen)
    print(f"{kennung}: {len(zeilen)} Zeilen, {wortzahl} Wörter, Sprechzeit {sprechzeit:.0f} s von {gesamt:.0f} s — {wortzahl / sprechzeit:.2f} Wörter je Sekunde")
    beschleunigt = [z for z in zeilen if z["dehnung"] < arg.tempo - 0.001]
    if beschleunigt:
        print(f"{len(beschleunigt)} Zeile(n) etwas schneller gesprochen, die schnellste mit Dehnung {min(z['dehnung'] for z in beschleunigt)}")
    for z in zu_lang:
        print(f"  ZU LANG  {z['szene']} bei {z['ab']:.1f} s: {z['dauer']:.1f} s gesprochen, Lücke {z['luecke']:.1f} s — „{z['text'][:70]}“")
    if zu_lang:
        sys.exit(f"\n{len(zu_lang)} Zeile(n) passen nicht in ihre Lücke. Szene verlängern, Zeitmarke verschieben oder kürzen.")
    if arg.nur_pruefen:
        return

    # Die Spur: so lang wie der Film, jede Zeile an ihrer Stelle.
    spur = array("h", bytes(2 * int(gesamt * rate)))
    for z in zeilen:
        ab = int(z["ab"] * rate)
        ton = z["ton"]
        ende = min(len(spur), ab + len(ton))
        spur[ab:ende] = ton[: ende - ab]

    ziel.parent.mkdir(parents=True, exist_ok=True)
    roh = ziel.with_suffix(".wav")
    with wave.open(str(roh), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(spur.tobytes())
    # Lautheit angleichen und für den Browser verpacken; die WAV-Datei bleibt nicht liegen.
    befehl = ["ffmpeg", "-loglevel", "error", "-y", "-i", str(roh), "-af", "loudnorm=I=-18:TP=-2:LRA=9", "-ar", str(RATE_ZIEL), "-ac", "1"]
    befehl += ["-c:a", "libmp3lame", "-b:a", "80k"] if ziel.suffix == ".mp3" else []
    subprocess.run(befehl + [str(ziel)], check=True)
    roh.unlink()

    bericht = {
        "kennung": kennung,
        "dateiversion": lektion.get("version"),
        "stimme": Path(arg.stimme).stem,
        "grundtempo": arg.tempo,
        "sekunden": round(gesamt, 2),
        "woerterJeSekunde": round(wortzahl / sprechzeit, 2),
        "zeilen": [{"szene": z["szene"], "ab": round(z["ab"], 2), "dauer": round(z["dauer"], 2), "luecke": z["luecke"], "dehnung": z["dehnung"], "gesprochen": z["gesprochen"]} for z in zeilen],
    }
    ziel.with_suffix(".json").write_text(json.dumps(bericht, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"geschrieben: {ziel} ({ziel.stat().st_size / 1024:.0f} kB)")


if __name__ == "__main__":
    main()
