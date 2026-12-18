/**
 * Un tarareo sintético para probar «Tararea» sin micrófono: «Estrellita» (melodía tradicional, dominio público) con una
 * voz hecha de armónicos, vibrato, ataque y caída suaves, y un poco de soplo. WAV mono de 16 bits.
 */
export const ESTRELLITA = [60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60];
export const DURACIONES = [1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 2];

export function tarareo({ notas = ESTRELLITA, duraciones = DURACIONES, negra = 0.42, hz = 22_050, semilla = 7 } = {}): Buffer {
    let s = semilla;
    const azar = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const total = duraciones.reduce((a, d) => a + d, 0) * negra + 0.6;
    const n = Math.ceil(total * hz), x = new Float32Array(n);
    let t0 = 0.3, fase = 0;
    notas.forEach((midi, k) => {
        const dur = duraciones[k] * negra, f0 = 440 * 2 ** ((midi - 69) / 12);
        const a = Math.floor(t0 * hz), b = Math.floor((t0 + dur * 0.92) * hz);
        for (let i = a; i < b; i++) {
            const t = (i - a) / hz, resto = (b - i) / hz;
            const env = Math.min(1, t / 0.04) * Math.min(1, resto / 0.06);
            const f = f0 * 2 ** ((0.25 * Math.sin(2 * Math.PI * 5.2 * t) * Math.min(1, t / 0.2)) / 12);
            fase += (2 * Math.PI * f) / hz;
            let v = 0;
            for (let h = 1; h <= 8; h++) v += (Math.sin(h * fase) * (h === 1 ? 1 : 0.55 / h)) * (h === 3 ? 1.4 : 1);
            x[i] += 0.22 * env * v + 0.004 * (azar() * 2 - 1);
        }
        t0 += dur;
    });
    const datos = Buffer.alloc(44 + n * 2);
    datos.write("RIFF", 0); datos.writeUInt32LE(36 + n * 2, 4); datos.write("WAVE", 8);
    datos.write("fmt ", 12); datos.writeUInt32LE(16, 16); datos.writeUInt16LE(1, 20); datos.writeUInt16LE(1, 22);
    datos.writeUInt32LE(hz, 24); datos.writeUInt32LE(hz * 2, 28); datos.writeUInt16LE(2, 32); datos.writeUInt16LE(16, 34);
    datos.write("data", 36); datos.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) datos.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))), 44 + i * 2);
    return datos;
}
