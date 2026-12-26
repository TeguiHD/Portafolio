// «Oído»: junta lo que llega del micrófono en trozos de 4.096 muestras y se los pasa a la página. Corre en el hilo del audio,
// que el navegador no frena cuando la pestaña queda en segundo plano. No guarda nada.
registerProcessor("oido-captura", class extends AudioWorkletProcessor {
    constructor() { super(); this.b = new Float32Array(4096); this.n = 0; }
    process([entrada]) {
        const canales = entrada.length; if (!canales) return true;
        const largo = entrada[0].length;
        for (let i = 0; i < largo; i++) {
            let s = 0; for (let c = 0; c < canales; c++) s += entrada[c][i];
            this.b[this.n++] = s / canales;
            if (this.n === this.b.length) { this.port.postMessage(this.b, [this.b.buffer]); this.b = new Float32Array(4096); this.n = 0; }
        }
        return true;
    }
});
