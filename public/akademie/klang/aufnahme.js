// Reicht das Mikrofon unverändert an die Seite weiter — in Stücken von 1024 Abtastwerten.
// Läuft im Tonfaden des Browsers; die Seite zählt die Abtastwerte und kennt damit die Zeit.
class OkunAufnahme extends AudioWorkletProcessor {
  constructor() {
    super();
    this.puffer = new Float32Array(1024);
    this.fuell = 0;
  }
  process(inputs) {
    const kanal = inputs[0] && inputs[0][0];
    if (!kanal) return true;
    let i = 0;
    while (i < kanal.length) {
      const n = Math.min(kanal.length - i, this.puffer.length - this.fuell);
      this.puffer.set(kanal.subarray(i, i + n), this.fuell);
      this.fuell += n;
      i += n;
      if (this.fuell === this.puffer.length) {
        const raus = this.puffer;
        this.port.postMessage(raus, [raus.buffer]);
        this.puffer = new Float32Array(1024);
        this.fuell = 0;
      }
    }
    return true;
  }
}
registerProcessor("okun-aufnahme", OkunAufnahme);
